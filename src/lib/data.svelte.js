// Two-tier data load: travel-core.json is bundled and covers every list
// surface; travel-detail.json (full safety breakdown, narratives, climate-table
// fields, provenance) is fetched on first intent (a card or row hovered,
// focused or touched, or a sheet/comparison opening) and merged into the same
// reactive city objects, so any open CitySheet fills in live.
import { SvelteSet } from 'svelte/reactivity';
import core from '../generated/travel-core.json';
import detailUrl from '../generated/travel-detail.json?url';
import { CITY_IDS_V1 } from './cityIds.v1.js';
import { track } from './analytics.js';
import { schengenWindow, schengenImpact } from './schengen.js';
import { countryDays, countryImpact, RESIDENCY_DAYS } from './dayCount.js';
import { formatMoney, moneySymbol as moneySymbolFor, currencyNote, isCurrency, defaultCurrency } from './currency.js';
import { isTheme } from './theme.js';
import { bandOf, roundScore, isGood, scoreAtLeast } from './scoreBand.js';

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const MONTH_LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export const settings = core.settings;
// Top-level provenance table {key: {name, url, licence, window, retrieved,
// method}}; null until the measured climate/air pipeline lands.
export const sources = core.sources ?? null;
// Build-time "as of" dates per input family (safety, advisory, cost, womens,
// swim, content) — see scripts/split-data.mjs.
export const dataAsOf = core.asOf ?? {};
// The newest month-long Airbnb rent pass: {on: 'YYYY-MM-DD', months: [2, 3]}.
export const rentPass = core.rentPass ?? null;

// ---- User settings (onboarding identity, not the exploratory lens) ----
// Persisted separately from the view/mode/preset "lens" that App.svelte owns:
// these are set-once-ish facts about the traveller that condense the UI (one
// price set) and tune scoring (women's-safety blend). Visa/passport is stubbed
// for now — see TODO below.
const SETTINGS_KEY = 'atlas.settings.v1';

function loadSettings() {
  if (typeof localStorage === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY));
  } catch {
    return null;
  }
}

const storedSettings = loadSettings();

// done flips true once the user has saved settings at least once. There's no
// first-run gate any more; this only splits the first save (onboarding_complete)
// from later ones (settings_save) in analytics.
export const onboarded = $state({ done: storedSettings != null });

// °F for US English, °C everywhere else, until the traveller picks one in
// Settings (saved with the rest). Static pages pin °F (src/seo/entry.js).
function defaultUnits() {
  if (typeof navigator === 'undefined') return 'F';
  const lang = String(navigator.languages?.[0] ?? navigator.language ?? '').toLowerCase();
  return lang === 'en-us' ? 'F' : 'C';
}

// US dollars (the data's native currency) unless the first browser language
// clearly points at EUR, GBP, CAD or AUD, until the traveller picks one in
// Settings (saved with the rest). Static pages pin USD (src/seo/entry.js).
function initialCurrency() {
  if (typeof navigator === 'undefined') return 'USD';
  return defaultCurrency(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

export const prefs = $state({
  party: storedSettings?.party ?? 'solo', // 'solo' | 'couple' — picks which cost field is shown everywhere
  womensSafety: storedSettings?.womensSafety ?? false, // blend the women's-safety signal into safety, orthogonal to any preset
  units: storedSettings?.units === 'C' || storedSettings?.units === 'F' ? storedSettings.units : defaultUnits(), // temperatures, display only
  currency: isCurrency(storedSettings?.currency) ? storedSettings.currency : initialCurrency(), // money, display only (costs stay USD)
  theme: isTheme(storedSettings?.theme) ? storedSettings.theme : 'system', // 'system' | 'light' | 'dark', display only
  passport: storedSettings?.passport ?? null, // TODO: visa data — would drive per-passport visa-free windows
  // Stay limits (Settings): warn about, and plan around, the Schengen 90/180
  // rule and 183+ days in one country. Both on unless switched off.
  schengenWarn: typeof storedSettings?.schengenWarn === 'boolean' ? storedSettings.schengenWarn : true,
  residencyWarn: typeof storedSettings?.residencyWarn === 'boolean' ? storedSettings.residencyWarn : true,
  // Swimming (Settings): show swim marks and sea temperature. Off for new visitors.
  swim: typeof storedSettings?.swim === 'boolean' ? storedSettings.swim : false
});

// The two stay-limit switches, for screens that gate their warnings on them.
export const stayLimits = () => ({ schengen: prefs.schengenWarn, residency: prefs.residencyWarn });

export function saveSettings() {
  if (typeof localStorage === 'undefined') return;
  // First save = onboarding complete (the highest-friction moment). Later saves
  // are ordinary settings changes — tracked separately so the activation funnel
  // stays clean.
  const firstTime = !onboarded.done;
  localStorage.setItem(
    SETTINGS_KEY,
    JSON.stringify({
      party: prefs.party,
      womensSafety: prefs.womensSafety,
      units: prefs.units,
      currency: prefs.currency,
      theme: prefs.theme,
      passport: prefs.passport,
      schengenWarn: prefs.schengenWarn,
      residencyWarn: prefs.residencyWarn,
      swim: prefs.swim
    })
  );
  onboarded.done = true;
  track(firstTime ? 'onboarding_complete' : 'settings_save', {
    party: prefs.party,
    womensSafety: prefs.womensSafety
  });
}

// Old city key → current key, for cities renamed since they were first saved or
// shared. Applied everywhere a key comes back from outside the bundle: v1 share
// links (which never edit the frozen ID table), the saved route, and favorites.
export const SLUG_ALIASES = {
  'las-palmas-gran-canaria': 'las-palmas'
};

export const canonicalKey = (key) => (Object.hasOwn(SLUG_ALIASES, key) ? SLUG_ALIASES[key] : key);

// ---- Favorites: a lightweight saved shortlist, persisted as a list of keys ----
const FAVORITES_KEY = 'atlas.favorites.v1';

function loadFavorites() {
  if (typeof localStorage === 'undefined') return [];
  try {
    const a = JSON.parse(localStorage.getItem(FAVORITES_KEY));
    // Renamed cities migrate in place; the Set dedupes old + new spellings.
    return Array.isArray(a) ? a.filter((k) => typeof k === 'string').map(canonicalKey) : [];
  } catch {
    return [];
  }
}

// SvelteSet so .has()/.add()/.delete() drive reactivity wherever favorites are read.
export const favorites = new SvelteSet(loadFavorites());

export const isFavorite = (key) => favorites.has(key);

export function toggleFavorite(key) {
  if (favorites.has(key)) favorites.delete(key);
  else favorites.add(key);
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify([...favorites]));
  }
}

