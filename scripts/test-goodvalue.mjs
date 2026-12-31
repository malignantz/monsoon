// Checks src/lib/goodValue.js, the "Good value" mark: great or good this month
// at a price in the cheapest third of ALL cities (for one, in US dollars).
//   - every month has some marked cities (and prints the count per month)
//   - the mark does not change with filters, party size or currency
//   - ties at the cut are decided the same way whatever the list order
//   - the filter in the registry gives exactly the marked cities, keeps the
//     retired sort=value / cw= keys out of it, and round-trips through the URL
// Run: node scripts/test-goodvalue.mjs
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import * as G from '../src/lib/goodValue.js';

let failed = 0;
let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${e.message}`);
  }
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const twelve = [...Array(12).keys()];

// ── Pure rule, synthetic cities ──
const city = (key, costs) => ({ key, months: twelve.map((m) => ({ cost1: costs[m % costs.length], cost2: costs[m % costs.length] * 1.6 })) });

await test('the cut is the price at rank ceil(N/3); every city at or under it passes', () => {
  const list = [1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800].map((v, i) => city(`c${i}`, [v]));
  assert.equal(G.valueCut(list, 0), 1200);
  const cheap = list.filter((c) => G.inCheapestThird(c, 0, list)).map((c) => c.key);
  assert.deepEqual(cheap, ['c0', 'c1', 'c2']);
});

await test('ties at the cut: equal prices get the same answer, in any list order', () => {
  const base = [900, 1000, 1200, 1200, 1200, 1500, 1600, 1700, 1800].map((v, i) => city(`t${i}`, [v]));
  const want = base.filter((c) => G.inCheapestThird(c, 0, base)).map((c) => c.key).sort();
  assert.deepEqual(want, ['t0', 't1', 't2', 't3', 't4'], 'all three cities at 1200 pass together');
  for (let r = 0; r < 20; r++) {
    const shuffled = [...base].sort(() => Math.random() - 0.5);
    const got = shuffled.filter((c) => G.inCheapestThird(c, 0, shuffled)).map((c) => c.key).sort();
    assert.deepEqual(got, want);
  }
});

await test('the Score half uses the rounded Score (74.5 counts as 75, good)', () => {
  const list = [1000, 2000, 3000].map((v, i) => city(`s${i}`, [v]));
  assert.equal(G.isGoodValue(list[0], 0, 74.5, list), true);
  assert.equal(G.isGoodValue(list[0], 0, 74.4, list), false);
  assert.equal(G.isGoodValue(list[1], 0, 95, list), false, 'not in the cheapest third');
});

await test('words: the mark is "Good value", never "Best Value", no em dashes', () => {
  for (const s of [G.GOOD_VALUE, G.GOOD_VALUE_RULE, ...twelve.map(G.goodValueLine)]) {
    assert.ok(!/best value/i.test(s) && !/—/.test(s), s);
    assert.ok(/^Good value/.test(s), s);
  }
});

// ── Real data, through the app's own modules ──
const server = await createServer({ logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const D = await server.ssrLoadModule('/src/lib/data.svelte.js');
  const F = await server.ssrLoadModule('/src/lib/filters.svelte.js');
  const { cities, prefs } = D;
  prefs.party = 'solo';
  prefs.currency = 'USD';
  prefs.womensSafety = false;
  const marked = (m) => cities.filter((c) => D.goodValueAt(c, m)).map((c) => c.key);
  const base = twelve.map(marked);

  await test(`every month has a useful set of marked cities (of ${cities.length})`, () => {
    const counts = base.map((k) => k.length);
    console.log(`      per month: ${MONTHS.map((n, m) => `${n} ${counts[m]}`).join(', ')}`);
    for (let m = 0; m < 12; m++) {
      assert.ok(counts[m] >= 10, `${MONTHS[m]}: only ${counts[m]}`);
      assert.ok(counts[m] <= Math.ceil(cities.length / 3) + 5, `${MONTHS[m]}: ${counts[m]} is more than a third`);
    }
  });

  await test('every marked city is great or good and in the cheapest third that month', () => {
    for (let m = 0; m < 12; m++) {
      const sorted = cities.map((c) => c.months[m].cost1).sort((a, b) => a - b);
      const cut = sorted[Math.ceil(sorted.length / 3) - 1];
      for (const c of cities) {
        const want = Math.round(D.qolFor(c, m)) >= 75 && c.months[m].cost1 <= cut;
        assert.equal(D.goodValueAt(c, m), want, `${c.key} ${MONTHS[m]}`);
      }
    }
  });

  await test('the mark does not change with party size or currency', () => {
    for (const party of ['solo', 'couple'])
      for (const currency of ['USD', 'EUR', 'GBP', 'CAD', 'AUD']) {
        prefs.party = party;
        prefs.currency = currency;
        for (let m = 0; m < 12; m++) assert.deepEqual(marked(m), base[m], `${party}/${currency} ${MONTHS[m]}`);
      }
    prefs.party = 'solo';
    prefs.currency = 'USD';
  });

  await test('filters never change who has the mark: Good value plus another filter = the intersection', () => {
    const others = [
      { maxBudget: 1500 },
      { regions: ['SE Asia'] },
      { minScore: 85 },
      { maxRain: 8, air: 'moderate' },
      { minSafety: 70, nonSchengen: true }
    ];
    for (const extra of others)
      for (let m = 0; m < 12; m++) {
        const ctx = { ...F.filterCtx(m) };
        const without = F.applyFilters(cities, ctx, { ...F.defaultFilterValues(), ...extra }).map((c) => c.key);
        const withGv = F.applyFilters(cities, ctx, { ...F.defaultFilterValues(), ...extra, goodValue: true }).map((c) => c.key);
        const want = without.filter((k) => base[m].includes(k));
        assert.deepEqual(withGv, want, `${JSON.stringify(extra)} ${MONTHS[m]}`);
      }
  });

  await test('the filter gives exactly the marked cities, in both views, with a count', () => {
    const f = F.FILTER_BY_ID.goodValue;
    assert.ok(f && f.kind === 'toggle' && f.views.includes('cities') && f.views.includes('year'));
    assert.equal(F.placementOf(f, F.filterCtx(0), F.defaultFilterValues()), 'primary');
    for (let m = 0; m < 12; m++) {
      const ctx = F.filterCtx(m);
      const vals = { ...F.defaultFilterValues(), goodValue: true };
      assert.deepEqual(F.applyFilters(cities, ctx, vals).map((c) => c.key), base[m]);
      assert.equal(F.countFor('goodValue', true, cities, ctx, F.defaultFilterValues()), base[m].length);
    }
    assert.equal(F.chipText(f, F.filterCtx(2), { goodValue: true }), 'Good value in March');
  });

  await test('a stay passes Good value only when every month of it is good value', () => {
    const vals = { ...F.defaultFilterValues(), goodValue: true };
    for (const c of cities)
      for (const start of [0, 5, 10])
        for (const len of [1, 3]) {
          const want = twelve.slice(0, len).every((j) => base[(start + j) % 12].includes(c.key));
          assert.equal(F.stayPassesFilters(c, start, len, F.filterCtx(start), vals), want, `${c.key} ${start}+${len}`);
        }
  });

  await test('URL: gv=1 round-trips; sort=value and cw= are not read as this filter', () => {
    const ctx = F.filterCtx(0);
    const got = F.filtersFromQuery(new URLSearchParams('gv=1&b=2500'), ctx);
    assert.equal(got.goodValue, true);
    const q = new URLSearchParams();
    F.writeFiltersToQuery(q, { ...F.defaultFilterValues(), ...got }, ctx);
    assert.equal(q.toString(), 'b=2500&gv=1');
    assert.equal(F.filtersFromQuery(new URLSearchParams('sort=value&cw=0.3'), ctx), null);
    assert.equal(F.filtersFromQuery(new URLSearchParams('gv=0'), ctx), null);
  });
} finally {
  await server.close();
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
