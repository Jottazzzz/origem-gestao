import {z} from 'zod';
const annual=z.string().regex(/^\d{2}\/\d{2}$/).refine(v=>{const [day,month]=v.split('/').map(Number);const d=new Date(Date.UTC(2000,month-1,day));return d.getUTCMonth()===month-1&&d.getUTCDate()===day},'Data anual inválida.');
const text=z.string().trim().min(1).max(500);
export const settingsSchema=z.object({
 contractor:z.object({legalName:text,document:text.refine(v=>v.replace(/\D/g,"").length===14,"Informe o CNPJ da Contratada."),address:text,representative:text,representativeCpf:text.refine(v=>v.replace(/\D/g,"").length===11,"Informe o CPF do representante."),bank:text,cooperative:text,account:text,pix:text,paymentDay:z.number().int().min(1).max(28),recessStart:annual,recessEnd:annual,baseCollectionPrice:z.number().positive().max(1e7),baseKgPrice:z.number().min(0).max(1e5)}),
 environmental:z.object({factor:z.number().min(0).max(1),emission:z.number().min(0).max(100)}),
 alerts:z.object({contractDays:z.number().int().min(0).max(730),collectionToleranceMinutes:z.number().int().min(0).max(1440),pileTurningDays:z.number().int().min(1).max(365)}),
 reasons:z.array(z.string().trim().min(3).max(150)).min(1).max(50).refine(v=>new Set(v.map(s=>s.toLocaleLowerCase('pt-BR'))).size===v.length,'Existem motivos repetidos.')
});
export type SystemSettings=z.infer<typeof settingsSchema>;
export const defaultSettings:SystemSettings={
 contractor:{legalName:'ORIGEM COMPOSTAGEM ORGÂNICA LTDA.',document:'00.000.000/0000-00',address:'Endereço a configurar',representative:'Representante a configurar',representativeCpf:'000.000.000-00',bank:'Banco a configurar',cooperative:'Cooperativa a configurar',account:'Conta a configurar',pix:'Pix a configurar',paymentDay:10,recessStart:'26/12',recessEnd:'02/01',baseCollectionPrice:200,baseKgPrice:0.26},
 environmental:{factor:0.40,emission:0.77},alerts:{contractDays:30,collectionToleranceMinutes:0,pileTurningDays:7},
 reasons:['Estabelecimento fechado','Resíduo contaminado','Sem material para coleta']
};
export const settingPermissions={contractor:'configuracoes.contratada',environmental:'configuracoes.ambientais',alerts:'configuracoes.alertas',reasons:'configuracoes.motivos'} as const;
export function pileTurningOverdue(pile:{turnedAt:string;turnedAtIso?:string},days:number,now=new Date()){
 let date=pile.turnedAtIso;
 if(!date){const parts=pile.turnedAt.split('/');if(parts.length>=2){let year=Number(parts[2]||now.getFullYear());date=year+'-'+parts[1]+'-'+parts[0];if(!parts[2]&&Date.parse(date)>now.getTime())date=(year-1)+'-'+parts[1]+'-'+parts[0]}}
 return Boolean(date&&Number.isFinite(Date.parse(date))&&now.getTime()-Date.parse(date+'T00:00:00-04:00')>days*86400000);
}
export function recessLabel(value:string){
 const months=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];const [d,m]=value.split('/').map(Number);return String(d).padStart(2,'0')+' de '+months[m-1];
}

// O repositório não contém dados bancários nem documentos pessoais reais.
export function contractorConfigured(c:SystemSettings['contractor']) {
 const fields=['document','address','representative','representativeCpf','bank','cooperative','account','pix'] as const;
 return fields.every(k=>c[k].trim()!==defaultSettings.contractor[k] && c[k].trim().length>0);
}