// The single monthly cost to show, per the traveller's party size. Reads prefs
// so any $derived/template that calls it re-runs when party changes.
export const cityCost = (m) => (prefs.party === 'solo' ? m.cost1 : m.cost2);
export const partyWord = () => (prefs.party === 'solo' ? 'solo' : 'couple');

export function slug(name) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export const cities = $state(core.cities.map((c) => ({ ...c, key: slug(c.name) })));
export const cityByKey = new Map(cities.map((c) => [c.key, c]));
export const regions = [...new Set(cities.map((c) => c.region))].sort();

// ready: the detail layer is merged. failed: the last attempt errored, so the
// sheet can stop saying "Loading…" and offer retryDetail() instead.
export const detailStatus = $state({ ready: false, failed: false, loading: false });

async function loadDetail() {
  const res = await fetch(detailUrl);
  if (!res.ok) throw new Error(`detail fetch failed: ${res.status}`);
  const detail = await res.json();
  // Detail entries align with core entries by index — both files are emitted
  // in one pass by scripts/split-data.mjs.
  detail.cities.forEach((d, i) => {
    const c = cities[i];
    if (d.safety) c.safety = d.safety;
    if (d.drawDetail) c.drawDetail = d.drawDetail;
    if (d.prov) c.prov = d.prov;
    if (d.costProv) c.costProv = d.costProv;
    d.months?.forEach((dm, j) => Object.assign(c.months[j], dm));
  });
  detailStatus.ready = true;
}

// Fetch (or re-fetch) the detail layer. Safe to call repeatedly: a load in
// flight or an already-merged layer makes it a no-op.
export function retryDetail() {
  if (detailStatus.ready || detailStatus.loading) return;
  detailStatus.loading = true;
  detailStatus.failed = false;
  loadDetail()
    .catch((e) => {
      console.error('[atlas] detail layer failed to load', e);
      detailStatus.failed = true;
    })
    .finally(() => (detailStatus.loading = false));
}

// Intent-driven prefetch (card hover/focus/touch, a sheet or comparison
// opening). Never re-fires after a failure: the sheet's Retry owns that, so a
// flaky network isn't hammered by every hover.
export function prefetchDetail() {
  if (typeof window === 'undefined' || detailStatus.failed) return;
  retryDetail();
}

// ---- One score: the Balanced weights over stored component scores ----
// The in-app methodology dialog (Methodology.svelte) is the public write-up.
//
// @deprecated PRESETS and the lens keys: since 2026-12-31 there is one Score
// for everyone. qolFor ignores the preset, so every lens gives the Balanced
// result; PRESETS stays exported only so the old lens picker still renders
// until the screens drop it. Do not read weights from it.
export const SCORE_WEIGHTS = { weather: 0.35, safety: 0.24, air: 0.18, season: 0.13, events: 0.1 };
export const PRESETS = {
  balanced: {
    label: 'Balanced',
    blurb: 'Weather, safety, and air lead; season and events add a smaller nudge.',
    w: SCORE_WEIGHTS
  },
  livability: {
    label: 'Livability',
    blurb: 'Daily-life comfort: weather, safety, and air, with a small peak-season crowd penalty.',
    w: { weather: 0.38, safety: 0.32, air: 0.3, season: 0, events: 0 },
    peakPenalty: 4
  },
  highSeason: {
    label: 'High season',
    blurb: 'Prioritizes in-season months and major events.',
    w: { weather: 0.3, safety: 0.14, air: 0.1, season: 0.16, events: 0.3 }
  }
};

