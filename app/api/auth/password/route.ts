import { rejectForeignWrite } from "@/lib/auth";
import {and,eq,sql} from 'drizzle-orm';
import {z} from 'zod';
import {getDb} from '@/db';
import {users,userSessions,auditEvents} from '@/db/schema';
import {getSessionUser,verifyPassword,hashPassword,createSession,clearSessionCookie} from '@/lib/auth';
import {initialPassword,validNewPassword} from '@/lib/password-policy';
export async function POST(req:Request){
 const blocked=rejectForeignWrite(req); if(blocked)return blocked;
 const actor=await getSessionUser(req);if(!actor)return Response.json({error:'Entre novamente.'},{status:401});
 const p=z.object({currentPassword:z.string().min(1).max(256),newPassword:z.string().max(256)}).safeParse(await req.json().catch(()=>null));
 if(!p.success||!validNewPassword(p.data.newPassword))return Response.json({error:'A nova senha precisa de pelo menos 6 letras, 1 maiúscula e 1 caractere especial.'},{status:400});
 const db=getDb();const [row]=await db.select().from(users).where(eq(users.id,actor.id));
 if(!row||!row.active||!await verifyPassword(p.data.currentPassword,row.passwordSalt,row.passwordHash))return Response.json({error:'Senha atual incorreta.'},{status:400});
 let standard='';try{standard=initialPassword(row.displayName,row.birthDate??'')}catch{}
 if(p.data.newPassword===p.data.currentPassword||p.data.newPassword===standard)return Response.json({error:'Escolha uma senha diferente da atual e da senha padrão.'},{status:400});
 const pw=await hashPassword(p.data.newPassword),now=new Date().toISOString();
 const [result]=await db.batch([
 db.update(users).set({passwordHash:pw.hash,passwordSalt:pw.salt,mustChangePassword:false,updatedAt:now}).where(and(eq(users.id,actor.id),eq(users.passwordHash,row.passwordHash))).returning({id:users.id}),
 db.delete(userSessions).where(and(eq(userSessions.userId,actor.id),sql`EXISTS (SELECT 1 FROM users WHERE id=${actor.id} AND password_hash=${pw.hash})`)),
 db.insert(auditEvents).select(db.select({id:sql<string>`${crypto.randomUUID()}`.as('id'),action:sql<string>`'Senha alterada pelo usuário'`.as('action'),detail:sql<string>`${actor.displayName+' concluiu a troca de senha.'}`.as('detail'),category:sql<string>`'Configuração'`.as('category'),actor:sql<string>`${actor.displayName}`.as('actor'),actorId:users.id,contractId:sql<null>`NULL`.as('contractId'),createdAt:sql<string>`${now}`.as('createdAt')}).from(users).where(and(eq(users.id,actor.id),eq(users.passwordHash,pw.hash))))
 ]);
 if(!result.length)return Response.json({error:'A credencial foi alterada. Entre novamente.'},{status:409});
 try{const session=await createSession(actor.id);return Response.json({ok:true},{headers:{'Set-Cookie':session.cookie}})}catch{return Response.json({ok:true,reauthenticate:true},{headers:{'Set-Cookie':clearSessionCookie()}})}
}
