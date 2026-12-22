import {randomBytes} from 'node:crypto';
import {generateAuthenticationOptions,generateRegistrationOptions,verifyAuthenticationResponse,verifyRegistrationResponse} from '@simplewebauthn/server';
import type {AuthenticationResponseJSON,RegistrationResponseJSON} from '@simplewebauthn/server';
import type {FastifyInstance,FastifyReply,FastifyRequest} from 'fastify';
import type {RowDataPacket,ResultSetHeader} from 'mysql2/promise';
import {z} from 'zod';
import {auth,cookies,fail,issue,profile,webOrigin} from './auth.ts';
import {pool} from './db.ts';
import {sha} from './content.ts';

const cookie='pa_webauthn';
const options=()=>({httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'strict' as const,path:'/'});
const invalid=()=>fail(400,'Não foi possível validar a chave. Tente novamente.');
async function begin(reply:FastifyReply,challenge:string,sessionId:string|null){
  const id=randomBytes(32).toString('base64url');
  await pool.query('DELETE FROM PasskeyChallenge WHERE expiresAt<=NOW(3) LIMIT 100');
  await pool.query('INSERT INTO PasskeyChallenge VALUES (?,?,?,DATE_ADD(NOW(3),INTERVAL 3 MINUTE))',[sha(id),challenge,sessionId]);
  reply.setCookie(cookie,id,{...options(),maxAge:180});
}
async function consume(req:FastifyRequest,reply:FastifyReply,sessionId:string|null):Promise<string>{
  const id=sha(req.cookies[cookie]??'');
  reply.clearCookie(cookie,options());
  const [rows]=await pool.query<RowDataPacket[]>('SELECT challenge FROM PasskeyChallenge WHERE id=? AND sessionId <=> ? AND expiresAt>NOW(3)',[id,sessionId]);
  if(!rows.length)throw invalid();
  const [result]=await pool.query<ResultSetHeader>('DELETE FROM PasskeyChallenge WHERE id=?',[id]);
  if(!result.affectedRows)throw invalid();
  return rows[0].challenge;
}
export async function passkeyRoutes(app:FastifyInstance){
  const origin=webOrigin(),rpID=new URL(origin).hostname;
  app.post('/passkeys/register/options',async(req,reply)=>{
    const s=await auth(req);
    const [keys]=await pool.query<RowDataPacket[]>('SELECT id FROM Passkey WHERE userId=?',[s.userId]);
    const data=await generateRegistrationOptions({
      rpName:'PamellaApp',rpID,userID:new TextEncoder().encode(s.userId),userName:s.user.email,userDisplayName:s.user.name,
      excludeCredentials:keys.map(k=>({id:k.id.toString()})),
      authenticatorSelection:{authenticatorAttachment:'platform',residentKey:'required',userVerification:'required'}
    });
    await begin(reply,data.challenge,s.id);
    return data;
  });
  app.post('/passkeys/register/verify',async(req,reply)=>{
    const s=await auth(req);
    const expectedChallenge=await consume(req,reply,s.id);
    const result=await verifyRegistrationResponse({response:req.body as RegistrationResponseJSON,expectedChallenge,
      expectedOrigin:origin,expectedRPID:rpID,requireUserVerification:true}).catch(()=>{throw invalid()});
    if(!result.verified||!result.registrationInfo)throw invalid();
    const key=result.registrationInfo.credential;
    await pool.query('INSERT INTO Passkey (id,userId,publicKey,signCount) VALUES (?,?,?,?)',[key.id,s.userId,Buffer.from(key.publicKey),key.counter]);
    return {ok:true};
  });
  app.post('/passkeys/login/options',async(_,reply)=>{
    const data=await generateAuthenticationOptions({rpID,userVerification:'required'});
    await begin(reply,data.challenge,null);
    return data;
  });
  app.post('/passkeys/login/verify',async(req,reply)=>{
    const expectedChallenge=await consume(req,reply,null);
    const {id}=z.object({id:z.string().min(1).max(1024)}).parse(req.body);
    const [rows]=await pool.query<RowDataPacket[]>('SELECT p.publicKey,p.signCount,u.id,u.name,u.email,u.avatar,u.role FROM Passkey p JOIN User u ON p.userId=u.id WHERE p.id=? AND u.status=?',[id,'ACTIVE']);
    const u=rows[0];if(!u)throw invalid();
    const response=req.body as AuthenticationResponseJSON;
    if(response.response?.userHandle && Buffer.from(response.response.userHandle,'base64url').toString()!==u.id)throw invalid();
    const result=await verifyAuthenticationResponse({response,expectedChallenge,expectedOrigin:origin,expectedRPID:rpID,
      credential:{id,publicKey:new Uint8Array(u.publicKey),counter:Number(u.signCount)},requireUserVerification:true}).catch(()=>{throw invalid()});
    if(!result.verified)throw invalid();
    const [updated]=await pool.query<ResultSetHeader>('UPDATE Passkey SET signCount=? WHERE id=? AND userId=? AND signCount=?',[result.authenticationInfo.newCounter,id,u.id,u.signCount]);
    if(!updated.affectedRows)throw invalid();
    const {access,refresh}=await issue(u.id,'web');
    cookies(reply,access,refresh);
    return profile({id:u.id,name:u.name,email:u.email,role:u.role,avatar:u.avatar});
  });
  app.get('/passkeys',async req=>{
    const s=await auth(req);
    const [[row]]=await pool.query<RowDataPacket[]>('SELECT COUNT(*) as c FROM Passkey WHERE userId=?',[s.userId]);
    return {active:Number(row.c)>0};
  });
  app.delete('/passkeys',async req=>{
    const s=await auth(req);
    await pool.query('DELETE FROM Passkey WHERE userId=?',[s.userId]);
    return {ok:true};
  });
}
