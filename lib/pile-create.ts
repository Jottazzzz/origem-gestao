import type { Pile, PileMeasurement } from "./pile-history"
export function nextPileNumber(piles: Pick<Pile, "id">[]) {
  const ids = new Set(piles.map((pile) => pile.id))
  let id = 1
  while (ids.has(id)) id++
  return id
}
export function createPile(piles: Pile[], id: number, name: string, reading?: PileMeasurement, displayedTime?: string): Pile[] {
  if (!Number.isSafeInteger(id) || id < 1) throw new Error("Informe um número inteiro positivo para a leira.")
  if (piles.some((pile) => pile.id === id)) throw new Error(`A Leira ${id} já existe. Escolha outro número.`)
  if (reading && (!Number.isFinite(reading.temperature) || reading.temperature < 0 || reading.temperature > 100 || !Number.isFinite(reading.humidity) || reading.humidity < 0 || reading.humidity > 100)) throw new Error("Temperatura e umidade devem estar entre 0 e 100.")
  const pile: Pile = { id, name: name.trim(), temperature: reading?.temperature ?? 0, humidity: reading?.humidity ?? 0, unmeasured: !reading, measuredAt: reading ? displayedTime ?? reading.recordedAt : "Sem medição", turnedAt: "Sem registro", history: reading ? [reading] : [] }
  return [...piles, pile].sort((a, b) => a.id - b.id)
}
