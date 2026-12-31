// Checks the sea-temperature helpers in src/lib/water.js.
// Run: node scripts/test-water.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { waterC, waterBand, formatWater, waterYear, WATER_BANDS } from '../src/lib/water.js';

let failed = 0;
function test(name, fn) {
  try {
    fn();
    console.log(`  ok  ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${e.message}`);
  }
}

const YEAR = [13.5, 13.0, 13.3, 14.4, 17.0, 20.6, 23.8, 25.3, 23.7, 20.9, 17.3, 14.9];
const sea = { name: 'Barcelona', swim: { body: 'sea', months: [6, 7, 8, 9, 10], water: { c: YEAR } } };

test('waterYear: the 12 values, or null', () => {
  assert.deepEqual(waterYear(sea), YEAR);
  assert.equal(waterYear({ swim: { body: 'lake', months: [7] } }), null);
  assert.equal(waterYear({ swim: { body: 'sea', water: null } }), null);
  assert.equal(waterYear({ swim: null }), null);
  assert.equal(waterYear(null), null);
  assert.equal(waterYear({ swim: { water: { c: YEAR.slice(0, 11) } } }), null);
  assert.equal(waterYear({ swim: { water: { c: [...YEAR.slice(0, 11), null] } } }), null);
});

test('waterC: month by 0-based index', () => {
  assert.equal(waterC(sea, 0), 13.5);
  assert.equal(waterC(sea, 7), 25.3);
  assert.equal(waterC(sea, 11), 14.9);
  assert.equal(waterC(sea, 12), null);
  assert.equal(waterC(sea, -1), null);
  assert.equal(waterC(sea, 1.5), null);
  assert.equal(waterC({ swim: { body: 'river' } }, 6), null);
});

test('waterBand: decided from the shown whole degrees, lower bound inclusive', () => {
  const id = (c) => waterBand(c)?.id;
  assert.equal(id(-1.5), 'cold');
  assert.equal(id(15.4), 'cold');
  assert.equal(id(15.5), 'bracing'); // shown as 16°C
  assert.equal(id(17.4), 'bracing');
  assert.equal(id(17.9), 'cool'); // shown as 18°C
  assert.equal(id(18), 'cool');
  assert.equal(id(19.4), 'cool');
  assert.equal(id(19.9), 'comfortable'); // shown as 20°C
  assert.equal(id(24.4), 'comfortable');
  assert.equal(id(24.9), 'warm');
  assert.equal(id(28.4), 'warm');
  assert.equal(id(28.9), 'bath');
  assert.equal(id(33), 'bath');
  assert.deepEqual(waterBand(21), { id: 'comfortable', label: 'Comfortable' });
  assert.equal(waterBand(null), null);
  assert.equal(waterBand(NaN), null);
  assert.deepEqual(WATER_BANDS.map((b) => b.label), ['Cold', 'Bracing', 'Cool', 'Comfortable', 'Warm', 'Bath-warm']);
});

test('formatWater: whole degrees in C or F', () => {
  assert.equal(formatWater(24.4, 'C'), '24°C');
  assert.equal(formatWater(24.5, 'C'), '25°C');
  assert.equal(formatWater(23.9), '24°C');
  assert.equal(formatWater(23.9, 'F'), '75°F');
  assert.equal(formatWater(20, 'F'), '68°F');
  assert.equal(formatWater(5, 'C'), '5°C');
});

test('formatWater: under 5 °C says so instead of a number', () => {
  assert.equal(formatWater(4.9, 'C'), 'under 5°C');
  assert.equal(formatWater(-1.2, 'F'), 'under 41°F');
  assert.equal(formatWater(null), '');
  assert.equal(formatWater(undefined, 'F'), '');
});

test('real core bundle: every sea city has 12 numbers or an explicit null', () => {
  let core;
  try {
    core = JSON.parse(readFileSync(new URL('../src/generated/travel-core.json', import.meta.url), 'utf8'));
  } catch {
    console.log('      (src/generated/travel-core.json not built yet; skipped)');
    return;
  }
  for (const c of core.cities) {
    if (c.swim?.body !== 'sea') {
      assert.equal(waterYear(c), null, `${c.name}: water numbers on a ${c.swim?.body ?? 'non-swim'} city`);
      continue;
    }
    assert.ok('water' in c.swim, `${c.name}: sea city without swim.water`);
    if (c.swim.water !== null) assert.ok(waterYear(c), `${c.name}: swim.water.c is not 12 numbers`);
  }
});

if (failed) {
  console.log(`\n${failed} failed`);
  process.exit(1);
}
console.log('\nwater helpers ok');
