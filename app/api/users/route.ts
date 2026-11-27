import {and,eq,sql} from 'drizzle-orm';
import {z} from 'zod';
import {getDb} from '@/db';
import {users,profiles,userSessions,auditEvents} from '@/db/schema';
import {requireSession,hashPassword,type SessionUser} from '@/lib/auth';
import {can,keys} from '@/lib/permissions';
import {initialPassword} from '@/lib/password-policy';
import {userInput,identityConflict} from '@/lib/user-input';
const deny=()=>Response.json({error:'Sem permissão para esta ação.'},{status:403});
const bad=(error:string,status=400)=>Response.json({error},{status});
function within(actor:SessionUser, grants:string[]){return grants.every(k=>actor.permissions.includes(k))}
async function manages(actor:SessionUser,role:string){
 const [profile]=await getDb().select().from(profiles).where(eq(profiles.name,role));
 return !!profile&&(role!=='Suporte'||actor.role==='Suporte')&&within(actor,JSON.parse(profile.grants));
}
async function duplicate(username:string,name:string,id?:string){
 const rows=await getDb().select({id:users.id,username:users.username,displayName:users.displayName}).from(users);
 return identityConflict(rows,username,name,id);
}
function conflict(e:unknown):Response{
 const message=[e,(e as Error)?.cause].map(String).join(' ');
 if(/UNIQUE constraint failed.*users\.username/i.test(message))return bad('Login já utilizado.',409);
 throw e;
}
function audit(u:SessionUser,action:string,detail:string){return getDb().insert(auditEvents).values({id:crypto.randomUUID(),action,detail,category:'Configuração',actor:u.displayName,actorId:u.id,createdAt:new Date().toISOString()})}
export async function GET(req:Request){
 const u=await requireSession(req);if(u instanceof Response)return u;if(!can(u,'configuracoes.usuarios'))return deny();
 const db=getDb();const [rows,roles]=await Promise.all([db.select({id:users.id,username:users.username,displayName:users.displayName,cpf:users.cpf,birthDate:users.birthDate,contact:users.contact,active:users.active,role:users.role}).from(users),db.select().from(profiles)]);
 return Response.json({profiles:roles.map(r=>({name:r.name,description:r.description,permissions:JSON.parse(r.grants)})),users:rows.map(r=>({...r,permissions:JSON.parse(roles.find(p=>p.name===r.role)?.grants??'[]')}))},{headers:{'Cache-Control':'no-store'}});
}
export async function PATCH(req:Request){
 const u=await requireSession(req);if(u instanceof Response)return u;
 if(!can(u,'configuracoes.usuarios')||!can(u,'configuracoes.permissoes'))return deny();
 const p=z.object({profile:z.string(),permissions:z.array(z.string()).max(keys.length)}).safeParse(await req.json().catch(()=>null));
 if(!p.success)return bad('Perfil inválido.');
 const {profile,permissions}=p.data;
 const db=getDb();const [existing]=await db.select().from(profiles).where(eq(profiles.name,profile));if(!existing)return bad('Perfil não encontrado.',404);
 if(permissions.some(k=>!keys.includes(k)))return bad('Permissão desconhecida.');
 if(profile==='Suporte'&&u.role!=='Suporte')return deny();
 if(u.role!=='Suporte'&&(!within(u,JSON.parse(existing.grants))||!within(u,permissions)))return deny();
 await db.batch([db.update(profiles).set({grants:JSON.stringify([...new Set(permissions)])}).where(eq(profiles.name,profile)),audit(u,'Permissões do perfil alteradas',profile+' — anterior: '+existing.grants+'; novas: '+JSON.stringify(permissions))]);
 return Response.json({ok:true});
}
export async function PUT(req:Request){
 const u=await requireSession(req);if(u instanceof Response)return u;
 if(!can(u,'configuracoes.usuarios'))return deny();
 const body=await req.json().catch(()=>null),db=getDb();
 if(body?.kind==='editProfile'){
  if(!can(u,'configuracoes.editar_perfil'))return deny();
  const p=z.object({profile:z.string(),name:z.string().trim().min(2).max(50),description:z.string().trim().max(1000).default('')}).safeParse(body);
  if(!p.success)return bad('Confira nome e descrição do perfil.');
  const {profile,name,description}=p.data;if(profile==='Suporte')return bad('O perfil base Suporte não pode ser renomeado.',409);
  const roles=await db.select().from(profiles),existing=roles.find(r=>r.name===profile);if(!existing)return bad('Perfil não encontrado.',404);
  if(!within(u,JSON.parse(existing.grants)))return deny();
  if(roles.some(r=>r.name!==profile&&r.name.toLocaleLowerCase()===name.toLocaleLowerCase()))return bad('Já existe um perfil com esse nome.',409);
  await db.batch([db.update(profiles).set({name,description}).where(eq(profiles.name,profile)),db.update(users).set({role:name,updatedAt:new Date().toISOString()}).where(eq(users.role,profile)),audit(u,'Perfil editado',profile+' → '+name+'; descrição: '+description)]);
  return Response.json({ok:true});
 }
 if(body?.kind==='link'){
  if(!can(u,'configuracoes.vincular_perfil'))return deny();
  const p=z.object({userId:z.string(),role:z.string()}).safeParse(body);if(!p.success)return bad('Selecione um perfil.');
  const [target]=await db.select().from(users).where(eq(users.id,p.data.userId));const [profile]=await db.select().from(profiles).where(eq(profiles.name,p.data.role));
  if(!target||!profile)return bad('Usuário ou perfil não encontrado.',404);
  if(!await manages(u,target.role)||target.role==='Suporte'||(profile.name==='Suporte'&&u.role!=='Suporte'))return deny();
  const grants:string[]=JSON.parse(profile.grants);if(!within(u,grants))return deny();
  await db.batch([db.update(users).set({role:profile.name,updatedAt:new Date().toISOString()}).where(eq(users.id,target.id)),audit(u,'Perfil vinculado',target.displayName+' ('+target.username+'): '+target.role+' → '+profile.name)]);
  return Response.json({ok:true});
 }
 if(!can(u,'configuracoes.editar_usuario'))return deny();
 const p=userInput.safeParse(body);if(!p.success||!p.data.userId)return bad(p.success?'Usuário inválido.':p.error.issues[0].message);
 const {userId,resetPassword,...data}=p.data;
 const [target]=await db.select().from(users).where(eq(users.id,userId));if(!target)return bad('Usuário não encontrado.',404);
 if(!await manages(u,target.role))return deny();
 const error=await duplicate(data.username,data.displayName,userId);if(error)return bad(error,409);
 let pw=null;try{if(resetPassword)pw=await hashPassword(initialPassword(data.displayName,data.birthDate))}catch(e){return bad(e instanceof Error?e.message:'Informe a data de nascimento.')}
 const update=db.update(users).set({...data,updatedAt:new Date().toISOString(),...(pw?{passwordHash:pw.hash,passwordSalt:pw.salt,mustChangePassword:true}:{})}).where(eq(users.id,userId));
 const log=audit(u,'Cadastro de usuário atualizado',target.displayName+' ('+target.username+') — nome, login, CPF, nascimento e contato revisados'+(pw?'; senha redefinida e sessões revogadas':''));
 try{if(pw)await db.batch([update,db.delete(userSessions).where(eq(userSessions.userId,userId)),log]);else await db.batch([update,log]);}catch(e){return conflict(e)}
 return Response.json({ok:true,reauthenticate:Boolean(pw&&u.id===userId)});
}
export async function POST(req:Request){
 const u=await requireSession(req);if(u instanceof Response)return u;
 const body=await req.json().catch(()=>null),db=getDb();
 if(body?.kind==='profile'){
 if(!can(u,'configuracoes.criar_perfil')||!can(u,'configuracoes.usuarios'))return deny();
 const p=z.object({name:z.string().trim().min(2).max(50),description:z.string().trim().max(1000).default(''),permissions:z.array(z.string()).max(keys.length)}).safeParse(body);
 if(!p.success||p.data.permissions.some(k=>!keys.includes(k)))return bad('Perfil ou permissões inválidos.');
 if(!within(u,p.data.permissions))return deny();
 const name=p.data.name;if((await db.select().from(profiles)).some(r=>r.name.toLocaleLowerCase()===name.toLocaleLowerCase()))return bad('Perfil já existe.');
 await db.batch([db.insert(profiles).values({name,description:p.data.description,grants:JSON.stringify([...new Set(p.data.permissions)])}),audit(u,'Perfil criado',name+': '+p.data.permissions.join(', '))]);return Response.json({ok:true},{status:201});
 }
 if(!can(u,'configuracoes.usuarios')||!can(u,'configuracoes.criar_usuario'))return deny();
 const p=userInput.extend({role:z.string()}).refine(d=>Boolean(d.birthDate),{message:'Informe a data de nascimento.',path:['birthDate']}).safeParse(body);
 if(!p.success)return bad(p.error.issues[0].message);
 const {username,displayName,role,cpf,birthDate,contact}=p.data;const [profile]=await db.select().from(profiles).where(eq(profiles.name,role));if(!profile)return bad('Perfil desconhecido.');
 if(!await manages(u,role))return deny();
 const error=await duplicate(username,displayName);if(error)return bad(error,409);
 let standard;try{standard=initialPassword(displayName,birthDate)}catch(e){return bad(e instanceof Error?e.message:'Data inválida.')}
 const id=crypto.randomUUID(),now=new Date().toISOString(),pw=await hashPassword(standard);
 try{await db.batch([db.insert(users).values({id,username,displayName,role,cpf,birthDate,contact,passwordHash:pw.hash,passwordSalt:pw.salt,active:true,mustChangePassword:true,createdAt:now,updatedAt:now}),audit(u,'Usuário criado',displayName+' ('+username+') — '+role)]);}catch(e){return conflict(e)}
 return Response.json({ok:true},{status:201});
}


