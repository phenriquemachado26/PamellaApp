// Script manual de minimização de dados — NÃO executado automaticamente.
// Uso: node --import tsx --env-file-if-exists=.env src/strip-finished-attempts.ts
// Esvazia questionIds/answers de AttemptRecord.snapshot já finalizados (finishedAt
// preenchido e score já calculado), retroativamente, para linhas gravadas antes desta
// mudança. Tentativas sem score (ex.: finalizadas antes do score existir) são ignoradas
// — não há como recalcular o score sem o ContentPackage original, que pode já ter sido
// substituído por um novo pacote gerado.
import {pool} from './db.ts';
import type {ResultSetHeader} from 'mysql2/promise';
async function main(){
 const [result]=await pool.query<ResultSetHeader>(
  `UPDATE AttemptRecord
   SET snapshot=JSON_SET(snapshot,'$.questionIds',JSON_ARRAY(),'$.answers',JSON_OBJECT())
   WHERE finishedAt IS NOT NULL
     AND score IS NOT NULL
     AND JSON_LENGTH(JSON_EXTRACT(snapshot,'$.questionIds'))>0`
 );
 console.log('Tentativas finalizadas com detalhe esvaziado:',result.affectedRows);
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>pool.end());