export const PRESET_ALIASES = {
  comfort: 'livability',
  settle: 'livability',
  festival: 'highSeason'
};

export function normalizePresetKey(key) {
  return PRESETS[key] ? key : (PRESET_ALIASES[key] ?? 'balanced');
}

const FLOOR_T = settings.safety_floor_threshold ?? 55;
const FLOOR_MIN = settings.safety_floor_min ?? 0.6;

// Best Value = Score / (cost/1000)^e. The exponent is the user's "cost weight":
// a 5-stop dial (CostWeight.svelte) from Barely (0.05) to Fully (1, the classic
// Score-per-$1,000 index). The data setting is only the default stop.
export const DEFAULT_COST_WEIGHT = settings.value_cost_exponent ?? 0.1;
export const COST_WEIGHT_STOPS = [
  { e: 0.05, word: 'Barely', hint: 'Near-ties on Score go to the cheaper city; otherwise the best months lead.' },
  { e: 0.1, word: 'A little', hint: 'Cost counts, but a great month still beats a merely cheap one.' },
  { e: 0.2, word: 'Some', hint: 'A cheaper city can outrank a noticeably better one.' },
  { e: 0.45, word: 'A lot', hint: 'Price leads unless the Score gap is wide.' },
  { e: 1, word: 'Fully', hint: 'Classic Best Value: Score per $1,000 a month. Cheapness dominates.' }
];

// Nearest stop's exponent; anything non-numeric falls back to the default.
export function snapCostWeight(x) {
  const n = typeof x === 'number' ? x : Number.NaN;
  if (!Number.isFinite(n)) return DEFAULT_COST_WEIGHT;
  let best = COST_WEIGHT_STOPS[0];
  for (const s of COST_WEIGHT_STOPS) if (Math.abs(s.e - n) < Math.abs(best.e - n)) best = s;
  return best.e;
}

export function costWeightStop(x) {
  const e = snapCostWeight(x);
  return COST_WEIGHT_STOPS.find((s) => s.e === e);
}

export function safetyInput(city) {
  const s = city.safety?.score ?? 50;
  // Women's-safety blend is now a global setting, orthogonal to the preset, so
  // any priority lens (comfort, festival, …) can run with it on or off.
  if (prefs.womensSafety && city.safety?.womensSafety?.sub != null) {
    return 0.5 * s + 0.5 * city.safety.womensSafety.sub;
  }
  return s;
}

export function safetyFloor(safety) {
  if (safety >= FLOOR_T) return 1;
  return FLOOR_MIN + (1 - FLOOR_MIN) * (safety / FLOOR_T);
}

// Recompute the headline Score client-side from stored component scores. One
// score for everyone: always the Balanced weights with the safety floor. The
// third argument is accepted and ignored so older callers keep compiling.
// eslint-disable-next-line no-unused-vars
export function qolFor(city, mIdx, _presetIgnored) {
  const m = city.months[mIdx];
  const w = SCORE_WEIGHTS;
  const saf = safetyInput(city);
  const base =
    w.weather * m.weather + w.safety * saf + w.air * m.air + w.season * m.seasonScore + w.events * m.eventScore;
  return Math.max(0, safetyFloor(saf) * base);
}

// costWeight is the exponent on cost. Legacy 'classic' (the old binary model)
// still means 1; any other non-number means the default.
export function valueFor(city, mIdx, presetKey = 'balanced', costWeight = DEFAULT_COST_WEIGHT) {
  const m = city.months[mIdx];
  const qol = qolFor(city, mIdx, presetKey);
  const k = cityCost(m) / 1000;
  const e = costWeight === 'classic' ? 1 : typeof costWeight === 'number' ? costWeight : DEFAULT_COST_WEIGHT;
  return qol / Math.pow(k, e);
}

// Colour of a Score, decided from the rounded number people see (scoreBand.js).
export const band = bandOf;
export { bandOf, roundScore, isGood, scoreAtLeast };

// Strip cells for a city (the preset argument is ignored: one score):
// [{q, band, risk, fest, weather, air, season, events, airCat, seasonPhase}]
// Carries every month-varying component of the headline Score (safety is the
// one static input) so tooltips can break down what drives each month.
export function stripCells(city, presetKey = 'balanced') {
  return city.months.map((m, i) => {
    const q = qolFor(city, i, presetKey);
    return {
      q,
      band: band(q),
      risk: m.risk,
      fest: m.evtTier >= 3,
      weather: m.weather,
      air: m.air,
      season: m.seasonScore,
      events: m.eventScore,
      airCat: m.airCat,
      seasonPhase: m.season
    };
  });
}

