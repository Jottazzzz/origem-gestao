import {ne} from 'drizzle-orm';
import {getDb} from '@/db';
import {contracts} from '@/db/schema';
import {requireSession} from '@/lib/auth';
import {can} from '@/lib/permissions';
import {contractCollectionAddress,digits,mobile} from '@/lib/collection-address';
export async function GET(req:Request){
 const u=await requireSession(req);if(u instanceof Response)return u;
 if(!can(u,'coletas.criar')&&!can(u,'coletas.editar'))return Response.json({error:'Sem permissão.'},{status:403});
 const c=contracts;const rows=await getDb().select({id:c.id,legalName:c.legalName,tradeName:c.tradeName,phone:c.phone,street:c.street,streetNumber:c.streetNumber,complement:c.complement,neighborhood:c.neighborhood,city:c.city,state:c.state,cep:c.cep,legalData:c.legalData}).from(c).where(ne(c.status,'archived'));
 return Response.json({clients:rows.map(({phone,id,legalName,tradeName,...row})=>({
  id,legalName,tradeName,phone:mobile(phone)?digits(phone):"",...contractCollectionAddress(row)
 }))},{headers:{'Cache-Control':'no-store'}});
}
