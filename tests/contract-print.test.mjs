import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const moduleAt = async (path) => import('data:text/javascript;base64,' + Buffer.from(ts.transpileModule(readFileSync(new URL(path, import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText).toString('base64'));
const { wordFields, cleanWords, missingDocumentFields, fillContractTemplate, printDocumentHtml } = await moduleAt('../lib/contract-print.ts');
const { CONTRACT_TEMPLATE } = await moduleAt('../lib/contract-template.ts');
const fixture = () => {
 const data = { partyType: 'company', legalName: 'EMPRESA DE TESTE LTDA', document: '12345678000199', street: 'Rua de teste', streetNumber: '10', complement: '', neighborhood: 'Centro', city: 'Cuiabá', state: 'MT', cep: '78000000', country: 'Brasil', startDate: '2026-11-24', endDate: '2027-11-23', drumQuantity: 15,
 legalDetails: { representativeName: 'Responsável de teste', representativeCpf: '12345678900', collectionAddress: 'Avenida de coleta, 100', weeklyFrequency: 1, capacity: '50L', supplier: 'CONTRATANTE', pricePerCollection: 200, minimumCollections: 4, additionalKgPrice: 0.26, termMonths: 12, signatureDate: '2026-11-23' } };
 const texts = ['uma', 'quinze', 'duzentos reais', 'quatro', 'oitocentos reais', 'vinte e seis centavos', 'doze'];
 data.legalDetails.words = Object.fromEntries(wordFields(data).map((f, i) => [f.key, { value: f.value, text: texts[i] }]));
 return data;
};
test('fills the entire supplied model, both client name references and signatures', () => {
 const data = fixture();
 assert.deepEqual(missingDocumentFields(data), []);
 const text = fillContractTemplate(CONTRACT_TEMPLATE, data);
 assert.doesNotMatch(text, /\{\{/);
 assert.equal((text.match(/EMPRESA DE TESTE LTDA/g) || []).length, 3);
 assert.match(text, /R\$\s*800,00 \(oitocentos reais\)/);
 assert.match(text, /Cuiabá\/MT, 23 de novembro de 2026\./);
 for (const title of ['I - OBJETO', 'VII - PRAZO', 'XIV - FORO', '10.12.', '11.10.', 'Testemunhas:']) assert.ok(text.includes(title));
 assert.match(text, /Pix a configurar/);
});
test('lists missing fields and refuses generation for legacy or incomplete records', () => {
 const data = fixture(); delete data.legalDetails;
 const missing = missingDocumentFields(data);
 assert.ok(missing.includes('Nome do responsável legal'));
 assert.ok(missing.includes('Endereço da coleta'));
 assert.throws(() => printDocumentHtml(CONTRACT_TEMPLATE, data), /Preencha ou revise/);
});
test('rejects and clears stale extenso when a numeric source changes, including computed monthly minimum', () => {
 const data = fixture(); data.legalDetails.pricePerCollection = 250;
 const missing = missingDocumentFields(data);
 assert.ok(missing.includes('Valor por coleta por extenso (preencher/revisar)'));
 assert.ok(missing.includes('Valor mensal mínimo por extenso (preencher/revisar)'));
 assert.equal(cleanWords(data).monthlyMinimum.text, '');
 assert.equal(cleanWords(data).monthlyMinimum.value, 1000);
 assert.equal(cleanWords(data).weeklyFrequency.text, 'uma');
});
test('allows zero additional fee with reviewed text and rejects invalid dates', () => {
 const data = fixture(); data.legalDetails.additionalKgPrice = 0;
 data.legalDetails.words.additionalKgPrice = { value: 0, text: 'zero reais' };
 assert.deepEqual(missingDocumentFields(data), []);
 data.legalDetails.signatureDate = '2026-02-30';
 assert.ok(missingDocumentFields(data).includes('Data de assinatura'));
});
test('escapes client input and isolates A4 print styles with a grouped signature block', () => {
 const data = fixture(); data.legalName = '<script>alert(1)</script> & Empresa';
 const html = printDocumentHtml(CONTRACT_TEMPLATE, data);
 assert.doesNotMatch(html, /<script>/);
 assert.match(html, /&lt;script&gt;/);
 assert.match(html, /@page \{ size:A4; margin:0;/);
 assert.match(html, /padding:20mm 18mm/);
 assert.match(html, /<title><\/title>/);
 assert.match(html, /class="signatures"/);
 assert.match(html, /break-inside:avoid/);
 assert.match(html, /lang="pt-BR"/);
});
