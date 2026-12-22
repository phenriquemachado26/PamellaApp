import {passkeyRoutes} from './passkeys.ts';
import Fastify from 'fastify';import cookie from '@fastify/cookie';import helmet from '@fastify/helmet';import rateLimit from '@fastify/rate-limit';import multipart from '@fastify/multipart';import swagger from '@fastify/swagger';import swaggerUI from '@fastify/swagger-ui';import {z,ZodError} from 'zod';import {pool} from './db.ts';import {auth,authRoutes,fail,webOrigin} from './auth.ts';import {syncRoutes} from './sync.ts';import {adminRoutes} from './admin.ts';import {Content} from '@pamella/contracts';import type {RowDataPacket} from 'mysql2/promise';
export async function createApp(){
const secret=process.env.COOKIE_SECRET;if(!secret||secret.length<32)throw Error('Configure COOKIE_SECRET com pelo menos 32 caracteres aleatórios.');
const app=Fastify({logger:{level:'info',redact:['req.headers.authorization','req.headers.cookie','res.headers.set-cookie'],serializers:{req:r=>({method:r.method,url:r.url.split('?')[0],id:r.id})}},bodyLimit:12*1024*1024});
await app.register(cookie,{secret});await app.register(helmet,{contentSecurityPolicy:false});await app.register(rateLimit,{max:120,timeWindow:'1 minute'});await app.register(multipart,{limits:{fileSize:10*1024*1024,files:1}});if(process.env.NODE_ENV!=='production')await app.register(swagger,{openapi:{info:{title:'PamellaApp API',version:'0.1.0'}}});
if(process.env.NODE_ENV!=='production')await app.register(swaggerUI,{routePrefix:'/docs'});
app.addHook('preHandler',async req=>{if(['POST','PATCH','PUT','DELETE'].includes(req.method)&&!req.headers.authorization&&!['/v1/auth/google','/v1/auth/refresh','/v1/auth/logout'].includes(req.url.split('?')[0])){if(req.headers.origin!==webOrigin())throw fail(403,'Origem inválida.');}if(['POST','PATCH','PUT','DELETE'].includes(req.method)&&req.cookies.pa_refresh&&req.headers.origin!==webOrigin())throw fail(403,'Origem inválida.');});
app.setErrorHandler((err,req,reply)=>{const status=err instanceof ZodError?400:((err as {statusCode?:number}).statusCode??500);reply.code(status).send({code:status===400?'INVALID_INPUT':status===401?'UNAUTHENTICATED':status===403?'FORBIDDEN':'ERROR',message:status>=500?'Serviço indisponível.':err instanceof ZodError?'Dados inválidos.':(err as Error).message,details:err instanceof ZodError?err.issues:undefined,requestId:req.id});});
app.get('/health',async()=>{await pool.query('SELECT 1');return {ok:true};});
await app.register(async v1=>{
 await authRoutes(v1);await passkeyRoutes(v1);await syncRoutes(v1);await adminRoutes(v1);
 v1.get('/contests',async req=>{
 await auth(req);
 const [contestRows]=await pool.query<RowDataPacket[]>('SELECT * FROM Contest WHERE status=?',['ACTIVE']);
 const [versionRows]=await pool.query<RowDataPacket[]>(`SELECT t.* FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY contestId ORDER BY createdAt DESC) rn FROM ContestVersion) t WHERE t.rn=1`);
 const latestByContest=new Map(versionRows.map(v=>[v.contestId,v]));
 return contestRows.map(c=>({...c,versions:latestByContest.has(c.id)?[latestByContest.get(c.id)]:[]}));
 });
 v1.get('/contests/:id/rules',async req=>{
 await auth(req);const {id}=z.object({id:z.string()}).parse(req.params);
 const [rows]=await pool.query<RowDataPacket[]>('SELECT rule FROM ContestVersion WHERE contestId=? ORDER BY createdAt DESC LIMIT 1',[id]);
 const row=rows[0];if(!row)throw Error('ContestVersion não encontrada.');
 return row.rule;
 });
 v1.get('/contests/:id/packages/latest',async req=>{
 await auth(req);const {id}=z.object({id:z.string()}).parse(req.params);
 const [rows]=await pool.query<RowDataPacket[]>('SELECT cp.* FROM ContentPackage cp JOIN ContestVersion cv ON cv.id=cp.contestVersionId WHERE cv.contestId=? ORDER BY cp.createdAt DESC LIMIT 1',[id]);
 const p=rows[0];if(!p)throw fail(404,'Nenhum pacote publicado.');
 const c=Content.parse(JSON.parse(p.content));
 return {id:p.id,version:p.version,schemaVersion:1,checksum:p.checksum,size:Buffer.byteLength(p.content),counts:Object.fromEntries(c.rule.subjects.map(s=>[s.code,c.questions.filter(q=>q.subjectCode===s.code).length]))};
 });
 v1.get('/packages/:id/download',async(req,reply)=>{
 await auth(req);const {id}=z.object({id:z.string()}).parse(req.params);
 const [rows]=await pool.query<RowDataPacket[]>('SELECT * FROM ContentPackage WHERE id=?',[id]);
 const p=rows[0];if(!p)throw Error('ContentPackage não encontrado.');
 return reply.type('application/json').header('X-Checksum-SHA256',p.checksum).send(p.content);
 });
},{prefix:'/v1'});
await app.ready();
return app;
}
