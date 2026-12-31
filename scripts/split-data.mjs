// Split data/travel-data.json into a two-tier payload:
//   src/generated/travel-core.json   — bundled; everything the list surfaces
//                                      render on first paint
//   src/generated/travel-detail.json — fetched in the background after mount;
//                                      CitySheet-only depth (full safety
//                                      breakdown, narrative, climate table)
// Detail entries align with core entries by array index — both are emitted
// from the same source in the same pass. Fields the app never reads
// (stored qol/qolBase/value, airColor, mo/moNum; visa, which no surface shows
// yet; media, since no photos ship) are dropped from both files;
// data/travel-data.json stays the source of truth for the bake scripts.
//
// Provenance ("where this number comes from", city sheet + methodology):
//   core.sources      — top-level source table {key: {name, url, licence,
//                       window, retrieved, method}} written by the climate/air
//                       pipeline; null until that lands.
//   detail prov       — per-city, per-metric provenance from the same pipeline
//                       (a source key, or {source(s), asOf, confidence, note,
//                       station…}); omitted when absent.
//   detail costProv   — compact summary of data/cost-evidence/<slug>.json,
//                       derived here at build time (display only — the cost
//                       numbers themselves are still baked by build_costs.py).
//   core rentSrc      — where the rent figure comes from, for the line under it
//                       on the city sheet: {n, on} when it is from the newest
//                       month-long Airbnb pass (scripts/rent/apply_airbnb_pass.py),
//                       {est, few, on} when set by hand from too few pass listings
//                       (rent.estimate), else {asOf} (an older estimate, shown as
//                       such), plus {few} when that pass found too few listings.
//   detail month evt  — the per-month events string that drives eventScore,
//                       so the sheet can name what an Events score counts.
//
// Sea temperature (scripts/sea_temp.py; display only, never scored):
//   core swim.water   — {c: [12 monthly deg C, Jan..Dec]} for sea swim cities
//                       (null when no sea cell is close enough); swim.spot stays
//                       out of core.
//   detail prov.water — {source, spot, cell, distanceKm, confidence, note}: where
//                       the numbers were read. Added here, not in travel-data.json,
//                       because apply_climate_air.py rewrites prov and sources.
//   core.sources      — the rows of the water sources actually used, from
//                       data/sea-temp.json _meta.sources (metric "water").
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const CORE_CITY = [
  'name', 'country', 'region', 'timezone', 'schengen', 'solo', 'couple',
  'rent', 'var', 'util', 'vibe', 'draw', 'english', 'swim', 'events',
  'lat', 'lng'
];
// rain (avg rainy days/mo) and high (daytime high, °F) are core, not detail:
// the My Year rain filter, This month's rain and max-high filters and the city
// sheet read them, and a filter must never depend on the lazy layer.
const CORE_MONTH = [
  'airCat', 'risk', 'riskNote', 'season', 'evtTier',
  'weather', 'air', 'seasonScore', 'eventScore', 'cost1', 'cost2', 'rain', 'high'
];
const DETAIL_MONTH = ['low', 'hum', 'pm25'];

const pick = (obj, keys) =>
  Object.fromEntries(keys.filter((k) => k in obj).map((k) => [k, obj[k]]));

// ---- Cost provenance summary (from the cost-evidence store) ----
const COST_LABELS = {
  rent: 'Rent',
  utilities: 'Utilities',
  groceries: 'Groceries',
  diningOut: 'Eating out',
  transit: 'Local transport',
  coworking: 'Coworking',
  simData: 'SIM & data',
  misc: 'Everything else'
};
const CONF_RANK = { low: 0, med: 1, medium: 1, high: 2 };
const DOMAIN_RE = /(?:[a-z0-9-]+\.)+[a-z]{2,}/g;

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};

