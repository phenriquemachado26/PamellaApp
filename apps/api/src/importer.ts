import {importColumns,Question,type Question as Q,type Rule} from '@pamella/contracts';
import ExcelJS from 'exceljs';
import {randomUUID} from 'node:crypto';
export type Row=Record<string,unknown>;
export type Preview={row:number;externalId:string;status:'NEW'|'CHANGED'|'UNCHANGED'|'INVALID';errors:string[];warnings:string[];question?:Q};
export function parseCSV(text:string):Row[]{const rows:string[][]=[];let row:string[]=[],cell='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else if(quoted||!cell)quoted=!quoted;else throw Error('Aspas fora de uma célula');}else if(!quoted&&c===';'){row.push(cell);cell='';}else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else cell+=c;}if(quoted)throw Error('Campo CSV sem fechamento');if(cell||row.length){row.push(cell);rows.push(row);}const headers=rows.shift()?.map(x=>x.replace(/^\uFEFF/,'').trim());if(!headers||importColumns.some(h=>!headers.includes(h))||new Set(headers).size!==headers.length)throw Error('Cabeçalho inválido');return rows.filter(r=>r.some(Boolean)).map(r=>{if(r.length!==headers.length)throw Error('Número de colunas inválido');return Object.fromEntries(headers.map((h,i)=>[h,r[i]]));});}
export async function parseImport(name:string,bytes:Buffer):Promise<Row[]>{
 if(bytes.length>10*1024*1024)throw Error('Arquivo excede 10 MB.');
 let rows:Row[];
 if(name.toLowerCase().endsWith('.json')){const data=JSON.parse(bytes.toString('utf8'));if(!Array.isArray(data)||data.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw Error('JSON deve ser uma lista de objetos.');rows=data;}
 else if(name.toLowerCase().endsWith('.csv'))rows=parseCSV(bytes.toString('utf8'));
 else if(name.toLowerCase().endsWith('.xlsx')){const wb=new ExcelJS.Workbook();await wb.xlsx.load(bytes as unknown as ArrayBuffer);const sheet=wb.getWorksheet('Questões');if(!sheet)throw Error('Aba Questões ausente.');if(sheet.rowCount>10001)throw Error('Limite de 10.000 linhas.');const header=sheet.getRow(1);const headers=importColumns.map((k,i)=>{if(header.getCell(i+1).text.trim()!==k)throw Error('Cabeçalho XLSX inválido');return k;});rows=[];for(let i=2;i<=sheet.rowCount;i++){const r=sheet.getRow(i);if(!r.hasValues)continue;const values=headers.map((h,j)=>{const c=r.getCell(j+1);if(c.formula||c.isMerged||typeof c.value==='object'&&c.value!==null)throw Error('Linha '+i+', '+h+': fórmulas, objetos e células mescladas não são permitidos.');return [h,c.text];});rows.push(Object.fromEntries(values));}}
 else throw Error('Formato aceito: XLSX, CSV e JSON.');
 if(!rows.length||rows.length>10000)throw Error('Arquivo deve conter de 1 a 10.000 questões.');return rows;
}
const strip=(v:unknown)=>typeof v==='string'?v.trim():typeof v==='number'?String(v):'';
export const comparable=(q:Q)=>JSON.stringify({...q,id:'',versionId:''});
export function validateRows(rows:Row[],rules:Map<string,Rule>,existing:Map<string,Q>):Preview[]{
 const seen=new Set<string>(),statements=new Set([...existing.values()].map(q=>q.statement.toLowerCase().trim()));
 return rows.map((r,i)=>{const s=(k:string)=>strip(r[k]),externalId=s('id_externo'),contestCode=s('concurso_codigo'),subjectCode=s('disciplina_codigo'),key=contestCode+'|'+externalId,old=existing.get(key),errors:string[]=[],warnings:string[]=[];
 for(const c of importColumns)if(c!=='dificuldade'&&!s(c))errors.push(c+': obrigatório');
 if(!externalId||externalId.length>128)errors.push('id_externo: tamanho inválido');
 if(seen.has(key))errors.push('id_externo: duplicado no lote');seen.add(key);
 const rule=rules.get(contestCode);if(!rule)errors.push('concurso_codigo: inexistente');else if(!rule.subjects.some(x=>x.code===subjectCode))errors.push('disciplina_codigo: inexistente');
 if(!['SIM','NAO'].includes(s('demonstracao')))errors.push('demonstracao: SIM ou NAO');
 if(!['PUBLICADA','INATIVA'].includes(s('status')))errors.push('status inválido');
 if(importColumns.some(k=>/<\s*(script|iframe|object|embed|svg)\b|javascript:/i.test(s(k))))errors.push('Conteúdo executável não permitido.');
 const parsed=Question.safeParse({id:old?.id??randomUUID(),versionId:randomUUID(),externalId,contestCode,subjectCode,topic:s('assunto'),statement:s('enunciado'),alternatives:['a','b','c','d'].map(l=>s('alternativa_'+l)),correct:s('correta'),explanation:s('explicacao'),source:s('fonte'),difficulty:s('dificuldade')||'MEDIA',demo:s('demonstracao')==='SIM',annulled:r.anulada===true||s('correta')==='N',status:s('status'),
 support:r.apoio,illustration:r.ilustracao,original:r.original,
 exam:r.ano===undefined?undefined:{year:r.ano,board:r.banca,number:r.numero,page:r.pagina,keyPage:r.pagina_gabarito}});
 if(!parsed.success)errors.push(...parsed.error.issues.map(e=>e.path.join('.')+': '+e.message));
 if(errors.length||!parsed.success)return {row:i+2,externalId,status:'INVALID',errors,warnings};
 const q=parsed.data;const same=old&&comparable(q)===comparable(old);const normalized=q.statement.toLowerCase().trim();if(!same&&statements.has(normalized))warnings.push('Enunciado semelhante a outra questão.');statements.add(normalized);
 return {row:i+2,externalId,status:same?'UNCHANGED':old?'CHANGED':'NEW',errors,warnings,question:q};
 });
}
export function exportRow(q:Q):Row{return Object.fromEntries(importColumns.map((k,i)=>[k,[q.externalId,q.contestCode,q.subjectCode,q.topic,q.statement,...q.alternatives,q.correct,q.explanation,q.source,q.difficulty,q.status,q.demo?'SIM':'NAO'][i]]));}
export async function makeXlsx(rows:Row[],rules:Rule[]){const wb=new ExcelJS.Workbook();const instructions=wb.addWorksheet('Instruções');instructions.addRows([['PamellaApp · Modelo de questões'],['Uma linha por questão. Mantenha os cabeçalhos.'],['Não utilize fórmulas nem mescle células. Para fórmulas de Excel em alternativas, use texto.'],['Status aplicado imediatamente: PUBLICADA (visível no próximo pacote gerado) ou INATIVA (não entra em pacotes).'],['IDs são estáveis por concurso.']]);instructions.getColumn(1).width=88;const sheet=wb.addWorksheet('Questões');sheet.columns=importColumns.map(k=>({header:k,key:k,width:Math.max(k.length+3,20)}));for(const r of rows)sheet.addRow(r);sheet.getRow(1).font={bold:true,color:{argb:'FFFFFFFF'}};sheet.getRow(1).fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF14243D'}};sheet.views=[{state:'frozen',ySplit:1}];for(const [column,values] of [[10,'"A,B,C,D"'],[13,'"FACIL,MEDIA,DIFICIL"'],[14,'"PUBLICADA,INATIVA"'],[15,'"SIM,NAO"']] as [number,string][]){for(let i=2;i<=1001;i++)sheet.getCell(i,column).dataValidation={type:'list',allowBlank:column===13,formulae:[values],showErrorMessage:true};}const ref=wb.addWorksheet('Referências');ref.addRow(['concurso_codigo','disciplina_codigo','disciplina']);for(const rule of rules)for(const s of rule.subjects)ref.addRow([rule.contestCode,s.code,s.name]);return Buffer.from(await wb.xlsx.writeBuffer());}
