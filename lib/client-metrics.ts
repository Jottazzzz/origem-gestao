import { environmentalMetrics } from "./environmental-metrics"
type ClientContract = { id: string; document: string; legalName: string; tradeName?: string | null }
export type ClientCollection = { client: string; contractId?: string | null; clientDocument?: string; status: string; weight: number | null; outcome?: string }
const digits = (value: string) => value.replace(/\D/g, "")
const name = (value: string) => value.trim().normalize("NFKC").toLocaleLowerCase("pt-BR")
export function clientMetrics(target: ClientContract, contracts: ClientContract[], collections: ClientCollection[],parameters={factor:0.40,emission:0.77}) {
  const document = digits(target.document)
  const sameClient = contracts.filter((item) => digits(item.document) === document)
  const ids = new Set(sameClient.map((item) => item.id))
  ids.add(target.id)
  const names = new Set([...sameClient, target].flatMap((item) => [item.legalName, item.tradeName ?? ""]).filter(Boolean).map(name))
  return environmentalMetrics(collections.filter((item) => {
    if (item.clientDocument) return digits(item.clientDocument) === document
    if (item.contractId) return ids.has(item.contractId)
    const legacyName = name(item.client)
    return names.has(legacyName) && !contracts.some((contract) => digits(contract.document) !== document && [contract.legalName, contract.tradeName ?? ""].some((value) => name(value) === legacyName))
  }),parameters)
}
