'use client';
import {useEffect,useState} from 'react';
import {Fingerprint} from 'lucide-react';
import {startAuthentication,startRegistration,browserSupportsWebAuthn} from '@simplewebauthn/browser';
import type {Profile} from '@pamella/contracts';
import {json} from '../lib/storage';

export function Passkeys({online,onLogin}:{online:boolean;onLogin?:(p:Profile)=>Promise<void>}){
  const [supported,setSupported]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[active,setActive]=useState(false);
  useEffect(()=>setSupported(browserSupportsWebAuthn()),[]);
  useEffect(()=>{if(!onLogin&&online)json<{active:boolean}>('/passkeys').then(r=>setActive(r.active)).catch(()=>{})},[onLogin,online]);
  async function run(remove=false){
    setBusy(true);setMessage('');
    try{
      const post=<T,>(path:string,body:unknown={})=>json<T>('/passkeys/'+path,{method:'POST',body:JSON.stringify(body)});
      if(remove){
        if(!window.confirm('Remover todas as chaves desta conta? O próximo login exigirá o Google.'))return;
        await json('/passkeys',{method:'DELETE'});
        setActive(false);
        setMessage('Chaves removidas da conta. Você também pode apagá-las nas configurações do dispositivo.');
      }else if(onLogin){
        const response=await startAuthentication({optionsJSON:await post('login/options')});
        await onLogin(await post<Profile>('login/verify',response));
      }else{
        const response=await startRegistration({optionsJSON:await post('register/options')});
        await post('register/verify',response);
        setActive(true);
        setMessage('Chave ativada. No próximo login, escolha “Entrar com biometria”.');
      }
    }catch(e){
      const name=(e as Error).name;
      setMessage(name==='NotAllowedError'?'Verificação cancelada ou chave indisponível. Tente novamente ou use o Google.':
        name==='InvalidStateError'?'Este dispositivo já tem uma chave cadastrada.':
        'Não foi possível validar a chave. Confira a conexão e o bloqueio de tela do dispositivo.');
    }finally{setBusy(false)}
  }
  if(!supported&&onLogin)return null;
  return <div className="stack">
    {!onLogin&&<h3>Biometria e chaves de acesso</h3>}
    {supported?<button className="button outline" disabled={!online||busy} onClick={()=>run()} style={!onLogin&&active?{color:'#22c55e'}:undefined}>
      <Fingerprint size={20}/>{onLogin?'Entrar com biometria':active?'Biometria ativa':'Ativar biometria neste dispositivo'}
    </button>:<p>Este navegador não oferece chaves de acesso.</p>}
    {!onLogin&&<button className="button outline" disabled={!online||busy} onClick={()=>run(true)}>Remover todas as chaves da conta</button>}
    <small className="muted">{onLogin?'Primeiro acesso? Entre com Google e ative a chave em Meu perfil. ':''}Use digital, rosto ou PIN do dispositivo com conexão à internet.</small>
    {message&&<p role="status">{message}</p>}
  </div>;
}
