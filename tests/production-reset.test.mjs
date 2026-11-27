import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {loadProductionStorage,productionKey} from '../lib/production-storage.ts';

test('nova instalação não contém contas ou dados de teste',()=>{
 const db=new DatabaseSync(':memory:');try{
 db.exec('PRAGMA foreign_keys=ON');const dir=new URL('../drizzle/',import.meta.url);
 for(const f of readdirSync(dir).filter(n=>n.endsWith('.sql')).sort())db.exec(readFileSync(new URL(f,dir),'utf8'));
 for(const t of ['users','user_sessions','contracts','contract_events','operation_collections','route_closures','audit_events','piles','pile_measurements','pile_turns'])assert.equal(db.prepare('select count(*) n from '+t).get().n,0,t);
 assert.deepEqual(db.prepare('select name from profiles order by name').all().map(r=>r.name),['Administrador','Gestor','Motorista','Suporte']);
 }finally{db.close()}
});
test('saneamento preserva estrutura, remove leituras e não apaga novos registros',()=>{
 const map=new Map();const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 map.set('origem-mvp',JSON.stringify({threshold:55,margin:5,piles:[{id:9,name:'Pátio sul',temperature:70,turnedAt:'15/11',history:[{}]}],audit:[{}],collections:[{}],acknowledgedAlerts:['x']}));
 const clean=loadProductionStorage(storage);assert.equal(clean.threshold,55);assert.deepEqual(clean.audit,[]);assert.deepEqual(clean.acknowledgedAlerts,[]);assert.equal(clean.collections,undefined);assert.equal(clean.piles.length,1);assert.equal(clean.piles[0].name,'Pátio sul');assert.equal(clean.piles[0].id,9);assert.ok(clean.piles[0].unmeasured);assert.deepEqual(clean.piles[0].history,[]);assert.equal(clean.piles[0].turnedAt,'Sem registro');
 clean.piles[0].history.push({temperature:53});storage.setItem(productionKey,JSON.stringify(clean));storage.setItem('origem-mvp','{}');assert.deepEqual(loadProductionStorage(storage),clean);assert.ok(!map.has('origem-mvp'));
 map.clear();assert.deepEqual(loadProductionStorage(storage).piles,[]);
});
