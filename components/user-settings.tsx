"use client";
import {useEffect,useState,type FormEvent} from 'react';
import {SettingsForm} from "@/components/system-settings";
import {userInput,identityConflict} from "@/lib/user-input";
import {MoreVertical,Users,Settings2,ShieldCheck} from 'lucide-react';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogCancel,AlertDialogAction} from '@/components/ui/alert-dialog';
import {Button} from '@/components/ui/button';
import {DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuItem} from '@/components/ui/dropdown-menu';
import {useAccess} from './access';
import {catalog,DELETE_CONTRACT_PERMISSION} from '@/lib/permissions';
type Account={id:string;username:string;displayName:string;role:string;permissions:string[];cpf?:string;birthDate?:string;contact?:string};
type Profile={name:string;description?:string;permissions:string[]};
const names:Record<string,string>={dashboard:'Visão geral',alertas:'Central de alertas',contratos:'Contratos e clientes',coletas:'Coletas',pesagens:'Pesagens',leiras:'Leiras',auditoria:'Auditoria',configuracoes:'Configurações'};
function Groups({selected,disabled,toggle}:{selected:string[];disabled:(key:string)=>boolean;toggle:(key:string,on:boolean)=>void}){
 return <div className="grid gap-4 sm:grid-cols-2">{Object.entries(catalog).map(([mod,actions])=><fieldset className="rounded-xl border p-4" key={mod}><legend className="px-2 font-semibold">{names[mod]}</legend>{Object.entries(actions).map(([id,label])=>[mod+'.'+id,label]).concat(mod==='contratos'?[[DELETE_CONTRACT_PERMISSION,'Excluir contrato permanentemente']]:[]).map(([key,label])=><label key={key} className="flex items-center gap-2 py-1.5 text-sm"><input className="size-4 accent-orange-600" type="checkbox" checked={selected.includes(key)} disabled={disabled(key)} onChange={e=>toggle(key,e.target.checked)}/>{label}</label>)}</fieldset>)}</div>;
}
export function UserSettings({actorRole,config,onChange}:{actorRole:string;config:()=>void;onChange:()=>Promise<void>}){
 const can=useAccess(),[page,setPage]=useState('inicio'),[accounts,setAccounts]=useState<Account[]>([]),[profiles,setProfiles]=useState<Profile[]>([]),[id,setId]=useState(''),[profileName,setProfileName]=useState(''),[grants,setGrants]=useState<string[]>([]),[busy,setBusy]=useState(false),[loading,setLoading]=useState(false),[msg,setMsg]=useState(''),[failed,setFailed]=useState(false);
 const [reset,setReset]=useState(false),[deleting,setDeleting]=useState<string|null>(null);
 const account=accounts.find(u=>u.id===id),support=actorRole==='Suporte';
 async function load(){const r=await fetch('/api/users',{cache:'no-store'}),d=await r.json();if(!r.ok)throw Error(d.error);setAccounts(d.users);setProfiles(d.profiles)}
 useEffect(()=>{if(!can('configuracoes.usuarios'))return;setLoading(true);load().catch(e=>{setMsg(e.message);setFailed(true)}).finally(()=>setLoading(false))},[]);
 function go(next:string){setMsg('');setFailed(false);setReset(false);setPage(next)}
 async function submit(method:string,data:object,after?:()=>void){setBusy(true);setMsg('');setFailed(false);try{const r=await fetch('/api/users',{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}),d=await r.json();if(!r.ok)throw Error(d.error);if(d.reauthenticate){window.location.reload();return}await load();await onChange();after?.();setMsg('Alteração salva e registrada na Auditoria.')}catch(e){setFailed(true);setMsg(e instanceof Error?e.message:'Falha ao salvar.')}finally{setBusy(false)}}
 function save(e:FormEvent<HTMLFormElement>){
 e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));
 if(page==='novo'||page==='editar'){
 const result=userInput.safeParse({...d,resetPassword:d.resetPassword==='on'});
 const error=result.success?identityConflict(accounts,result.data.username,result.data.displayName,page==='editar'?id:undefined):result.error.issues[0].message;
 if(error){setFailed(true);setMsg(error);return}
 }
 if(page==='editar')void submit('PUT',{...d,resetPassword:d.resetPassword==='on',userId:id},()=>go('usuarios'));
 else if(page==='vincular')void submit('PUT',{kind:'link',userId:id,role:profileName},()=>go('usuarios'));
 else if(page==='editarPerfil')void submit('PUT',{...d,kind:'editProfile',profile:profileName},()=>go('perfis'));
 else if(page==='perfil')void submit('POST',{...d,kind:'profile',permissions:grants},()=>go('perfis'));
 else if(page==='permissoes')void submit('PATCH',{profile:profileName,permissions:grants},()=>go('perfis'));
 else void submit('POST',d,()=>go('usuarios'));
 }
 if(['contractor','environmental','alerts','reasons'].includes(page))return <SettingsForm group={page as 'contractor'|'environmental'|'alerts'|'reasons'} close={()=>go('inicio')}/>;
 const field='mt-2 block w-full rounded-lg border border-[#e6d6c3] bg-[#fffcf7] p-3 text-base';
 const controls=<div className="settings-actions"><Button disabled={busy} variant="outline" onClick={()=>go(['usuarios','perfis'].includes(page)?'inicio':page==='perfil'||page==='permissoes'||page==='editarPerfil'?'perfis':'usuarios')}>Voltar</Button><div className="flex flex-wrap gap-2">{page==='usuarios'&&<>{can('configuracoes.criar_usuario')&&<Button onClick={()=>go('novo')}>Novo usuário</Button>}</>}{page==='perfis'&&can('configuracoes.criar_perfil')&&<Button onClick={()=>{setGrants([]);go('perfil')}}>Novo perfil</Button>}</div></div>;
 return <>
 {page==='inicio'?<nav aria-label="Opções de configurações" className="settings-list">
 {can('configuracoes.usuarios')&&<button onClick={()=>go('usuarios')}><Users/><span>Usuários</span></button>}
 {can('configuracoes.usuarios')&&<button onClick={()=>go('perfis')}><ShieldCheck/><span>Perfis e permissões</span></button>}
 {can('configuracoes.contratada')&&<button onClick={()=>go('contractor')}><Settings2/><span>Dados da Contratada e Padrões de Contrato</span></button>}
 {can('configuracoes.ambientais')&&<button onClick={()=>go('environmental')}><Settings2/><span>Parâmetros Ambientais</span></button>}
 {can('configuracoes.alertas')&&<button onClick={()=>go('alerts')}><Settings2/><span>Gatilhos de Alertas e Prazos</span></button>}
 {can('configuracoes.motivos')&&<button onClick={()=>go('reasons')}><Settings2/><span>Motivos Padronizados de Não Coleta</span></button>}
 {can('leiras.regra')&&<button onClick={config}><Settings2/><span>Parâmetros gerais · Temperatura</span></button>}
 </nav>:!can('configuracoes.usuarios')?<p>Acesso restrito.</p>:<>{controls}
 {page==='usuarios'?<section className="panel overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Usuários cadastrados</caption><thead><tr className="border-b text-stone-500"><th className="p-5">Usuário</th><th className="p-5">Perfil</th><th className="p-5 text-right">Ações</th></tr></thead><tbody>{accounts.map(a=><tr key={a.id} className="border-b last:border-0"><td className="p-5"><strong>{a.displayName}</strong><p className="mt-1 text-stone-500">{a.username}</p></td><td className="p-5">{a.role}</td><td className="p-5 text-right"><DropdownMenu modal={false}><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label={'Ações de '+a.displayName}><MoreVertical/></Button></DropdownMenuTrigger><DropdownMenuContent align="end">
 {can('configuracoes.editar_usuario')&&<DropdownMenuItem disabled={a.role==='Suporte'&&!support} onSelect={()=>{setId(a.id);go('editar')}}>Editar usuário</DropdownMenuItem>}
 {can('configuracoes.vincular_perfil')&&<DropdownMenuItem disabled={a.role==='Suporte'} onSelect={()=>{setId(a.id);setProfileName(a.role);go('vincular')}}>Vincular perfil</DropdownMenuItem>}
 </DropdownMenuContent></DropdownMenu></td></tr>)}</tbody></table>{loading&&<p className="p-5" role="status">Carregando usuários…</p>}{!loading&&!accounts.length&&<p className="p-5">Nenhum usuário encontrado.</p>}</section>
 :page==='perfis'?<section className="panel overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Perfis cadastrados</caption><thead><tr className="border-b text-stone-500"><th className="p-5">Perfil</th><th className="p-5">Usuários vinculados</th><th className="p-5 text-right">Ações</th></tr></thead><tbody>{profiles.map(p=><tr key={p.name} className="border-b last:border-0"><td className="p-5"><strong>{p.name}</strong>{p.description&&<p className="mt-1 text-stone-500">{p.description}</p>}</td><td className="p-5">{accounts.filter(a=>a.role===p.name).length}</td><td className="p-5 text-right"><DropdownMenu modal={false}><DropdownMenuTrigger asChild><Button size="icon" variant="ghost" aria-label={'Ações do perfil '+p.name}><MoreVertical/></Button></DropdownMenuTrigger><DropdownMenuContent align="end">
 <DropdownMenuItem onSelect={()=>{setProfileName(p.name);setGrants(p.permissions);go('permissoes')}}>Permissões</DropdownMenuItem>
 <DropdownMenuItem disabled={!can('configuracoes.editar_perfil')||p.name==='Suporte'} onSelect={()=>{setProfileName(p.name);go('editarPerfil')}}>Editar</DropdownMenuItem>
 <DropdownMenuItem variant="destructive" disabled={!can('configuracoes.excluir_perfil')||p.name==='Suporte'} onSelect={()=>setDeleting(p.name)}>Apagar perfil</DropdownMenuItem>
 </DropdownMenuContent></DropdownMenu></td></tr>)}</tbody></table></section>

 :<section className="panel p-5 sm:p-7"><form onSubmit={save} key={page+id+profileName} className="space-y-5">
 {(page==='editar'||page==='novo')?<><h2 className="text-lg font-semibold">{page==='editar'?'Editar usuário · '+account?.displayName:'Novo usuário'}</h2><div className="grid gap-5 sm:grid-cols-2">
 <label>Nome completo<input className={field} name="displayName" required maxLength={100} defaultValue={page==='editar'?account?.displayName:''}/></label>
 <label>CPF<input className={field} name="cpf" inputMode="numeric" maxLength={14} placeholder="000.000.000-00" defaultValue={page==='editar'?account?.cpf??'':''}/></label>
 <label>Data de nascimento<input className={field} type="date" name="birthDate" required={page==='novo'||reset} max={new Date().toISOString().slice(0,10)} defaultValue={page==='editar'?account?.birthDate??'':''}/></label>
 <label>Usuário / login<input className={field} name="username" required pattern="[a-z]+" maxLength={40} autoCapitalize="none" spellCheck={false} title="Apenas letras minúsculas de a até z." defaultValue={page==='editar'?account?.username:''}/></label>
 <label>Contato<input className={field} name="contact" maxLength={150} placeholder="Telefone ou e-mail" defaultValue={page==='editar'?account?.contact??'':''}/></label>
 {page==='editar'?<label className="flex items-start gap-3 rounded-lg border p-4"><input className="mt-1 size-4 accent-orange-600" type="checkbox" name="resetPassword" checked={reset} onChange={e=>setReset(e.target.checked)}/><span>Redefinir senha<small className="mt-2 block text-stone-500">Restaura a senha padrão, encerra as sessões e exige nova senha no próximo acesso. Preencha a data de nascimento.</small></span></label>:<p className="rounded-lg border p-4 text-sm text-stone-600">A senha inicial será a primeira letra do nome em maiúscula + nascimento em DDMMAAAA. A troca será obrigatória no primeiro acesso.</p>}

 {page==='novo'&&<label>Perfil<select className={field} name="role" required defaultValue=""><option disabled value="">Escolha o perfil</option>{profiles.filter(p=>p.name!=="Suporte"||support).map(r=><option key={r.name}>{r.name}</option>)}</select></label>}
 </div></>
 :page==='vincular'?<><h2 className="text-lg font-semibold">Vincular perfil · {account?.displayName}</h2><p className="text-sm text-stone-600">O usuário herdará as permissões do perfil escolhido, substituindo o acesso atual.</p><label className="block max-w-xl">Perfil<select className={field} value={profileName} onChange={e=>setProfileName(e.target.value)} required>{profiles.filter(p=>p.name!=='Suporte'||support).map(p=><option key={p.name}>{p.name}</option>)}</select></label></> 
 :page==='editarPerfil'?<><h2 className="text-lg font-semibold">Editar perfil</h2><label className="block">Nome do perfil<input className={field} name="name" required minLength={2} maxLength={50} defaultValue={profileName}/></label><label className="block">Descrição<textarea className={field} name="description" maxLength={1000} rows={3} defaultValue={profiles.find(p=>p.name===profileName)?.description??''}/></label></>

 :<><h2 className="text-lg font-semibold">{page==='perfil'?'Novo perfil':'Permissões · '+profileName}</h2>{page==='perfil'?<label className="block max-w-xl">Nome do perfil<input className={field} name="name" required minLength={2} maxLength={50}/></label>:<p className="text-sm text-stone-600">As mudanças se aplicam a todos os usuários vinculados. O acesso ao módulo é necessário para utilizar suas ações.</p>}{page==='perfil'&&<label className="block">Descrição<textarea className={field} name="description" maxLength={1000} rows={3}/></label>}<Groups selected={grants} disabled={k=>busy||!can(k)&&!(profiles.find(p=>p.name===actorRole)?.permissions.includes(k))||page==='permissoes'&&(!can('configuracoes.permissoes')||profileName==='Suporte'&&!support)} toggle={(k,v)=>setGrants(g=>v?[...g,k]:g.filter(p=>p!==k))}/></>}
 <div className="flex justify-end"><Button disabled={busy||page==='permissoes'&&(profileName==='Suporte'&&!support||!can('configuracoes.permissoes'))}>{busy?'Salvando…':'Salvar alterações'}</Button></div></form></section>}</>}
 <AlertDialog open={deleting!==null} onOpenChange={open=>{if(!open&&!busy)setDeleting(null)}}><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Apagar perfil?</AlertDialogTitle><AlertDialogDescription>O perfil “{deleting}” será excluído. Esta ação não pode ser desfeita. Perfis vinculados a usuários não podem ser apagados. A exclusão ficará registrada na Auditoria.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel><AlertDialogAction variant="destructive" disabled={busy} onClick={e=>{e.preventDefault();void submit('DELETE',{profile:deleting,confirmed:true},()=>setDeleting(null))}}>{busy?'Apagando…':'Apagar perfil'}</AlertDialogAction></AlertDialogFooter>{failed&&msg&&<p role="alert" className="text-sm text-red-700">{msg}</p>}</AlertDialogContent></AlertDialog>
 {msg&&<p className={'mt-4 rounded-lg border p-4 text-sm '+(failed?'border-red-200 text-red-800':'border-green-200 text-green-800')} role={failed?'alert':'status'}>{msg}</p>}
 </>;
}
