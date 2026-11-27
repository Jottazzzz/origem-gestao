import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { piles, pileMeasurements, pileTurns, yardRule, auditEvents } from "@/db/schema";
import { requireSession } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { yardAction, yardPermissions, yardSnapshot } from "@/lib/yard";

const deny=()=>Response.json({error:"Sem permissão."},{status:403});
export async function GET(request:Request){
 const user=await requireSession(request);if(user instanceof Response)return user;
 if(!can(user,"leiras.ver"))return deny();
 const db=getDb();
 const [rows,readings,turns,rules]=await db.batch([db.select().from(piles),db.select().from(pileMeasurements),db.select().from(pileTurns),db.select().from(yardRule).where(eq(yardRule.id,1))]);
 return Response.json(yardSnapshot(rows,readings,turns,rules[0],can(user,"leiras.historico")),{headers:{"Cache-Control":"no-store"}});
}
export async function POST(request:Request){
 const user=await requireSession(request);if(user instanceof Response)return user;
 const parsed=yardAction.safeParse(await request.json().catch(()=>null));
 if(!parsed.success)return Response.json({error:"Revise os dados do pátio."},{status:400});
 const data=parsed.data;if(!can(user,yardPermissions[data.action]))return deny();
 const db=getDb(),now=new Date().toISOString();
 const audit=(action:string,detail:string,category="Leiras")=>db.insert(auditEvents).values({id:crypto.randomUUID(),action,detail,category,actor:user.displayName,actorId:user.id,createdAt:now});
 const measurement=(id:number,reading:{temperature:number;humidity:number;observation:string})=>db.insert(pileMeasurements).values({id:crypto.randomUUID(),pileId:id,...reading,recordedAt:now,recordedBy:user.displayName});
 if(data.action==="rule"){
  await db.batch([db.insert(yardRule).values({id:1,threshold:data.threshold,margin:data.margin,updatedAt:now}).onConflictDoUpdate({target:yardRule.id,set:{threshold:data.threshold,margin:data.margin,updatedAt:now}}),audit("Regra de temperatura atualizada",`${data.threshold}°C ± ${data.margin}°C — ${data.reason}`,"Configuração")]);
 } else {
  const [existing]=await db.select({id:piles.id}).from(piles).where(eq(piles.id,data.id));
  if(data.action==="create"){
   if(existing)return Response.json({error:"Já existe uma leira com esse número."},{status:409});
   try{
    const insert=db.insert(piles).values({id:data.id,name:data.name,createdAt:now});
    const log=audit("Leira cadastrada",`Leira ${data.id}${data.name?" — "+data.name:""}`);
    if(data.reading)await db.batch([insert,measurement(data.id,data.reading),log]);else await db.batch([insert,log]);
   }catch(error){if(/UNIQUE constraint failed.*piles/i.test(String(error)+String((error as Error)?.cause)))return Response.json({error:"Já existe uma leira com esse número."},{status:409});throw error;}
  } else {
   if(!existing)return Response.json({error:"Leira não encontrada. Atualize a página."},{status:404});
   if(data.action==="measure")await db.batch([measurement(data.id,data.reading),audit("Medição registrada",`Leira ${data.id}: ${data.reading.temperature}°C e ${data.reading.humidity}% de umidade`)]);
   if(data.action==="turn")await db.batch([db.insert(pileTurns).values({id:crypto.randomUUID(),pileId:data.id,recordedBy:user.displayName,recordedAt:now}),audit("Revolvimento registrado",`Leira ${data.id}`)]);
   if(data.action==="delete")await db.batch([db.delete(piles).where(eq(piles.id,data.id)),audit("Leira excluída",`Leira ${data.id}`)]);
  }
 }
 return Response.json({ok:true});
}
