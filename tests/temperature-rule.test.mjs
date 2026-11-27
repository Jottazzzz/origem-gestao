import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync(new URL('../lib/temperature-rule.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { temperatureRange, temperatureStatus } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
test('ideal band includes both endpoints and rejects both sides', () => {
 assert.deepEqual(temperatureRange(60,5),{min:55,max:65});
 for (const value of [55,60,65]) assert.equal(temperatureStatus(value,60,5),'Dentro da faixa');
 for (const value of [54.9,65.1]) assert.equal(temperatureStatus(value,60,5),'Fora da faixa');
});
test('changing base or margin reclassifies the same measurement', () => {
 assert.equal(temperatureStatus(50,60,5),'Fora da faixa');
 assert.equal(temperatureStatus(50,50,5),'Dentro da faixa');
 assert.equal(temperatureStatus(50,60,10),'Dentro da faixa');
 assert.equal(temperatureStatus(60,60,0),'Dentro da faixa');
 assert.equal(temperatureStatus(60.1,60,0),'Fora da faixa');
 assert.deepEqual(temperatureRange(60.1,0.2),{min:59.9,max:60.3});
});