export function eventsInMonth(city, mIdx, minTier = 2) {
  const out = [];
  if (Array.isArray(city.events)) {
    for (const e of city.events) {
      if (e.months?.includes(mIdx + 1) && e.tier >= minTier) out.push(e);
    }
  }
  return out.sort((a, b) => b.tier - a.tier);
}

export function whyNow(city, mIdx) {
  const m = city.months[mIdx];
  const bits = [];
  if (m.riskNote) bits.push(`⚠ ${m.riskNote}`);
  else if (m.risk === 2) bits.push('⚠ severe hazard season');
  else if (m.risk === 1) bits.push('⚠ elevated hazard season');
  const ev = eventsInMonth(city, mIdx)[0];
  if (ev) bits.push(ev.name);
  const phase = { Peak: 'peak season', In: 'in season', Shoulder: 'shoulder season', Off: 'off season' }[m.season];
  if (phase) bits.push(phase);
  if (m.airCat && m.airCat !== 'Clean' && !m.riskNote) bits.push(`${m.airCat.toLowerCase()} air`);
  return bits.slice(0, 3).join(' · ');
}

// Costs, Best Value and all scoring maths stay in US dollars; only display
// converts. Every money figure in the app goes through this one formatter, which
// reads prefs.currency, so any template or $derived that calls it follows the
// Settings switch.
export const fmtMoney = (usd) => formatMoney(usd, prefs.currency);
// For the few places that must show the stored US-dollar value (e.g. a prefilled
// "Report this number" issue).
export const fmtUsd = (usd) => formatMoney(usd, 'USD');
// The chosen currency's symbol ('$', '€', '£', 'CA$', 'A$') for short labels
// like "Max €/mo", and the "converted estimate" disclosure ('' for USD).
export const moneySymbol = () => moneySymbolFor(prefs.currency);
export const moneyNote = () => currencyNote(prefs.currency);

// Temperatures are stored in °F. Every temperature on screen goes through this
// one formatter, always with its unit; it reads prefs.units, so any template or
// $derived that calls it follows the Settings switch.
export const fmtTemp = (f) => {
  if (f == null) return '—';
  return prefs.units === 'C' ? `${Math.round(((f - 32) * 5) / 9)}°C` : `${Math.round(f)}°F`;
};

// "Jun–Oct" for a set of swim months (1-12), handling year-wrap (Dec–Mar).
export function fmtMonthRange(months) {
  if (!months?.length) return '';
  if (months.length === 12) return 'year-round';
  const set = new Set(months);
  const start = months.find((m) => !set.has(m === 1 ? 12 : m - 1)) ?? months[0];
  let end = start;
  while (set.has(end === 12 ? 1 : end + 1)) end = end === 12 ? 1 : end + 1;
  return `${MONTHS[start - 1]}–${MONTHS[end - 1]}`;
}

export const swimNow = (city, mIdx) => city.swim?.months?.includes(mIdx + 1) ?? false;

// ---- Schengen 90/180 over a cyclic year of stays ----
// stays: [{key, start (0-11), len (1-12)}]. The day-level maths (real month
// lengths, true rolling 180-day window, the whole-month caution band) lives in
// schengen.js; these wrappers just supply the city lookup.
export function stayMonths(stay) {
  return Array.from({ length: stay.len }, (_, i) => (stay.start + i) % 12);
}

export function monthOccupancy(stays) {
  const occ = Array(12).fill(null);
  for (const s of stays) for (const m of stayMonths(s)) occ[m] = s;
  return occ;
}

const isSchengenKey = (key) => !!cityByKey.get(key)?.schengen;

// The route's worst rolling 180-day window:
//   { worst, remaining, over, window, anySchengen,
//     ok (≤ 90), atLimit (exactly 90), caution (1–2 days over: whole-month
//     rounding, fixable by leaving early), breach (3+ days over) }
export function schengenCheck(stays) {
  return schengenWindow(stays, isSchengenKey);
}

// Verdict for adding `stay` to `stays`, judged on the windows that stay touches
// (so an unrelated over-limit stretch elsewhere doesn't flag every pick).
export function schengenCheckAdd(stays, stay) {
  return schengenImpact(stays, stay, isSchengenKey);
}

// ---- Days per country (183-day tax-residency signal) ----
// Maths in dayCount.js; these wrappers supply the city → country lookup.
const countryOfKey = (key) => cityByKey.get(key)?.country;

// { rows: [{country, days, state}], top, over, near, state } — see dayCount.js.
export function countryCheck(stays) {
  return countryDays(stays, countryOfKey);
}

// What adding `stay` does to its own country's total: { country, days, added, state }.
export function countryCheckAdd(stays, stay) {
  return countryImpact(stays, stay, countryOfKey);
}

