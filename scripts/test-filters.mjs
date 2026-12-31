// Checks the filter registry (src/lib/filters.svelte.js).
//
// Part 1, old-link parity: every URL key the Cities view has ever written, with
// listed and unlisted values, must keep giving the same cities in every month
// and the same canonical URL. The expectation in scripts/fixtures/
// filters-old-links.json was computed from the registry as it stood before the
// 2026-12-31 rework (commit "Filters: freeze old-link parity"); regenerate it
// only on purpose with `node scripts/test-filters.mjs --write`. Regenerated
// once on purpose (2026-12-31): `score=` now compares the rounded Score, so a
// city shown as 85 passes 85+; only the `score=` links changed.
//
// Loads the rune modules through Vite's SSR loader, like check-seeds.mjs.
// Run: node scripts/test-filters.mjs
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const FIXTURE = fileURLToPath(new URL('./fixtures/filters-old-links.json', import.meta.url));
const WRITE = process.argv.includes('--write');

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

// Every old key with values from the menus, values between steps, and junk.
const VALUES = {
  region: ['se-asia', 'latam,s-america', 'e-europe,n-europe,s-europe,w-europe', 'central-asia,w-asia', 'se-asia,bogus', 'bogus', 'SE-ASIA', ''],
  b: ['1500', '2000', '2350', '2500', '3000', '4000', '5000', '9999', '2000eur', '1800gbp', '2500cad', 'abc', '0'],
  score: ['60', '65', '70', '75', '85', '90', 'x'],
  swim: ['1', 'true', '0'],
  hi: ['75', '80', '82', '85', '90', '95', '24c', '27c', '30c', '32c', '35c', 'hot'],
  rain: ['4', '5', '8', '12', '20', 'x'],
  air: ['good', 'moderate', 'bad'],
  safety: ['55', '58', '68', '70', '80', '88', '90', '10', 'x'],
  ns: ['1', '0']
};
const COMBOS = [
  'b=2500&region=se-asia&swim=1',
  'b=3000&hi=85&rain=8&air=moderate',
  'region=e-europe,n-europe,s-europe,w-europe&ns=1&safety=68',
  'score=75&hi=27c&rain=12',
  'b=2000eur&score=85&air=good&safety=80'
];
const CTXS = [
  { party: 'solo', currency: 'USD', units: 'F' },
  { party: 'couple', currency: 'EUR', units: 'C' },
  { party: 'solo', currency: 'GBP', units: 'C' }
];

const cases = [];
for (const [k, vals] of Object.entries(VALUES)) for (const v of vals) cases.push(`${k}=${v}`);
cases.push(...COMBOS);

