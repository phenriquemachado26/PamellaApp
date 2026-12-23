import {Attempt,Content,Event,type Event as SyncEvent} from '@pamella/contracts';import {coverage,finishWithScore,setAnswer} from '@pamella/domain';import {pool,withTransaction} from './db.ts';import {sha} from './content.ts';import {auth,fail} from './auth.ts';import type {FastifyInstance} from 'fastify';import {z} from 'zod';import {randomUUID} from 'node:crypto';import type {RowDataPacket} from 'mysql2/promise';
export async function processEvent(userId:string,role:string,e:SyncEvent){
 return withTransaction(async cx=>{
 const hash=sha(JSON.stringify(e));
 const [prevRows]=await cx.query<RowDataPacket[]>('SELECT payloadHash FROM SyncEvent WHERE userId=? AND eventId=?',[userId,e.eventId]);
 const previous=prevRows[0];if(previous){if(previous.payloadHash!==hash)throw fail(409,'ID de evento reutilizado.');return;}
 if(e.type==='start'){
 const a=e.attempt;
 if(a.mode==='SIMULADO'&&role!=='ADMIN'&&role!=='ESTUDANTE_II')throw fail(403,'Estudantes do tipo I só têm acesso a questões aleatórias (estudo livre e demonstração).');
 const [pkgRows]=await cx.query<RowDataPacket[]>('SELECT * FROM ContentPackage WHERE id=?',[a.packageId]);const packageRow=pkgRows[0];if(!packageRow)throw Error('ContentPackage não encontrado.');
 const p=Content.parse(JSON.parse(packageRow.content));const available=new Set(p.questions.filter(q=>q.status==='PUBLICADA'&&!q.annulled).map(q=>q.versionId));if(a.questionIds.length<1||new Set(a.questionIds).size!==a.questionIds.length||a.questionIds.some(id=>!available.has(id))||Object.keys(a.answers).length||a.finishedAt!==null||a.score!==undefined)throw fail(400,'Seleção inválida.');
 if(a.startedAt>Date.now()+60000||a.startedAt<Date.now()-31*86400000)throw fail(400,'Horário da tentativa inválido.');
 if(a.mode==='SIMULADO'&&(coverage(p).some(s=>s.missing)||a.questionIds.length!==p.rule.subjects.reduce((n,s)=>n+s.count,0)||p.rule.subjects.some(s=>a.questionIds.filter(id=>p.questions.find(q=>q.versionId===id)?.subjectCode===s.code).length!==s.count)))throw fail(400,'Composição de prova inválida.');
 if(a.mode==='DEMO'&&a.questionIds.length>10)throw fail(400,'Demonstração inválida.');
 const deadlineAt=a.mode==='SIMULADO'?a.startedAt+p.rule.durationSeconds*1000:a.mode==='DEMO'?a.startedAt+2100000:null;
 await cx.query('INSERT INTO AttemptRecord (id,userId,packageId,deviceId,snapshot,updatedAt) VALUES (?,?,?,?,?,NOW(3))',[a.id,userId,p.id,a.deviceId,JSON.stringify({...a,rule:p.rule,deadlineAt})]);
 }else if(e.type==='answer'||e.type==='finish'){
 const [recRows]=await cx.query<RowDataPacket[]>('SELECT * FROM AttemptRecord WHERE id=? AND userId=?',[e.attemptId,userId]);const rec=recRows[0];if(!rec)throw fail(404,'Sessão não localizada.');
 const a=Attempt.parse(rec.snapshot);if(a.finishedAt!==null)throw fail(409,'Sessão já finalizada.');if(e.at<a.startedAt||e.at>Date.now()+60000)throw fail(400,'Data inválida.');
 const [pkgRows]=await cx.query<RowDataPacket[]>('SELECT * FROM ContentPackage WHERE id=?',[a.packageId]);const packageRow=pkgRows[0];if(!packageRow)throw Error('ContentPackage não encontrado.');
 const p=Content.parse(JSON.parse(packageRow.content));
 const next=e.type==='answer'?setAnswer(a,e.questionId,e.answer,e.at):{...finishWithScore(a,p,e.at),clockWarning:a.clockWarning||e.clockWarning};
 if(next.finishedAt!==null)await cx.query('UPDATE AttemptRecord SET snapshot=?,finishedAt=?,score=?,updatedAt=NOW(3) WHERE id=?',[JSON.stringify(next),new Date(next.finishedAt),JSON.stringify(next.score),rec.id]);
 else await cx.query('UPDATE AttemptRecord SET snapshot=?,updatedAt=NOW(3) WHERE id=?',[JSON.stringify(next),rec.id]);
 }else if(e.type==='favorite'){
 const [qbRows]=await cx.query<RowDataPacket[]>('SELECT id FROM QuestionBank WHERE id=?',[e.questionId]);if(!qbRows[0])throw fail(404,'Questão não localizada.');
 await cx.query('INSERT INTO Favorite (userId,questionId,active,version,updatedAt) VALUES (?,?,?,1,NOW(3)) ON DUPLICATE KEY UPDATE active=VALUES(active),version=version+1,updatedAt=VALUES(updatedAt)',[userId,e.questionId,e.value]);
 }else if(e.type==='report'){
 const [qvRows]=await cx.query<RowDataPacket[]>('SELECT id FROM QuestionVersion WHERE id=?',[e.questionId]);if(!qvRows[0])throw fail(404,'Questão não localizada.');
 await cx.query('INSERT INTO Report (id,userId,questionVersionId,message) VALUES (?,?,?,?)',[randomUUID(),userId,e.questionId,e.message]);
 }
 await cx.query('INSERT INTO SyncEvent (userId,eventId,payloadHash) VALUES (?,?,?)',[userId,e.eventId,hash]);
 },'SERIALIZABLE');
}
export async function syncRoutes(app:FastifyInstance){
 app.post('/sync/events',async req=>{const s=await auth(req);const events=z.array(Event).min(1).max(100).parse(req.body);const results=[];for(const e of events){try{await processEvent(s.userId,s.user.role,e);results.push({eventId:e.eventId,ok:true});}catch(err){const status=(err as {statusCode?:number}).statusCode;results.push({eventId:e.eventId,ok:false,retry:!status||status>=500,message:status?(err as Error).message:'Não foi possível processar o evento.'});break;}}return{results};});
 app.get('/sync',async req=>{const s=await auth(req);const q=z.object({cursor:z.string().optional()}).parse(req.query);const cursor=q.cursor?new Date(q.cursor):new Date(0);if(!Number.isFinite(cursor.getTime()))throw fail(400,'Cursor inválido.');const until=new Date();const [attempts]=await pool.query<RowDataPacket[]>('SELECT * FROM AttemptRecord WHERE userId=? AND updatedAt>=? AND updatedAt<=? ORDER BY updatedAt ASC LIMIT 1000',[s.userId,cursor,until]);const [idRows]=await pool.query<RowDataPacket[]>('SELECT id FROM AttemptRecord WHERE userId=?',[s.userId]);const [favRows]=await pool.query<RowDataPacket[]>('SELECT questionId FROM Favorite WHERE userId=? AND active=1',[s.userId]);return {attempts:attempts.map(a=>a.score?{...a.snapshot,score:a.score}:a.snapshot),attemptIds:idRows.map(r=>r.id),packages:[...new Set(attempts.map(a=>a.packageId))],favorites:favRows.map(f=>f.questionId),cursor:attempts.length===1000?attempts[999].updatedAt.toISOString():until.toISOString()};});
 app.get('/attempts',async req=>{const s=await auth(req);const [rows]=await pool.query<RowDataPacket[]>('SELECT snapshot,score FROM AttemptRecord WHERE userId=? ORDER BY updatedAt DESC LIMIT 100',[s.userId]);return rows.map(a=>a.score?{...a.snapshot,score:a.score}:a.snapshot);});
 app.get('/attempts/:id',async req=>{const s=await auth(req);const {id}=z.object({id:z.string()}).parse(req.params);const [rows]=await pool.query<RowDataPacket[]>('SELECT snapshot,score FROM AttemptRecord WHERE id=? AND userId=?',[id,s.userId]);const a=rows[0];if(!a)throw fail(404,'Sessão não localizada.');return {attempt:a.snapshot,score:a.score};});
}
