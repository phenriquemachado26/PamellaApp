import {randomUUID,createHash} from 'node:crypto';
import {Content,Question,Rule,type Content as ContentType} from '@pamella/contracts';
import type {RowDataPacket,PoolConnection} from 'mysql2/promise';
import {pool} from './db.ts';
export const sha=(value:string|Buffer)=>createHash('sha256').update(value).digest('hex');
export async function pendingPublish(contestId:string):Promise<boolean>{
 const [cvRows]=await pool.query<RowDataPacket[]>('SELECT * FROM ContestVersion WHERE contestId=? ORDER BY createdAt DESC LIMIT 1',[contestId]);
 const cv=cvRows[0];if(!cv)return false;
 const [qvRows]=await pool.query<RowDataPacket[]>(
  `SELECT t.* FROM (
    SELECT qv.*, ROW_NUMBER() OVER (PARTITION BY qv.questionId ORDER BY qv.version DESC) rn
    FROM QuestionVersion qv JOIN QuestionBank qb ON qb.id=qv.questionId
    WHERE qb.contestId=?
   ) t WHERE t.rn=1 AND t.status='PUBLICADA'`,[contestId]);
 const current=new Set(qvRows.map(v=>Question.parse(v.data)).filter(q=>!q.annulled).map(q=>q.versionId));
 const [prevRows]=await pool.query<RowDataPacket[]>('SELECT content FROM ContentPackage WHERE contestVersionId=? ORDER BY version DESC LIMIT 1',[cv.id]);
 const previous=prevRows[0];
 const published=previous?new Set(Content.parse(JSON.parse(previous.content)).questions.map(q=>q.versionId)):new Set<string>();
 if(current.size!==published.size)return true;
 for(const id of current)if(!published.has(id))return true;
 return false;
}
export async function publishPackage(cx:PoolConnection,contestId:string,actor:string){
 const [cvRows]=await cx.query<RowDataPacket[]>('SELECT * FROM ContestVersion WHERE contestId=? ORDER BY createdAt DESC LIMIT 1',[contestId]);
 const cv=cvRows[0];if(!cv)throw Error('ContestVersion não encontrada.');
 const rule=Rule.parse(cv.rule);
 const [qvRows]=await cx.query<RowDataPacket[]>(
  `SELECT t.* FROM (
    SELECT qv.*, ROW_NUMBER() OVER (PARTITION BY qv.questionId ORDER BY qv.version DESC) rn
    FROM QuestionVersion qv JOIN QuestionBank qb ON qb.id=qv.questionId
    WHERE qb.contestId=?
   ) t WHERE t.rn=1 AND t.status='PUBLICADA'`,[contestId]);
 const questions=qvRows.map(v=>Question.parse(v.data)).filter(q=>!q.annulled);
 const [prevRows]=await cx.query<RowDataPacket[]>('SELECT * FROM ContentPackage WHERE contestVersionId=? ORDER BY version DESC LIMIT 1',[cv.id]);
 const previous=prevRows[0];
 const content:ContentType=Content.parse({id:randomUUID(),schemaVersion:1,version:(previous?.version??0)+1,rule,questions});
 const serialized=JSON.stringify(content);const checksum=sha(serialized);
 await cx.query('INSERT INTO ContentPackage (id,contestVersionId,version,checksum,content) VALUES (?,?,?,?,?)',[content.id,cv.id,content.version,checksum,serialized]);
 await cx.query('INSERT INTO AuditLog (id,actorId,action,entityId,metadata) VALUES (?,?,?,?,?)',[randomUUID(),actor,'PACKAGE_PUBLISH',content.id,JSON.stringify({count:questions.length})]);
 return {id:content.id,contestVersionId:cv.id,version:content.version,checksum,content:serialized};
}
