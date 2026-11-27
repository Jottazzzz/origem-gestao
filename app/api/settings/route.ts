import {eq,sql} from 'drizzle-orm';
import {getDb} from '@/db';
import {systemSettings,auditEvents} from '@/db/schema';
import {requireSession} from '@/lib/auth';
import {can} from '@/lib/permissions';
import {readSettings} from '@/lib/settings-server';
import {settingsSchema,settingPermissions} from '@/lib/system-settings';
export async function GET(req:Request){
 const u=await requireSession(req);if(u instanceof Response)return u;
 const settings=await readSettings();
 const showContractor=can(u,'contratos.documento')||can(u,'contratos.criar')||can(u,'contratos.editar')||can(u,'configuracoes.contratada');
 return Response.json({settings:{...settings,...(!showContractor?{contractor:undefined}:{})}},{headers:{'Cache-Control':'no-store'}});
}
export async function PATCH(req:Request){
 const u=await requireSession(req);if(u instanceof Response)return u;
 const body=await req.json().catch(()=>null),group=body?.group as keyof typeof settingPermissions;
 if(!group||!(group in settingPermissions)||!can(u,settingPermissions[group]))return Response.json({error:'Sem permissão.'},{status:403});
 const parsed=settingsSchema.shape[group].safeParse(body.data);
 if(!parsed.success)return Response.json({error:parsed.error.issues.map(i=>i.message).join('; ')},{status:400});
 const db=getDb(),old=await readSettings(),now=new Date().toISOString();
 const next=settingsSchema.parse({...old,[group]:parsed.data});
 await db.batch([db.insert(systemSettings).values({id:'main',payload:JSON.stringify(next),updatedAt:now}).onConflictDoUpdate({target:systemSettings.id,set:{payload:sql`json_set(${systemSettings.payload},${"$.group".replace("group",group)},json(${JSON.stringify(parsed.data)}))`,updatedAt:now}}),db.insert(auditEvents).values({id:crypto.randomUUID(),action:'Parâmetros do sistema alterados',detail:group+' — anterior: '+JSON.stringify(old[group])+'; novo: '+JSON.stringify(parsed.data),category:'Configuração',actor:u.displayName,actorId:u.id,createdAt:now})]);
 return Response.json({ok:true});
}