// A component's `source` is free text ("evncoworking.com / numbeo.com Yerevan",
// "Bamboo Routes / Bangkok-Housing.com", "estimated"). The page URLs live in the
// file's evidence[] receipts, so link the first named source that has one.
function linkSource(source, evidence) {
  const text = String(source ?? '').trim();
  const lower = text.toLowerCase();
  const domains = [...new Set(lower.match(DOMAIN_RE) ?? [])].map((d) => d.replace(/^www\./, ''));
  const urls = evidence.map((e) => e?.url).filter((u) => typeof u === 'string' && /^https?:\/\//.test(u));
  for (const d of domains) {
    const hit = urls.find((u) => {
      const h = hostOf(u);
      return h === d || h.endsWith('.' + d) || d.endsWith('.' + h);
    });
    if (hit) return { domain: d, url: hit };
  }
  // Named but not as a domain ("Bamboo Routes" -> bambooroutes.com).
  for (const part of lower.split('/')) {
    const squashed = part.replace(/[^a-z0-9]/g, '');
    if (squashed.length < 6) continue;
    const hit = urls.find((u) => hostOf(u).replace(/[^a-z0-9]/g, '').includes(squashed));
    if (hit) return { domain: hostOf(hit), url: hit };
  }
  return { domain: domains[0] ?? null, url: null };
}

function loadCostProv() {
  const dir = join(root, 'data/cost-evidence');
  const byCity = new Map();
  if (!existsSync(dir)) return byCity;
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json') || f.startsWith('_')) continue;
    let ev;
    try {
      ev = JSON.parse(readFileSync(join(dir, f), 'utf8'));
    } catch {
      continue;
    }
    if (!ev?.city || !ev.components) continue;
    const evidence = Array.isArray(ev.evidence) ? ev.evidence : [];
    const comps = Object.entries(ev.components).filter(([k]) => !k.startsWith('_'));
    const dates = comps.map(([, c]) => c.asOf).filter(Boolean).sort();
    const asOf = ev.asOf ?? dates.at(-1) ?? null;
    let lowest = null;
    // Nulls and per-item dates equal to the file's asOf are left out to keep the
    // lazy bundle small; the sheet falls back to the city-level asOf.
    // Utilities ride inside a month-long Airbnb price (see utilities_included in
    // scripts/build_costs.py): shown as context, not counted, so no confidence chip.
    const rentIsAirbnb = Boolean(ev.components.rent?.pass || ev.components.rent?.estimate);
    const items = comps.map(([k, c]) => {
      const { domain, url } = linkSource(c.source, evidence);
      const incl = k === 'utilities' && rentIsAirbnb;
      const conf = c.confidence in CONF_RANK ? c.confidence : null;
      if (conf && !incl && (lowest == null || CONF_RANK[conf] < CONF_RANK[lowest])) lowest = conf;
      const item = { label: COST_LABELS[k] ?? k, usd: Math.round(c.usd ?? 0) };
      const source = domain ?? (String(c.source ?? '').trim() || null);
      if (source) item.source = source;
      if (url) item.url = url;
      if (c.asOf && c.asOf !== asOf) item.asOf = c.asOf;
      if (incl) item.included = true;
      else if (conf) item.confidence = conf;
      if (c.note) item.note = c.note;
      if (c.pass) item.n = c.pass.kept;
      if (c.estimate?.kept != null) item.est = c.estimate.kept;
      return item;
    });
    byCity.set(ev.city, { asOf, lowest, items, rentPass: ev.components.rent?.pass ?? null, rentEst: ev.components.rent?.estimate ?? null, seasonMethod: ev.accomSeasonality?.method ?? null });
  }
  return byCity;
}

// Dates for the methodology page's "refreshed" column, read from the private
// input files at build time (only the dates ship, never the files).
function readMeta(rel, pickDate) {
  try {
    return pickDate(JSON.parse(readFileSync(join(root, rel), 'utf8'))) ?? null;
  } catch {
    return null;
  }
}

const latest = (xs) => xs.filter(Boolean).sort().at(-1) ?? null;

// ---- Sea temperature (data/sea-temp.json, written by scripts/sea_temp.py) ----
const WATER_CONF = { 'sst-cci-clim3': 'high', 'oisst-ltm': 'medium' };

function loadWaterSources() {
  const p = join(root, 'data/sea-temp.json');
  if (!existsSync(p)) return {};
  return JSON.parse(readFileSync(p, 'utf8'))._meta?.sources ?? {};
}

// Core keeps body/name/months/note as before, plus water.c; spot, cell and
// distance go to the detail layer (prov.water).
function coreSwim(s) {
  if (!s) return s;
  const { spot, water, ...rest } = s;
  return 'water' in s ? { ...rest, water: water && { c: water.c } } : rest;
}

function waterProv(s) {
  const w = s?.water;
  if (!w) return null;
  return {
    source: w.src,
    spot: s.spot?.note ?? null,
    cell: w.cell,
    distanceKm: w.km,
    confidence: WATER_CONF[w.src] ?? null,
    note: `Read at the nearest sea cell to ${s.spot?.note ?? 'the beach'}, ${w.km} km away (cell centre ${w.cell[0]}, ${w.cell[1]}).`
  };
}

