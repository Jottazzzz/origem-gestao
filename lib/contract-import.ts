import type {ContractInput} from './contracts';
import type {LegalDetails} from './legal-details';
import {parseLegacyCollectionAddress} from './collection-address';
export type ImportedContract=Partial<Omit<ContractInput,'legalDetails'>>&{legalDetails?:Partial<LegalDetails>};
const digits=(v:string)=>v.replace(/\D/g,'');
const money=(v:string)=>Number(v.replace(/\./g,'').replace(',','.'));
const iso=(v:string)=>{const [d,m,y]=v.split('/');return y+'-'+m+'-'+d};
export function parseContractText(raw:string){
 const text=raw.replace(/\u00a0/g,' ').replace(/\s+/g,' ').trim();
 if(text.length<100||!(/CONTRATANTE/i.test(text)&&/CONTRATADA/i.test(text)))throw Error('Não foi identificado um contrato no modelo da Origem. Revise o arquivo.');
 const result:ImportedContract={},l:Partial<LegalDetails>={},found:string[]=[];
 const add=(key:string,value:unknown)=>{if(value!==undefined&&value!==null&&value!==''){(result as Record<string,unknown>)[key]=value;found.push(key)}};
 const legal=(key:string,value:unknown)=>{if(value!==undefined&&value!==null&&value!==''){(l as Record<string,unknown>)[key]=value;found.push('legalDetails.'+key)}};
 const client=text.match(/CONTRATANTE\s*:\s*(.+?)(?=CONTRATADA\s*:)/i)?.[1];
 if(!client)throw Error('Não foi encontrado o bloco de identificação da Contratante.');
 add('legalName',client.match(/^(.+?)(?:,\s*|\s+)(?=empresa\b|pessoa\b|estabelecid|com sede)/i)?.[1]?.trim());
 const document=client.split(/neste ato representad/i)[0].match(/inscrit[ao]\s*n[oa]\s*(?:CNPJ(?:\/MF)?|CPF)(?:\s*\/MF)?\s*(?:sob\s*)?(?:o\s*)?(?:n[ºo°.]*\s*)?([\d.\/-]{11,18})/i)?.[1];
 if(document){add('document',digits(document));add('partyType',digits(document).length===14?'company':'person')}
 const address=client.match(/(?:estabelecida?\s*[àa]|com sede\s*(?:n[ao]|[àa]))\s*(.+?)(?:,\s*|\s+)(?=inscrit)/i)?.[1];
 if(address){
 const cep=address.match(/(?:CEP\s*[:\-]?\s*)?(\d{2}\.?\d{3}[-\s]?\d{3})/)?.[1];if(cep)add('cep',digits(cep));
 const clean=address.replace(/[,\s–—-]*CEP\s*[:\-]?\s*\d{2}\.?\d{3}[-\s]?\d{3}/i,'').replace(/,\s*Brasil\s*$/i,'');
 const city=clean.match(/(?:,|—|–)\s*([^,–—]+?)\s*\/\s*([A-Z]{2})(?:\s|$)/i);
 if(city){add('city',city[1].trim());add('state',city[2].toUpperCase());add('country','Brasil')}
 const parts=(city?clean.slice(0,city.index):clean).split(',').map(s=>s.trim()).filter(Boolean);
 if(parts.length){add('street',parts[0]);const number=parts[1]?.match(/^(?:n[.º°o\s]*)?(\d+[A-Za-z\/-]*|s\/n)\b/i);if(number){add('streetNumber',number[1]);parts[1]=parts[1].slice(number[0].length).trim();if(!parts[1])parts.splice(1,1);else parts[1]=parts[1].replace(/^[-–—,\s]+/,'');}
 const extras=parts.slice(1);if(extras.length){add('neighborhood',extras.at(-1));if(extras.length>1)add('complement',extras.slice(0,-1).join(', '))}}
 }
 add('tradeName',client.match(/(?:nome fantasia|fantasia)\s*:\s*([^,;]+)/i)?.[1]?.trim());
 add('email',client.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0]);
 add('phone',client.match(/(?:telefone|tel\.?|celular|whatsapp)\s*:?\s*(\+?\d[\d\s().-]{9,20})/i)?.[1]?.trim());
 legal('representativeName',client.match(/(?:respons[áa]vel legal|representante legal),?\s+(.+?)(?:,\s*|\s+)(?=inscrit)/i)?.[1]?.trim());
 legal('representativeCpf',client.match(/(?:respons[áa]vel legal|representante legal).+?CPF\s*(?:sob\s*)?(?:o\s*)?(?:n[ºo°.]*\s*)?([\d.-]{11,14})/i)?.[1]);
 const words:Record<string,{value:number;text:string}>={};
 const quantity=(match:RegExpMatchArray|null,key:string,clientKey?:string)=>{
 if(!match)return;const value=Number(match[1]);if(!Number.isFinite(value))return;
 if(clientKey)add(clientKey,value);else legal(key,value);
 if(match[2])words[key]={value,text:match[2].trim()};
 };
 quantity(text.match(/coleta dos res[íi]duos org[âa]nicos\s*(\d+)\s*(?:\(([^)]+)\))?\s*ve[zs]/i),'weeklyFrequency');
 const collectionAddress=text.match(/3\.1\.?\s*[-–—]?.*?no endere[çc]o\s+(.+?),?\s*ap[óo]s assinatura/i)?.[1];legal('collectionAddress',collectionAddress?.replace(/,$/,'').trim());
 if(collectionAddress){const fields=parseLegacyCollectionAddress(collectionAddress);if(fields)legal('collectionAddressFields',fields)}
 const containers=text.match(/armazenar[áa] os res[íi]duos em\s*(\d+)\s*(?:\(([^)]+)\))?\s*recipientes/i);quantity(containers,'drumQuantity','drumQuantity');
 legal('capacity',text.match(/recipientes de\s*(\d+\s*[lL])\b/i)?.[1]?.replace(/\s/g,'').toUpperCase());
 legal('supplier',text.match(/recipientes de.*?fornecid[oa]s? pel[oa]\s*(CONTRATANTE|CONTRATADA)/i)?.[1]?.toUpperCase());
 const monetary=(match:RegExpMatchArray|null,key:string)=>{if(!match)return;const value=money(match[1]);if(!Number.isFinite(value))return;legal(key,value);if(match[2])words[key]={value,text:match[2].trim()}};
 monetary(text.match(/5\.1\.?\s*[-–—]?.*?valor de\s*R\$\s*([\d.,]+)\s*(?:\(([^)]+)\))?\s*por coleta/i),'pricePerCollection');
 quantity(text.match(/(?:contrata[çc][ãa]o m[íi]nima de|m[íi]nimo de)\s*(\d+)\s*(?:\(([^)]+)\))?\s*coletas mensais/i),'minimumCollections');
 monetary(text.match(/5\.2\.?\s*[-–—]?.*?valor adicional de\s*R\$\s*([\d.,]+)\s*(?:\(([^)]+)\))?/i),'additionalKgPrice');
 const monthly=text.match(/totalizando\s*R\$\s*([\d.,]+)\s*(?:\(([^)]+)\))?/i);
 if(monthly){add('monthlyValue',money(monthly[1]));if(monthly[2])words.monthlyMinimum={value:money(monthly[1]),text:monthly[2].trim()}}
 quantity(text.match(/vig[êe]ncia por um per[íi]odo de\s*(\d+)\s*(?:\(([^)]+)\))?\s*meses/i),'termMonths');
 const start=text.match(/iniciando-se na data de\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1],end=text.match(/com t[ée]rmino em\s*(\d{2}\/\d{2}\/\d{4})/i)?.[1];
 if(start)add('startDate',iso(start));if(end)add('endDate',iso(end));
 const signed=text.match(/Cuiab[áa]\s*\/\s*MT,\s*(\d{1,2}) de ([a-zç]+) de (\d{4})/i);
 if(signed){const months=['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];const month=months.indexOf(signed[2].toLowerCase())+1;if(month)legal('signatureDate',signed[3]+'-'+String(month).padStart(2,'0')+'-'+signed[1].padStart(2,'0'))}
 if(l.pricePerCollection!==undefined&&l.minimumCollections!==undefined)add('monthlyValue',Math.round(l.pricePerCollection*l.minimumCollections*100)/100);
 if(Object.keys(words).length)l.words=words;
 result.legalDetails=l;
 const labels:Record<string,string>={legalName:'Razão social / nome',partyType:'Tipo de cliente',document:'CNPJ/CPF',email:'E-mail',phone:'Telefone',cep:'CEP',street:'Logradouro',streetNumber:'Número',neighborhood:'Bairro',city:'Cidade',state:'UF',startDate:'Início',endDate:'Término',drumQuantity:'Quantidade de recipientes','legalDetails.representativeName':'Representante legal','legalDetails.representativeCpf':'CPF do representante','legalDetails.collectionAddress':'Endereço da coleta','legalDetails.weeklyFrequency':'Frequência semanal','legalDetails.capacity':'Capacidade','legalDetails.supplier':'Fornecedor','legalDetails.pricePerCollection':'Valor por coleta','legalDetails.minimumCollections':'Mínimo mensal','legalDetails.additionalKgPrice':'Adicional por kg','legalDetails.termMonths':'Vigência em meses','legalDetails.signatureDate':'Data de assinatura'};
 const missing=Object.entries(labels).filter(([key])=>!found.includes(key)).map(([,label])=>label);
 return {data:result,found:[...new Set(found)],missing};
}
