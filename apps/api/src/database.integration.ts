import {Letter} from '@pamella/contracts';
import test,{after} from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {pool} from './db.ts';import {processEvent} from './sync.ts';import {Content} from '@pamella/contracts';import {startAttempt} from '@pamella/domain';import type {RowDataPacket} from 'mysql2/promise';
after(async()=>{await pool.end()});
test('MySQL: a mesma tentativa/evento é persistida uma única vez',async()=>{
 const id=randomUUID();
 await pool.query('INSERT INTO User (id,googleSub,email,name) VALUES (?,?,?,?)',[id,'ci-'+id,'ci@example.invalid','CI']);
 try{
 const [[pack]]=await pool.query<RowDataPacket[]>('SELECT * FROM ContentPackage LIMIT 1');
 const p=Content.parse(JSON.parse(pack.content));
 const attempt=startAttempt(p,'LIVRE','ci-device',randomUUID(),Date.now());
 const event={eventId:randomUUID(),type:'start' as const,attempt};
 await processEvent(id,'ADMIN',event);await processEvent(id,'ADMIN',event);
 const [[countRow]]=await pool.query<RowDataPacket[]>('SELECT COUNT(*) as c FROM AttemptRecord WHERE userId=?',[id]);assert.equal(countRow.c,1);
 const [[eventCountRow]]=await pool.query<RowDataPacket[]>('SELECT COUNT(*) as c FROM SyncEvent WHERE userId=?',[id]);assert.equal(eventCountRow.c,1);
 const q=p.questions.find(q=>q.versionId===attempt.questionIds[0])!;
 await processEvent(id,'ADMIN',{type:'answer',eventId:randomUUID(),attemptId:attempt.id,questionId:q.versionId,answer:{selected:Letter.parse(q.correct),confirmed:true,review:false},at:Date.now()});
 await processEvent(id,'ADMIN',{type:'finish',eventId:randomUUID(),attemptId:attempt.id,at:Date.now(),clockWarning:false});
 const [[rec]]=await pool.query<RowDataPacket[]>('SELECT * FROM AttemptRecord WHERE id=?',[attempt.id]);
 assert.ok(rec.finishedAt);assert.equal((rec.score as {correct:number}).correct,1);
 }finally{
 await pool.query('DELETE FROM User WHERE id=?',[id]);
 }
});
test('MySQL: só ADMIN e ESTUDANTE_II podem iniciar modo SIMULADO (allow-list, nega papel desconhecido/legado por padrão)',async()=>{
 const [[pack]]=await pool.query<RowDataPacket[]>('SELECT * FROM ContentPackage LIMIT 1');
 const p=Content.parse(JSON.parse(pack.content));
 for(const role of ['ESTUDANTE_I','STUDENT','']){
 const id=randomUUID();
 await pool.query('INSERT INTO User (id,googleSub,email,name,role) VALUES (?,?,?,?,?)',[id,'ci-'+id,'ci2-'+id+'@example.invalid','CI',role]);
 try{
 const attempt={id:randomUUID(),deviceId:'ci-device',packageId:p.id,rule:p.rule,mode:'SIMULADO' as const,questionIds:[p.questions[0].versionId],answers:{},startedAt:Date.now(),deadlineAt:null,finishedAt:null,clockWarning:false};
 const event={eventId:randomUUID(),type:'start' as const,attempt};
 await assert.rejects(processEvent(id,role,event),(err:{statusCode?:number})=>err.statusCode===403);
 const [[countRow]]=await pool.query<RowDataPacket[]>('SELECT COUNT(*) as c FROM AttemptRecord WHERE userId=?',[id]);assert.equal(countRow.c,0);
 }finally{
 await pool.query('DELETE FROM User WHERE id=?',[id]);
 }
 }
});
