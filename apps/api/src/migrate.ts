import {readFileSync} from 'node:fs';
import mysql from 'mysql2/promise';
const sql=readFileSync(new URL('../db/schema.sql',import.meta.url),'utf8');
async function main(){
 const connection=await mysql.createConnection({
  host:process.env.MYSQL_HOST,
  port:Number(process.env.MYSQL_PORT??3306),
  database:process.env.MYSQL_DATABASE,
  user:process.env.MYSQL_USER,
  password:process.env.MYSQL_PASSWORD,
  multipleStatements:true,
  allowPublicKeyRetrieval:true,
 });
 try{
  await connection.query(sql);
  await connection.query(readFileSync(new URL('../db/passkeys.sql',import.meta.url),'utf8'));
  console.log('Schema aplicado em '+process.env.MYSQL_DATABASE+'.');
 }finally{
  await connection.end();
 }
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
