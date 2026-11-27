import type { Contract } from './contracts';

type DocumentData = Pick<Contract, 'partyType' | 'legalName' | 'document' | 'street' | 'streetNumber' | 'complement' | 'neighborhood' | 'city' | 'state' | 'cep' | 'country' | 'startDate' | 'endDate' | 'drumQuantity' | 'legalDetails'>;
const money = (n: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);
const cents = (n: number) => Math.round(n * 100) / 100;
export function wordFields(data: Pick<DocumentData, 'legalDetails' | 'drumQuantity'>) {
 const l = data.legalDetails;
 return [
  { key: 'weeklyFrequency', label: 'Frequência semanal', value: l?.weeklyFrequency ?? 0, display: String(l?.weeklyFrequency ?? 0) },
  { key: 'drumQuantity', label: 'Quantidade de recipientes', value: data.drumQuantity, display: String(data.drumQuantity) },
  { key: 'pricePerCollection', label: 'Valor por coleta', value: cents(l?.pricePerCollection ?? 0), display: money(l?.pricePerCollection ?? 0) },
  { key: 'minimumCollections', label: 'Mínimo de coletas por mês', value: l?.minimumCollections ?? 0, display: String(l?.minimumCollections ?? 0) },
  { key: 'monthlyMinimum', label: 'Valor mensal mínimo', value: cents((l?.pricePerCollection ?? 0) * (l?.minimumCollections ?? 0)), display: money(cents((l?.pricePerCollection ?? 0) * (l?.minimumCollections ?? 0))) },
  { key: 'additionalKgPrice', label: 'Valor adicional por kg', value: cents(l?.additionalKgPrice ?? 0), display: money(l?.additionalKgPrice ?? 0) },
  { key: 'termMonths', label: 'Vigência em meses', value: l?.termMonths ?? 0, display: String(l?.termMonths ?? 0) },
 ];
}
export function currentWords(data: Pick<DocumentData, 'legalDetails' | 'drumQuantity'>, key: string) {
 const field = wordFields(data).find((item) => item.key === key);
 const saved = data.legalDetails?.words?.[key];
 return field && saved?.value === field.value ? saved.text.trim() : '';
}
export function cleanWords(data: Pick<DocumentData, 'legalDetails' | 'drumQuantity'>) {
 return Object.fromEntries(wordFields(data).map((field) => [field.key, { value: field.value, text: currentWords(data, field.key) }]));
}
const validDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(`${v}T12:00:00Z`).toISOString().slice(0, 10) === v;
export function missingDocumentFields(data: DocumentData): string[] {
 const l = data.legalDetails;
 const missing: string[] = [];
 const required = (ok: unknown, label: string) => { if (!ok) missing.push(label); };
 const text = (value?: string | null) => Boolean(value?.trim());
 required(text(data.legalName), 'Razão social / nome');
 required((data.document ?? '').replace(/\D/g, '').length === (data.partyType === 'company' ? 14 : 11), 'CNPJ / CPF do contratante');
 for (const [key, label] of Object.entries({ street: 'Logradouro da sede', streetNumber: 'Número da sede', neighborhood: 'Bairro da sede', city: 'Cidade da sede', state: 'UF da sede', cep: 'CEP da sede', country: 'País da sede' })) required(text(data[key as keyof typeof data] as string), label);
 required(text(l?.representativeName), 'Nome do responsável legal');
 required((l?.representativeCpf ?? '').replace(/\D/g, '').length === 11, 'CPF do responsável legal');
 required(text(l?.collectionAddress), 'Endereço da coleta');
 required(Number.isInteger(l?.weeklyFrequency) && l!.weeklyFrequency >= 1 && l!.weeklyFrequency <= 7, 'Frequência semanal (1 a 7)');
 required(Number.isInteger(data.drumQuantity) && data.drumQuantity > 0, 'Quantidade de recipientes');
 required(text(l?.capacity), 'Capacidade do recipiente');
 required(l?.supplier === 'CONTRATANTE' || l?.supplier === 'CONTRATADA', 'Fornecedor dos recipientes');
 required(Number.isFinite(l?.pricePerCollection) && l!.pricePerCollection > 0, 'Valor por coleta');
 required(Number.isInteger(l?.minimumCollections) && l!.minimumCollections > 0, 'Mínimo de coletas por mês');
 required(Number.isFinite(l?.additionalKgPrice) && l!.additionalKgPrice >= 0, 'Valor adicional por kg');
 required(Number.isInteger(l?.termMonths) && l!.termMonths > 0, 'Vigência em meses');
 required(validDate(data.startDate), 'Data de início');
 required(validDate(data.endDate), 'Data de término');
 required(validDate(l?.signatureDate ?? ''), 'Data de assinatura');
 if (validDate(data.startDate) && validDate(data.endDate)) required(data.endDate >= data.startDate, 'Término igual ou posterior ao início');
 for (const field of wordFields(data)) required(currentWords(data, field.key), `${field.label} por extenso (preencher/revisar)`);
 return missing;
}
function date(v: string) { return v.split('-').reverse().join('/'); }
function doc(v: string, company = false) {
 const digits = v.replace(/\D/g, '');
 return company ? digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
}
export function documentVariables(data: DocumentData): Record<string, string> {
 const missing = missingDocumentFields(data);
 if (missing.length) throw new Error(`Preencha ou revise: ${missing.join('; ')}.`);
 const l = data.legalDetails!;
 const fields = wordFields(data);
 const expanded = (key: string) => { const field = fields.find((item) => item.key === key)!; return `${field.display} (${currentWords(data, key)})`; };
 return {
  CONTRATANTE_RAZAO_SOCIAL: data.legalName,
  CONTRATANTE_ENDERECO_SEDE: `${data.street}, nº ${data.streetNumber}${data.complement ? `, ${data.complement}` : ''}, ${data.neighborhood}, ${data.city}/${data.state}, CEP ${data.cep.replace(/^(\d{5})(\d{3})$/, '$1-$2')}, ${data.country}`,
  CONTRATANTE_TIPO_DOC: data.partyType === 'company' ? 'CNPJ' : 'CPF',
  CONTRATANTE_DOCUMENTO: doc(data.document, data.partyType === 'company'),
  CONTRATANTE_REPRESENTANTE_NOME: l.representativeName,
  CONTRATANTE_REPRESENTANTE_CPF: doc(l.representativeCpf),
  FREQUENCIA_SEMANAL: expanded('weeklyFrequency'), ENDERECO_COLETA: l.collectionAddress,
  QTD_RECIPIENTES: expanded('drumQuantity'), CAPACIDADE_RECIPIENTE: l.capacity, FORNECEDOR_RECIPIENTE: l.supplier,
  VALOR_POR_COLETA: expanded('pricePerCollection'), QTD_MINIMA_COLETAS_MES: expanded('minimumCollections'),
  VALOR_MENSAL_MINIMO: expanded('monthlyMinimum'), VALOR_KG_ADICIONAL: expanded('additionalKgPrice'),
  PRAZO_VIGENCIA_MESES: expanded('termMonths'), DATA_INICIO_VIGENCIA: date(data.startDate), DATA_FIM_VIGENCIA: date(data.endDate),
  DATA_ASSINATURA_EXTENSO: new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Cuiaba', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(`${l.signatureDate}T12:00:00-04:00`)),
 };
}
export function fillContractTemplate(template: string, data: DocumentData) {
 const variables = documentVariables(data);
 return template.replace(/\{\{([A-Z_]+)\}\}/g, (_, key: string) => {
  if (!(key in variables)) throw new Error(`Variável desconhecida: ${key}`);
  return variables[key];
 });
}
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export function printDocumentHtml(template: string, data: DocumentData) {
 const filled = fillContractTemplate(template, data);
 const marker = '\nContratante:\n';
 const split = filled.indexOf(marker);
 if (split < 0) throw new Error('Bloco de assinaturas ausente no modelo.');
 const body = filled.slice(0, split).split('\n').filter(Boolean).map((line, index) => index === 0 ? `<h1>${escapeHtml(line)}</h1>` : /^[IVX]+ - /.test(line) ? `<h2>${escapeHtml(line)}</h2>` : `<p>${escapeHtml(line)}</p>`).join('\n');
 const signature = filled.slice(split).trim();
 return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title></title><style>
 @page { size:A4; margin:0; }
 * { box-sizing:border-box; } html { background:#ebe8e3; } body { margin:0; color:#111; font:12pt/1.5 'Times New Roman',serif; }
 main { width:210mm; min-height:297mm; margin:16px auto; padding:20mm 18mm; background:white; }
 h1 { text-align:center; font-size:14pt; margin:0 0 20pt; } h2 { font-size:12pt; margin:16pt 0 7pt; break-after:avoid; page-break-after:avoid; }
 p { margin:0 0 8pt; text-align:justify; overflow-wrap:anywhere; orphans:3; widows:3; }
 .signatures { break-inside:avoid; page-break-inside:avoid; white-space:pre-line; line-height:1.7; margin-top:24pt; }
 @media print { html,body { background:white; } main { width:auto; min-height:0; padding:20mm 18mm; margin:0; box-decoration-break:clone; -webkit-box-decoration-break:clone; } }
 </style></head><body><main>${body}<section class="signatures">${escapeHtml(signature)}</section></main></body></html>`;
}
