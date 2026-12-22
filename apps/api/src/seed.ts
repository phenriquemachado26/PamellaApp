import {pool,withTransaction} from './db.ts';import {cfsRule,demoQuestions} from '@pamella/test-fixtures';import {publishPackage} from './content.ts';import {randomUUID} from 'node:crypto';import type {RowDataPacket} from 'mysql2/promise';
async function main(){
 await pool.query('INSERT INTO Contest (id,code,name,institution,board) VALUES (?,?,?,?,?) ON DUPLICATE KEY UPDATE code=code',[randomUUID(),cfsRule.contestCode,cfsRule.name,'PMESP','VUNESP']);
 const [[contest]]=await pool.query<RowDataPacket[]>('SELECT id,code FROM Contest WHERE code=?',[cfsRule.contestCode]);
 await pool.query('INSERT INTO ContestVersion (id,contestId,version,rule) VALUES (?,?,?,?) ON DUPLICATE KEY UPDATE contestId=contestId',[randomUUID(),contest.id,cfsRule.version,JSON.stringify(cfsRule)]);
 if(process.env.ENABLE_DEMO_SEED!=='true'){console.log('Concurso criado. Seed de demonstração desativado.');return;}
 if(process.env.NODE_ENV==='production')throw Error('Seed de demonstração interditado em produção');
 await withTransaction(async cx=>{
 for(const q of demoQuestions){
 await cx.query('INSERT INTO QuestionBank (id,contestId,externalId) VALUES (?,?,?) ON DUPLICATE KEY UPDATE contestId=contestId',[randomUUID(),contest.id,q.externalId]);
 const [[root]]=await cx.query<RowDataPacket[]>('SELECT id FROM QuestionBank WHERE contestId=? AND externalId=?',[contest.id,q.externalId]);
 const [[countRow]]=await cx.query<RowDataPacket[]>('SELECT COUNT(*) as c FROM QuestionVersion WHERE questionId=?',[root.id]);
 if(countRow.c>0)continue;
 const id=randomUUID();
 await cx.query('INSERT INTO QuestionVersion (id,questionId,version,subjectCode,status,createdBy,data) VALUES (?,?,1,?,?,?,?)',[id,root.id,q.subjectCode,q.status,'seed',JSON.stringify({...q,id:root.id,versionId:id})]);
 }
 const [[pkgCount]]=await cx.query<RowDataPacket[]>('SELECT COUNT(*) as c FROM ContentPackage cp JOIN ContestVersion cv ON cv.id=cp.contestVersionId WHERE cv.contestId=?',[contest.id]);
 if(!pkgCount.c)await publishPackage(cx,contest.id,'seed');
 },'SERIALIZABLE');
 console.log('Concurso e 10 questões autorais preparados.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>pool.end());
