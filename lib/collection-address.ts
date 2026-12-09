export type CollectionAddress = { cep: string; street: string; number: string; complement: string; neighborhood: string; city: string; state?: string };
export const emptyAddress: CollectionAddress = { cep:"", street:"", number:"", complement:"", neighborhood:"", city:"", state:"" };
export const digits = (value:string) => value.replace(/\D/g, "");
export const mobile = (value:string) => /^\d{2}9\d{8}$/.test(digits(value));
export function formatCollectionAddress(a:CollectionAddress) {
 return [[a.street,a.number].filter(Boolean).join(", "),a.complement,a.neighborhood,[a.city,a.state].filter(Boolean).join("/"),a.cep].filter(Boolean).join(" — ");
}
export function parseCollectionAddress(raw:string):CollectionAddress {
 const value=raw.trim();
 if (!value) return {...emptyAddress};
 const cep=value.match(/\b\d{5}-?\d{3}\b/)?.[0] ?? "";
 const parts=value.replace(/(?:\bCEP\s*:?\s*)?\b\d{5}-?\d{3}\b/i,"").split(/\s+[—–-]\s+|\s*,\s*/).map(s=>s.trim()).filter(Boolean);
 const first=parts.shift()??"";
 const inline=first.match(/^(.*?)\s+(\d+[A-Za-z]?|s\/n)$/i);
 const number=/^(?:n[º°.]?\s*)?(?:\d+[A-Za-z]?|s\/n)$/i.test(parts[0]??"")?parts.shift()!:inline?.[2]??"";
 const city=parts.length>=2 || /\/[A-Z]{2}$/i.test(parts.at(-1)??"")?parts.pop()!.replace(/\/[A-Z]{2}$/i,""):"";
 const neighborhood=parts.pop()??"";
 return {street:inline?.[1]??first,number,cep,city,neighborhood,complement:parts.join(", ")};
}

export const formatCep = (value: string) => {
 const normalized = digits(value);
 return normalized.length === 8 ? normalized.replace(/^(\d{5})(\d{3})$/, "$1-$2") : "";
};

export function addressForContract(base: CollectionAddress, collectionAddress: string) {
 const sede = { ...base, cep: formatCep(base.cep) };
 const raw = collectionAddress.trim();
 if (!raw) return { fields: sede, hint: "" };
 const cepPattern = /\b\d{2}\.?\d{3}[- ]?\d{3}\b/;
 const explicitCep = raw.match(cepPattern)?.[0] ?? "";
 const parts = raw.replace(/(?:\bCEP\s*[:\-]?\s*)?\b\d{2}\.?\d{3}[- ]?\d{3}\b/i, "").replace(/[,;]\s*Brasil\s*$/i, "")
   .split(/\s*[,;]\s*|\s+[—–-]\s+/).map(part => part.trim()).filter(Boolean);
 const cityPattern = /^(.+?)\s*\/\s*(?:AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)$/i;
 const cityIndex = parts.findIndex((part, index) => index >= 2 && (
   cityPattern.test(part) || part.localeCompare(sede.city, "pt-BR", { sensitivity: "base" }) === 0
 ));
 const numberPattern = /^(?:n[.º°o\s]*)?(\d+[a-z]?|s\/n)$/i;
 const number = parts[1]?.match(numberPattern)?.[1];
 // A cidade ancora o trecho; a referência depois de cidade/UF não é uma cidade.
 if (cityIndex < 3 || !number || !parts[0]) {
   return { fields: sede, hint: raw };
 }
 const match = parts[cityIndex].match(cityPattern);
 const city = match?.[1]?.trim() ?? parts[cityIndex];
 const state = match ? parts[cityIndex].split("/").at(-1)?.trim().toUpperCase() : base.state;
 const fallbackCep = !explicitCep && sede.cep;
 return {
   fields: {
     street: parts[0], number, neighborhood: parts[cityIndex - 1], city, state,
     complement: [...parts.slice(2, cityIndex - 1), ...parts.slice(cityIndex + 1)].join(", "),
     cep: formatCep(explicitCep) || sede.cep,
   },
   hint: fallbackCep ? "O endereço de coleta não tem CEP próprio no contrato. Confira o CEP preenchido a partir da sede." : "",
 };
}

// Se a cláusula antiga não puder ser separada com confiança, mantenha o
// endereço original no card em vez de despachar a equipe para a sede.
export function contractCollectionAddress(row: {
 street:string; streetNumber:string; complement:string|null; neighborhood:string;
 city:string; state:string; cep:string; legalData:string|null;
}) {
 const sede = {cep:row.cep, street:row.street, number:row.streetNumber, complement:row.complement??"", neighborhood:row.neighborhood, city:row.city, state:row.state};
 let raw="", contactName="";
 try {
  const data=JSON.parse(row.legalData??"null");
  if (typeof data?.collectionAddress==="string") raw=data.collectionAddress.trim();
  if (typeof data?.representativeName==="string") contactName=data.representativeName.trim();
 } catch { /* contratos anteriores podem não ter dados jurídicos */ }
 const {fields,hint}=addressForContract(sede,raw);
 const review = Boolean(raw && hint===raw);
 const address=review ? raw : formatCollectionAddress(fields);
 return {address, contactName, review};
}
