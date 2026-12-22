import mysql from 'mysql2/promise';
export const pool=mysql.createPool({
 host:process.env.MYSQL_HOST,
 port:Number(process.env.MYSQL_PORT??3306),
 database:process.env.MYSQL_DATABASE,
 user:process.env.MYSQL_USER,
 password:process.env.MYSQL_PASSWORD,
 connectionLimit:5,
 allowPublicKeyRetrieval:true,
});
export async function withTransaction<T>(fn:(cx:mysql.PoolConnection)=>Promise<T>,isolation?:'SERIALIZABLE'):Promise<T>{
 const cx=await pool.getConnection();
 try{
  if(isolation)await cx.query('SET TRANSACTION ISOLATION LEVEL '+isolation);
  await cx.beginTransaction();
  const result=await fn(cx);
  await cx.commit();
  return result;
 }catch(e){
  await cx.rollback();
  throw e;
 }finally{
  cx.release();
 }
}
