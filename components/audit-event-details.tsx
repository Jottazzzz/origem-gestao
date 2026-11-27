import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"

type Props = {
  entry: { action: string; category: string; user: string; detail: string }
  occurred: { date: string; time: string }
  close: () => void
}

export function AuditEventDetails({ entry, occurred, close }: Props) {
  const fields = [
    ["Operação", entry.action],
    ["Módulo", entry.category],
    ["Responsável", entry.user],
    ["Data e hora (Cuiabá)", [occurred.date, occurred.time].filter(Boolean).join(", ")],
    ["Descrição da alteração", entry.detail || "Sem descrição registrada."],
  ]
  return <Dialog open onOpenChange={open => { if (!open) close() }}>
    <DialogContent className="max-h-[85dvh] overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Detalhes do evento</DialogTitle>
        <DialogDescription>Informações registradas na auditoria.</DialogDescription>
      </DialogHeader>
      <dl className="grid gap-4">{fields.map(([label, value]) =>
        <div key={label}><dt className="text-sm font-semibold">{label}</dt>
          <dd className="mt-1 whitespace-pre-wrap [overflow-wrap:anywhere]">{value}</dd>
        </div>)}</dl>
    </DialogContent>
  </Dialog>
}
