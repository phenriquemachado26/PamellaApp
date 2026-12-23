import test from 'node:test';import assert from 'node:assert/strict';import {cfsRule,demoQuestions} from '@pamella/test-fixtures';import {exportRow,validateRows,makeXlsx,parseImport} from './importer.ts';
const rules=new Map([[cfsRule.contestCode,cfsRule]]);
test('importação válida e idempotência',()=>{const q=demoQuestions[0];const row=exportRow(q);assert.equal(validateRows([row],rules,new Map())[0].status,'NEW');assert.equal(validateRows([row],rules,new Map([[q.contestCode+'|'+q.externalId,q]]))[0].status,'UNCHANGED');assert.equal(validateRows([row,row],rules,new Map())[1].status,'INVALID');});
test('rejeita gabarito e referência inválidos',()=>{const r=validateRows([{...exportRow(demoQuestions[0]),correta:'E',disciplina_codigo:'XX'}],rules,new Map())[0];assert.equal(r.status,'INVALID');assert.ok(r.errors.length>=2);});
test('XLSX ida e volta, fórmula em alternativa como texto',async()=>{const b=await makeXlsx([exportRow(demoQuestions[7])],[cfsRule]);const rows=await parseImport('modelo.xlsx',b);assert.equal(rows[0].alternativa_c,'=SOMA(A1:A5)');});

test('gabarito N fica restrito ao acervo inativo e mantém os dados da prova',()=>{
 const row={...exportRow(demoQuestions[0]),correta:'N',status:'INATIVA',ano:2016,banca:'VUNESP',numero:24,pagina:123,pagina_gabarito:134,apoio:'Texto de apoio'};
 const q=validateRows([row],rules,new Map())[0].question!;
 assert.equal(q.annulled,true);
 assert.equal(q.exam?.number,24);
 assert.equal(q.support,row.apoio);
 assert.equal(validateRows([{...row,status:'PUBLICADA'}],rules,new Map())[0].status,'INVALID');
 assert.equal(validateRows([{...row,original:{png:'https://example.org',width:1,height:1}}],rules,new Map())[0].status,'INVALID');
});
