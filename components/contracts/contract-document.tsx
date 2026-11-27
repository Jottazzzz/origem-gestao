"use client";

import {useAccess} from "@/components/access";
import { useRef, useState } from 'react';
import { Printer } from 'lucide-react';
import { toast } from 'sonner';
import type { Contract } from '@/lib/contracts';
import { contractorConfigured } from "@/lib/system-settings";
import { configuredContract } from '@/lib/configured-contract';
import {useSystemSettings} from '@/components/system-settings';
import { missingDocumentFields, printDocumentHtml } from '@/lib/contract-print';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

export function ContractDocument({ contract, close, edit }: { contract: Contract; close: () => void; edit: () => void }) {
 const {settings}=useSystemSettings();
 const allowed=useAccess();
 const frame = useRef<HTMLIFrameElement>(null);
 const [ready, setReady] = useState(false);
 const missing = missingDocumentFields(contract);
 const configured=contractorConfigured(settings.contractor);
 if (!configured) return <Dialog open onOpenChange={open=>{if(!open)close()}}><DialogContent><DialogHeader><DialogTitle>Configure os dados da contratada</DialogTitle><DialogDescription>Antes de emitir um contrato, preencha os dados oficiais em Configurações → Dados da Contratada e Padrões de Contrato.</DialogDescription></DialogHeader><DialogFooter><Button onClick={close}>Fechar</Button></DialogFooter></DialogContent></Dialog>;
 const html = missing.length ? '' : printDocumentHtml(configuredContract(settings.contractor), contract);
 return <Dialog open onOpenChange={(open) => { if (!open) close(); }}><DialogContent className="contract-document-dialog" onInteractOutside={(event) => event.preventDefault()}><DialogHeader><DialogTitle>{missing.length ? 'Complete os dados do contrato' : 'Prévia do contrato'}</DialogTitle><DialogDescription>{missing.length ? 'Complete os dados indicados. Ao salvar, a prévia será aberta automaticamente, sem precisar procurar o contrato novamente.' : 'Confira o documento. Na impressão, escolha A4 e desative cabeçalhos e rodapés do navegador.'}</DialogDescription></DialogHeader>
 {missing.length ? <ul className="my-4 max-h-[55dvh] list-disc space-y-2 overflow-auto pl-6" aria-label="Campos que precisam de preenchimento">{missing.map((label) => <li key={label}>{label}</li>)}</ul> : <iframe key={contract.updatedAt} ref={frame} title={`Contrato de ${contract.legalName}`} srcDoc={html} sandbox="allow-same-origin allow-modals" onLoad={() => setReady(true)} className="contract-document-frame" />}
 <DialogFooter><Button variant="outline" onClick={close}>Fechar</Button>{!missing.length && <Button variant="outline" disabled={!allowed("contratos.editar")} onClick={edit}>Revisar dados</Button>}{missing.length ? <Button disabled={!allowed("contratos.editar")} onClick={edit}>Completar dados e continuar</Button> : <Button disabled={!ready} onClick={() => { try { const target = frame.current?.contentWindow; if (!target) throw new Error(); target.focus(); target.print(); } catch { toast.error('Não foi possível abrir a impressão. Tente novamente em um navegador com suporte à impressão.'); } }}><Printer />Imprimir / Salvar em PDF</Button>}</DialogFooter></DialogContent></Dialog>;
}
