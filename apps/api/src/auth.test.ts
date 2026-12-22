import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createApp} from './app.ts';
import {pool} from './db.ts';
import {upsertUser} from './auth.ts';

test('Google e chaves de acesso no mesmo domínio',async t=>{
  const origin='https://study.example.org';
  Object.assign(process.env,{WEB_ORIGIN:origin,PUBLIC_API_URL:origin+'/api/v1',COOKIE_SECRET:randomUUID(),NODE_ENV:'production',GOOGLE_CLIENT_ID:'test',GOOGLE_CLIENT_SECRET:'test'});
  const app=await createApp();
  t.after(()=>app.close());
  const google=await app.inject('/v1/auth/google/start?consent=yes');
  assert.equal(google.statusCode,302);
  const url=new URL(google.headers.location!);
  assert.equal(url.hostname,'accounts.google.com');
  assert.equal(url.searchParams.get('redirect_uri'),origin+'/api/v1/auth/google/callback');
  assert.equal(url.searchParams.get('code_challenge_method'),'S256');
  assert.ok(google.cookies.find(c=>c.name==='pa_oauth'&&c.secure&&c.httpOnly));
  assert.equal((await app.inject('/v1/auth/google/callback?state=x&code=x')).statusCode,400);
  const post=(path:string,source=origin)=>app.inject({url:'/v1/passkeys/'+path,method:'POST',headers:{origin:source},payload:{}});
  assert.equal((await post('register/options')).statusCode,401);
  assert.equal((await post('login/options','https://example.net')).statusCode,403);
  t.mock.method(pool,'query',async()=>[[]]);
  const login=await post('login/options');
  assert.equal(login.statusCode,200);
  assert.equal(login.json().rpId,'study.example.org');
  assert.equal(login.json().userVerification,'required');
  assert.ok(login.cookies.find(c=>c.name==='pa_webauthn'&&c.secure&&c.httpOnly));
  assert.equal((await post('login/verify')).statusCode,400);
});

test('bootstrap: e-mail do primeiro administrador recebe papel ADMIN; demais recebem ESTUDANTE_I',async t=>{
  const inserts:unknown[][]=[];
  t.mock.method(pool,'query',async(sql:string,params:unknown[])=>{
    if(sql.startsWith('INSERT INTO User'))inserts.push(params);
    if(sql.startsWith('SELECT * FROM User'))return [[{id:'u',googleSub:params[0],role:inserts.at(-1)?.[5]}]];
    return [[]];
  });
  await upsertUser('sub-admin','PHENRIQUEMACHADO26@gmail.com','Pamella Admin',null);
  assert.equal(inserts[0][5],'ADMIN');
  await upsertUser('sub-aluno','aluno@example.invalid','Aluno',null);
  assert.equal(inserts[1][5],'ESTUDANTE_I');
});
