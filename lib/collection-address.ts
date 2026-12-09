import { z } from "zod";

export const collectionAddressSchema = z.object({
  cep: z.string().trim().regex(/^(?:\d{5}-?\d{3})?$/, "Informe um CEP com 8 dígitos."),
  street: z.string().trim().max(200),
  streetNumber: z.string().trim().max(30),
  complement: z.string().trim().max(200),
  neighborhood: z.string().trim().max(120),
  city: z.string().trim().max(120),
  state: z.string().trim().regex(/^(?:[A-Za-z]{2})?$/, "Informe a UF com 2 letras."),
});
export type CollectionAddress = z.infer<typeof collectionAddressSchema>;
export const emptyCollectionAddress = (): CollectionAddress => ({cep:"",street:"",streetNumber:"",complement:"",neighborhood:"",city:"",state:""});
export const collectionAddressKeys = [
  ["cep","CEP"],["street","Logradouro"],["streetNumber","Número"],["complement","Complemento"],
  ["neighborhood","Bairro"],["city","Cidade"],["state","UF"],
] as const;
export const normalizeCep = (value:string) => value.replace(/\D/g,"").slice(0,8);
export const formatCollectionCep = (value:string) => normalizeCep(value).replace(/^(\d{5})(\d)/,"$1-$2");
export const completeCollectionAddress = (a:CollectionAddress) => Boolean(a.street.trim() && a.streetNumber.trim() && a.neighborhood.trim() && a.city.trim() && /^[A-Za-z]{2}$/.test(a.state.trim()));
export const hasCollectionStreet = (a:CollectionAddress) => Boolean(a.street || a.streetNumber || a.complement || a.neighborhood || a.city || a.state);
export function formatCollectionAddress(a:CollectionAddress) {
  return [[a.street,a.streetNumber].filter(Boolean).join(", "),a.complement,a.neighborhood,[a.city,a.state.toUpperCase()].filter(Boolean).join("/"),a.cep ? "CEP "+formatCollectionCep(a.cep) : ""].filter(Boolean).join(" — ");
}
export function headquartersAddress(a:CollectionAddress) {
  return `${a.street}, ${a.streetNumber}${a.complement ? " — "+a.complement : ""}, ${a.neighborhood}, ${a.city}/${a.state}, CEP ${a.cep}`;
}
// Reconhece a estrutura do modelo contratual: logradouro, número, bairro,
// cidade/UF, CEP e eventual complemento. Não usa índices fixos de vírgulas.
export function parseLegacyCollectionAddress(raw:string): CollectionAddress | undefined {
  let value=raw.trim();
  const cepMatch=value.match(/\bCEP\s*[:\-]?\s*(\d{2}\.?\d{3}[-\s]?\d{3})\b/i) ?? value.match(/(?:^|[,;—]\s*)(\d{5}-?\d{3})\s*$/);
  const cep=cepMatch?formatCollectionCep(cepMatch[1]):"";
  if(cepMatch)value=value.replace(cepMatch[0],"").replace(/[,;—\s]+$/,"").trim();
  const cityMatch=value.match(/(?:[,;—]\s*)([^,;—/]+?)\s*\/\s*([A-Z]{2})(?=\s*(?:[,;—]|$))/i);
  if(!cityMatch || cityMatch.index===undefined)return undefined;
  const city=cityMatch[1].trim(),state=cityMatch[2].toUpperCase();
  const tail=value.slice(cityMatch.index+cityMatch[0].length).replace(/^[,;—\s]+|[,;—\s]+$/g,"");
  const before=value.slice(0,cityMatch.index).trim();
  const numberMatch=before.match(/^(.+?)(?:,\s*|\s+n[º°o.]?\s*)(?:n[º°o.]?\s*)?(\d+[A-Za-z]?(?:[-/]\d+)?|s\/n)(?=\s*(?:[,;—–]|$))/i);
  if(!numberMatch)return undefined;
  const street=numberMatch[1].trim(),streetNumber=numberMatch[2];
  const rest=before.slice(numberMatch[0].length).replace(/^[,;—–\s]+|[,;—–\s]+$/g,"");
  if(!rest)return undefined;
  const parts=rest.split(/\s*[,;—–]\s*/).filter(Boolean);
  const explicit=parts.findIndex(part=>/^bairro\s*[:\-]?\s+/i.test(part));
  // Sem rótulo, só aceita um bairro isolado ou o formato emitido pelo sistema
  // com complemento separado por travessão antes do bairro.
  if(explicit<0 && parts.length>1 && !/^[\s\S]*[—–][\s\S]*,/.test(before))return undefined;
  const neighborhoodIndex=explicit>=0?explicit:parts.length-1;
  const neighborhood=parts[neighborhoodIndex].replace(/^bairro\s*[:\-]?\s*/i,"").trim();
  if(!neighborhood||/^(?:refer[eê]ncia|complemento|fundos|port[aã]o|sala|apto|apartamento)\b/i.test(neighborhood))return undefined;
  const complement=[...parts.filter((_,i)=>i!==neighborhoodIndex),tail].filter(Boolean).join(", ");
  const result={cep,street,streetNumber,complement,neighborhood,city,state};
  return collectionAddressSchema.safeParse(result).success && completeCollectionAddress(result)?result:undefined;
}

export function resolveCollectionAddress(seat:CollectionAddress, raw:string, fields?:CollectionAddress) {
  if (fields && completeCollectionAddress(fields)) return {fields:{...fields,cep:fields.cep || seat.cep},legacyAddress:"",inheritedCep:!fields.cep && !!seat.cep};
  const normalize=(v:string)=>v.trim().replace(/\s+/g," ").replace(/CEP\s*(\d{5})-?(\d{3})/gi,"CEP $1$2").toLowerCase();
  if (!raw.trim() || [headquartersAddress(seat),formatCollectionAddress(seat)].some(v=>normalize(v)===normalize(raw))) return {fields:seat,legacyAddress:"",inheritedCep:false};
  const parsed=parseLegacyCollectionAddress(raw);
  if(parsed) return {fields:{...parsed,cep:parsed.cep||seat.cep},legacyAddress:raw,inheritedCep:!parsed.cep && !!seat.cep};
  // Se o texto não seguir um formato reconhecível, preserve-o para revisão.
  return {fields:{...emptyCollectionAddress(),cep:seat.cep},legacyAddress:raw,inheritedCep:!!seat.cep};
}
