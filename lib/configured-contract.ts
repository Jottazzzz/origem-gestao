import {CONTRACT_TEMPLATE} from './contract-template';
import {defaultSettings,recessLabel,type SystemSettings} from './system-settings';
export function contractPayment(c:SystemSettings['contractor']){
 return 'Banco '+c.bank+', COOP '+c.cooperative+', conta corrente '+c.account+', Pix '+c.pix+', dia '+c.paymentDay+' de cada mês após emissão de nota fiscal.';
}
export function configuredContract(c:SystemSettings['contractor']){
 const old=defaultSettings.contractor;let template=CONTRACT_TEMPLATE;
 const replacements:[string,string][]=[
 [old.legalName,c.legalName],[old.address,c.address],[old.document,c.document],[old.representative,c.representative],[old.representativeCpf,c.representativeCpf],
 ['Banco Banco a configurar, COOP Cooperativa a configurar, conta corrente Conta a configurar, Pix Pix a configurar, pagará nos dias 10 de cada mês após emissão de nota fiscal.','Banco '+c.bank+', COOP '+c.cooperative+', conta corrente '+c.account+', Pix '+c.pix+', pagará nos dias '+c.paymentDay+' de cada mês após emissão de nota fiscal.'],
 ['26 de dezembro e 02 de janeiro',recessLabel(c.recessStart)+' e '+recessLabel(c.recessEnd)]
 ];
 for(const [from,to]of replacements)template=template.replaceAll(from,()=>to);
 return template;
}