export function routeStats(stays, presetKey = 'balanced') {
  let qSum = 0;
  let cSum = 0;
  let n = 0;
  let fest = 0;
  let hazard = 0;
  for (const s of stays) {
    const c = cityByKey.get(s.key);
    if (!c) continue;
    for (const m of stayMonths(s)) {
      qSum += qolFor(c, m, presetKey);
      cSum += cityCost(c.months[m]);
      if (c.months[m].evtTier >= 3) fest++;
      if (c.months[m].risk >= 1) hazard++;
      n++;
    }
  }
  return {
    months: n,
    avgQol: n ? qSum / n : 0,
    totalCost: cSum,
    avgCost: n ? cSum / n : 0,
    festivals: fest,
    hazardMonths: hazard,
    schengen: schengenCheck(stays)
  };
}

// Seed-route generator: turns the dataset into a ready-made year so the planner
// never opens on a blank canvas. Used two ways — as the faint "ghost" example on
// the empty board (adopt in one tap or dismiss), and behind the "Build me a year"
// chooser, where each STYLE re-seeds the preview live before the user commits.
// It also fills the rest of a half-planned year (`planYear` with locked stays and
// anchors) and says why it picked each stay.
//
// Greedy and pure (no randomness): walk the open months in blocks of up to three
// and, for each block, take the best-scoring candidate that keeps the route
// Schengen-legal and adds geographic variety (a multiplicative nudge —
// scale-independent across the quality/value score ranges — spreads the year
// across the map instead of parking it in one region). Deterministic input →
// identical route every render.
//
// Locks and anchors: `locked` stays are the user's own and are never extended,
// moved or shortened — the generator only fills the months they leave open, and
// counts them toward every legality check (so a locked year that is already over
// Schengen or 183 days simply gets no more of that). Open months form cyclic runs
// (Dec→Jan wraps); a run of n months is split into ceil(n/3) blocks, sizes as even
// as possible, larger first (12→3,3,3,3 · 7→3,2,2 · 4→2,2). A fully open year is
// one run from January, which gives the familiar Jan/Apr/Jul/Oct blocks. An
// `anchor` ("I must be in <place> in <month>") only admits cities in its regions
// for that month: a stay covering an anchored month is eligible only if its region
// is accepted, and the stand-in for a month a trimmed stay leaves open counts only
// accepted cities too. An anchor the pool can't honour comes back as `unmet`
// rather than being faked.
//
// Schengen honesty: three real months are 89–92 days, so outside winter a full
// Schengen block would land in the 1–2-day caution band. A seed never does that —
// every placement must keep the year at or under 90 real days. A Schengen city
// that can't take the whole block may take its best slice one month shorter
// (≤ 62 days for three), judged against the block as if the spare month were
// filled by the best non-Schengen month on offer; a gap pass then stretches a
// neighbouring generated non-Schengen stay into that month (or drops in a
// one-month stay). Seeds are therefore always strictly 90/180-legal, which the
// "visa-legal" copy relies on.
//
// Days per country: a seed never puts 183+ days in one country (the common
// tax-residency mark), so a ready-made year never trips the residency caution.
// Distinct cities rarely get there, but two blocks in one country can (Jul–Dec
// is 184 days) and a small favorites pool easily does.
//
// Styles:
//   'quality'      max average Score for each block (the default ghost)
//   'value'        max Best-Value (livability per dollar), with the same cost
//                  weight the cards use (costWeight: the exponent on cost)
//   'festival'     Score, boosted toward blocks that land a major festival
//   'nonschengen'  Score, but only non-Schengen cities (sidesteps the 90/180 cap)
//   'favorites'    Score, drawn only from the user's saved cities
//
// A pool too small to fill every block (e.g. few favorites) just yields a
// shorter route — callers surface that honestly (`open`) rather than padding it.
const SEED_LEN = 3;
const SEED_VARIETY = 0.93; // nudge against repeating a region / adding a stop

// Best and runner-up (the best candidate of a DIFFERENT city) over a stream of
// {key, score, …} offers. Strict `>`, so ties keep the earlier offer (pool order).
function topTwo() {
  const t = {
    best: null,
    runner: null,
    offer(cand) {
      if (!t.best || cand.score > t.best.score) {
        if (t.best && t.best.key !== cand.key) t.runner = t.best;
        t.best = cand;
      } else if (cand.key !== t.best.key && (!t.runner || cand.score > t.runner.score)) {
        t.runner = cand;
      }
    }
  };
  return t;
}

// Chronological from January; a stay stretched back across Dec→Jan leads.
const stayOrder = (s) => (s.start + s.len > 12 ? s.start - 12 : s.start);

// Open months → generation blocks [{start, len}], earliest start (from Jan) first.
function openBlocks(open) {
  const runs = [];
  if (open.every(Boolean)) runs.push({ start: 0, n: 12 });
  else
    for (let m = 0; m < 12; m++) {
      if (!open[m] || open[(m + 11) % 12]) continue;
      let n = 0;
      while (open[(m + n) % 12]) n++;
      runs.push({ start: m, n });
    }
  const blocks = [];
  for (const { start, n } of runs) {
    const k = Math.ceil(n / SEED_LEN);
    const base = Math.floor(n / k);
    const extra = n % k; // the first `extra` blocks take one more month
    let at = start;
    for (let i = 0; i < k; i++) {
      const len = base + (i < extra ? 1 : 0);
      blocks.push({ start: at % 12, len });
      at += len;
    }
  }
  return blocks.sort((a, b) => a.start - b.start);
}

