import {ne} from 'drizzle-orm';
import {getDb} from '@/db';
import {contracts} from '@/db/schema';
import {requireSession} from '@/lib/auth';
import {can} from '@/lib/permissions';
export async function GET(req:Request){
 const u=await requireSession(req);if(u instanceof Response)return u;
 if(!can(u,'coletas.criar')&&!can(u,'coletas.editar'))return Response.json({error:'Sem permissão.'},{status:403});
 const c=contracts;const rows=await getDb().select({id:c.id,title:c.title,legalName:c.legalName,tradeName:c.tradeName,phone:c.phone,street:c.street,streetNumber:c.streetNumber,complement:c.complement,neighborhood:c.neighborhood,city:c.city,state:c.state,cep:c.cep,legalData:c.legalData}).from(c).where(ne(c.status,'archived'));
 return Response.json({clients:rows.map(({legalData,...r})=>({...r,address:(legalData?JSON.parse(legalData).collectionAddress:'')||[[r.street,r.streetNumber].filter(Boolean).join(', '),r.complement,r.neighborhood,r.city+'/'+r.state,r.cep].filter(Boolean).join(' — ')}))},{headers:{'Cache-Control':'no-store'}});
}
