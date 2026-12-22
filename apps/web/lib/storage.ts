import {openDB} from 'idb';import type {StudyState} from '@pamella/domain';import type {Profile,Content} from '@pamella/contracts';import {Content as ContentSchema} from '@pamella/contracts';
export type LocalAccount={profile:Profile;validatedAt:number;locked:boolean};
const database=()=>openDB('pamellaapp-v1',1,{upgrade(db){db.createObjectStore('accounts');db.createObjectStore('studies');db.createObjectStore('settings');}});
export async function getAccount():Promise<LocalAccount|undefined>{return (await database()).get('accounts','current');}
export async function saveAccount(a:LocalAccount){await (await database()).put('accounts',a,'current');}
export async function getStudy(id:string):Promise<StudyState|undefined>{return (await database()).get('studies',id);}
export async function saveStudy(id:string,s:StudyState){await (await database()).put('studies',s,id);}
export async function removeStudy(id:string){await (await database()).delete('studies',id);}
export async function setting<T>(key:string):Promise<T|undefined>{return (await database()).get('settings',key);}
export async function saveSetting(key:string,value:unknown){await (await database()).put('settings',value,key);}
let refresh:Promise<boolean>|null=null;
export async function api(path:string,init:RequestInit={},retry=true):Promise<Response>{
 const headers=new Headers(init.headers);if(init.body&&!(init.body instanceof FormData)&&!headers.has('Content-Type'))headers.set('Content-Type','application/json');
 const res=await fetch('/api/v1'+path,{...init,headers,credentials:'same-origin',cache:'no-store'});
 if(res.status===401&&retry){refresh??=fetch('/api/v1/auth/refresh',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:'{}'}).then(r=>r.ok).finally(()=>{refresh=null});if(await refresh)return api(path,init,false);}
 return res;
}
export async function json<T>(path:string,init?:RequestInit):Promise<T>{const r=await api(path,init);if(!r.ok){let msg='Não foi possível concluir a solicitação.';try{msg=(await r.json()).message??msg}catch{}throw Object.assign(Error(msg),{status:r.status});}return r.json();}
export async function downloadPackage(id:string,expected?:string):Promise<Content>{const res=await api('/packages/'+id+'/download');if(!res.ok)throw Error('Não foi possível baixar o pacote.');const raw=await res.text(),checksum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))),b=>b.toString(16).padStart(2,'0')).join('');if(checksum!==(expected??res.headers.get('X-Checksum-SHA256')))throw Error('Integridade do pacote inválida.');return ContentSchema.parse(JSON.parse(raw));}
