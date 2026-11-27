"use client";
import {useState,type FormEvent} from 'react';
import {Button} from '@/components/ui/button';
import {passwordRules,validNewPassword} from '@/lib/password-policy';
export function PasswordChange({voluntary=false,close}:{voluntary?:boolean;close?:()=>void}){
 const [current,setCurrent]=useState(''),[next,setNext]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const rules=passwordRules(next);
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setError('');try{
 const r=await fetch('/api/auth/password',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({currentPassword:current,newPassword:next})}),d=await r.json();if(!r.ok)throw Error(d.error);window.location.reload();
 }catch(e){setError(e instanceof Error?e.message:'Não foi possível alterar sua senha.');setBusy(false)}}
 return <main className="min-h-dvh bg-[#fffaF2] p-5 flex items-center justify-center"><section aria-labelledby="password-title" className="panel w-full max-w-lg p-6 sm:p-8"><h1 id="password-title" className="text-2xl font-semibold">{voluntary?"Alterar minha senha":"Redefinir senha"}</h1><p className="mt-3 text-sm text-stone-600">{voluntary?"Informe sua senha atual e escolha a nova senha.":"Antes de acessar o painel, substitua a senha inicial por uma senha pessoal."}</p><form onSubmit={save} className="mt-6 space-y-5">
 <label className="block">Digite a senha atual<input className="mt-2 w-full rounded-lg border p-3" autoComplete="current-password" type="password" value={current} onChange={e=>setCurrent(e.target.value)} required maxLength={256}/></label>
 <label className="block">Nova senha<input className="mt-2 w-full rounded-lg border p-3" autoComplete="new-password" type="password" value={next} onChange={e=>setNext(e.target.value)} required maxLength={256} aria-describedby="password-rules"/></label>
 <ul id="password-rules" className="space-y-2 text-sm">{[[rules.letters,'Pelo menos 6 letras'],[rules.uppercase,'Pelo menos 1 letra maiúscula'],[rules.special,'Pelo menos 1 caractere especial (ex.: @, #, !)']].map(([ok,label])=><li key={String(label)} className={ok?'text-green-800':'text-stone-600'}>{ok?'✓':'·'} {label}</li>)}</ul>
 {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
 <Button className="w-full" disabled={busy||!current||!validNewPassword(next)||current===next}>{busy?'Salvando…':'Confirmar nova senha'}</Button>
 {voluntary&&<Button className="w-full" type="button" variant="outline" disabled={busy} onClick={close}>Voltar</Button>}
 <Button className="w-full" type="button" variant="ghost" disabled={busy} onClick={async()=>{await fetch('/api/auth/logout',{method:'POST'});window.location.reload()}}>Sair</Button>
 </form></section></main>
}
