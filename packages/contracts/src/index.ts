import { z } from 'zod';
export const letters = ['A','B','C','D'] as const;
export const Letter = z.enum(letters);
export type Letter = z.infer<typeof Letter>;
export const SubjectRule = z.object({ code:z.string(), name:z.string(), count:z.number().int().positive(), weight:z.number().int().positive(), minCents:z.number().int().nonnegative(), pointsCents:z.number().int().positive() });
export type SubjectRule = z.infer<typeof SubjectRule>;
export const Rule = z.object({ contestCode:z.string(), name:z.string(), version:z.string(), source:z.string(), durationSeconds:z.number().int().positive(), subjects:z.array(SubjectRule).nonempty(), eliminateBelowMinimum:z.boolean() }).superRefine((r,c)=>{
  if (new Set(r.subjects.map(s=>s.code)).size !== r.subjects.length) c.addIssue({code:'custom',message:'Matérias duplicadas'});
  if (r.subjects.some(s=>s.minCents>s.count*s.pointsCents)) c.addIssue({code:'custom',message:'Nota mínima inválida'});
});
export type Rule = z.infer<typeof Rule>;
const ExamImage=z.object({
 png:z.string().min(32).max(350000).regex(/^iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/),
 width:z.number().int().positive().max(4096),height:z.number().int().positive().max(4096)
});
export const Question = z.object({id:z.string().min(1),versionId:z.string().min(1),externalId:z.string().min(1),contestCode:z.string(),subjectCode:z.string(),topic:z.string(),statement:z.string().trim().min(1).max(10000),alternatives:z.tuple([z.string().trim().min(1).max(4000),z.string().trim().min(1).max(4000),z.string().trim().min(1).max(4000),z.string().trim().min(1).max(4000)]),correct:z.union([Letter,z.literal('N')]),
 support:z.string().max(15000).optional(),illustration:ExamImage.optional(),original:ExamImage.optional(),
 exam:z.object({year:z.number().int(),board:z.string().max(80),number:z.number().int().positive(),page:z.number().int().positive(),keyPage:z.number().int().positive()}).optional(),
 explanation:z.string().trim().min(1).max(10000),source:z.string().trim().min(1).max(3000),difficulty:z.enum(['FACIL','MEDIA','DIFICIL']),demo:z.boolean(),annulled:z.boolean().default(false),status:z.enum(['PUBLICADA','INATIVA']).default('PUBLICADA')}).superRefine((q,c)=>{
  if(q.correct==='N'&&(!q.annulled||q.status!=='INATIVA'))c.addIssue({code:'custom',path:['correct'],message:'Gabarito N exige questão anulada e inativa.'});
  if(new Set(q.alternatives.map(x=>x.normalize('NFKC').trim().toLowerCase())).size!==4)c.addIssue({code:'custom',path:['alternatives'],message:'As quatro alternativas devem ser distintas'});
});
export type Question = z.infer<typeof Question>;
export const Content = z.object({id:z.string(),schemaVersion:z.literal(1),version:z.number().int().positive(),rule:Rule,questions:z.array(Question)});
export type Content = z.infer<typeof Content>;
export const Mode=z.enum(['LIVRE','DEMO','SIMULADO']);
export type Mode=z.infer<typeof Mode>;
export const Answer=z.object({selected:Letter.nullable(),confirmed:z.boolean(),review:z.boolean()});
export type Answer=z.infer<typeof Answer>;
export const GradeResult=z.object({subjects:z.array(SubjectRule.extend({correct:z.number().int().nonnegative(),scoreCents:z.number().int().nonnegative()})),rawCents:z.number().int(),finalCents:z.number().int(),qualified:z.boolean()});
export type GradeResult=z.infer<typeof GradeResult>;
export const Score=z.object({correct:z.number().int().nonnegative(),wrong:z.number().int().nonnegative(),blank:z.number().int().nonnegative(),answered:z.number().int().nonnegative(),percent:z.number().int().nullable(),points:z.number().int().nonnegative(),grade:GradeResult.nullable(),trainingCents:z.number().int(),elapsedSeconds:z.number().int().nonnegative(),subjects:z.array(z.object({name:z.string(),code:z.string(),correct:z.number().int().nonnegative(),wrong:z.number().int().nonnegative(),blank:z.number().int().nonnegative()}))});
export type Score=z.infer<typeof Score>;
export const Attempt=z.object({id:z.string().uuid(),deviceId:z.string().min(1),packageId:z.string(),rule:Rule,mode:Mode,questionIds:z.array(z.string()),answers:z.record(z.string(),Answer),startedAt:z.number().int().nonnegative(),deadlineAt:z.number().int().nonnegative().nullable(),finishedAt:z.number().int().nonnegative().nullable(),clockWarning:z.boolean().default(false),score:Score.optional()});
export type Attempt=z.infer<typeof Attempt>;
export const Event=z.discriminatedUnion('type',[
 z.object({eventId:z.string().uuid(),type:z.literal('start'),attempt:Attempt}),
 z.object({eventId:z.string().uuid(),type:z.literal('answer'),attemptId:z.string().uuid(),questionId:z.string(),answer:Answer,at:z.number().int().nonnegative()}),
 z.object({eventId:z.string().uuid(),type:z.literal('finish'),attemptId:z.string().uuid(),at:z.number().int().nonnegative(),clockWarning:z.boolean().default(false)}),
 z.object({eventId:z.string().uuid(),type:z.literal('favorite'),questionId:z.string(),value:z.boolean()}),
 z.object({eventId:z.string().uuid(),type:z.literal('report'),questionId:z.string(),message:z.string().trim().min(3).max(2000)})
]);
export type Event=z.infer<typeof Event>;
export type Profile={id:string;name:string;email:string;role:'ADMIN'|'ESTUDANTE_I'|'ESTUDANTE_II';avatar?:string|null};
export const importColumns=['id_externo','concurso_codigo','disciplina_codigo','assunto','enunciado','alternativa_a','alternativa_b','alternativa_c','alternativa_d','correta','explicacao','fonte','dificuldade','status','demonstracao'] as const;
export type ImportColumn=typeof importColumns[number];
