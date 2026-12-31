// Checks src/lib/monthText.js: the words behind the Cities screen. Runs every
// city × 12 months of the real bundle (src/generated/travel-core.json) and
// asserts no empty, undefined or NaN text, sane lengths and the plan §3 words,
// plus unit cases for the helpers. Plain node: monthText.js is pure.
// Run: node scripts/test-monthtext.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import * as T from '../src/lib/monthText.js';

const require = createRequire(import.meta.url);
const core = require('../src/generated/travel-core.json');

let failed = 0;
let passed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${e.message}`);
  }
}

// The app's Score (data.svelte.js qolFor, women's safety off), re-derived here
// so this test needs no Svelte.
const S = core.settings;
const W = { weather: 0.35, safety: 0.24, air: 0.18, season: 0.13, events: 0.1 };
const floor = (s) => (s >= (S.safety_floor_threshold ?? 55) ? 1 : (S.safety_floor_min ?? 0.6) + (1 - (S.safety_floor_min ?? 0.6)) * (s / (S.safety_floor_threshold ?? 55)));
function qol(c, m) {
  const x = c.months[m];
  const s = c.safety?.score ?? 50;
  return Math.max(0, floor(s) * (W.weather * x.weather + W.safety * s + W.air * x.air + W.season * x.seasonScore + W.events * x.eventScore));
}
const cities = core.cities;
const scoresOf = (c) => c.months.map((_, m) => qol(c, m));
const bands = [...(S.safety_bands ?? [])].sort((a, b) => b.min - a.min);
const safetyLabel = (s) => bands.find((b) => s >= b.min)?.label ?? '';
const fmtTempC = (f) => `${Math.round(((f - 32) * 5) / 9)}°C`;

const BANNED = [/undefined/, /NaN/, /\bnull\b/, /—/, /\bband\b/i, /\bQoL\b/, /best value/i, /\[object/];
function clean(label, s, { min = 3, max = 140, empty = false } = {}) {
  assert.equal(typeof s, 'string', `${label}: not a string`);
  if (empty && s === '') return;
  assert.ok(s.length >= min, `${label}: too short "${s}"`);
  assert.ok(s.length <= max, `${label}: too long (${s.length}) "${s}"`);
  for (const re of BANNED) assert.ok(!re.test(s), `${label}: ${re} in "${s}"`);
  assert.ok(/^[A-Z0-9]/.test(s), `${label}: not sentence case "${s}"`);
  assert.ok(!/\s{2,}/.test(s), `${label}: double space "${s}"`);
}

test(`every city × 12 months has clean finding, outlook, verdict, reasons and swim line (${cities.length} cities)`, () => {
  let n = 0;
  const longest = { finding: 0, outlook: 0, reason: 0 };
  for (const c of cities) {
    const q = scoresOf(c);
    clean(`${c.name} best`, T.bestText(q), { max: 160 });
    clean(`${c.name} year`, T.yearSummary(q), { max: 160 });
    for (let m = 0; m < 12; m++) {
      const tag = `${c.name} ${T.MONTHS[m]}`;
      const f = T.finding(c, m, q);
      const o = T.outlook(c, m, q);
      clean(`${tag} finding`, f, { max: 120 });
      clean(`${tag} outlook`, o, { max: 90 });
      assert.ok(f.endsWith('.') && o.endsWith('.'), `${tag}: no full stop`);
      assert.ok(!/\.\./.test(f), `${tag}: double full stop "${f}"`);
      clean(`${tag} verdict`, T.verdictText(m, q[m]), { max: 40 });
      for (const units of [{}, { fmtTemp: fmtTempC, safetyLabel, swim: true }]) {
        const r = T.reasons(c, m, units);
        assert.ok(r.pro.length + r.con.length >= 3, `${tag}: only ${r.pro.length + r.con.length} reasons`);
        for (const s of [...r.pro, ...r.con]) {
          clean(`${tag} reason`, s, { max: 80 });
          longest.reason = Math.max(longest.reason, s.length);
        }
      }
      clean(`${tag} swim`, T.swimLine(c, m), { empty: !c.swim, max: 280 }); // may carry the city's own note
      longest.finding = Math.max(longest.finding, f.length);
      longest.outlook = Math.max(longest.outlook, o.length);
      n++;
    }
  }
  assert.equal(n, cities.length * 12);
  console.log(`      longest finding ${longest.finding}, outlook ${longest.outlook}, reason ${longest.reason} characters`);
});

test('every month groups every city exactly once, cheapest first in each colour', () => {
  for (let m = 0; m < 12; m++) {
    const groups = T.groupCities(cities, m, { score: qol, cost: (c, i) => c.months[i].cost1 });
    const all = groups.flatMap((g) => g.cities);
    assert.equal(all.length, cities.length);
    assert.equal(new Set(all).size, cities.length);
    assert.deepEqual(groups.map((g) => g.band), T.BANDS.filter((b) => groups.some((g) => g.band === b)));
    for (const g of groups) {
      clean(`${m} ${g.band} heading`, g.heading, { max: 30 });
      clean(`${m} ${g.band} note`, g.note, { max: 40 });
      assert.equal(g.rest, g.band === 'bad');
      for (const c of g.cities) assert.equal(T.bandOf(qol(c, m)), g.band);
      for (let i = 1; i < g.cities.length; i++) assert.ok(g.cities[i - 1].months[m].cost1 <= g.cities[i].months[m].cost1, `${g.heading} not cheapest first`);
    }
  }
});

test('month ranges read plainly and wrap the year', () => {
  assert.equal(T.monthRanges([4, 5, 6, 9]), 'May to July and October');
  assert.equal(T.monthRanges([0, 1]), 'January and February');
  assert.equal(T.monthRanges([10, 11, 0, 1]), 'November to February');
  assert.equal(T.monthRanges([0, 2, 4]), 'January, March and May');
  assert.equal(T.monthRanges([0, 1, 5]), 'January and February, and June');
  assert.equal(T.monthRanges([...Array(12).keys()]), 'every month');
  assert.equal(T.monthRanges([]), '');
});

test('good runs, next good month and the outlook', () => {
  const q = [90, 80, 70, 60, 60, 80, 80, 80, 60, 60, 60, 88];
  assert.equal(T.goodRunEnd(q, 11), 2);
  assert.equal(T.goodRunLength(q, 11), 3);
  assert.equal(T.goodRunLength(q, 2), 0);
  assert.equal(T.goodRunLength(q, 5), 3);
  assert.equal(T.nextGoodMonth(q, 2), 5);
  assert.equal(T.nextGoodMonth(Array(12).fill(50), 0), -1);
  assert.equal(T.goodRunLength(Array(12).fill(80), 4), 12);
  const city = { months: Array.from({ length: 12 }, () => ({ high: 75, rain: 3, airCat: 'Good', risk: 0, riskNote: '', season: 'In' })) };
  city.months[2] = { ...city.months[2], risk: 1, riskNote: 'Typhoon & flooding' };
  assert.equal(T.outlook(city, 0, q), 'Good through February, then typhoons and flooding.');
  assert.equal(T.outlook(city, 1, q), 'Its last good month, then typhoons and flooding.');
  assert.equal(T.outlook(city, 3, q), 'Better from June.');
  assert.equal(T.outlook(city, 7, q), 'Its last good month, then poor.');
  assert.equal(T.outlook(city, 0, Array(12).fill(86)), 'Good all year.');
  assert.equal(T.outlook(city, 0, Array(12).fill(40)), 'No month here scores as good.');
  assert.equal(T.finding(city, 0, q), 'Warm and dry. Good through February, then typhoons and flooding.');
  assert.equal(T.finding(city, 2, q), 'Typhoons and flooding. Better from June.');
});

test('colour words and headings', () => {
  // Decided from the rounded Score: 84.9 shows as 85, so it is great.
  assert.deepEqual([90, 85, 84.9, 84.4, 75, 74, 65, 64].map(T.bandOf), ['great', 'great', 'great', 'good', 'good', 'ok', 'ok', 'bad']);
  assert.equal(T.groupHeading('ok', 11), 'Okay in December');
  assert.equal(T.groupHeading('great', 0), 'Great in January');
  assert.equal(T.groupNote(1), '1 city');
  assert.equal(T.groupNote(12), '12 cities, cheapest first');
  assert.equal(T.verdictText(6, 70), 'July is an okay month here.');
  assert.equal(T.shownInGroup({ cities: Array(7), limit: 6 }), 7);
  assert.equal(T.shownInGroup({ cities: Array(9), limit: 6 }), 6);
  assert.equal(T.shownInGroup({ cities: Array(9), limit: 6 }, true), 9);
});

test('status line', () => {
  assert.equal(T.statusText({ matched: 121, total: 121, good: 41, month: 11, filtered: false }), '41 of 121 cities are great or good in December.');
  assert.equal(T.statusText({ matched: 64, total: 121, good: 30, month: 11, filtered: true }), '64 of 121 cities match. 30 are great or good in December.');
  assert.equal(T.statusText({ matched: 1, total: 121, good: 1, month: 0, filtered: true }), '1 of 121 cities match. 1 is great or good in January.');
  assert.equal(T.statusText({ matched: 0, total: 121, good: 0, month: 0, filtered: true }), 'No cities match these filters.');
});

test('swim line never calls a warm sea cold', () => {
  const sea = (c) => ({ swim: { body: 'sea', name: 'X Beach', months: [6, 7, 8], note: 'Rough seas in winter', water: { c } } });
  const c = Array(12).fill(26);
  c[0] = 14;
  const city = sea(c);
  assert.equal(T.swimLine(city, 6), 'Good for swimming in July. Sea about 26°C (warm).');
  assert.equal(T.swimLine(city, 0), 'Sea about 14°C in January: cold.');
  assert.equal(T.swimLine(city, 1), 'Outside the usual swim season. Rough seas in winter.');
  assert.ok(!/cold/.test(T.swimLine(sea(Array(12).fill(29)), 0)));
  assert.equal(T.swimLine({ swim: { body: 'lake', months: [7], note: '' } }, 0), 'Outside the usual swim season.');
  assert.equal(T.swimLine({ swim: { body: 'lake', months: [7] } }, 6), 'Good for swimming in July.');
  assert.equal(T.swimLine({ swim: null }, 0), '');
  assert.equal(T.swimLine(sea([null, ...Array(11).fill(25)]), 0), 'Outside the usual swim season. Rough seas in winter.');
  // From the shown whole degrees: 17.9 reads as 18°C, so cool.
  assert.deepEqual([15.4, 16, 17.4, 17.9, 19.4, 20, 24.4, 25, 28.4, 29].map(T.waterWord), ['cold', 'bracing', 'bracing', 'cool', 'cool', 'comfortable', 'comfortable', 'warm', 'warm', 'bath-warm']);
});

test('hazard notes read as plain lower-case words', () => {
  assert.equal(T.hazardText('Heatwaves (95F+)'), 'heatwaves');
  assert.equal(T.hazardText('Summer heat & humidity'), 'summer heat and humidity');
  assert.equal(T.hazardText('Typhoon season'), 'typhoon season');
  const notes = new Set(cities.flatMap((c) => c.months.map((x) => x.riskNote).filter(Boolean)));
  for (const n of notes) {
    const t = T.hazardText(n);
    assert.ok(t && /^[a-z]/.test(t) && !/[&/+()]/.test(t), `"${n}" → "${t}"`);
  }
});

console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} month-text checks passed`);
process.exit(failed ? 1 : 0);
