"use client";
import {useRef,useState,type FormEvent} from 'react';
import {Button} from '@/components/ui/button';
import {passwordRules,validNewPassword} from '@/lib/password-policy';

export function PasswordChange({voluntary=false,close}:{voluntary?:boolean;close?:()=>void}){
 const [current,setCurrent]=useState(''),[next,setNext]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [showCurrent,setShowCurrent]=useState(false),[showNext,setShowNext]=useState(false);
 const saving=useRef(false);
 const rules=passwordRules(next);
 async function save(e:FormEvent<HTMLFormElement>){
  e.preventDefault();
  if(saving.current)return;
  // Read the actual inputs, including values filled by browser password managers.
  const data=new FormData(e.currentTarget);
  const currentPassword=String(data.get('currentPassword')??'');
  const newPassword=String(data.get('newPassword')??'');
  setCurrent(currentPassword);setNext(newPassword);setError('');
  if(!currentPassword){setError('Digite sua senha atual.');return;}
  if(!validNewPassword(newPassword)){setError('A nova senha precisa de pelo menos 6 letras, 1 maiúscula e 1 caractere especial.');return;}
  if(currentPassword===newPassword){setError('A nova senha deve ser diferente da senha atual.');return;}
  saving.current=true;setBusy(true);
  try{
   const response=await fetch('/api/auth/password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({currentPassword,newPassword})});
   const result=await response.json().catch(()=>null);
   if(!response.ok)throw Error(result?.error??'Não foi possível alterar sua senha. Tente novamente.');
   window.location.reload();
  }catch(cause){
   setError(cause instanceof TypeError?'Não foi possível conectar ao servidor. Confira sua conexão e tente novamente.':cause instanceof Error?cause.message:'Não foi possível alterar sua senha.');
  }finally{saving.current=false;setBusy(false);}
 }
 async function logout(){
  if(saving.current)return;
  saving.current=true;setBusy(true);setError('');
  try{
   const response=await fetch('/api/auth/logout',{method:'POST'});
   if(!response.ok)throw Error('Não foi possível sair. Tente novamente.');
   window.location.reload();
  }catch{setError('Não foi possível sair. Confira sua conexão e tente novamente.');}
  finally{saving.current=false;setBusy(false);}
 }
 return <main className="min-h-dvh bg-[#fffaF2] p-5 flex items-center justify-center"><section aria-labelledby="password-title" className="panel w-full max-w-lg p-6 sm:p-8">
  <h1 id="password-title" className="text-2xl font-semibold">{voluntary?"Alterar minha senha":"Redefinir senha"}</h1>
  <p className="mt-3 text-sm text-stone-600">{voluntary?"Informe sua senha atual e escolha a nova senha.":"Antes de acessar o painel, substitua a senha inicial por uma senha pessoal."}</p>
  <form onSubmit={save} className="mt-6 space-y-5" aria-busy={busy}>
   <div><label htmlFor="current-password" className="block">Digite a senha atual</label>
    <input id="current-password" name="currentPassword" className="mt-2 w-full rounded-lg border p-3" autoComplete="current-password" type={showCurrent?'text':'password'} value={current} onChange={e=>{setCurrent(e.target.value);setError('');}} required maxLength={256} disabled={busy} autoCapitalize="none" spellCheck={false}/>
    <button type="button" className="mt-2 text-sm text-stone-700 underline" aria-controls="current-password" aria-pressed={showCurrent} onClick={()=>setShowCurrent(v=>!v)}>{showCurrent?'Ocultar senha atual':'Mostrar senha atual'}</button>
   </div>
   <div><label htmlFor="new-password" className="block">Nova senha</label>
    <input id="new-password" name="newPassword" className="mt-2 w-full rounded-lg border p-3" autoComplete="new-password" type={showNext?'text':'password'} value={next} onChange={e=>{setNext(e.target.value);setError('');}} required maxLength={256} aria-describedby="password-rules" disabled={busy} autoCapitalize="none" spellCheck={false}/>
    <button type="button" className="mt-2 text-sm text-stone-700 underline" aria-controls="new-password" aria-pressed={showNext} onClick={()=>setShowNext(v=>!v)}>{showNext?'Ocultar nova senha':'Mostrar nova senha'}</button>
   </div>
   <ul id="password-rules" className="space-y-2 text-sm">{[[rules.letters,'Pelo menos 6 letras'],[rules.uppercase,'Pelo menos 1 letra maiúscula'],[rules.special,'Pelo menos 1 caractere especial (ex.: @, #, !)']].map(([ok,label])=><li key={String(label)} className={ok?'text-green-800':'text-stone-600'}>{ok?'✓':'·'} {label}</li>)}</ul>
   {current&&next&&current===next&&<p className="text-sm text-stone-700">Escolha uma nova senha diferente da senha atual.</p>}
   {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
   <Button type="submit" className="w-full" disabled={busy}>{busy?'Aguarde…':'Confirmar nova senha'}</Button>
   {voluntary&&<Button className="w-full" type="button" variant="outline" disabled={busy} onClick={close}>Voltar</Button>}
   <Button className="w-full" type="button" variant="ghost" disabled={busy} onClick={logout}>Sair</Button>
  </form>
 </section></main>
}
