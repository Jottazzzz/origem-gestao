import {signedBucket} from "@/lib/signed-contract-storage";
import {MAX_SIGNED_PDF_BYTES} from "@/lib/signed-contract";

export async function readContractForm(request:Request) {
 const max=MAX_SIGNED_PDF_BYTES+256*1024;
 if(Number(request.headers.get("content-length"))>max || !request.body) return null;
 let length=0;
 const stream=request.body.pipeThrough(new TransformStream<Uint8Array,Uint8Array>({
  transform(chunk,controller){length+=chunk.byteLength;if(length>max)controller.error(new Error("Arquivo muito grande."));else controller.enqueue(chunk);}
 }));
 return new Response(stream,{headers:{"Content-Type":request.headers.get("Content-Type")??""}}).formData().catch(()=>null);
}
export async function storeContractFile(file:File, contractId:string, kind:"original"|"signed") {
 const suffix=await file.slice(0,5).text();
 const pdf=/\.pdf$/i.test(file.name)&&suffix==="%PDF-";
 const docx=kind==="original"&&/\.docx$/i.test(file.name)&&suffix.startsWith("PK\x03\x04");
 if(!file.size||file.size>MAX_SIGNED_PDF_BYTES||(!pdf&&!docx)) return null;
 const bucket=signedBucket();
 if(!bucket)throw new Error("Armazenamento indisponível.");
 const row={id:crypto.randomUUID(),contractId,kind,filename:file.name.slice(0,240),mime:pdf?"application/pdf":"application/vnd.openxmlformats-officedocument.wordprocessingml.document",createdAt:new Date().toISOString()};
 await bucket.put(contractFileKey(row.id),file.stream());
 return row;
}
export const contractFileKey=(id:string)=>"contract-files/"+id;
export async function removeContractFile(id:string) {
 await signedBucket()?.delete(contractFileKey(id));
}
