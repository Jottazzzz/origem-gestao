import type { Pile } from "./pile-history"

export const productionKey = "origem-operacao-v1"
const legacyKey = "origem-mvp"

// Grave a versão limpa antes de remover a chave antiga. Uma aba antiga
// ainda aberta não pode sobrescrever os dados da versão de produção.
export function loadProductionStorage(storage: Pick<Storage, "getItem" | "setItem" | "removeItem">) {
  const current = storage.getItem(productionKey)
  if (current !== null) {
    const data = JSON.parse(current)
    storage.removeItem(legacyKey)
    return data
  }
  const previous = JSON.parse(storage.getItem(legacyKey) ?? "{}")
  const piles: Pile[] = []
  const seen = new Set<number>()
  for (const item of Array.isArray(previous?.piles) ? previous.piles : []) {
    if (!Number.isSafeInteger(item?.id) || item.id < 1 || seen.has(item.id)) continue
    seen.add(item.id)
    piles.push({id:item.id, name:typeof item.name === "string" ? item.name : "",
      unmeasured:true, temperature:0, humidity:0, measuredAt:"Sem medição",
      turnedAt:"Sem registro", history:[]})
  }
  const data = { piles, threshold:Number.isFinite(previous?.threshold) ? previous.threshold : 40,
    margin:Number.isFinite(previous?.margin) ? previous.margin : 2, acknowledgedAlerts:[], audit:[] }
  storage.setItem(productionKey, JSON.stringify(data))
  storage.removeItem(legacyKey)
  return data
}
