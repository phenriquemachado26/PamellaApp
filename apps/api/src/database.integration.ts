import test from 'node:test';import assert from 'node:assert/strict';import {randomUUID} from 'node:crypto';import {pool} from './db.ts';import {processEvent} from './sync.ts';import {Content} from '@pamella/contracts';import {startAttempt} from '@pamella/domain';import type {RowDataPacket} from 'mysql2/promise';
test('MySQL: a mesma tentativa/evento é persistida uma única vez',async()=>{
 const id=randomUUID();
 await pool.query('INSERT INTO User (id,googleSub,email,name) VALUES (?,?,?,?)',[id,'ci-'+id,'ci@example.invalid','CI']);
 try{
 const [[pack]]=await pool.query<RowDataPacket[]>('SELECT * FROM ContentPackage LIMIT 1');
 const p=Content.parse(JSON.parse(pack.content));
 const attempt=startAttempt(p,'LIVRE','ci-device',randomUUID(),Date.now());
 const event={eventId:randomUUID(),type:'start' as const,attempt};
 await processEvent(id,event);await processEvent(id,event);
 const [[countRow]]=await pool.query<RowDataPacket[]>('SELECT COUNT(*) as c FROM AttemptRecord WHERE userId=?',[id]);assert.equal(countRow.c,1);
 const [[eventCountRow]]=await pool.query<RowDataPacket[]>('SELECT COUNT(*) as c FROM SyncEvent WHERE userId=?',[id]);assert.equal(eventCountRow.c,1);
 const q=p.questions.find(q=>q.versionId===attempt.questionIds[0])!;
 await processEvent(id,{type:'answer',eventId:randomUUID(),attemptId:attempt.id,questionId:q.versionId,answer:{selected:q.correct,confirmed:true,review:false},at:Date.now()});
 await processEvent(id,{type:'finish',eventId:randomUUID(),attemptId:attempt.id,at:Date.now(),clockWarning:false});
 const [[rec]]=await pool.query<RowDataPacket[]>('SELECT * FROM AttemptRecord WHERE id=?',[attempt.id]);
 assert.ok(rec.finishedAt);assert.equal((rec.score as {correct:number}).correct,1);
 }finally{
 await pool.query('DELETE FROM User WHERE id=?',[id]);
 await pool.end();
 }
});