// planYear(style, presetIgnored, costWeight, { locked, anchors, rules }) →
//   { stays, added, legs, unmet, open }
//   stays   locked ∪ generated, chronological
//   added   only the generated stays, same order
//   legs    one per added stay, same order, saying why it was picked:
//           { key, start, len, kind: 'block' | 'gap', anchor, anchorMonth, runnerUp,
//             trimmed, stretched: [month…], newRegion }
//   unmet   anchors [{month, label}] the result doesn't satisfy
//   open    months (0-11) still empty
// `locked`: [{key, start, len}] (never mutated; copies come back). `anchors`:
// [{month (0-11), regions: [string], label}]. `rules`: which stay limits the
// plan is held to, { schengen, residency }, defaulting to the Settings switches
// (stayLimits()). With `schengen` false nothing is held to 90/180 (and no
// Schengen stay is trimmed for it); with `residency` false a country may take
// 183+ days. The preset argument is ignored (one score).
export function planYear(
  style = 'quality',
  presetKey = 'balanced',
  costWeight = DEFAULT_COST_WEIGHT,
  { locked = [], anchors = [], rules } = {}
) {
  const holdSchengen = rules?.schengen ?? prefs.schengenWarn;
  const holdResidency = rules?.residency ?? prefs.residencyWarn;
  // A stay the active rules refuse, judged against the stays placed so far.
  const breaksSchengen = (c, stays, stay) => holdSchengen && c.schengen && !schengenCheck([...stays, stay]).ok;
  const breaksResidency = (stays, stay) => holdResidency && countryCheckAdd(stays, stay).days >= RESIDENCY_DAYS;
  let pool = cities;
  if (style === 'nonschengen') pool = cities.filter((c) => !c.schengen);
  else if (style === 'favorites') pool = cities.filter((c) => favorites.has(c.key));

  const lockedStays = (locked ?? []).map((s) => ({ key: s.key, start: s.start, len: s.len }));
  const lockedOcc = monthOccupancy(lockedStays);
  const open0 = lockedOcc.map((o) => !o);

  // Anchors on a month a locked stay holds are moot; one per month, later wins.
  const anchorBy = new Map();
  for (const a of anchors ?? []) {
    const regs = Array.isArray(a?.regions) ? a.regions.filter((r) => typeof r === 'string') : [];
    if (!Number.isInteger(a?.month) || a.month < 0 || a.month > 11 || !regs.length) continue;
    if (lockedOcc[a.month]) continue;
    anchorBy.set(a.month, { month: a.month, regions: regs, label: a.label ?? regs.join(' / ') });
  }
  const accepts = (c, m) => {
    const a = anchorBy.get(m);
    return !a || a.regions.includes(c.region);
  };
  const acceptsStay = (c, p) => {
    for (let i = 0; i < p.len; i++) if (!accepts(c, (p.start + i) % 12)) return false;
    return true;
  };

  const monthScore = (c, m) => (style === 'value' ? valueFor(c, m, presetKey, costWeight) : qolFor(c, m, presetKey));

  // Best non-Schengen month on offer, discounted like any extra stop — the
  // stand-in value of the month a trimmed Schengen stay leaves open. In an
  // anchored month only cities the anchor accepts count.
  const fillScore = MONTHS.map((_, m) =>
    pool.reduce(
      (best, c) => (c.schengen || !accepts(c, m) ? best : Math.max(best, monthScore(c, m) * SEED_VARIETY)),
      0
    )
  );

  // Average over the whole block, so a trimmed slice competes on equal terms.
  const blockScore = (c, blockStart, blockLen, p) => {
    let sum = 0;
    let fests = 0;
    for (let i = 0; i < blockLen; i++) {
      const m = (blockStart + i) % 12;
      const inStay = (m - p.start + 12) % 12 < p.len;
      if (!inStay) {
        sum += fillScore[m];
        continue;
      }
      sum += monthScore(c, m);
      if (c.months[m].evtTier >= 3) fests++;
    }
    let s = sum / blockLen;
    if (style === 'festival') s += fests * 8; // pull a real festival into the block when it's close on Score
    return s;
  };

  const stays = [...lockedStays]; // locked first, then every generated stay (shared objects)
  const meta = new Map(); // generated stay → why it was picked
  const usedRegions = new Set(lockedStays.map((s) => cityByKey.get(s.key)?.region).filter(Boolean));
  const usedKeys = new Set(lockedStays.map((s) => s.key));

  for (const { start, len: L } of openBlocks(open0)) {
    const top = topTwo();
    for (const c of pool) {
      if (usedKeys.has(c.key)) continue;
      const options = [{ start, len: L }];
      if (holdSchengen && c.schengen && L >= 2) {
        options.push({ start, len: L - 1 }, { start: (start + 1) % 12, len: L - 1 });
      }
      for (const p of options) {
        const stay = { key: c.key, ...p };
        // Keep every seed honest: never place a Schengen stay that takes the year
        // past 90 real days in any 180 — not even into the caution band.
        if (breaksSchengen(c, stays, stay)) continue;
        if (breaksResidency(stays, stay)) continue;
        if (!acceptsStay(c, p)) continue;
        let s = blockScore(c, start, L, p);
        if (usedRegions.has(c.region)) s *= SEED_VARIETY;
        top.offer({ key: c.key, region: c.region, ...p, score: s });
        if (p.len === L) break; // the full block, when legal, beats trimming it
      }
    }
    const best = top.best;
    if (!best) continue;
    const stay = { key: best.key, start: best.start, len: best.len };
    stays.push(stay);
    meta.set(stay, {
      kind: 'block',
      runnerUp: top.runner?.key ?? null,
      trimmed: best.len < L,
      stretched: [],
      newRegion: !usedRegions.has(best.region)
    });
    usedRegions.add(best.region);
    usedKeys.add(best.key);
  }

  // Gap pass: fill any month a trimmed Schengen stay (or an unfillable block)
  // left open. Stretching a generated non-Schengen neighbour (one fewer move)
  // wins ties against a new one-month stop; neither can push the Schengen count
  // over. A new one-month stop may also be a Schengen city when the 90/180 check
  // passes with it. Locked stays are never stretched.
  for (let m = 0; m < 12; m++) {
    if (!open0[m]) continue;
    const occ = monthOccupancy(stays);
    if (occ[m]) continue;
    const prev = occ[(m + 11) % 12];
    const next = occ[(m + 1) % 12];
    const top = topTwo();
    for (const nb of [prev, next]) {
      const c = nb && meta.has(nb) && cityByKey.get(nb.key);
      // Stretching a Schengen stay would need a 90/180 check of its own; with the
      // rule off any generated neighbour may stretch.
      if (!c || (holdSchengen && c.schengen) || !accepts(c, m)) continue;
      if (breaksResidency(stays, { key: c.key, start: m, len: 1 })) continue;
      top.offer({ key: c.key, score: monthScore(c, m), extend: nb });
    }
    for (const c of pool) {
      if (usedKeys.has(c.key) || !accepts(c, m)) continue;
      const stay = { key: c.key, start: m, len: 1 };
      if (breaksSchengen(c, stays, stay)) continue;
      if (breaksResidency(stays, stay)) continue;
      top.offer({ key: c.key, score: monthScore(c, m) * SEED_VARIETY, city: c });
    }
    const fill = top.best;
    if (!fill) continue;
    if (fill.city) {
      const regionSeen = stays.some((s) => cityByKey.get(s.key)?.region === fill.city.region);
      const stay = { key: fill.city.key, start: m, len: 1 };
      stays.push(stay);
      meta.set(stay, {
        kind: 'gap',
        runnerUp: top.runner?.key ?? null,
        trimmed: false,
        stretched: [],
        newRegion: !regionSeen
      });
      usedKeys.add(fill.city.key);
    } else {
      const ext = fill.extend;
      if (ext === prev) ext.len++;
      else {
        ext.start = m;
        ext.len++;
      }
      meta.get(ext).stretched.push(m);
    }
  }

  const generated = stays.filter((s) => meta.has(s)).sort((a, b) => stayOrder(a) - stayOrder(b));
  const legs = generated.map((s) => {
    const mm = meta.get(s);
    const hit = stayMonths(s).find((m) => anchorBy.has(m));
    return {
      key: s.key,
      start: s.start,
      len: s.len,
      kind: mm.kind,
      anchor: hit == null ? null : anchorBy.get(hit).label,
      anchorMonth: hit ?? null,
      runnerUp: mm.runnerUp,
      trimmed: mm.trimmed,
      stretched: mm.stretched,
      newRegion: mm.newRegion
    };
  });
  const added = generated.map((s) => ({ key: s.key, start: s.start, len: s.len }));
  const all = stays.map((s) => ({ key: s.key, start: s.start, len: s.len })).sort((a, b) => stayOrder(a) - stayOrder(b));

  const occ = monthOccupancy(stays);
  const unmet = [...anchorBy.values()]
    .sort((a, b) => a.month - b.month)
    .filter((a) => !occ[a.month] || !a.regions.includes(cityByKey.get(occ[a.month].key)?.region))
    .map((a) => ({ month: a.month, label: a.label }));
  const openLeft = occ.flatMap((o, m) => (o ? [] : [m]));

  return { stays: all, added, legs, unmet, open: openLeft };
}

