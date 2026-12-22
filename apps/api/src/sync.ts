import {Attempt,Content,Event,type Event as SyncEvent} from '@pamella/contracts';import {coverage,finish,result,setAnswer} from '@pamella/domain';import {db} from './db.ts';import {asJson,sha} from './content.ts';import {auth,fail} from './auth.ts';import type {FastifyInstance} from 'fastify';import {z} from 'zod';
export async function processEvent(userId:string,e:SyncEvent){
 return db.$transaction(async tx=>{
 const hash=sha(JSON.stringify(e));const previous=await tx.syncEvent.findUnique({where:{userId_eventId:{userId,eventId:e.eventId}}});if(previous){if(previous.payloadHash!==hash)throw fail(409,'ID de evento reutilizado.');return;}
 if(e.type==='start'){
 const a=e.attempt;const packageRow=await tx.contentPackage.findUniqueOrThrow({where:{id:a.packageId}});const p=Content.parse(JSON.parse(packageRow.content));const available=new Set(p.questions.filter(q=>q.status==='PUBLICADA'&&!q.annulled).map(q=>q.versionId));if(new Set(a.questionIds).size!==a.questionIds.length||a.questionIds.some(id=>!available.has(id))||Object.keys(a.answers).length||a.finishedAt!==null)throw fail(400,'Seleção inválida.');
 if(a.startedAt>Date.now()+60000||a.startedAt<Date.now()-31*86400000)throw fail(400,'Horário da tentativa inválido.');
 if(a.mode==='SIMULADO'&&(coverage(p).some(s=>s.missing)||a.questionIds.length!==p.rule.subjects.reduce((n,s)=>n+s.count,0)||p.rule.subjects.some(s=>a.questionIds.filter(id=>p.questions.find(q=>q.versionId===id)?.subjectCode===s.code).length!==s.count)))throw fail(400,'Composição de prova inválida.');
 if(a.mode==='DEMO'&&(a.questionIds.length>10||a.questionIds.some(id=>!p.questions.find(q=>q.versionId===id)?.demo)))throw fail(400,'Demonstração inválida.');
 const deadlineAt=a.mode==='SIMULADO'?a.startedAt+p.rule.durationSeconds*1000:a.mode==='DEMO'?a.startedAt+2100000:null;
 await tx.attemptRecord.create({data:{id:a.id,userId,packageId:p.id,deviceId:a.deviceId,snapshot:asJson({...a,rule:p.rule,deadlineAt})}});
 }else if(e.type==='answer'||e.type==='finish'){
 const rec=await tx.attemptRecord.findFirst({where:{id:e.attemptId,userId}});if(!rec)throw fail(404,'Sessão não localizada.');
 const a=Attempt.parse(rec.snapshot);if(a.finishedAt!==null)throw fail(409,'Sessão já finalizada.');if(e.at<a.startedAt||e.at>Date.now()+60000)throw fail(400,'Data inválida.');
 const p=Content.parse(JSON.parse((await tx.contentPackage.findUniqueOrThrow({where:{id:a.packageId}})).content));
 const next=e.type==='answer'?setAnswer(a,e.questionId,e.answer,e.at):{...finish(a,e.at),clockWarning:a.clockWarning||e.clockWarning};
 await tx.attemptRecord.update({where:{id:rec.id},data:{snapshot:asJson(next),...(next.finishedAt!==null?{finishedAt:new Date(next.finishedAt),score:asJson(result(next,p))}:{})}});
 }else if(e.type==='favorite'){
 if(!await tx.questionBank.findUnique({where:{id:e.questionId}}))throw fail(404,'Questão não localizada.');
 await tx.favorite.upsert({where:{userId_questionId:{userId,questionId:e.questionId}},create:{userId,questionId:e.questionId,active:e.value},update:{active:e.value,version:{increment:1}}});
 }else if(e.type==='report'){
 if(!await tx.questionVersion.findUnique({where:{id:e.questionId}}))throw fail(404,'Questão não localizada.');await tx.report.create({data:{userId,questionVersionId:e.questionId,message:e.message}});
 }
 await tx.syncEvent.create({data:{userId,eventId:e.eventId,payloadHash:hash}});
 },{isolationLevel:'Serializable'});
}
export async function syncRoutes(app:FastifyInstance){
 app.post('/sync/events',async req=>{const s=await auth(req);const events=z.array(Event).min(1).max(100).parse(req.body);const results=[];for(const e of events){try{await processEvent(s.userId,e);results.push({eventId:e.eventId,ok:true});}catch(err){const status=(err as {statusCode?:number}).statusCode;results.push({eventId:e.eventId,ok:false,retry:!status||status>=500,message:status?(err as Error).message:'Não foi possível processar o evento.'});break;}}return{results};});
 app.get('/sync',async req=>{const s=await auth(req);const q=z.object({cursor:z.string().optional()}).parse(req.query);const cursor=q.cursor?new Date(q.cursor):new Date(0);if(!Number.isFinite(cursor.getTime()))throw fail(400,'Cursor inválido.');const until=new Date();const attempts=await db.attemptRecord.findMany({where:{userId:s.userId,updatedAt:{gte:cursor,lte:until}},orderBy:{updatedAt:'asc'},take:1000});return {attempts:attempts.map(a=>a.snapshot),packages:[...new Set(attempts.map(a=>a.packageId))],favorites:(await db.favorite.findMany({where:{userId:s.userId,active:true}})).map(f=>f.questionId),cursor:attempts.length===1000?attempts[999].updatedAt.toISOString():until.toISOString()};});
 app.get('/attempts',async req=>{const s=await auth(req);return (await db.attemptRecord.findMany({where:{userId:s.userId},orderBy:{updatedAt:'desc'},take:100})).map(a=>a.snapshot);});
 app.get('/attempts/:id',async req=>{const s=await auth(req);const {id}=z.object({id:z.string()}).parse(req.params);const a=await db.attemptRecord.findFirst({where:{id,userId:s.userId}});if(!a)throw fail(404,'Sessão não localizada.');return {attempt:a.snapshot,score:a.score};});
}
