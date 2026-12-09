import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url);
function load(path,mocks={}){
 const code=ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,m={exports:{}};
 new Function('require','module','exports',code)(n=>mocks[n]??require(n),m,m.exports);return m.exports;
}
const settings=load('../lib/system-settings.ts'),parser=load('../lib/contract-import.ts',{'./collection-address':load('../lib/collection-address.ts')}),template=load('../lib/contract-template.ts').CONTRACT_TEMPLATE;
test('imports client and all standard legal numeric fields without mixing contractor details',()=>{
 const v={CONTRATANTE_RAZAO_SOCIAL:'Restaurante de Teste LTDA',CONTRATANTE_ENDERECO_SEDE:'Rua das Acácias, nº 501, Bloco A, Centro, Cuiabá/MT, CEP 78000-000',CONTRATANTE_TIPO_DOC:'CNPJ',CONTRATANTE_DOCUMENTO:'11.222.333/0001-81',CONTRATANTE_REPRESENTANTE_NOME:'Maria Teste',CONTRATANTE_REPRESENTANTE_CPF:'529.982.247-25',FREQUENCIA_SEMANAL:'1 (uma)',ENDERECO_COLETA:'Av. Teste, 20, Boa Esperança, Cuiabá/MT',QTD_RECIPIENTES:'15 (quinze)',CAPACIDADE_RECIPIENTE:'50L',FORNECEDOR_RECIPIENTE:'CONTRATANTE',VALOR_POR_COLETA:'R$ 200,00 (duzentos reais)',QTD_MINIMA_COLETAS_MES:'4 (quatro)',VALOR_MENSAL_MINIMO:'R$ 800,00 (oitocentos reais)',VALOR_KG_ADICIONAL:'R$ 0,26 (vinte e seis centavos)',PRAZO_VIGENCIA_MESES:'12 (doze)',DATA_INICIO_VIGENCIA:'24/11/2026',DATA_FIM_VIGENCIA:'23/11/2027',DATA_ASSINATURA_EXTENSO:'23 de novembro de 2026'};
 const text=template.replace(/\{\{(\w+)\}\}/g,(_,k)=>v[k]);
 const {data,missing}=parser.parseContractText(text);
 assert.equal(data.legalName,v.CONTRATANTE_RAZAO_SOCIAL);assert.equal(data.document,'11222333000181');assert.equal(data.cep,'78000000');assert.equal(data.street,'Rua das Acácias');assert.equal(data.streetNumber,'501');assert.equal(data.complement,'Bloco A');assert.equal(data.neighborhood,'Centro');assert.equal(data.city,'Cuiabá');assert.equal(data.state,'MT');
 assert.equal(data.legalDetails.representativeName,'Maria Teste');assert.equal(data.legalDetails.representativeCpf,'529.982.247-25');assert.equal(data.legalDetails.pricePerCollection,200);assert.equal(data.legalDetails.additionalKgPrice,.26);assert.equal(data.legalDetails.minimumCollections,4);assert.equal(data.legalDetails.termMonths,12);assert.equal(data.legalDetails.signatureDate,'2026-11-23');assert.equal(data.startDate,'2026-11-24');assert.equal(data.drumQuantity,15);assert.equal(data.monthlyValue,800);assert.equal(data.legalDetails.words.pricePerCollection.text,'duzentos reais');
 assert.deepEqual(missing,['E-mail','Telefone']);
 assert.throws(()=>parser.parseContractText('Não é um contrato'));
});
test('settings validate ranges and change emissions and collection tolerance',()=>{
 const env=load('../lib/environmental-metrics.ts'),flow=load('../lib/collection-flow.ts');
 assert.equal(env.environmentalMetrics([{status:'Realizada',weight:100}],{factor:.5,emission:.8}).avoidedGasKg,40);
 const item={date:'2026-11-25',time:'09:00',status:'Agendada',weight:null};
 assert.equal(flow.collectionState(item,new Date('2026-11-25T13:05:00Z'),10),'Agendada');
 assert.equal(flow.collectionState(item,new Date('2026-11-25T13:11:00Z'),10),'Atrasada');
 assert.equal(settings.settingsSchema.safeParse({...settings.defaultSettings,environmental:{factor:-1,emission:1}}).success,false);
 assert.equal(settings.settingsSchema.safeParse({...settings.defaultSettings,contractor:{...settings.defaultSettings.contractor,recessStart:'31/02'}}).success,false);
 assert.equal(settings.pileTurningOverdue({turnedAt:'01/11/2026'},7,new Date('2026-11-25T14:00:00Z')),true);
});
test('configured document updates contractor, payment and recess without changing client placeholders',()=>{
 const configured=load('../lib/configured-contract.ts',{'./contract-template':{CONTRACT_TEMPLATE:template},'./system-settings':settings});
 const text=configured.configuredContract({...settings.defaultSettings.contractor,legalName:'Origem Atualizada LTDA',representative:'Nova Representante',bank:'Banco Teste',pix:'chave-teste',recessStart:'24/12'});
 assert.match(text,/Origem Atualizada LTDA/);assert.match(text,/Nova Representante/);assert.match(text,/Banco Teste/);assert.match(text,/24 de dezembro e 02 de janeiro/);assert.match(text,/\{\{CONTRATANTE_RAZAO_SOCIAL\}\}/);
 assert.doesNotMatch(text,/Representante a configurar/);
});
test('accepts company and address without commas, and does not invent an absent CEP',()=>{
 const text='CONTRATANTE: EMPRESA EXEMPLO LTDA empresa estabelecida à Rua X, n.º 501, quadra TD1/2, LOTE 01 A 12 GALPÃO A, Distrito Industrial, Cuiabá/MT inscrita no CNPJ sob o n° 11.222.333/0001-81, neste ato representada por seu responsável legal, Maria Teste, inscrito(a) no CPF sob o nº 529.982.247-25, doravante denominada simplesmente CONTRATANTE. CONTRATADA: ORIGEM COMPOSTAGEM, empresa estabelecida à Outra Rua, CEP 78000-000.';
 const parsed=parser.parseContractText(text);
 assert.equal(parsed.data.legalName,'EMPRESA EXEMPLO LTDA');
 assert.equal(parsed.data.street,'Rua X');assert.equal(parsed.data.streetNumber,'501');
 assert.equal(parsed.data.neighborhood,'Distrito Industrial');assert.equal(parsed.data.city,'Cuiabá');assert.equal(parsed.data.state,'MT');
 assert.equal(parsed.data.cep,undefined);assert.ok(parsed.missing.includes('CEP'));
 const withCep=parser.parseContractText(text.replace('Cuiabá/MT inscrita','Cuiabá/MT, CEP 78.000-000 inscrita'));
 assert.equal(withCep.data.cep,'78000000');
});

test('renders the collection address from the contract, preserving city, UF and reference',()=>{
 const {contractCollectionAddress}=load('../lib/collection-address.ts');
 const row={street:'Rua da Sede',streetNumber:'100',complement:null,neighborhood:'Centro',city:'Cuiabá',state:'MT',cep:'78000000'};
 const linked=contractCollectionAddress({...row,legalData:JSON.stringify({representativeName:'Maria Teste',collectionAddress:'Av. Teste, nº 500, Boa Esperança, Cuiabá/MT, Bloco B, CEP 78.049-941'})});
 assert.equal(linked.address,'Av. Teste, 500 — Bloco B — Boa Esperança — Cuiabá/MT — 78049-941');
 assert.equal(linked.contactName,'Maria Teste');
 assert.equal(contractCollectionAddress({...row,legalData:null}).address,'Rua da Sede, 100 — Centro — Cuiabá/MT — 78000-000');
 const legacy=contractCollectionAddress({...row,legalData:JSON.stringify({collectionAddress:'Retirar no depósito da filial'})});
 assert.deepEqual(legacy,{address:'Retirar no depósito da filial',contactName:'',review:true});
});
