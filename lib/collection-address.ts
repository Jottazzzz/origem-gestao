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
export function resolveCollectionAddress(seat:CollectionAddress, raw:string, fields?:CollectionAddress) {
  if (fields && completeCollectionAddress(fields)) return {fields:{...fields,cep:fields.cep || seat.cep},legacyAddress:"",inheritedCep:!fields.cep && !!seat.cep};
  const normalize=(v:string)=>v.trim().replace(/\s+/g," ").replace(/CEP\s*(\d{5})-?(\d{3})/gi,"CEP $1$2").toLowerCase();
  if (!raw.trim() || [headquartersAddress(seat),formatCollectionAddress(seat)].some(v=>normalize(v)===normalize(raw))) return {fields:seat,legacyAddress:"",inheritedCep:false};
  // Não interpretar vírgulas de endereços antigos. Mantém o texto para revisão.
  return {fields:{...emptyCollectionAddress(),cep:seat.cep},legacyAddress:raw,inheritedCep:!!seat.cep};
}
