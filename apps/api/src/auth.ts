import type {FastifyInstance,FastifyRequest,FastifyReply} from 'fastify';
import {OAuth2Client} from 'google-auth-library';
import {createHash,randomBytes,createHmac,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {db} from './db.ts';
import {sha} from './content.ts';
const token=()=>randomBytes(32).toString('base64url');
const challenge=(s:string)=>createHash('sha256').update(s).digest('base64url');
export const webOrigin=()=>process.env.WEB_ORIGIN??'http://localhost:3000';
const publicApi=()=>process.env.PUBLIC_API_URL??webOrigin()+'/api/v1';
const cookieOptions=()=>({httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax' as const,path:'/'});
export const fail=(status:number,message:string)=>Object.assign(new Error(message),{statusCode:status});
export const profile=(u:{id:string;name:string;email:string;role:string;avatar:string|null})=>({id:u.id,name:u.name,email:u.email,role:u.role,avatar:u.avatar});
function oauth(){if(!process.env.GOOGLE_CLIENT_ID||!process.env.GOOGLE_CLIENT_SECRET)throw fail(503,'Login Google ainda não configurado.');return new OAuth2Client(process.env.GOOGLE_CLIENT_ID,process.env.GOOGLE_CLIENT_SECRET,publicApi()+'/auth/google/callback');}
export async function auth(req:FastifyRequest,admin=false){
 const access=req.headers.authorization?.startsWith('Bearer ')?req.headers.authorization.slice(7):req.cookies.pa_access;
 if(!access)throw fail(401,'Entre na sua conta.');
 const session=await db.session.findUnique({where:{accessHash:sha(access)},include:{user:true}});
 if(!session||session.revokedAt||session.accessExpiresAt<new Date()||session.expiresAt<new Date()||session.user.status!=='ACTIVE')throw fail(401,'Sessão expirada.');
 if(admin&&(session.user.role!=='ADMIN'||!session.mfaAt||Date.now()-session.mfaAt.getTime()>12*3600000))throw fail(403,'Administração exige autorização e MFA.');
 return session;
}
async function issue(userId:string,platform:string){const access=token(),refresh=token();const session=await db.session.create({data:{userId,accessHash:sha(access),refreshHash:sha(refresh),accessExpiresAt:new Date(Date.now()+15*60000),expiresAt:new Date(Date.now()+30*86400000),platform}});return {access,refresh,session};}
function cookies(reply:FastifyReply,access:string,refresh:string){reply.setCookie('pa_access',access,{...cookieOptions(),maxAge:900});reply.setCookie('pa_refresh',refresh,{...cookieOptions(),maxAge:30*86400});}
function clear(reply:FastifyReply){reply.clearCookie('pa_access',cookieOptions());reply.clearCookie('pa_refresh',cookieOptions());}
function decodeBase32(s:string){const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';let buffer=0,bits=0;const out:number[]=[];for(const c of s.toUpperCase().replace(/=|\s/g,'')){const v=alphabet.indexOf(c);if(v<0)throw Error('TOTP inválido');buffer=(buffer<<5)|v;bits+=5;if(bits>=8){bits-=8;out.push((buffer>>bits)&255);}}return Buffer.from(out);}
function verifyTotp(secret:string,code:string){if(!/^\d{6}$/.test(code))return false;const counter=Math.floor(Date.now()/30000);return [-1,0,1].some(d=>{const buf=Buffer.alloc(8);buf.writeBigUInt64BE(BigInt(counter+d));const mac=createHmac('sha1',decodeBase32(secret)).update(buf).digest();const offset=mac[mac.length-1]&15;const expected=String((mac.readUInt32BE(offset)&0x7fffffff)%1000000).padStart(6,'0');return timingSafeEqual(Buffer.from(expected),Buffer.from(code));});}
export async function authRoutes(app:FastifyInstance){
 app.get('/auth/google/start',async(req,reply)=>{
 const q=z.object({consent:z.literal('yes'),platform:z.enum(['web','mobile']).default('web'),challenge:z.string().regex(/^[\w-]{43}$/).optional()}).parse(req.query);
 if(q.platform==='mobile'&&!q.challenge)throw fail(400,'PKCE obrigatório.');
 const client=oauth(),state=token(),nonce=token(),verifier=token();
 reply.setCookie('pa_oauth',JSON.stringify({state,nonce,verifier,platform:q.platform,mobileChallenge:q.challenge}),{...cookieOptions(),signed:true,maxAge:600});
 return reply.redirect(client.generateAuthUrl({scope:['openid','email','profile'],access_type:'online',state,nonce,code_challenge:challenge(verifier),code_challenge_method:'S256' as never,prompt:'select_account'}));
 });
 app.get('/auth/google/callback',async(req,reply)=>{
 const q=z.object({state:z.string(),code:z.string()}).parse(req.query);const raw=req.cookies.pa_oauth;
 reply.clearCookie('pa_oauth',cookieOptions());if(!raw)throw fail(400,'Fluxo de login expirado.');
 const signed=req.unsignCookie(raw);if(!signed.valid||!signed.value)throw fail(400,'Fluxo inválido.');
 const flow=z.object({state:z.string(),nonce:z.string(),verifier:z.string(),platform:z.enum(['web','mobile']),mobileChallenge:z.string().optional()}).parse(JSON.parse(signed.value));if(flow.state!==q.state)throw fail(400,'Estado OAuth inválido.');
 const client=oauth();const {tokens}=await client.getToken({code:q.code,codeVerifier:flow.verifier});if(!tokens.id_token)throw fail(401,'Identidade indisponível.');
 const ticket=await client.verifyIdToken({idToken:tokens.id_token,audience:process.env.GOOGLE_CLIENT_ID});const p=ticket.getPayload();
 if(!p||p.nonce!==flow.nonce||!p.sub||!p.email||!p.email_verified)throw fail(401,'Identidade não validada.');
 const user=await db.user.upsert({where:{googleSub:p.sub},create:{googleSub:p.sub,email:p.email,name:p.name??p.email.split('@')[0],avatar:p.picture},update:{email:p.email,name:p.name??p.email.split('@')[0],avatar:p.picture}});
 if(user.status!=='ACTIVE')throw fail(403,'Conta bloqueada.');
 if(flow.platform==='mobile'){const grant=token();await db.mobileGrant.create({data:{id:sha(grant),userId:user.id,challenge:flow.mobileChallenge!,expiresAt:new Date(Date.now()+120000)}});return reply.redirect((process.env.MOBILE_REDIRECT??'pamellaapp://auth')+'?code='+encodeURIComponent(grant));}
 const {access,refresh}=await issue(user.id,'web');cookies(reply,access,refresh);return reply.redirect(webOrigin());
 });
 app.post('/auth/google',async(req,reply)=>{const {code,verifier}=z.object({code:z.string().min(30),verifier:z.string().min(43).max(128)}).parse(req.body);const grant=await db.mobileGrant.findUnique({where:{id:sha(code)}});if(!grant||grant.expiresAt<new Date()||challenge(verifier)!==grant.challenge)throw fail(401,'Código inválido ou expirado.');const deleted=await db.mobileGrant.deleteMany({where:{id:grant.id}});if(!deleted.count)throw fail(401,'Código utilizado.');const user=await db.user.findUniqueOrThrow({where:{id:grant.userId}});if(user.status!=='ACTIVE')throw fail(403,'Conta bloqueada.');const {access,refresh}=await issue(user.id,'mobile');return {profile:profile(user),access,refresh};});
 app.post('/auth/refresh',async(req,reply)=>{
 const body=z.object({refresh:z.string().optional()}).default({}).parse(req.body??{});const old=body.refresh??req.cookies.pa_refresh;if(!old)throw fail(401,'Sessão expirada.');
 const s=await db.session.findUnique({where:{refreshHash:sha(old)},include:{user:true}});if(!s||s.revokedAt||s.expiresAt<new Date()||s.user.status!=='ACTIVE'||(body.refresh?s.platform!=='mobile':s.platform!=='web'))throw fail(401,'Sessão expirada.');
 const access=token(),refresh=token();const count=await db.session.updateMany({where:{id:s.id,refreshHash:sha(old),revokedAt:null},data:{accessHash:sha(access),refreshHash:sha(refresh),accessExpiresAt:new Date(Date.now()+900000),expiresAt:new Date(Date.now()+30*86400000)}});if(!count.count)throw fail(401,'Sessão já renovada.');
 if(s.platform==='web'){cookies(reply,access,refresh);return {profile:profile(s.user)};}return {profile:profile(s.user),access,refresh};
 });
 app.post('/auth/logout',async(req,reply)=>{const body=z.object({refresh:z.string().optional()}).default({}).parse(req.body??{});const r=body.refresh??req.cookies.pa_refresh;if(r)await db.session.updateMany({where:{refreshHash:sha(r)},data:{revokedAt:new Date()}});else{try{const s=await auth(req);await db.session.update({where:{id:s.id},data:{revokedAt:new Date()}});}catch{}}clear(reply);return {ok:true};});
 app.get('/me',async req=>profile((await auth(req)).user));
 app.post('/auth/mfa',async req=>{const s=await auth(req);const {code}=z.object({code:z.string()}).parse(req.body);const secrets:Record<string,string>=JSON.parse(process.env.ADMIN_TOTP_SECRETS??'{}');if(s.user.role!=='ADMIN'||!secrets[s.user.id]||!verifyTotp(secrets[s.user.id],code))throw fail(403,'Código MFA inválido ou não configurado.');await db.session.update({where:{id:s.id},data:{mfaAt:new Date()}});return {ok:true};});
 app.get('/me/export',async req=>{const s=await auth(req);return {profile:profile(s.user),attempts:await db.attemptRecord.findMany({where:{userId:s.userId}}),favorites:await db.favorite.findMany({where:{userId:s.userId}}),reports:await db.report.findMany({where:{userId:s.userId}})};});
 app.delete('/me',async(req,reply)=>{const s=await auth(req);await db.$transaction([db.mobileGrant.deleteMany({where:{userId:s.userId}}),db.user.delete({where:{id:s.userId}})]);clear(reply);return {ok:true};});
}
