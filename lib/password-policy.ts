export function initialPassword(name:string,birthDate:string){
 const first=name.trim().match(/\p{L}/u)?.[0];
 if(!first||!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)||!Number.isFinite(Date.parse(birthDate+'T12:00:00Z'))||new Date(birthDate+'T12:00:00Z').toISOString().slice(0,10)!==birthDate)throw Error('Informe nome e data de nascimento válidos para gerar a senha inicial.');
 const [year,month,day]=birthDate.split('-');
 return first.toLocaleUpperCase('pt-BR')+day+month+year;
}
export function passwordRules(value:string){
 return {letters:(value.match(/\p{L}/gu)??[]).length>=6,uppercase:/\p{Lu}/u.test(value),special:/[^\p{L}\p{N}\s]/u.test(value)};
}
export function validNewPassword(value:string){return value.length<=256&&Object.values(passwordRules(value)).every(Boolean)}
