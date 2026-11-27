import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const transpile = (path) => ts.transpileModule(readFileSync(new URL(path,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const metricsUrl='data:text/javascript;base64,'+Buffer.from(transpile('../lib/environmental-metrics.ts')).toString('base64');
const source=transpile('../lib/client-metrics.ts').replace('"./environmental-metrics"',JSON.stringify(metricsUrl));
const { clientMetrics }=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const a={id:'a',document:'111',legalName:'Cliente A'};
const renewal={id:'renewal',document:'111',legalName:'Cliente A novo'};
const b={id:'b',document:'222',legalName:'Cliente B'};
test('groups the same client across contracts and excludes other clients and unfinished collections',()=>{
 const r=clientMetrics(a,[a,renewal,b],[{client:'renamed',contractId:'a',status:'Realizada',weight:10},{client:'Cliente A novo',contractId:'renewal',status:'Realizada',weight:20},{client:'Cliente B',clientDocument:'222',status:'Realizada',weight:900},{client:'Cliente A',status:'Agendada',weight:50},{client:'Cliente A',status:'Realizada',weight:5}]);
 assert.equal(r.totalKg,35);assert.equal(r.avoidedGasKg,(35*.40)*.77);
});
test('does not match ambiguous legacy names or override an explicit identity',()=>{
 const other={...b,legalName:'Cliente A'};
 assert.equal(clientMetrics(a,[a,other],[{client:'Cliente A',status:'Realizada',weight:9},{client:'Cliente A',clientDocument:'222',status:'Realizada',weight:9}]).totalKg,0);
});