export function generateRoute(style = 'quality', presetKey = 'balanced', costWeight = DEFAULT_COST_WEIGHT) {
  return planYear(style, presetKey, costWeight).stays;
}

// ---- Shareable routes: the whole itinerary lives in the URL, no backend ----
//
// Two formats, both decoded on load:
//   • `?i=…`     compact, the one we EMIT. base64url of a versioned byte payload
//                (see encodeRouteCompact). ~12 chars for a typical year.
//   • `?route=…` readable `key~start~len_…`, kept as a debug/hand-authoring
//                fallback. Self-documenting but long.
//
// Durability: compact links resolve city IDs against the frozen CITY_IDS_V1
// table and dispatch on a version byte, so a v1 link decodes forever — even if
// cities are added/reordered or a future v2 format ships. See docs/itinerary-sharing.md.

const ROUTE_VERSION = 1;

const ID_BY_SLUG_V1 = new Map(CITY_IDS_V1.map((slug, id) => [slug, id]));

// Cities renamed since v1 resolve through SLUG_ALIASES (top of file), so old
// links keep working without ever editing the frozen table.

if (import.meta.env?.DEV) {
  const missing = cities.filter((c) => !ID_BY_SLUG_V1.has(c.key)).map((c) => c.key);
  if (missing.length)
    console.warn(
      `[share] ${missing.length} cities missing a v1 ID — append them to cityIds.v1.js and run \`npm run check:ids\`:`,
      missing
    );
}

