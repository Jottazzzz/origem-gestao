import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const source = readFileSync(new URL('../lib/collection-flow.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { collectionState, migrateCollection } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const item = { date: '2026-11-23', time: '09:00', status: 'Agendada', weight: null, note: '' };
test('changes to overdue at the scheduled Cuiaba time, including the next day', () => {
 assert.equal(collectionState(item, new Date('2026-11-23T12:59:59Z')), 'Agendada');
 assert.equal(collectionState(item, new Date('2026-11-23T13:00:01Z')), 'Atrasada');
 assert.equal(collectionState(item, new Date('2026-11-24T12:00:00Z')), 'Atrasada');
});
test('closed weight and justified unsuccessful attempts stay closed', () => {
 assert.equal(collectionState({...item,status:'Realizada',weight:25}), 'Realizada');
 assert.equal(collectionState({...item,status:'Realizada',outcome:'sem_exito',note:'Cliente ausente'}), 'Realizada');
 assert.equal(collectionState({...item,status:'Realizada'},new Date('2026-11-24T12:00:00Z')), 'Atrasada');
});
test('legacy migration is idempotent and preserves the reason and weight', () => {
 const previous = {...item,status:'Pendente',note:'Portao fechado'};
 const migrated = migrateCollection(previous);
 assert.equal(migrated.status,'Realizada'); assert.equal(migrated.outcome,'sem_exito');
 assert.deepEqual(migrateCollection(migrated),migrated);
 assert.equal(migrateCollection({...item,status:'Realizada',weight:10}).weight,10);
});
