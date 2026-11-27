import {z} from 'zod';
export const loginPattern = /^[a-z]+$/;
export const normalizeName = (value:string) => value.normalize('NFC').trim().replace(/\s+/gu,' ');
export function identityConflict(rows:{id:string;username:string;displayName:string}[], username:string, _name:string, except?:string){
 const others=rows.filter(row=>row.id!==except);
 if(others.some(row=>row.username===username))return 'Login já utilizado.';
}
function validCpf(value:string){
 if(!value)return true;
 if(value.length!==11||/^(\d)\1+$/.test(value))return false;
 return [9,10].every(n=>{const sum=[...value.slice(0,n)].reduce((a,d,i)=>a+Number(d)*(n+1-i),0);return ((sum*10)%11)%10===Number(value[n])});
}
export const userInput=z.object({
 userId:z.string().optional(),
 displayName:z.string().transform(normalizeName).pipe(z.string().min(1,'Informe o nome.').max(100).regex(/^\p{L}[\p{L}\p{M} ’'.-]*$/u,'Informe um nome válido.')),
 username:z.string().max(40).regex(loginPattern,'Login: use apenas letras minúsculas de a até z.'),
 cpf:z.string().transform(v=>v.replace(/\D/g,'')).refine(validCpf,'CPF inválido.').default(''),
 birthDate:z.string().refine(v=>!v||(/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v&&v<=new Date().toISOString().slice(0,10)),'Data de nascimento inválida.').default(''),
 contact:z.string().trim().max(150).default(''),
 resetPassword:z.boolean().default(false)
});
