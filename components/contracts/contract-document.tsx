"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { useAccess } from "@/components/access";
import { useSystemSettings } from "@/components/system-settings";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { configuredContract } from "@/lib/configured-contract";
import { missingDocumentFields, printDocumentHtml } from "@/lib/contract-print";
import type { Contract } from "@/lib/contracts";
import { contractorConfigured } from "@/lib/system-settings";

export function ContractDocument({ contract, close, edit }: { contract: Contract; close: () => void; edit: () => void }) {
  const { settings } = useSystemSettings();
  const allowed = useAccess();
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const missing = missingDocumentFields(contract);
  const configured = contractorConfigured(settings.contractor);
  const html = configured && !missing.length ? printDocumentHtml(configuredContract(settings.contractor), contract) : "";

  function print() {
    try {
      const preview = frame.current?.contentWindow;
      if (!preview) throw new Error();
      preview.focus();
      preview.print();
    } catch {
      toast.error("Não foi possível abrir a impressão.");
    }
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
      <DialogContent className="contract-document-dialog" onInteractOutside={(event) => event.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Visualizar contrato</DialogTitle>
          <DialogDescription>Confira a prévia e salve uma cópia em PDF no seu dispositivo.</DialogDescription>
        </DialogHeader>
        {!configured ? (
          <p role="status">Configure os dados oficiais em Configurações → Dados da Contratada e Padrões de Contrato para emitir o documento.</p>
        ) : missing.length ? (
          <ul className="max-h-[55dvh] list-disc overflow-auto pl-6">{missing.map((label) => <li key={label}>{label}</li>)}</ul>
        ) : (
          <iframe ref={frame} className="contract-document-frame" title="Prévia do contrato" srcDoc={html} sandbox="allow-same-origin allow-modals" onLoad={() => setReady(true)} />
        )}
        <DialogFooter className="flex-wrap">
          <Button variant="outline" onClick={close}>Fechar</Button>
          {configured && (missing.length ? (
            <Button disabled={!allowed("contratos.editar")} onClick={edit}>Completar dados</Button>
          ) : (
            <Button disabled={!ready} onClick={print}>Salvar em PDF</Button>
          ))}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
