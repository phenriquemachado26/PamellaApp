// Script manual de normalização de dados — NÃO executado automaticamente.
// Uso: node --import tsx --env-file-if-exists=.env src/migrate-question-status.ts
// Converte QuestionVersion.status do modelo antigo de 4 estados (RASCUNHO/REVISADA/
// PUBLICADA/ARQUIVADA) para o modelo novo de 2 estados (PUBLICADA/INATIVA), aplicado
// em TODAS as versões (históricas incluídas — só a versão mais recente de cada questão
// é lida pelo app, mas normalizar todas evita inconsistência caso o histórico seja
// consultado diretamente). PUBLICADA permanece PUBLICADA; as demais viram INATIVA.
import {pool} from './db.ts';
import type {ResultSetHeader} from 'mysql2/promise';
async function main(){
 const [result]=await pool.query<ResultSetHeader>(
  "UPDATE QuestionVersion SET status='INATIVA' WHERE status IN ('RASCUNHO','REVISADA','ARQUIVADA')"
 );
 console.log('Versões normalizadas para INATIVA:',result.affectedRows);
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>pool.end());
