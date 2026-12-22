import {randomUUID,createHash} from 'node:crypto';
import {Content,Question,Rule,type Content as ContentType} from '@pamella/contracts';
import type {Prisma} from '@prisma/client';
export const sha=(value:string|Buffer)=>createHash('sha256').update(value).digest('hex');
export const asJson=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;
export async function publishPackage(tx:Prisma.TransactionClient,contestId:string,actor:string){
 const cv=await tx.contestVersion.findFirstOrThrow({where:{contestId},orderBy:{createdAt:'desc'}});
 const rule=Rule.parse(cv.rule);
 const roots=await tx.questionBank.findMany({where:{contestId},include:{versions:{orderBy:{version:'desc'},where:{status:{in:['PUBLICADA','ARQUIVADA'] }},take:1}}});
 const questions=roots.flatMap(q=>q.versions.filter(v=>v.status==='PUBLICADA').map(v=>Question.parse(v.data))).filter(q=>!q.annulled);
 const previous=await tx.contentPackage.findFirst({where:{contestVersionId:cv.id},orderBy:{version:'desc'}});
 const content:ContentType=Content.parse({id:randomUUID(),schemaVersion:1,version:(previous?.version??0)+1,rule,questions});
 const serialized=JSON.stringify(content);const checksum=sha(serialized);
 const row=await tx.contentPackage.create({data:{id:content.id,contestVersionId:cv.id,version:content.version,checksum,content:serialized}});
 await tx.auditLog.create({data:{actorId:actor,action:'PACKAGE_PUBLISH',entityId:row.id,metadata:{count:questions.length}}});return row;
}
