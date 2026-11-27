import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync(new URL('../lib/environmental-metrics.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { environmentalMetrics } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
test('uses only valid weights of successfully closed collections and discounts before multiplying', () => {
 const result=environmentalMetrics([{status:'Realizada',weight:100},{status:'Realizada',weight:50},{status:'Agendada',weight:999},{status:'Atrasada',weight:999},{status:'Realizada',weight:null,outcome:'sem_exito'},{status:'Realizada',weight:NaN}]);
 assert.equal(result.totalKg,150); assert.equal(result.avoidedGasKg,(150*0.40)*0.77);
 assert.deepEqual(environmentalMetrics([]),{totalKg:0,avoidedGasKg:0});
});
test('reflects corrections without accumulating the old weight again', () => {
 assert.equal(environmentalMetrics([{status:'Realizada',weight:120}]).avoidedGasKg,(120*0.40)*0.77);
});
