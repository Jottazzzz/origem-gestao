import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
const js = ts.transpileModule(readFileSync(new URL('../lib/collection-queue.ts', import.meta.url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const { collectionQueue } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const item = (id, status, date, time = '09:00') => ({ id, status, date, time, client: 'Cliente ' + id, route: '', address: 'Centro' });
const items = [item(1, 'Agendada', '2026-12-15'), item(2, 'Realizada', '2026-11-23'), item(3, 'Atrasada', '2026-11-24'), item(4, 'Agendada', '2026-11-30'), item(5, 'Atrasada', '2026-11-20'), item(6, 'Atrasada', '2026-11-20', '08:00')];
test('shows the global open queue, prioritizes overdue and sorts by date and time without mutating input', () => {
 assert.deepEqual(collectionQueue(items).map((i) => i.id), [6, 5, 3, 4, 1]);
 assert.deepEqual(items.map((i) => i.id), [1, 2, 3, 4, 5, 6]);
});
test('filters completed records explicitly and preserves the driver restriction', () => {
 assert.deepEqual(collectionQueue(items, 'Realizada').map((i) => i.id), [2]);
 assert.deepEqual(collectionQueue(items, 'Realizada', '', true), []);
 assert.deepEqual(collectionQueue(items, 'Agendada', 'cliente 1').map((i) => i.id), [1]);
});
