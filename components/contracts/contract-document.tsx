"use client";

import {useAccess} from "@/components/access";
import {useEffect,useRef,useState} from "react";
import {toast} from "sonner";
import type {Contract} from "@/lib/contracts";
import {contractorConfigured} from "@/lib/system-settings";
import {configuredContract} from "@/lib/configured-contract";
import {useSystemSettings} from "@/components/system-settings";
import {missingDocumentFields,printDocumentHtml} from "@/lib/contract-print";
import {Button} from "@/components/ui/button";
import {Dialog,DialogContent,DialogDescription,DialogFooter,DialogHeader,DialogTitle} from "@/components/ui/dialog";

type StoredFile={mime:string;kind:"signed"|"original";filename:string};
export function ContractDocument({contract,close,edit,onSigned}:{contract:Contract;close:()=>void;edit:()=>void;onSigned:()=>void}) {
 const {settings}=useSystemSettings();
 const allowed=useAccess();
 const frame=useRef<HTMLIFrameElement>(null);
 const picker=useRef<HTMLInputElement>(null);
 const [file,setFile]=useState<StoredFile|null>(null),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[ready,setReady]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[docText,setDocText]=useState("");
 const url=`/api/contracts/${encodeURIComponent(contract.id)}/document`;
 useEffect(()=>{
  const controller=new AbortController();
  setLoading(true);setError("");setReady(false);setDocText("");
  void (async()=>{
   try {
    const res=await fetch(url,{signal:controller.signal,cache:"no-store"});
    if(!res.ok)throw Error("Não foi possível consultar o documento.");
    const {file}=await res.json() as {file:StoredFile|null};
    if(controller.signal.aborted)return;
    setFile(file);
    if(file&&file.mime!=="application/pdf"){
     try {
      const response=await fetch(url+"?file",{signal:controller.signal});
      if(!response.ok)throw Error();
      const {extractContractFile}=await import("@/lib/extract-contract-file");
      const text=await extractContractFile(new File([await response.blob()],file.filename));
      if(!controller.signal.aborted)setDocText(text);
     }catch{if(!controller.signal.aborted)setDocText("Prévia indisponível. Baixe o DOCX original para consultar o documento.");}
    }
   }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:"Não foi possível carregar o documento.")}
   finally{if(!controller.signal.aborted)setLoading(false);}
  })();
  return ()=>controller.abort();
 },[url,revision]);
 const missing=missingDocumentFields(contract);
 const configured=contractorConfigured(settings.contractor);
 const html=!configured||missing.length?"":printDocumentHtml(configuredContract(settings.contractor),contract);
 async function upload(pdf:File) {
  setBusy(true);
  try {
   const form=new FormData();form.set("file",pdf);
   const r=await fetch(url,{method:"POST",body:form});
   if(!r.ok)throw Error((await r.json().catch(()=>null))?.error??"Não foi possível anexar o documento.");
   toast.success("Contrato assinado salvo.");setRevision(v=>v+1);onSigned();
  }catch(e){toast.error(e instanceof Error?e.message:"Não foi possível anexar o documento.");}
  finally{setBusy(false);if(picker.current)picker.current.value="";}
 }
 const print=()=>{try{const w=frame.current?.contentWindow;if(!w)throw Error();w.focus();w.print();}catch{toast.error("Não foi possível abrir a impressão.");}};
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)close();}}><DialogContent className="contract-document-dialog" onInteractOutside={e=>e.preventDefault()}>
  <DialogHeader><DialogTitle>Visualizar contrato{file?.kind==="signed"?" — Assinado":""}</DialogTitle><DialogDescription>{file?.filename ?? "Confira o contrato antes de enviar para assinatura."}</DialogDescription></DialogHeader>
  {loading?<p role="status">Carregando documento…</p>:error?<div><p role="alert">{error}</p><Button variant="outline" onClick={()=>setRevision(v=>v+1)}>Tentar novamente</Button></div>:file?.mime==="application/pdf"?<iframe className="contract-document-frame" title="Prévia do PDF" src={url+"?file&v="+revision} />:file?<pre className="max-h-[55dvh] overflow-auto whitespace-pre-wrap p-4 text-sm">{docText}</pre>:!configured?<p role="status">Configure os dados oficiais em Configurações → Dados da Contratada e Padrões de Contrato para emitir o documento.</p>:missing.length?<ul className="max-h-[55dvh] list-disc overflow-auto pl-6">{missing.map(label=><li key={label}>{label}</li>)}</ul>:<iframe ref={frame} className="contract-document-frame" title="Prévia do contrato" srcDoc={html} sandbox="allow-same-origin allow-modals" onLoad={()=>setReady(true)} />}
  <DialogFooter className="flex-wrap">
   <Button variant="outline" onClick={close} disabled={busy}>Fechar</Button>
   {!loading&&!error&&(file?<Button asChild variant="outline"><a href={url+"?file&download"}>{file.mime==="application/pdf"?"Baixar PDF":"Baixar DOCX original"}</a></Button>:!configured?null:missing.length?<Button disabled={!allowed("contratos.editar")} onClick={edit}>Completar dados</Button>:<Button disabled={!ready} onClick={print}>Salvar em PDF</Button>)}
   {allowed("contratos.editar")&&contract.storedStatus!=="archived"&&<><input ref={picker} type="file" accept=".pdf,application/pdf" hidden onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);}}/><Button disabled={busy||loading} onClick={()=>picker.current?.click()}>{busy?"Enviando…":"Anexar contrato assinado"}</Button></>}
  </DialogFooter>
 </DialogContent></Dialog>;
}