// The newest Airbnb pass any city's rent comes from, and that pass's summary.
function loadRentPass(costProv) {
  const id = latest([...costProv.values()].map((c) => c.rentPass?.id));
  if (!id) return { id: null, on: null, months: null, cities: {} };
  const sum = JSON.parse(readFileSync(join(root, `data/rent-samples/airbnb-monthly/${id}.json`), 'utf8'));
  const on = latest([...costProv.values()].filter((c) => c.rentPass?.id === id).map((c) => c.rentPass.fetched));
  const months = [...costProv.values()].find((c) => c.rentPass?.id === id).rentPass.stayMonths;
  return { id, on, months, cities: sum.cities };
}

function rentSrc(name, costProv, pass) {
  const cp = costProv.get(name);
  if (!cp) return {};
  const p = cp.rentPass;
  if (p && p.id === pass.id) return { rentSrc: { n: p.kept, on: p.fetched, ...(cp.seasonMethod === 'airbnb-windows' ? { seasons: true } : {}) } };
  const est = cp.rentEst;
  if (est) return { rentSrc: { est: true, few: est.kept, on: est.date } };
  const rent = cp.items.find((i) => i.label === COST_LABELS.rent);
  const got = pass.cities[slugOf(name)];
  return { rentSrc: { asOf: rent?.asOf ?? cp.asOf, ...(got?.state === 'too-few' ? { few: got.kept } : {}) } };
}

// Repo-wide slug (scripts/city_inputs.py slug()): strip accents, non-alphanumerics -> '-'.
const slugOf = (name) =>
  name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function splitTravelData() {
  const raw = JSON.parse(readFileSync(join(root, 'data/travel-data.json'), 'utf8'));

  const costProv = loadCostProv();
  const rentPass = loadRentPass(costProv);
  const waterSources = loadWaterSources();
  const waterUsed = Object.fromEntries(
    [...new Set(raw.cities.map((c) => c.swim?.water?.src).filter(Boolean))].map((k) => {
      if (!waterSources[k]) throw new Error(`swim.water.src ${k} has no row in data/sea-temp.json _meta.sources`);
      return [k, waterSources[k]];
    })
  );
  const asOf = {
    safety: latest(raw.cities.map((c) => c.safety?.asOf)),
    advisory: latest(raw.cities.map((c) => c.safety?.date)),
    cost: latest([...costProv.values()].map((c) => c.asOf)),
    womens: readMeta('data/wps-community-safety.json', (j) => j._meta?.retrieved),
    swim: readMeta('data/swim-inputs.json', (j) => j._meta?.asOf),
    content: readMeta('data/city-content.json', (j) => j._meta?.asOf)
  };

  const core = {
    settings: raw.settings,
    // Top-level source table; absent until the climate/air pipeline writes it.
    sources: raw.sources || Object.keys(waterUsed).length ? { ...(raw.sources ?? {}), ...waterUsed } : null,
    asOf,
    // The newest Airbnb pass behind rentSrc: when it was checked and the stay months searched (1-12).
    rentPass: rentPass.id ? { on: rentPass.on, months: rentPass.months } : null,
    months: raw.months,
    cities: raw.cities.map((c) => ({
      ...pick(c, CORE_CITY),
      ...('swim' in c ? { swim: coreSwim(c.swim) } : {}),
      ...rentSrc(c.name, costProv, rentPass),
      // Slim safety: just what qolFor and the list/table views read.
      safety: c.safety && {
        score: c.safety.score,
        label: c.safety.label,
        womensSafety: c.safety.womensSafety && { sub: c.safety.womensSafety.sub }
      },
      months: c.months.map((m) => pick(m, CORE_MONTH))
    }))
  };

  const detail = {
    cities: raw.cities.map((c) => {
      const wp = waterProv(c.swim);
      const prov = wp ? { ...(c.prov ?? {}), water: wp } : c.prov;
      return {
        safety: c.safety,
        drawDetail: c.drawDetail,
        ...(prov ? { prov } : {}),
        ...(costProv.has(c.name) ? { costProv: (({ rentPass, rentEst, ...cp }) => cp)(costProv.get(c.name)) } : {}),
        months: c.months.map((m) => ({
          ...pick(m, DETAIL_MONTH),
          ...(m.events ? { evt: m.events } : {})
        }))
      };
    })
  };

  const out = join(root, 'src/generated');
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'travel-core.json'), JSON.stringify(core));
  writeFileSync(join(out, 'travel-detail.json'), JSON.stringify(detail));
  return { cities: raw.cities.length };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { cities } = splitTravelData();
  console.log(`split travel-data.json (${cities} cities) -> src/generated/`);
}
