import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const js=ts.transpileModule(readFileSync(new URL('../lib/pile-create.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText;
const {createPile,nextPileNumber}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
test('suggests first available number and allows replacing a removed pile in sorted order',()=>{
 const existing=createPile([],2,'Existente');
 assert.equal(nextPileNumber(existing),1);
 const result=createPile(existing,1,'Reposição');
 assert.deepEqual(result.map(p=>p.id),[1,2]);assert.equal(result[0].unmeasured,true);assert.deepEqual(result[0].history,[]);
 assert.equal(existing.length,1);assert.equal(nextPileNumber(result),3);
 assert.throws(()=>createPile(result,1,''),/já existe/);
 assert.throws(()=>createPile(result,0,''),/positivo/);
});
test('stores a supplied initial measurement without modifying existing history',()=>{
 const reading={id:'r1',temperature:60,humidity:50,recordedAt:'2026-11-24T12:00:00Z',observation:'Inicial',recordedBy:'Admin'};
 const result=createPile([],1,'Norte',reading,'24/11/2026, 08:00');
 assert.deepEqual(result[0].history,[reading]);assert.equal(result[0].unmeasured,false);assert.equal(result[0].temperature,60);
 assert.throws(()=>createPile([],1,'',{...reading,humidity:101}),/entre 0 e 100/);
});