export async function DELETE(req:Request){
 const u=await requireSession(req);if(u instanceof Response)return u;
 if(!can(u,'configuracoes.usuarios')||!can(u,'configuracoes.excluir_perfil'))return deny();
 const p=z.object({profile:z.string(),confirmed:z.literal(true)}).safeParse(await req.json().catch(()=>null));
 if(!p.success)return bad('Confirme a exclusão do perfil.');
 const {profile}=p.data;if(profile==='Suporte')return bad('O perfil base Suporte não pode ser apagado.',409);
 const db=getDb();const [existing]=await db.select().from(profiles).where(eq(profiles.name,profile));if(!existing)return bad('Perfil não encontrado.',404);
 if(!within(u,JSON.parse(existing.grants)))return deny();
 const guard=sql`NOT EXISTS (SELECT 1 FROM users WHERE users.role = ${profile})`;
 const eligible=and(eq(profiles.name,profile),guard);
 const now=new Date().toISOString();
 const [,deleted]=await db.batch([
 db.insert(auditEvents).select(db.select({id:sql<string>`${crypto.randomUUID()}`.as('id'),action:sql<string>`'Perfil apagado'`.as('action'),detail:sql<string>`${profile}`.as('detail'),category:sql<string>`'Configuração'`.as('category'),actor:sql<string>`${u.displayName}`.as('actor'),actorId:sql<string>`${u.id}`.as('actorId'),contractId:sql<null>`NULL`.as('contractId'),createdAt:sql<string>`${now}`.as('createdAt')}).from(profiles).where(eligible)),
 db.delete(profiles).where(eligible).returning({name:profiles.name})]);

 if(!deleted.length)return bad('O perfil está vinculado a usuários. Vincule-os a outro perfil antes de apagar.',409);
 return Response.json({ok:true});
}
