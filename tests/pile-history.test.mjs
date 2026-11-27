import assert from "node:assert/strict";
import test, { after } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const root = fileURLToPath(new URL("..", import.meta.url));
const vite = await createServer({ appType: "custom", configFile: false, root, server: { middlewareMode: true } });
after(async () => vite.close());

const { normalizePileDates, appendPileMeasurement } = await vite.ssrLoadModule("/lib/pile-history.ts");

test("preserves an older last reading once when upgrading browser data", () => {
  const previous = { id: 3, temperature: 41.2, humidity: 57, measuredAt: "Ontem, 16:15", turnedAt: "28/08" };
  const [migrated] = normalizePileDates([previous], "2026-10-20");
  assert.equal(migrated.measuredAt, "19/10/2026, 16:15");
  assert.equal(migrated.history.length, 1);
  assert.equal(migrated.history[0].temperature, 41.2);
  assert.equal(migrated.history[0].recordedAt, migrated.measuredAt);
  assert.deepEqual(normalizePileDates([migrated], "2026-10-21")[0].history, migrated.history);
});

test("keeps every new reading in newest-first order with its note and author", () => {
  const pile = { id: 1, temperature: 38, humidity: 62, measuredAt: "20/10/2026, 08:00", turnedAt: "10/10", history: [] };
  const first = { id: "m1", recordedAt: "2026-10-20T12:10:00.000Z", temperature: 39.5, humidity: 55, observation: "Revisar amanhã", recordedBy: "Ana" };
  const second = { id: "m2", recordedAt: "2026-10-20T12:30:00.000Z", temperature: 40.7, humidity: 52, observation: "", recordedBy: "Gestor" };
  const updated = appendPileMeasurement(appendPileMeasurement(pile, first, "20/10/2026, 08:10"), second, "20/10/2026, 08:30");
  assert.deepEqual(updated.history, [second, first]);
  assert.equal(updated.temperature, 40.7);
  assert.equal(updated.humidity, 52);
  assert.equal(updated.measuredAt, "20/10/2026, 08:30");
  assert.deepEqual(pile.history, []);
});

test("does not fabricate history for untouched demo piles", () => {
  const [pile] = normalizePileDates([{ id: 8, temperature: 42, humidity: 57, measuredAt: "Hoje, 08:00", turnedAt: "10/10", history: [] }], "2026-10-20");
  assert.deepEqual(pile.history, []);
});
