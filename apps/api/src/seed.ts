import {db} from './db.ts';import {cfsRule,demoQuestions} from '@pamella/test-fixtures';import {asJson,publishPackage} from './content.ts';import {randomUUID} from 'node:crypto';
async function main(){
 const contest=await db.contest.upsert({where:{code:cfsRule.contestCode},create:{code:cfsRule.contestCode,name:cfsRule.name,institution:'PMESP',board:'VUNESP'},update:{}});
 await db.contestVersion.upsert({where:{contestId_version:{contestId:contest.id,version:cfsRule.version}},create:{contestId:contest.id,version:cfsRule.version,rule:asJson(cfsRule)},update:{}});
 if(process.env.ENABLE_DEMO_SEED!=='true'){console.log('Concurso criado. Seed de demonstração desativado.');return;}
 if(process.env.NODE_ENV==='production')throw Error('Seed de demonstração interditado em produção');
 await db.$transaction(async tx=>{
 for(const q of demoQuestions){
 const root=await tx.questionBank.upsert({where:{contestId_externalId:{contestId:contest.id,externalId:q.externalId}},create:{contestId:contest.id,externalId:q.externalId},update:{}});
 if(await tx.questionVersion.count({where:{questionId:root.id}}))continue;
 const id=randomUUID();await tx.questionVersion.create({data:{id,questionId:root.id,version:1,subjectCode:q.subjectCode,status:q.status,createdBy:'seed',data:asJson({...q,id:root.id,versionId:id})}});
 }
 const count=await tx.contentPackage.count({where:{contestVersion:{contestId:contest.id}}});if(!count)await publishPackage(tx,contest.id,'seed');
 });
 console.log('Concurso e 10 questões autorais preparados.');
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>db.$disconnect());