// --- base64url (no padding), dependency-free ---
function bytesToB64url(bytes) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlToBytes(str) {
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

// Compact v1: [version][cityId, (start<<4)|(len-1)] per stay → base64url. Stays
// whose city has no v1 ID are dropped (can't be encoded compactly).
export function encodeRouteCompact(stays) {
  const bytes = [ROUTE_VERSION];
  for (const s of stays) {
    const id = ID_BY_SLUG_V1.get(s.key);
    if (id == null || id > 255) continue;
    bytes.push(id, ((s.start & 0x0f) << 4) | ((s.len - 1) & 0x0f));
  }
  return bytesToB64url(Uint8Array.from(bytes));
}

export function decodeRouteCompact(str) {
  if (!str) return [];
  let bytes;
  try {
    bytes = b64urlToBytes(str);
  } catch {
    return [];
  }
  if (bytes.length < 1 || bytes[0] !== ROUTE_VERSION) return [];
  const stops = [];
  for (let i = 1; i + 1 < bytes.length; i += 2) {
    const key = CITY_IDS_V1[bytes[i]];
    stops.push({ key, start: (bytes[i + 1] >> 4) & 0x0f, len: (bytes[i + 1] & 0x0f) + 1 });
  }
  return sanitizeStays(stops);
}

// `?route=key~start~len_…` — readable fallback format (decode only; never emitted).
export function decodeRoute(str) {
  if (!str) return [];
  return sanitizeStays(
    str.split('_').map((part) => {
      const [key, startRaw, lenRaw] = part.split('~');
      return { key, start: Number(startRaw), len: Number(lenRaw) };
    })
  );
}

// Shared by both decoders and the saved-route loader: migrate renamed city keys,
// drop stays with an unknown city or out-of-range values, and skip any whose
// months collide with one already placed (monthOccupancy is last-wins on
// overlap), so a hand-edited or stale link — or one bad stored stay — can't
// produce a broken board or take the valid stays down with it.
export function sanitizeStays(stops) {
  const occ = Array(12).fill(false);
  const out = [];
  for (const stop of stops) {
    if (!stop || typeof stop !== 'object') continue;
    const key = canonicalKey(stop.key);
    const { start, len } = stop;
    if (!key || !cityByKey.has(key)) continue;
    if (!Number.isInteger(start) || start < 0 || start > 11) continue;
    if (!Number.isInteger(len) || len < 1 || len > 12) continue;
    const months = Array.from({ length: len }, (_, i) => (start + i) % 12);
    if (months.some((m) => occ[m])) continue;
    months.forEach((m) => (occ[m] = true));
    out.push({ key, start, len });
  }
  return out;
}

// A clean share URL: drop any existing query (?city=, a previous ?route=) and set
// just the params we want, so links are minimal and don't leak the sharer's state.
export function shareUrl(params) {
  const u = new URL(location.origin + location.pathname);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.toString();
}

// Share a link via the native share sheet when available (mobile), otherwise
// fall back to copying. Returns 'shared' | 'copied' | false so callers can show
// the right feedback ("Shared" vs "Copied"). A user-cancelled share sheet
// (AbortError) returns false without falling back to copy.
export async function shareOrCopy({ url, title, text }) {
  if (navigator.share) {
    try {
      await navigator.share({ url, title, text });
      return 'shared';
    } catch (e) {
      if (e && e.name === 'AbortError') return false;
      // Any other failure (e.g. share not permitted) falls through to copy.
    }
  }
  return (await copyText(url)) ? 'copied' : false;
}

// Clipboard with a legacy execCommand fallback for non-secure contexts.
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