const server = await createServer({ logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const data = await server.ssrLoadModule('/src/lib/data.svelte.js');
  const F = await server.ssrLoadModule('/src/lib/filters.svelte.js');
  const { cities, prefs } = data;

  const hash = (keys) => createHash('sha1').update(keys.join(',')).digest('hex').slice(0, 12);

  // One case under one context: canonical URL plus, per month, count and hash.
  function run(qs, c) {
    prefs.party = c.party;
    prefs.currency = c.currency;
    prefs.units = c.units;
    const ctx0 = { month: 0, preset: 'balanced', ...c };
    const values = F.filtersFromQuery(new URLSearchParams(qs), ctx0);
    F.loadFilters(values);
    const q = new URLSearchParams();
    F.writeFiltersToQuery(q, F.filterState, ctx0);
    const months = [];
    for (let m = 0; m < 12; m++) {
      const ctx = { ...ctx0, month: m };
      const keys = F.applyFilters(cities, ctx).map((x) => x.key).sort();
      months.push(`${keys.length}:${hash(keys)}`);
    }
    F.loadFilters(null);
    return { url: q.toString().replace(/%2C/gi, ','), months };
  }

  const actual = {};
  for (const c of CTXS) {
    const tag = `${c.party}/${c.currency}/${c.units}`;
    actual[tag] = {};
    for (const qs of cases) actual[tag][qs] = run(qs, c);
  }

  if (!WRITE) await newChecks({ F, data, cities, prefs });

  if (WRITE) {
    fs.mkdirSync(new URL('./fixtures/', import.meta.url), { recursive: true });
    fs.writeFileSync(FIXTURE, JSON.stringify(actual, null, 1) + '\n');
    console.log(`wrote ${FIXTURE} (${cases.length} links × ${CTXS.length} contexts × 12 months)`);
  } else {
    const expected = JSON.parse(fs.readFileSync(FIXTURE, 'utf8'));
    for (const tag of Object.keys(expected))
      await test(`old links give the same cities and URL (${tag}, ${Object.keys(expected[tag]).length} links × 12 months)`, () => {
        const bad = [];
        for (const [qs, want] of Object.entries(expected[tag])) {
          const got = actual[tag][qs];
          if (!got) bad.push(`${qs}: missing`);
          else if (got.url !== want.url) bad.push(`${qs}: url ${got.url} != ${want.url}`);
          else
            for (let m = 0; m < 12; m++)
              if (got.months[m] !== want.months[m]) bad.push(`${qs} month ${m}: ${got.months[m]} != ${want.months[m]}`);
        }
        assert.equal(bad.length, 0, bad.slice(0, 8).join('\n      '));
      });
  }
} finally {
  await server.close();
}

// The old My year rule (planner.js before 2026-12-31), kept here only as the
// yardstick the registry and the migration are checked against.
function oldPlanner(data) {
  const num = (v) => {
    const n = parseFloat(v);
    return isNaN(n) ? null : n;
  };
  const defaultFilters = () => ({ regions: [...data.regions], maxCost: '', minSafety: '', minAir: '', maxRain: '', englishOk: false, nonSchengen: false, swimOnly: false });
  const cityPasses = (c, f) => {
    if (!f.regions.includes(c.region)) return false;
    if (f.nonSchengen && c.schengen) return false;
    if (f.englishOk && (c.english?.tier ?? 0) < 2) return false;
    const ms = num(f.minSafety);
    return !(ms != null && (c.safety?.score ?? 0) < ms);
  };
  const monthPasses = (c, mIdx, f) => {
    const m = c.months[mIdx];
    const mc = num(f.maxCost);
    if (mc != null && data.cityCost(m) > mc) return false;
    const ma = num(f.minAir);
    if (ma != null && m.air < ma) return false;
    const mr = num(f.maxRain);
    if (mr != null && m.rain != null && m.rain > mr) return false;
    return !(f.swimOnly && !(c.swim?.months?.includes(mIdx + 1) ?? false));
  };
  const stayPasses = (c, start, len, f) => {
    if (!cityPasses(c, f)) return false;
    for (let j = 0; j < len; j++) if (!monthPasses(c, (start + j) % 12, f)) return false;
    return true;
  };
  return { defaultFilters, stayPasses };
}

// Part 2: the registry's new surface.
async function newChecks({ F, data, cities, prefs }) {
  const M = await import('../src/lib/filterMigration.js');
  const U = await server.ssrLoadModule('/src/lib/urlState.js');
  prefs.party = 'solo';
  prefs.currency = 'USD';
  prefs.units = 'F';
  prefs.swim = false;
  prefs.schengenWarn = true;
  const ctx = (month = 0, extra = {}) => ({ ...F.filterCtx(month), ...extra });
  const vals = (o = {}) => ({ ...F.defaultFilterValues(), ...o });

  await test('every entry has a group, placement, views; keys are unique and do not clash with the URL', async () => {
    const groups = new Set(F.GROUPS.map((g) => g.id));
    assert.deepEqual(F.GROUPS.map((g) => g.label), ['Budget', 'Where', 'Good value', 'Weather', 'Swimming', 'Air and safety', 'Stay limits', 'Score', 'Mine', 'Language']);
    for (const f of F.FILTERS) {
      assert.ok(groups.has(f.group), `${f.id} group ${f.group}`);
      assert.ok(['primary', 'more'].includes(F.placementOf(f, ctx(), vals())), `${f.id} placement`);
      assert.ok(Array.isArray(f.views) && f.views.length && f.views.every((v) => v === 'cities' || v === 'year'), `${f.id} views`);
      assert.equal(typeof f.monthly, 'boolean', `${f.id} monthly`);
      assert.ok(/^[A-Z]/.test(f.label) && !/—/.test(f.label), `${f.id} label`);
    }
    const all = [...U.OWNED_KEYS, ...U.PASSTHROUGH_KEYS];
    assert.equal(new Set(all).size, all.length, `duplicate keys: ${all.join(',')}`);
    assert.ok(F.FILTER_KEYS.includes('warm') && F.FILTER_KEYS.includes('water'));
    assert.deepEqual(
      F.FILTERS.filter((f) => !f.key).map((f) => f.id),
      ['favOnly', 'englishOk']
    );
  });

  await test('placement and visibility follow the Settings switches and set values', async () => {
    const ids = (view, c, v) => F.filtersFor(view, c, v).map((x) => `${x.filter.id}:${x.placement}`);
    const off = ids('cities', ctx(0, { swim: false, schengenWarn: false }), vals());
    assert.ok(off.includes('swimOnly:more') && !off.some((x) => x.startsWith('minWater')) && !off.some((x) => x.startsWith('nonSchengen')));
    assert.ok(!off.some((x) => x.startsWith('englishOk')));
    assert.ok(off.includes('maxBudget:primary') && off.includes('regions:primary') && off.includes('favOnly:more'));
    const on = ids('cities', ctx(0, { swim: true, schengenWarn: true }), vals());
    assert.ok(on.includes('swimOnly:primary') && on.includes('minWater:more') && on.includes('nonSchengen:more'));
    const set = ids('cities', ctx(0, { swim: false, schengenWarn: false }), vals({ minWater: 24, nonSchengen: true }));
    assert.ok(set.includes('minWater:more') && set.includes('nonSchengen:more'));
    assert.ok(ids('year', ctx(), vals()).includes('englishOk:more'));
    assert.equal(F.filterCtx(3, 'livability').month, 3);
  });

  await test('minHigh (warm): unit steps, URL round trip, snaps toward looser, compares as shown', async () => {
    const f = F.FILTER_BY_ID.minHigh;
    prefs.units = 'C'; // labels format through fmtTemp, which reads Settings
    assert.deepEqual(f.options(ctx(0, { units: 'C' })).map((o) => o.label), ['At least 20°C', 'At least 25°C', 'At least 28°C']);
    prefs.units = 'F';
    assert.deepEqual(f.options(ctx()).map((o) => o.v), [70, 75, 80]);
    assert.equal(f.fromUrl('77', ctx()), 75); // snaps down
    assert.equal(f.fromUrl('65', ctx()), null); // below every step: no filter
    assert.equal(f.fromUrl('25c', ctx(0, { units: 'C' })), 77);
    assert.equal(f.toUrl(77, ctx(0, { units: 'C' })), '25c');
    assert.equal(f.toUrl(75, ctx()), '75');
    assert.equal(f.normalize(77, ctx()), 75);
    const q = new URLSearchParams('warm=25c');
    const v = F.filtersFromQuery(q, ctx(0, { units: 'C' }));
    assert.deepEqual(v, { minHigh: 77 });
    for (let m = 0; m < 12; m++) {
      const kept = F.applyFilters(cities, ctx(m), vals({ minHigh: 75 }));
      assert.ok(kept.length > 0 && kept.length < cities.length, `month ${m}: ${kept.length}`);
      for (const c of kept) assert.ok(Math.round(c.months[m].high) >= 75);
    }
  });

  await test('minWater (water): reads swim.water.c, no number fails, °C in the URL', async () => {
    const f = F.FILTER_BY_ID.minWater;
    const fake = [
      { key: 'warm-sea', months: cities[0].months, swim: { months: [1, 2], water: { c: Array(12).fill(26.4) } } },
      { key: 'cool-sea', months: cities[0].months, swim: { months: [7], water: { c: Array(12).fill(19.6) } } },
      { key: 'lake', months: cities[0].months, swim: { body: 'lake', months: [7] } },
      { key: 'gap', months: cities[0].months, swim: { months: [7], water: { c: [null, 'x', ...Array(10).fill(25)] } } },
      { key: 'dry', months: cities[0].months, swim: null }
    ];
    const keep = (v, m = 0, units = 'C') => F.applyFilters(fake, ctx(m, { units }), vals({ minWater: v })).map((c) => c.key);
    // Compared as shown: 19.6°C reads 20°C (passes) but 67°F (fails "68°F").
    assert.deepEqual(keep(20), ['warm-sea', 'cool-sea']);
    assert.deepEqual(keep(20, 0, 'F'), ['warm-sea']);
    assert.deepEqual(keep(24, 2), ['warm-sea', 'gap']);
    assert.deepEqual(keep(27), []);
    assert.deepEqual(keep(21, 1), ['warm-sea']);
    assert.deepEqual(f.options(ctx(0, { units: 'F' })).map((o) => o.label), ['At least 68°F', 'At least 75°F', 'At least 81°F']);
    assert.equal(f.fromUrl('24'), 24);
    assert.equal(f.fromUrl('26'), 24);
    assert.equal(f.fromUrl('80f'), 24);
    assert.equal(f.fromUrl('10'), null);
    assert.equal(f.toUrl(24), '24');
    assert.equal(F.seaTempC(fake[3], 0), null);
    assert.equal(F.seaTempC(fake[3], 1), null);
    assert.equal(F.seaTempC(fake[0], 5), 26.4);
  });

  await test('English-friendly: My year only, the planner rule (tier 2+)', async () => {
    const kept = F.applyFilters(cities, ctx(), vals({ englishOk: true }));
    assert.deepEqual(kept.map((c) => c.key), cities.filter((c) => (c.english?.tier ?? 0) >= 2).map((c) => c.key));
    assert.deepEqual(F.FILTER_BY_ID.englishOk.views, ['year']);
  });

  await test('labels and tags read plainly', async () => {
    const c = ctx(11);
    const tag = (id, v) => F.chipText(F.FILTER_BY_ID[id], c, vals({ [id]: v }));
    assert.equal(tag('maxBudget', 2500), 'Up to $2,500');
    assert.equal(tag('minScore', 75), 'Score 75+ (good)');
    assert.equal(tag('swimOnly', true), 'Can swim in December');
    assert.equal(F.chipText(F.FILTER_BY_ID.swimOnly, { units: 'F' }, vals({ swimOnly: true })), 'Can swim');
    assert.equal(tag('maxHigh', 85), 'Highs at most 85°F');
    assert.equal(tag('minHigh', 75), 'Highs at least 75°F');
    assert.equal(tag('maxRain', 8), 'At most 8 rain days');
    assert.equal(tag('nonSchengen', true), 'Outside Schengen');
    assert.equal(tag('regions', ['SE Asia']), 'Southeast Asia');
    assert.equal(tag('regions', ['W Europe', 'N Europe']), 'Western and Northern Europe');
    assert.equal(tag('regions', ['W Europe']), 'Western Europe');
    assert.equal(tag('regions', ['SE Asia', 'Africa']), 'Several places');
  });

  await test('named places write the existing region slugs', async () => {
    const v = vals();
    for (const p of F.PLACES) {
      F.setPlace(p.id, v);
      assert.equal(F.placeLabel(v), p.label, p.id);
      assert.equal(F.currentPlace(v)?.id, p.id);
      const q = new URLSearchParams();
      F.writeFiltersToQuery(q, v, ctx());
      const back = F.filtersFromQuery(q, ctx());
      assert.deepEqual(back?.regions ?? [], v.regions, p.id);
    }
    F.setPlace('europe', v);
    const q = new URLSearchParams();
    F.writeFiltersToQuery(q, v, ctx());
    assert.equal(q.get('region'), 'e-europe,n-europe,s-europe,w-europe');
    F.setPlace('nope', v);
    assert.deepEqual(v.regions, []);
    assert.equal(F.placeLabel(vals({ regions: [...data.regions] })), 'Anywhere');
    const every = new Set(F.PLACES.flatMap((p) => p.regions));
    for (const r of data.regions) assert.ok(every.has(r), `${r} is in no place`);
  });

  await test('counts: each option counted with the other set filters kept', async () => {
    const v = vals({ maxBudget: 3000, swimOnly: true });
    for (let m = 0; m < 12; m += 3) {
      const c = ctx(m);
      for (const o of F.FILTER_BY_ID.maxBudget.options(c)) {
        const want = F.applyFilters(cities, c, { ...v, maxBudget: o.v }).length;
        assert.equal(F.countFor('maxBudget', o.v, cities, c, v), want);
      }
      assert.equal(F.countFor('maxBudget', null, cities, c, v), F.applyFilters(cities, c, vals({ swimOnly: true })).length);
      assert.equal(F.countFor('regions', F.placeRegions('se-asia'), cities, c, v), F.applyFilters(cities, c, { ...v, regions: ['SE Asia'] }).length);
    }
    assert.equal(v.maxBudget, 3000); // values untouched
    assert.equal(F.countFor('minScore', null, cities, ctx(), vals()), cities.length);
  });

  await test('the values argument: both stores work, Cities is the default', async () => {
    const y = vals();
    F.setFilter('maxRain', 8, y);
    assert.equal(y.maxRain, 8);
    assert.equal(F.filterState.maxRain, null);
    assert.deepEqual(F.activeFilters(ctx(), y).map((f) => f.id), ['maxRain']);
    assert.equal(F.activeCount(ctx(), y), 1);
    F.clearFilter('maxRain', y);
    assert.equal(y.maxRain, null);
    F.setFilter('maxBudget', 2000, y);
    F.setFilter('regions', ['SE Asia'], y);
    F.clearAllFilters(y);
    assert.deepEqual(y, vals());
    prefs.party = 'couple';
    const z = vals({ maxBudget: 2000 });
    F.normalizeFilters(F.filterCtx(0), z);
    assert.equal(z.maxBudget, 2500);
    prefs.party = 'solo';
    assert.equal(typeof F.yearFilters, 'object');
    assert.deepEqual(Object.keys(F.yearFilters).sort(), Object.keys(vals()).sort());
  });

  await test('a stay passes when every month passes (and month-free filters once)', async () => {
    const v = vals({ maxRain: 8, minSafety: 68, regions: ['S Europe', 'SE Asia'] });
    let checked = 0;
    for (const c of cities)
      for (const [start, len] of [[0, 3], [10, 4], [5, 1]]) {
        const each = Array.from({ length: len }, (_, j) => F.monthPassesFilters(c, (start + j) % 12, ctx(), v));
        assert.equal(F.stayPassesFilters(c, start, len, ctx(), v), each.every(Boolean), `${c.key} ${start}+${len}`);
        checked++;
      }
    // Matches the old planner rule on the shared criteria.
    const P = oldPlanner(data);
    const old = { ...P.defaultFilters(), regions: ['S Europe', 'SE Asia'], maxRain: 8, minSafety: 68, maxCost: 3000, swimOnly: true };
    const now = vals({ regions: ['S Europe', 'SE Asia'], maxRain: 8, minSafety: 68, maxBudget: 3000, swimOnly: true });
    for (const c of cities) assert.equal(F.stayPassesFilters(c, 4, 3, ctx(), now), P.stayPasses(c, 4, 3, old), c.key);
    assert.ok(checked > 300);
    assert.equal(F.stayPassesFilters(cities[0], 0, 12, ctx(), vals()), true);
  });

  await test('showSwim: the Settings switch or a set swim filter', async () => {
    assert.equal(F.showSwim(vals()), false);
    assert.equal(F.showSwim(vals({ swimOnly: true })), true);
    assert.equal(F.showSwim(vals({ minWater: 20 })), true);
    prefs.swim = true;
    assert.equal(F.showSwim(vals()), true);
    prefs.swim = false;
  });

  await test('old My year filters move over once, always toward the looser choice', async () => {
    const steps = F.migrationSteps(ctx());
    const mig = (o) => M.migrateYearFilters(o, steps);
    const R = data.regions;
    assert.deepEqual(mig({ regions: [...R] }), { regions: [] });
    assert.deepEqual(mig({ regions: [...M.LEGACY_REGIONS] }), { regions: [] });
    assert.deepEqual(mig({ regions: [] }), { regions: [] });
    assert.deepEqual(mig({ regions: ['SE Asia', 'Bogus', 'Africa'] }), { regions: ['Africa', 'SE Asia'] });
    assert.deepEqual(mig({ maxCost: 2350 }), { maxBudget: 2500 });
    assert.deepEqual(mig({ maxCost: '3000' }), { maxBudget: 3000 });
    assert.deepEqual(mig({ maxCost: 99999 }), {});
    assert.deepEqual(mig({ maxCost: '' }), {});
    assert.deepEqual(mig({ minSafety: 70 }), { minSafety: 68 });
    assert.deepEqual(mig({ minSafety: 58 }), { minSafety: 55 });
    assert.deepEqual(mig({ minSafety: 40 }), {});
    assert.deepEqual(mig({ minAir: 97 }), { air: 'good' });
    assert.deepEqual(mig({ minAir: 82 }), { air: 'moderate' });
    assert.deepEqual(mig({ minAir: 70 }), {});
    assert.deepEqual(mig({ maxRain: 5 }), { maxRain: 8 });
    assert.deepEqual(mig({ maxRain: 30 }), {});
    assert.deepEqual(mig({ englishOk: true, nonSchengen: true, swimOnly: true }), { englishOk: true, nonSchengen: true, swimOnly: true });
    assert.deepEqual(mig({ english: 2 }), { englishOk: true });
    for (const junk of [null, 'x', [], 5]) assert.deepEqual(mig(junk), {});
    // The full old default, saved by any My year, means no filters at all.
    const P = oldPlanner(data);
    assert.deepEqual(F.yearFiltersFrom(mig({ ...P.defaultFilters(), regions: [] }), ctx()), vals());
    // Couples in euros get their own steps.
    const eur = M.migrateYearFilters({ maxCost: 2600 }, F.migrationSteps({ ...ctx(), party: 'couple', currency: 'EUR' }));
    assert.ok(eur.maxBudget >= 2600 && F.FILTER_BY_ID.maxBudget.options({ ...ctx(), party: 'couple', currency: 'EUR' }).some((o) => Math.abs(o.v - eur.maxBudget) < 0.01));
    // A migrated value never keeps fewer cities than the old filter did.
    // (Air is left out: the old filter read the air score, the new one the air category.)
    for (const old of [{ maxCost: 2350 }, { minSafety: 70 }, { maxRain: 5 }, { regions: ['SE Asia'] }])
      for (let m = 0; m < 12; m++) {
        const now = F.yearFiltersFrom(mig(old), ctx());
        const before = cities.filter((c) => P.stayPasses(c, m, 1, { ...P.defaultFilters(), ...old })).length;
        const after = cities.filter((c) => F.stayPassesFilters(c, m, 1, ctx(), now)).length;
        assert.ok(after >= before, `${JSON.stringify(old)} month ${m}: ${before} → ${after}`);
      }
  });

  await test('saved My year values are cleaned on load', async () => {
    const v = F.yearFiltersFrom({ maxBudget: 2100, minScore: 70, air: 'bad', regions: ['SE Asia', 3], swimOnly: 'yes', minWater: '24', nonsense: 1 }, ctx());
    assert.equal(v.maxBudget, 2500);
    assert.equal(v.minScore, 65);
    assert.equal(v.air, null);
    assert.deepEqual(v.regions, ['SE Asia']);
    assert.equal(v.swimOnly, false);
    assert.equal(v.minWater, 24);
    assert.equal('nonsense' in v, false);
  });

  await test('turning the Schengen warning off clears Outside Schengen in both views', async () => {
    F.filterState.nonSchengen = true;
    F.yearFilters.nonSchengen = true;
    F.syncStayLimitFilters();
    assert.equal(F.filterState.nonSchengen, true, 'kept while the warning is on');
    prefs.schengenWarn = false;
    F.syncStayLimitFilters();
    assert.equal(F.filterState.nonSchengen, false);
    assert.equal(F.yearFilters.nonSchengen, false);
    prefs.schengenWarn = true;
  });

  await test('colour and the Score filter follow the rounded Score people see', async () => {
    const S = await import('../src/lib/scoreBand.js');
    const T = await server.ssrLoadModule('/src/lib/monthText.js');
    assert.equal(S.bandOf(84.5), 'great');
    assert.equal(S.bandOf(84.49), 'good');
    assert.equal(S.bandOf(74.6), 'good');
    assert.equal(S.bandOf(64.5), 'ok');
    assert.equal(S.bandOf(64.4), 'bad');
    assert.equal(S.isGood(74.5), true);
    let edge = 0;
    for (const c of cities)
      for (let m = 0; m < 12; m++) {
        const q = data.qolFor(c, m);
        const shown = Math.round(q);
        const want = shown >= 85 ? 'great' : shown >= 75 ? 'good' : shown >= 65 ? 'ok' : 'bad';
        assert.equal(data.band(q), want, `${c.key} ${m}: band(${q})`);
        assert.equal(T.bandOf(q), want, `${c.key} ${m}: monthText bandOf(${q})`);
        assert.equal(data.stripCells(c)[m].band, want, `${c.key} ${m}: strip cell`);
        for (const v of [65, 75, 85]) {
          const passes = F.FILTER_BY_ID.minScore.test(c, ctx(m), v);
          assert.equal(passes, shown >= v, `${c.key} ${m}: shown ${shown}, filter ${v}+`);
        }
        if (shown !== Math.floor(q) && [65, 75, 85].includes(shown)) edge++;
      }
    assert.ok(edge > 0, 'the data has cities that round up onto a threshold (the case this guards)');
  });

  await test('old links with sort and cw open normally and drop them on the next write', async () => {
    globalThis.location = { search: '', pathname: '/', hash: '' };
    const search = '?b=2500&region=se-asia&swim=1&sort=value&cw=0.2';
    const s = U.readUrlState(search);
    assert.equal('mode' in s, false);
    assert.equal('costWeight' in s, false);
    assert.deepEqual(Object.keys(s.filters).sort(), ['maxBudget', 'regions', 'swimOnly']);
    const url = U.buildUrl({ view: 'month', month: 0, mode: 'value', costWeight: 0.2, density: 'cards', filters: { ...vals(), ...s.filters } }, { currentMonth: 0, search });
    assert.equal(url, '/?region=se-asia&b=2500&swim=1');
  });
}

if (!WRITE) {
  console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} filter checks passed`);
  process.exit(failed ? 1 : 0);
}
