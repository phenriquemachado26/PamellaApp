import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import type {RowDataPacket,PoolConnection} from 'mysql2/promise';
import {Question,Rule} from '@pamella/contracts';
import {pool,withTransaction} from './db.ts';
import {publishPackage} from './content.ts';
import {validateRows,type Preview,type Row} from './importer.ts';

interface QuestionBankRow extends RowDataPacket{id:string;contestId:string;externalId:string}
interface QuestionVersionRow extends RowDataPacket{id:string;questionId:string;version:number;subjectCode:string;status:string;data:unknown}

async function catalog(){
 const [contestRows]=await pool.query<RowDataPacket[]>('SELECT * FROM Contest');
 const [versionRows]=await pool.query<RowDataPacket[]>(`SELECT t.* FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY contestId ORDER BY createdAt DESC) rn FROM ContestVersion) t WHERE t.rn=1`);
 const latestVersionByContest=new Map(versionRows.map(v=>[v.contestId,v]));
 const rules=new Map(contestRows.flatMap(c=>{const v=latestVersionByContest.get(c.id);return v?[[c.code,Rule.parse(v.rule)] as const]:[];}));
 const contestByCode=new Map(contestRows.map(c=>[c.code,c]));
 const [rootRows]=await pool.query<QuestionBankRow[]>('SELECT * FROM QuestionBank');
 const [qvRows]=await pool.query<QuestionVersionRow[]>(`SELECT t.* FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY questionId ORDER BY version DESC) rn FROM QuestionVersion) t WHERE t.rn=1`);
 const latestVersionByQuestion=new Map(qvRows.map(v=>[v.questionId,v]));
 const existing=new Map(rootRows.flatMap(r=>{const v=latestVersionByQuestion.get(r.id);if(!v)return [];const q=Question.parse(v.data);return [[q.contestCode+'|'+q.externalId,q] as const];}));
 return {rules,existing,contestByCode};
}
async function upsertQuestionBank(cx:PoolConnection,contestId:string,externalId:string){
 await cx.query('INSERT INTO QuestionBank (id,contestId,externalId) VALUES (?,?,?) ON DUPLICATE KEY UPDATE contestId=contestId',[randomUUID(),contestId,externalId]);
 const [[root]]=await cx.query<RowDataPacket[]>('SELECT id FROM QuestionBank WHERE contestId=? AND externalId=?',[contestId,externalId]);
 return root as {id:string};
}
async function main(){
 const [,,filePath,actorId]=process.argv;
 if(!filePath||!actorId)throw Error('Uso: node --import tsx --env-file-if-exists=.env src/import-commit.ts <arquivo.json> <actorUserId>');
 const rows:Row[]=JSON.parse(readFileSync(filePath,'utf8'));
 const {rules,existing,contestByCode}=await catalog();
 const preview=validateRows(rows,rules,existing);
 const summary=Object.fromEntries(['NEW','CHANGED','UNCHANGED','INVALID'].map(k=>[k,preview.filter(p=>p.status===k).length]));
 console.log('Resumo:',JSON.stringify(summary));
 if(summary.INVALID)throw Error(summary.INVALID+' linha(s) inválida(s); corrija antes de aplicar.');
 const toApply=(preview as Preview[]).filter(p=>p.status==='NEW'||p.status==='CHANGED');
 if(!toApply.length){console.log('Nada novo para aplicar.');return;}
 const contestCodes=new Set(toApply.map(p=>p.question!.contestCode));
 await withTransaction(async cx=>{
 const questionIds:string[]=[];
 for(const p of toApply){
  const q=p.question!;const c=contestByCode.get(q.contestCode);if(!c)throw Error('Concurso não encontrado: '+q.contestCode);
  const root=await upsertQuestionBank(cx,c.id,q.externalId);
  const [[last]]=await cx.query<RowDataPacket[]>('SELECT version FROM QuestionVersion WHERE questionId=? ORDER BY version DESC LIMIT 1',[root.id]);
  const draftId=randomUUID();
  await cx.query('INSERT INTO QuestionVersion (id,questionId,version,subjectCode,status,data,createdBy) VALUES (?,?,?,?,?,?,?)',[draftId,root.id,(last?.version??0)+1,q.subjectCode,'RASCUNHO',JSON.stringify({...q,id:root.id,versionId:draftId}),actorId]);
  const reviewedId=randomUUID();const reviewed=Question.parse({...q,id:root.id,versionId:reviewedId,status:'REVISADA'});
  await cx.query('INSERT INTO QuestionVersion (id,questionId,version,subjectCode,status,data,createdBy) VALUES (?,?,?,?,?,?,?)',[reviewedId,root.id,(last?.version??0)+2,q.subjectCode,'REVISADA',JSON.stringify(reviewed),actorId]);
  const publishedId=randomUUID();const published=Question.parse({...q,id:root.id,versionId:publishedId,status:'PUBLICADA'});
  await cx.query('INSERT INTO QuestionVersion (id,questionId,version,subjectCode,status,data,createdBy) VALUES (?,?,?,?,?,?,?)',[publishedId,root.id,(last?.version??0)+3,q.subjectCode,'PUBLICADA',JSON.stringify(published),actorId]);
  questionIds.push(root.id);
 }
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),actorId,'IMPORT_COMMIT_CLI',randomUUID(),JSON.stringify({file:filePath,summary})]);
 for(const code of contestCodes){
  const c=contestByCode.get(code)!;
  const pkg=await publishPackage(cx,c.id,actorId);
  console.log('Pacote publicado para '+code+': versão '+pkg.version+', '+questionIds.length+' questões no lote.');
 }
 },'SERIALIZABLE');
 console.log('Importação aplicada e publicada com sucesso.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>pool.end());
