import type {FastifyInstance} from 'fastify';import {z} from 'zod';import {Question,Rule,type Question as Q} from '@pamella/contracts';import {demoQuestions} from '@pamella/test-fixtures';import {randomUUID} from 'node:crypto';import {pool,withTransaction} from './db.ts';import {auth,fail} from './auth.ts';import {publishPackage,pendingPublish,sha} from './content.ts';import {parseImport,validateRows,makeXlsx,exportRow,type Preview} from './importer.ts';import type {RowDataPacket,ResultSetHeader,PoolConnection} from 'mysql2/promise';
interface ContestRow extends RowDataPacket{id:string;code:string;name:string;institution:string;board:string;status:string}
interface ContestVersionRow extends RowDataPacket{id:string;contestId:string;version:string;rule:unknown;createdAt:Date}
interface QuestionBankRow extends RowDataPacket{id:string;contestId:string;externalId:string}
interface QuestionVersionRow extends RowDataPacket{id:string;questionId:string;version:number;subjectCode:string;status:string;data:unknown;createdBy:string;createdAt:Date}
async function catalog(){
 const [contestRows]=await pool.query<ContestRow[]>('SELECT * FROM Contest');
 const [versionRows]=await pool.query<ContestVersionRow[]>(`SELECT t.* FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY contestId ORDER BY createdAt DESC) rn FROM ContestVersion) t WHERE t.rn=1`);
 const latestVersionByContest=new Map<string,ContestVersionRow>(versionRows.map(v=>[v.contestId,v]));
 const contests=contestRows.map(c=>{const v=latestVersionByContest.get(c.id);return {...c,versions:v?[v]:[]};});
 const rules=new Map(contests.flatMap(c=>c.versions.map(v=>[c.code,Rule.parse(v.rule)] as const)));
 const [rootRows]=await pool.query<QuestionBankRow[]>('SELECT * FROM QuestionBank');
 const [qvRows]=await pool.query<QuestionVersionRow[]>(`SELECT t.* FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY questionId ORDER BY version DESC) rn FROM QuestionVersion) t WHERE t.rn=1`);
 const latestVersionByQuestion=new Map<string,QuestionVersionRow>(qvRows.map(v=>[v.questionId,v]));
 const roots=rootRows.map(r=>{const v=latestVersionByQuestion.get(r.id);return {...r,versions:v?[v]:[]};});
 const existing=new Map(roots.flatMap(r=>r.versions.map(v=>{const q=Question.parse(v.data);return [q.contestCode+'|'+q.externalId,q] as const})));
 return {contests,rules,existing};
}
async function upsertQuestionBank(cx:PoolConnection,contestId:string,externalId:string){
 await cx.query('INSERT INTO QuestionBank (id,contestId,externalId) VALUES (?,?,?) ON DUPLICATE KEY UPDATE contestId=contestId',[randomUUID(),contestId,externalId]);
 const [[root]]=await cx.query<RowDataPacket[]>('SELECT id FROM QuestionBank WHERE contestId=? AND externalId=?',[contestId,externalId]);
 return root as {id:string};
}
export async function adminRoutes(app:FastifyInstance){
 app.get('/admin/dashboard',async req=>{await auth(req,true);const {rules,existing}=await catalog();const [[userCountRow]]=await pool.query<RowDataPacket[]>('SELECT COUNT(*) as c FROM User WHERE status=?',['ACTIVE']);const [imports]=await pool.query<RowDataPacket[]>('SELECT id,summary,status,createdAt FROM ImportBatch ORDER BY createdAt DESC LIMIT 10');return {users:userCountRow.c,questions:[...existing.values()],rules:[...rules.values()],imports};});
 app.get('/admin/contests',async req=>{await auth(req,true);const {contests}=await catalog();return Promise.all(contests.map(async c=>({...c,pendingPublish:await pendingPublish(c.id)})));});
 app.post('/admin/contests',async req=>{
 const s=await auth(req,true);const v=z.object({institution:z.string().min(1),board:z.string().min(1),rule:Rule}).parse(req.body);
 return withTransaction(async cx=>{
 await cx.query('INSERT INTO Contest (id,code,name,institution,board) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE name=VALUES(name),institution=VALUES(institution),board=VALUES(board)',[randomUUID(),v.rule.contestCode,v.rule.name,v.institution,v.board]);
 const [[c]]=await cx.query<RowDataPacket[]>('SELECT id,code FROM Contest WHERE code=?',[v.rule.contestCode]);
 const versionId=randomUUID();
 await cx.query('INSERT INTO ContestVersion (id,contestId,version,rule) VALUES (?,?,?,?)',[versionId,c.id,v.rule.version,JSON.stringify(v.rule)]);
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),s.userId,'CONTEST_VERSION',versionId,JSON.stringify({contestCode:c.code})]);
 const [[version]]=await cx.query<RowDataPacket[]>('SELECT * FROM ContestVersion WHERE id=?',[versionId]);
 return version;
 });
 });
 app.get('/admin/questions',async req=>{await auth(req,true);const q=z.object({search:z.string().default(''),status:z.string().optional(),page:z.coerce.number().int().min(1).default(1)}).parse(req.query);const all=[...(await catalog()).existing.values()].filter(x=>(!q.status||x.status===q.status)&&(x.statement+' '+x.externalId+' '+x.topic).toLowerCase().includes(q.search.toLowerCase()));return {total:all.length,items:all.slice((q.page-1)*50,q.page*50)};});
 app.post('/admin/questions',async req=>{
 const s=await auth(req,true);const q=Question.parse(req.body as object);
 const [[c]]=await pool.query<RowDataPacket[]>('SELECT id,code FROM Contest WHERE code=?',[q.contestCode]);if(!c)throw Error('Concurso não encontrado.');
 const rule=(await catalog()).rules.get(c.code);if(!rule?.subjects.some(x=>x.code===q.subjectCode))throw fail(400,'Matéria inválida.');
 return withTransaction(async cx=>{
 const root=await upsertQuestionBank(cx,c.id,q.externalId);
 const [[last]]=await cx.query<RowDataPacket[]>('SELECT version FROM QuestionVersion WHERE questionId=? ORDER BY version DESC LIMIT 1',[root.id]);
 const id=randomUUID();
 await cx.query('INSERT INTO QuestionVersion (id,questionId,version,subjectCode,status,data,createdBy) VALUES (?,?,?,?,?,?,?)',[id,root.id,(last?.version??0)+1,q.subjectCode,q.status,JSON.stringify({...q,id:root.id,versionId:id}),s.userId]);
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),s.userId,'QUESTION_SAVE',id,JSON.stringify({externalId:q.externalId,status:q.status})]);
 return {id};
 });
 });
 app.post('/admin/questions/:id/status',async req=>{
 const s=await auth(req,true);const {id}=z.object({id:z.string()}).parse(req.params);
 const {status}=z.object({status:z.enum(['PUBLICADA','INATIVA'])}).parse(req.body);
 return withTransaction(async cx=>{
 const [[v]]=await cx.query<RowDataPacket[]>('SELECT * FROM QuestionVersion WHERE questionId=? ORDER BY version DESC LIMIT 1',[id]);if(!v)throw Error('QuestionVersion não encontrada.');
 if(status==='PUBLICADA'&&v.data.correct==='N')throw fail(400,'Questão anulada sem gabarito válido.');
 const newId=randomUUID(),q=Question.parse({...v.data,versionId:newId,status});
 await cx.query('INSERT INTO QuestionVersion (id,questionId,version,subjectCode,status,data,createdBy) VALUES (?,?,?,?,?,?,?)',[newId,id,v.version+1,v.subjectCode,status,JSON.stringify(q),s.userId]);
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),s.userId,'QUESTION_'+status,newId,JSON.stringify({questionId:id})]);
 return q;
 });
 });
 app.post('/admin/questions/bulk-status',async req=>{
 const s=await auth(req,true);
 const {ids,status}=z.object({ids:z.array(z.string()).min(1).max(1000),status:z.enum(['PUBLICADA','INATIVA'])}).parse(req.body);
 return withTransaction(async cx=>{
 let updated=0;
 for(const id of ids){
 const [[v]]=await cx.query<RowDataPacket[]>('SELECT * FROM QuestionVersion WHERE questionId=? ORDER BY version DESC LIMIT 1',[id]);if(!v)continue;
 if(status==='PUBLICADA'&&v.data.correct==='N')continue;
 const newId=randomUUID(),q=Question.parse({...v.data,versionId:newId,status});
 await cx.query('INSERT INTO QuestionVersion (id,questionId,version,subjectCode,status,data,createdBy) VALUES (?,?,?,?,?,?,?)',[newId,id,v.version+1,v.subjectCode,status,JSON.stringify(q),s.userId]);
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),s.userId,'QUESTION_'+status,newId,JSON.stringify({questionId:id})]);
 updated++;
 }
 return {updated};
 });
 });
 app.post('/admin/questions/bulk-delete',async req=>{
 const s=await auth(req,true);
 const {ids}=z.object({ids:z.array(z.string()).min(1).max(1000)}).parse(req.body);
 return withTransaction(async cx=>{
 let deleted=0;
 for(const id of ids){
 const [[root]]=await cx.query<RowDataPacket[]>('SELECT id,externalId FROM QuestionBank WHERE id=?',[id]);if(!root)continue;
 const [versions]=await cx.query<ResultSetHeader>('DELETE FROM QuestionVersion WHERE questionId=?',[id]);
 await cx.query('DELETE FROM QuestionBank WHERE id=?',[id]);
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),s.userId,'QUESTION_DELETE',id,JSON.stringify({externalId:root.externalId,versionsDeleted:versions.affectedRows})]);
 deleted++;
 }
 return {deleted};
 });
 });
 app.delete('/admin/questions/:id',async req=>{
 const s=await auth(req,true);const {id}=z.object({id:z.string()}).parse(req.params);
 return withTransaction(async cx=>{
 const [[root]]=await cx.query<RowDataPacket[]>('SELECT id,externalId FROM QuestionBank WHERE id=?',[id]);if(!root)throw fail(404,'Questão não encontrada.');
 const [versions]=await cx.query<ResultSetHeader>('DELETE FROM QuestionVersion WHERE questionId=?',[id]);
 await cx.query('DELETE FROM QuestionBank WHERE id=?',[id]);
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),s.userId,'QUESTION_DELETE',id,JSON.stringify({externalId:root.externalId,versionsDeleted:versions.affectedRows})]);
 return {ok:true};
 });
 });
 app.get('/admin/imports/template',async(req,reply)=>{await auth(req,true);const {rules}=await catalog();const b=await makeXlsx(demoQuestions.slice(0,1).map(exportRow),[...rules.values()]);return reply.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').header('Content-Disposition','attachment; filename="modelo-pamellaapp.xlsx"').send(b);});
 app.get('/admin/questions/export',async(req,reply)=>{await auth(req,true);const {existing,rules}=await catalog();return reply.type('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet').header('Content-Disposition','attachment; filename="questoes-pamellaapp.xlsx"').send(await makeXlsx([...existing.values()].map(exportRow),[...rules.values()]));});
 app.post('/admin/imports',async req=>{
 const s=await auth(req,true),file=await req.file();if(!file)throw fail(400,'Arquivo obrigatório.');
 const bytes=await file.toBuffer();let rows;try{rows=await parseImport(file.filename,bytes);}catch(e){throw fail(400,(e as Error).message);}
 const {rules,existing}=await catalog();const preview=validateRows(rows,rules,existing);
 const summary=Object.fromEntries(['NEW','CHANGED','UNCHANGED','INVALID'].map(k=>[k,preview.filter(p=>p.status===k).length]));
 const id=randomUUID();
 await pool.query('INSERT INTO ImportBatch (id,userId,fileHash,status,staging,summary) VALUES (?,?,?,?,?,?)',[id,s.userId,sha(bytes),summary.INVALID?'INVALID':'STAGED',JSON.stringify({rows,preview}),JSON.stringify(summary)]);
 return {id,summary,preview};
 });
 app.get('/admin/imports/:id',async req=>{const s=await auth(req,true);const {id}=z.object({id:z.string()}).parse(req.params);const [[batch]]=await pool.query<RowDataPacket[]>('SELECT * FROM ImportBatch WHERE id=? AND userId=?',[id,s.userId]);if(!batch)throw Error('ImportBatch não encontrado.');return batch;});
 app.post('/admin/imports/:id/commit',async req=>{
 const s=await auth(req,true);const {id}=z.object({id:z.string()}).parse(req.params);z.object({confirm:z.literal(true)}).parse(req.body);
 const [[batch]]=await pool.query<RowDataPacket[]>('SELECT * FROM ImportBatch WHERE id=? AND userId=?',[id,s.userId]);if(!batch)throw Error('ImportBatch não encontrado.');
 if(batch.status!=='STAGED')throw fail(409,'Lote não está apto.');
 const {rules,existing}=await catalog();const {rows}=batch.staging as {rows:Record<string,unknown>[];preview:unknown};
 const preview=validateRows(rows,rules,existing);if(preview.some(p=>p.status==='INVALID'))throw fail(409,'Dados alterados desde análise; reimporte.');
 return withTransaction(async cx=>{
 const [updateResult]=await cx.query<ResultSetHeader>('UPDATE ImportBatch SET status=? WHERE id=? AND status=?',['COMMITTED',id,'STAGED']);if(!updateResult.affectedRows)throw fail(409,'Lote já processado.');
 for(const r of preview as Preview[]){
 if(r.status==='UNCHANGED'||!r.question)continue;const q=r.question;
 const [[c]]=await cx.query<RowDataPacket[]>('SELECT id FROM Contest WHERE code=?',[q.contestCode]);if(!c)throw Error('Concurso não encontrado.');
 const root=await upsertQuestionBank(cx,c.id,q.externalId);
 const [[last]]=await cx.query<RowDataPacket[]>('SELECT version FROM QuestionVersion WHERE questionId=? ORDER BY version DESC LIMIT 1',[root.id]);
 const qid=randomUUID();
 await cx.query('INSERT INTO QuestionVersion (id,questionId,version,subjectCode,status,data,createdBy) VALUES (?,?,?,?,?,?,?)',[qid,root.id,(last?.version??0)+1,q.subjectCode,q.status,JSON.stringify({...q,id:root.id,versionId:qid}),s.userId]);
 }
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),s.userId,'IMPORT_COMMIT',id,JSON.stringify(batch.summary)]);
 return {ok:true};
 },'SERIALIZABLE');
 });
 app.post('/admin/packages/publish',async req=>{const s=await auth(req,true);const {contestId}=z.object({contestId:z.string()}).parse(req.body);return withTransaction(cx=>publishPackage(cx,contestId,s.userId),'SERIALIZABLE');});
 app.get('/admin/audit',async req=>{await auth(req,true);const [rows]=await pool.query<RowDataPacket[]>('SELECT * FROM AuditLog ORDER BY createdAt DESC LIMIT 100');return rows;});
 app.get('/admin/users',async req=>{await auth(req,true);const [rows]=await pool.query<RowDataPacket[]>('SELECT id,name,email,status,role FROM User LIMIT 100');return rows;});
 app.patch('/admin/users/:id',async req=>{
 const s=await auth(req,true);const {id}=z.object({id:z.string()}).parse(req.params);
 const body=z.object({status:z.enum(['ACTIVE','BLOCKED']).optional(),role:z.enum(['ADMIN','ESTUDANTE_I','ESTUDANTE_II']).optional()}).refine(b=>b.status||b.role,'Informe status ou role.').parse(req.body);
 if(id===s.userId)throw fail(400,'Não é possível alterar a própria conta.');
 return withTransaction(async cx=>{
 if(body.status)await cx.query('UPDATE User SET status=? WHERE id=?',[body.status,id]);
 if(body.role)await cx.query('UPDATE User SET role=? WHERE id=?',[body.role,id]);
 if(body.status==='BLOCKED'||body.role)await cx.query('UPDATE Session SET revokedAt=NOW(3) WHERE userId=?',[id]);
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),s.userId,'USER_UPDATE',id,JSON.stringify(body)]);
 return {ok:true};
 });
 });
 app.get('/admin/users/:id/attempts',async req=>{
 await auth(req,true);const {id}=z.object({id:z.string()}).parse(req.params);
 const [rows]=await pool.query<RowDataPacket[]>('SELECT id,snapshot,score,finishedAt,updatedAt FROM AttemptRecord WHERE userId=? ORDER BY updatedAt DESC LIMIT 200',[id]);
 return rows.map(r=>({id:r.id,mode:r.snapshot?.mode??null,startedAt:r.snapshot?.startedAt??null,finishedAt:r.finishedAt,updatedAt:r.updatedAt,percent:r.score?.percent??null}));
 });
 app.delete('/admin/users/:id/attempts/:attemptId',async req=>{
 const s=await auth(req,true);const {id,attemptId}=z.object({id:z.string(),attemptId:z.string()}).parse(req.params);
 return withTransaction(async cx=>{
 const [result]=await cx.query<ResultSetHeader>('DELETE FROM AttemptRecord WHERE id=? AND userId=?',[attemptId,id]);
 if(result.affectedRows===0)throw fail(404,'Tentativa não encontrada.');
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),s.userId,'ATTEMPT_DELETE',attemptId,JSON.stringify({userId:id})]);
 return {ok:true};
 });
 });
 app.delete('/admin/users/:id/attempts',async req=>{
 const s=await auth(req,true);const {id}=z.object({id:z.string()}).parse(req.params);
 return withTransaction(async cx=>{
 const [result]=await cx.query<ResultSetHeader>('DELETE FROM AttemptRecord WHERE userId=?',[id]);
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),s.userId,'ATTEMPT_DELETE_ALL',id,JSON.stringify({count:result.affectedRows})]);
 return {ok:true,count:result.affectedRows};
 });
 });
}
