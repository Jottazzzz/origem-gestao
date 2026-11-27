export type CollectionState = "Agendada" | "Atrasada" | "Realizada"
export function collectionState(item: { status?: string; date: string; time: string; weight?: number | null; note?: string; outcome?: string }, now = new Date(), toleranceMinutes=0): CollectionState {
  if (item.status === "Realizada" && ((item.weight ?? 0) > 0 || (item.outcome === "sem_exito" && Boolean(item.note?.trim())))) return "Realizada"
  if (item.status === "Pendente" && item.note?.trim()) return "Realizada"
  return new Date(`${item.date}T${item.time}:00-04:00`).getTime()+toleranceMinutes*60000 < now.getTime() ? "Atrasada" : "Agendada"
}
export function migrateCollection<T extends { status?: string; date: string; time: string; weight?: number | null; note?: string; outcome?: string }>(item: T, now = new Date(),toleranceMinutes=0) {
  return { ...item, outcome: item.outcome ?? (item.status === "Pendente" && item.note?.trim() ? "sem_exito" : (item.weight ?? 0) > 0 ? "com_coleta" : undefined), status: collectionState(item, now,toleranceMinutes) }
}
