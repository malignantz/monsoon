// Checks the filter registry (src/lib/filters.svelte.js).
//
// Part 1, old-link parity: every URL key the Cities view has ever written, with
// listed and unlisted values, must keep giving the same cities in every month
// and the same canonical URL. The expectation in scripts/fixtures/
// filters-old-links.json was computed from the registry as it stood before the
// 2026-12-31 rework (commit "Filters: freeze old-link parity"); regenerate it
// only on purpose with `node scripts/test-filters.mjs --write`.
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

if (!WRITE) {
  console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} filter checks passed`);
  process.exit(failed ? 1 : 0);
}
