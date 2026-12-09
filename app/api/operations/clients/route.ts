import {ne} from 'drizzle-orm';
import {getDb} from '@/db';
import {contracts} from '@/db/schema';
import {requireSession} from '@/lib/auth';
import {can} from '@/lib/permissions';
import {collectionAddressSchema, formatCollectionAddress, resolveCollectionAddress} from '@/lib/collection-address';
export async function GET(req:Request){
 const u=await requireSession(req);if(u instanceof Response)return u;
 if(!can(u,'coletas.criar')&&!can(u,'coletas.editar'))return Response.json({error:'Sem permissão.'},{status:403});
 const c=contracts;const rows=await getDb().select({id:c.id,title:c.title,legalName:c.legalName,tradeName:c.tradeName,partyType:c.partyType,phone:c.phone,street:c.street,streetNumber:c.streetNumber,complement:c.complement,neighborhood:c.neighborhood,city:c.city,state:c.state,cep:c.cep,legalData:c.legalData}).from(c).where(ne(c.status,'archived'));
 return Response.json({clients:rows.map(({legalData,partyType,...r})=>{
   let legal: {collectionAddress?:unknown;collectionAddressFields?:unknown;representativeName?:unknown} = {};
   try {const parsed=JSON.parse(legalData||"{}"); if(parsed && typeof parsed==="object")legal=parsed;} catch { /* legacy */ }
   const parsedFields=collectionAddressSchema.safeParse(legal.collectionAddressFields);
   const resolved=resolveCollectionAddress({cep:r.cep,street:r.street,streetNumber:r.streetNumber,complement:r.complement??"",neighborhood:r.neighborhood,city:r.city,state:r.state},typeof legal.collectionAddress==="string"?legal.collectionAddress:"",parsedFields.success?parsedFields.data:undefined);
   return {...r,...resolved,address:resolved.legacyAddress||formatCollectionAddress(resolved.fields),contactName:typeof legal.representativeName==="string"?legal.representativeName:partyType==="person"?r.legalName:""};
 })},{headers:{'Cache-Control':'no-store'}});
}
