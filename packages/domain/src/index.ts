import type {Answer,Attempt,Content,Event,Mode,Question,Rule} from '@pamella/contracts';
export function shuffle<T>(list:readonly T[], random=Math.random):T[]{const a=[...list];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
export function coverage(content:Content){return content.rule.subjects.map(s=>{const available=new Set(content.questions.filter(q=>q.subjectCode===s.code&&q.status==='PUBLICADA'&&!q.annulled).map(q=>q.id)).size;return {...s,available,missing:Math.max(0,s.count-available)};});}
export function selectQuestions(content:Content,mode:Mode,subjects:string[]=[],filter?:(q:Question)=>boolean,random=Math.random){
 const pool=content.questions.filter(q=>q.status==='PUBLICADA'&&!q.annulled&&(mode==='DEMO'?q.demo:true));
 const distinct=[...new Map(pool.map(q=>[q.id,q])).values()];
 if(mode==='SIMULADO'){if(coverage(content).some(s=>s.missing))throw Error('Banco insuficiente para o simulado completo.');return content.rule.subjects.flatMap(s=>shuffle(distinct.filter(q=>q.subjectCode===s.code),random).slice(0,s.count));}
 const selected=shuffle(distinct.filter(q=>(!subjects.length||subjects.includes(q.subjectCode))&&(!filter||filter(q))),random);
 if(!selected.length)throw Error('Nenhuma questão disponível com esses filtros.');
 return mode==='DEMO'?selected.slice(0,10):selected;
}
export function gradeCounts(rule:Rule,counts:Record<string,number>){const subjects=rule.subjects.map(s=>{const correct=counts[s.code]??0;if(!Number.isInteger(correct)||correct<0||correct>s.count)throw Error('Contagem inválida');return {...s,correct,scoreCents:correct*s.pointsCents};});const rawCents=Math.round(subjects.reduce((sum,s)=>sum+s.scoreCents*s.weight,0)/subjects.reduce((sum,s)=>sum+s.weight,0));const qualified=!rule.eliminateBelowMinimum||subjects.every(s=>s.scoreCents>=s.minCents);return {subjects,rawCents,finalCents:qualified?rawCents:0,qualified};}
export const formatScore=(cents:number)=> (cents/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
export const blankAnswer:Answer={selected:null,confirmed:false,review:false};
export function startAttempt(content:Content,mode:Mode,deviceId:string,id:string,now:number,subjects:string[]=[],filter?:(q:Question)=>boolean):Attempt {
 const questions=selectQuestions(content,mode,subjects,filter);
 return {id,deviceId,packageId:content.id,rule:content.rule,mode,questionIds:questions.map(q=>q.versionId),answers:{},startedAt:now,deadlineAt:mode==='SIMULADO'?now+content.rule.durationSeconds*1000:mode==='DEMO'?now+35*60*1000:null,finishedAt:null,clockWarning:false};
}
export function checkDeadline(a:Attempt,now:number):Attempt{if(a.finishedAt!==null)return a;if(a.deadlineAt!==null&&now>=a.deadlineAt)return {...a,finishedAt:a.deadlineAt};if(now<a.startedAt)return {...a,clockWarning:true};return a;}
export function setAnswer(a:Attempt,qid:string,answer:Answer,now:number):Attempt {a=checkDeadline(a,now);if(a.finishedAt!==null)throw Error('Sessão finalizada.');if(!a.questionIds.includes(qid))throw Error('Questão não pertence à sessão.');const old=a.answers[qid];if(a.mode==='LIVRE'&&old?.confirmed&&(answer.selected!==old.selected||!answer.confirmed))throw Error('Resposta já confirmada.');if(answer.confirmed&&!answer.selected)throw Error('Selecione uma alternativa.');return {...a,answers:{...a.answers,[qid]:answer}};}
export function finish(a:Attempt,now:number){a=checkDeadline(a,now);return a.finishedAt!==null?a:{...a,finishedAt:Math.max(a.startedAt,now)};}
export function result(a:Attempt,content:Content){if(a.packageId!==content.id)throw Error('Pacote original indisponível');const map=new Map(content.questions.map(q=>[q.versionId,q]));const rows=a.questionIds.map(id=>{const q=map.get(id);if(!q)throw Error('Versão original indisponível');const ans=a.answers[id]??blankAnswer;const selected=a.mode==='LIVRE'&&!ans.confirmed?null:ans.selected;const correct=q.annulled||selected===q.correct;return {q,selected,state:correct?'correct':selected?'wrong':'blank'};});const correct=rows.filter(r=>r.state==='correct').length,wrong=rows.filter(r=>r.state==='wrong').length,blank=rows.length-correct-wrong;const counts=Object.fromEntries(a.rule.subjects.map(s=>[s.code,rows.filter(r=>r.q.subjectCode===s.code&&r.state==='correct').length]));const grade=a.mode==='SIMULADO'?gradeCounts(a.rule,counts):null;return{rows,correct,wrong,blank,answered:correct+wrong,percent:correct+wrong?Math.round(100*correct/(correct+wrong)):null,points:correct,grade,trainingCents:Math.round(1000*correct/rows.length),elapsedSeconds:Math.max(0,Math.floor(((a.finishedAt??a.startedAt)-a.startedAt)/1000)),subjects:a.rule.subjects.map(s=>({name:s.name,code:s.code,correct:counts[s.code],wrong:rows.filter(r=>r.q.subjectCode===s.code&&r.state==='wrong').length,blank:rows.filter(r=>r.q.subjectCode===s.code&&r.state==='blank').length}))};}
export type StudyState={packages:Content[],attempts:Attempt[],activeId:string|null,favorites:string[],outbox:Event[],lastSync:number|null,lastClock:number};
export function newState():StudyState{return {packages:[],attempts:[],activeId:null,favorites:[],outbox:[],lastSync:null,lastClock:0};}
export function appendEvent(s:StudyState,e:Event):StudyState{
 let next={...s,outbox:[...s.outbox,e],lastClock: Math.max(s.lastClock,e.type==="start"?e.attempt.startedAt:e.type==="answer"||e.type==="finish"?e.at:0)};
 if(e.type==='start'){if(s.attempts.some(a=>a.id===e.attempt.id))return s;return {...next,activeId:e.attempt.id,attempts:[e.attempt,...s.attempts]};}
 if(e.type==='favorite')return {...next,favorites:e.value?[...new Set([...s.favorites,e.questionId])]:s.favorites.filter(v=>v!==e.questionId)};
 if(e.type==='report')return next;
 const a=s.attempts.find(a=>a.id===e.attemptId);if(!a)throw Error('Sessão não encontrada.');
 const updated=e.type==='answer'?setAnswer(a,e.questionId,e.answer,e.at):{...finish(a,e.at),clockWarning:a.clockWarning||e.clockWarning};
 return {...next,attempts:s.attempts.map(x=>x.id===a.id?updated:x),activeId:e.type==='finish'&&s.activeId===a.id?null:s.activeId};
}
export function progress(s:StudyState){let correct=0,answered=0;const bySubject=new Map<string,{correct:number;total:number;name:string}>();for(const a of s.attempts){if(a.mode!=="LIVRE"&&a.finishedAt===null)continue;const p=s.packages.find(p=>p.id===a.packageId);if(!p)continue;const r=result(a,p);correct+=r.correct;answered+=r.answered;for(const x of r.subjects){const b=bySubject.get(x.code)??{correct:0,total:0,name:x.name};b.correct+=x.correct;b.total+=x.correct+x.wrong;bySubject.set(x.code,b);}}return {correct,answered,percent:answered?Math.round(correct*100/answered):null,subjects:[...bySubject.values()]};}
