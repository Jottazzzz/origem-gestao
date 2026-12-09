import { and, desc, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { contractFiles, contracts, contractEvents } from "@/db/schema";
import { requireSession } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { signedBucket } from "@/lib/signed-contract-storage";
import { contractFileKey,readContractForm,removeContractFile,storeContractFile } from "@/lib/contract-file-server";

type Context={params:Promise<{id:string}>};
export async function GET(request:Request,{params}:Context) {
 const user=await requireSession(request); if(user instanceof Response)return user;
 if(!can(user,"contratos.documento"))return Response.json({error:"Sem permissão."},{status:403});
 const {id}=await params;
 const query=new URL(request.url).searchParams;
 const [file]=await getDb().select().from(contractFiles).where(eq(contractFiles.contractId,id)).orderBy(desc(contractFiles.kind),desc(contractFiles.createdAt),desc(contractFiles.id)).limit(1);
 const headers={"Cache-Control":"private, no-store"};
 if(!query.has("file")) return Response.json({file:file?{kind:file.kind,mime:file.mime,filename:file.filename}:null},{headers});
 const object=file?await signedBucket()?.get(contractFileKey(file.id)):null;
 if(!file||!object)return Response.json({error:"Arquivo não encontrado."},{status:404,headers});
 const ext=file.mime==="application/pdf"?"pdf":"docx";
 return new Response(object.body,{headers:{...headers,"Content-Type":file.mime,"X-Content-Type-Options":"nosniff","Content-Disposition":`${ext==="pdf"&&!query.has("download")?"inline":"attachment"}; filename="contrato.${ext}"`}});
}

export async function POST(request:Request,{params}:Context) {
 const user=await requireSession(request); if(user instanceof Response)return user;
 if(!can(user,"contratos.documento")||!can(user,"contratos.editar"))return Response.json({error:"Sem permissão."},{status:403});
 const {id}=await params;
 const db=getDb();
 const [contract]=await db.select({id:contracts.id}).from(contracts).where(and(eq(contracts.id,id),ne(contracts.status,"archived"))).limit(1);
 if(!contract)return Response.json({error:"Contrato não encontrado ou arquivado."},{status:404});
 const form=await readContractForm(request);
 const file=form?.get("file");
 if(!(file instanceof File))return Response.json({error:"Envie um PDF de até 10 MB."},{status:400});
 try {
  const row=await storeContractFile(file,id,"signed");
  if(!row)return Response.json({error:"Envie um PDF válido de até 10 MB."},{status:400});
  try {
   await db.batch([db.insert(contractFiles).values(row),db.insert(contractEvents).values({id:crypto.randomUUID(),contractId:id,type:"signed",description:"Contrato assinado anexado",actor:user.displayName,createdAt:row.createdAt})]);
  } catch(error) {await removeContractFile(row.id).catch(()=>{});throw error;}
  return Response.json({ok:true},{status:201});
 } catch {return Response.json({error:"Não foi possível guardar o PDF assinado."},{status:500});}
}
