// The filters, each defined exactly once, for both views.
//
// Cities and My year offer the same filters with the same names, options and
// controls; each view keeps its own values. Cities values live in `filterState`
// and ride the URL (urlState.js); My year values live in `yearFilters`, saved
// on this device. Every function below takes the values object as its last
// argument, defaulting to `filterState`, so the same code serves both.
// Filters only hide cities; they never change a score.
//
// A filter:
//   id         field in the values object
//   key        short query-string key (defaults are never written); null keeps
//              the filter out of the URL
//   label      plain name ("Budget", "Daytime high at least"); also the tag's noun
//   short      optional shorter name for a menu button
//   chipNoun   optional noun the tag puts before a bare value
//   group      section in More filters (GROUPS below)
//   placement  'primary' (the main row) | 'more' (More filters), or a function
//              (ctx, values) → one of those; always read it through placementOf
//   views      which views offer it: ['cities', 'year'] or one of them
//   visible    optional (ctx, values) → offer it now? (absent = always)
//   monthly    the test reads the month (false: one check per city)
//   kind       'toggle' | 'select' | 'multi'
//   options    (ctx) → [{ v, label }] for select/multi; may depend on context
//   default    the "no filter" value
//   isActive   (v) → boolean
//   test       (city, ctx, v) → keep the city?
//   chipLabel  (v, ctx) → the set value in words ("Up to $2,000")
//   toUrl      (v, ctx) → string | null    fromUrl (str, ctx) → value
//   normalize  (v, ctx) → value, re-snapped after a context change (party,
//              currency, units), always rounding toward the looser filter
//
// ctx = filterCtx(month): { month, party, currency, units, swim, schengenWarn }.
//
// Values are plain data (arrays, numbers, booleans) so a values object can be
// compared, copied, saved and written to the URL without special cases. Search
// text is deliberately not a filter: it stays local and out of the URL.
import { regions, cities, cityCost, qolFor, scoreAtLeast, swimNow, favorites, prefs, fmtMoney, fmtTemp, slug, goodValueAt } from './data.svelte.js';
import { RATES, isCurrency } from './currency.js';
import { COST_OPTIONS, RAIN_OPTIONS } from './planner.js';
import { SAFETY_FILTER_OPTIONS, snapSafetyFloor, safetyLabel } from './safetyBands.js';
import { MONTH_NAMES } from './months.js';
import { PLACES, placeLabel as placeLabelFor, regionsForPlace, placeOf as placeOfFor, regionName } from './places.js';
import { migrateYearFilters } from './filterMigration.js';

export { PLACES, regionName, migrateYearFilters };

export const GROUPS = [
  { id: 'budget', label: 'Budget' },
  { id: 'where', label: 'Where' },
  { id: 'value', label: 'Good value' },
  { id: 'weather', label: 'Weather' },
  { id: 'swim', label: 'Swimming' },
  { id: 'airsafety', label: 'Air and safety' },
  { id: 'limits', label: 'Stay limits' },
  { id: 'score', label: 'Score' },
  { id: 'mine', label: 'Mine' },
  { id: 'language', label: 'Language' }
];

// ── Budget: clean round steps in the display currency ──
// The USD ladders (planner.js COST_OPTIONS, shared with My year) set the range;
// each currency then gets its own even ladder of round amounts over that range,
// so a euro visitor sees €1,500 / €2,000 / €2,500 rather than converted
// oddments like €1,639. The stored value is the USD equivalent, which is what
// the test compares against.
const USD_LADDER = COST_OPTIONS;
const BUDGET_STEP = 500;
export function budgetOptions(ctx) {
  const cur = isCurrency(ctx.currency) ? ctx.currency : 'USD';
  const rate = RATES[cur];
  const usd = USD_LADDER[ctx.party] ?? USD_LADDER.solo;
  const lo = Math.max(BUDGET_STEP, Math.round((usd[0] * rate) / BUDGET_STEP) * BUDGET_STEP);
  const hi = Math.max(lo, Math.round((usd.at(-1) * rate) / BUDGET_STEP) * BUDGET_STEP);
  const out = [];
  for (let a = lo; a <= hi; a += BUDGET_STEP) out.push({ v: a / rate, amount: a, label: `Up to ${fmtMoney(a / rate)}` });
  return out;
}

// ── Daytime highs: round steps in the display unit ──
// Highs are stored in °F; the value is kept in °F so it survives a units switch.
const HIGH_MAX_STEPS = { F: [75, 80, 85, 90], C: [24, 27, 30, 32] };
const HIGH_MIN_STEPS = { F: [70, 75, 80], C: [20, 25, 28] };
const cToF = (c) => (c * 9) / 5 + 32;
const fToC = (f) => ((f - 32) * 5) / 9;
const shownTemp = (f, units) => Math.round(units === 'C' ? fToC(f) : f);
const unitOf = (ctx) => (ctx?.units === 'C' ? 'C' : 'F');
function tempOptions(steps, word) {
  return (ctx) => {
    const u = unitOf(ctx);
    return steps[u].map((d) => {
      const f = u === 'C' ? cToF(d) : d;
      return { v: f, label: `${word} ${fmtTemp(f)}` };
    });
  };
}
const highMaxOptions = tempOptions(HIGH_MAX_STEPS, 'At most');
const highMinOptions = tempOptions(HIGH_MIN_STEPS, 'At least');
// "82" (°F) or "28c": the value in °F.
function parseHigh(s) {
  const p = parseAmount(s);
  if (!p) return null;
  return p.unit === 'C' ? cToF(p.n) : p.n;
}
const highToUrl = (v, ctx) => (v == null ? null : unitOf(ctx) === 'C' ? `${Math.round(fToC(v))}c` : String(Math.round(v)));

// ── Sea temperature: °C steps (the data is °C), shown in the display unit ──
const WATER_STEPS = [20, 24, 27];
const fmtWater = (c, units) => (units === 'C' ? `${Math.round(c)}°C` : `${Math.round(cToF(c))}°F`);
const shownWater = (c, units) => Math.round(units === 'C' ? c : cToF(c));
const waterOptions = (ctx) => WATER_STEPS.map((c) => ({ v: c, label: `At least ${fmtWater(c, unitOf(ctx))}` }));
// The month's sea temperature in °C, or null when the city has no number
// (no sea spot, a lake, river or cenote, or data not loaded yet).
export function seaTempC(city, mIdx) {
  const w = city?.swim?.water?.c?.[mIdx];
  return typeof w === 'number' && Number.isFinite(w) ? w : null;
}

// Score floors share the colour words (great 85+, good 75+, okay 65+).
const SCORE_OPTIONS = [
  { v: 65, label: 'Okay or better (65+)', word: 'okay' },
  { v: 75, label: 'Good or better (75+)', word: 'good' },
  { v: 85, label: 'Great only (85+)', word: 'great' }
];

// Safety floors are the shared bands (safetyBands.js), so the menu, the tags,
// the planner and the city sheet all use the same words.
const SAFETY_OPTIONS = SAFETY_FILTER_OPTIONS;

// The month's air category (CAMS PM2.5 bands as shown in the sheet and strip).
const AIR_OK = { good: ['Good'], moderate: ['Good', 'Moderate'] };
const AIR_OPTIONS = [
  { v: 'moderate', label: 'Moderate or better' },
  { v: 'good', label: 'Good air only' }
];

// Ascending (strictest first), like the other ladders; ceilOption needs the order.
const RAIN_STEPS = [...RAIN_OPTIONS].sort((a, b) => a.v - b.v).map((o) => ({ v: o.v, label: `At most ${o.v} rain days` }));

// Smallest option ≥ v (never stricter than asked); null past the last one.
const near = (a, b) => Math.abs(a - b) < 0.01;
function ceilOption(v, opts) {
  if (v == null || !Number.isFinite(v)) return null;
  const hit = opts.find((o) => o.v >= v - 0.01);
  return hit ? hit.v : null;
}
// Largest option ≤ v (never stricter than asked); null below the first one.
function floorOption(v, opts) {
  if (v == null || !Number.isFinite(v)) return null;
  return opts.reduce((r, o) => (o.v <= v + 0.01 ? o.v : r), null);
}

// "2000" (USD) or "2000eur"; "28c" / "82" (°F) — a number and an optional unit.
function parseAmount(str) {
  const m = /^(\d+(?:\.\d+)?)([a-z]*)$/i.exec(String(str ?? '').trim());
  return m ? { n: Number(m[1]), unit: m[2].toUpperCase() } : null;
}

const BOTH = ['cities', 'year'];

const toggle = (def) => ({
  kind: 'toggle',
  default: false,
  glyph: null, // decorative mark beside the text label (aria-hidden)
  views: BOTH,
  isActive: (v) => v === true,
  toUrl: (v) => (v ? '1' : null),
  fromUrl: (s) => s === '1' || s === 'true',
  ...def,
  chipLabel: typeof def.chipLabel === 'function' ? def.chipLabel : () => def.chipLabel ?? def.label
});

const select = (def) => ({
  kind: 'select',
  default: null,
  views: BOTH,
  isActive: (v) => v != null,
  same: (a, b) => a === b,
  toUrl: (v) => (v == null ? null : String(v)),
  normalize: (v) => v,
  ...def
});

const inMonth = (ctx) => (Number.isInteger(ctx?.month) ? ` in ${MONTH_NAMES[ctx.month]}` : '');

// Order matters only for the URL: keys are written in this order, so the old
// filters keep their relative order (old links rebuild to the same address).
export const FILTERS = [
  // Favorites are the viewer's own, so a shared link must not carry this one:
  // key null keeps it in memory only.
  toggle({
    id: 'favOnly',
    key: null,
    label: 'Favorites only',
    chipLabel: 'Favorites',
    group: 'mine',
    placement: 'more',
    monthly: false,
    test: (c) => favorites.has(c.key)
  }),
  {
    id: 'regions',
    key: 'region', // kept from the first URL scheme: slugged, comma-joined
    label: 'Where',
    short: 'Where',
    group: 'where',
    placement: 'primary',
    views: BOTH,
    monthly: false,
    kind: 'multi',
    default: [],
    options: () => regions.map((r) => ({ v: r, label: r })),
    isActive: (v) => v.length > 0,
    test: (c, _ctx, v) => v.includes(c.region),
    chipLabel: (v) => placeLabelFor(v, regions),
    toUrl: (v) => (v.length ? v.map(slug).sort().join(',') : null),
    fromUrl: (s) => {
      const want = new Set(s.split(',').filter(Boolean));
      return regions.filter((r) => want.has(slug(r)));
    },
    normalize: (v) => regions.filter((r) => v.includes(r))
  },
  select({
    id: 'maxBudget',
    key: 'b',
    label: 'Budget',
    short: 'Budget',
    legend: (ctx) => `Budget a month, ${ctx.party === 'couple' ? 'for two people' : 'for one person'}`,
    group: 'budget',
    placement: 'primary',
    monthly: true,
    options: budgetOptions,
    same: (a, b) => a != null && b != null && near(a, b),
    test: (c, ctx, v) => cityCost(c.months[ctx.month]) <= v + 0.01,
    chipLabel: (v) => `Up to ${fmtMoney(v)}`,
    toUrl: (v, ctx) => {
      if (v == null) return null;
      const cur = isCurrency(ctx.currency) ? ctx.currency : 'USD';
      const amount = Math.round(v * RATES[cur]);
      return cur === 'USD' ? String(amount) : `${amount}${cur.toLowerCase()}`;
    },
    fromUrl: (s, ctx) => {
      const p = parseAmount(s);
      if (!p) return null;
      const cur = p.unit && isCurrency(p.unit) ? p.unit : 'USD';
      return ceilOption(p.n / RATES[cur], budgetOptions(ctx));
    },
    normalize: (v, ctx) => ceilOption(v, budgetOptions(ctx))
  }),
  select({
    id: 'minScore',
    key: 'score',
    label: 'Score at least',
    short: 'Score',
    group: 'score',
    placement: 'more',
    monthly: true,
    options: () => SCORE_OPTIONS,
    // The shown (rounded) Score, so a card reading 85 passes 85+.
    test: (c, ctx, v) => scoreAtLeast(qolFor(c, ctx.month), v),
    chipLabel: (v) => {
      const o = SCORE_OPTIONS.find((x) => x.v === v);
      return o ? `Score ${o.v}+ (${o.word})` : `Score ${v}+`;
    },
    fromUrl: (s) => {
      const n = Number(s);
      return SCORE_OPTIONS.reduce((r, o) => (o.v <= n ? o.v : r), null);
    }
  }),
  toggle({
    id: 'swimOnly',
    key: 'swim',
    label: 'Can swim',
    glyph: '≋',
    chipLabel: (_v, ctx) => `Can swim${inMonth(ctx)}`,
    group: 'swim',
    // On the main row for people who turned Swimming on in Settings.
    placement: (ctx) => (ctx?.swim ? 'primary' : 'more'),
    monthly: true,
    test: (c, ctx) => swimNow(c, ctx.month)
  }),
  select({
    id: 'minWater',
    key: 'water',
    label: 'Sea at least',
    short: 'Sea',
    group: 'swim',
    placement: 'more',
    // Offered once Swimming is on in Settings, or when a link already sets it.
    visible: (ctx, values) => !!ctx?.swim || values?.minWater != null,
    monthly: true,
    options: waterOptions,
    // A city with no sea number for the month fails: the filter asks for a sea.
    test: (c, ctx, v) => {
      const w = seaTempC(c, ctx.month);
      return w != null && shownWater(w, unitOf(ctx)) >= shownWater(v, unitOf(ctx));
    },
    chipLabel: (v, ctx) => `Sea at least ${fmtWater(v, unitOf(ctx))}`,
    // Bare numbers are °C (the data's unit); "75f" is °F. Written as °C.
    toUrl: (v) => (v == null ? null : String(Math.round(v))),
    fromUrl: (s) => {
      const p = parseAmount(s);
      if (!p) return null;
      return floorOption(p.unit === 'F' ? fToC(p.n) : p.n, WATER_STEPS.map((c) => ({ v: c })));
    }
  }),
  select({
    id: 'minHigh',
    key: 'warm',
    label: 'Warm: daytime high at least',
    short: 'Warm',
    group: 'weather',
    placement: 'more',
    monthly: true,
    options: highMinOptions,
    same: (a, b) => a != null && b != null && near(a, b),
    // Compared as displayed, so a city shown at 25°C passes "At least 25°C".
    test: (c, ctx, v) => {
      const h = c.months[ctx.month].high;
      return h == null || shownTemp(h, ctx.units) >= shownTemp(v, ctx.units);
    },
    chipLabel: (v) => `Highs at least ${fmtTemp(v)}`,
    toUrl: highToUrl,
    // A minimum snaps down: never stricter than asked.
    fromUrl: (s, ctx) => floorOption(parseHigh(s), highMinOptions(ctx)),
    normalize: (v, ctx) => floorOption(v, highMinOptions(ctx))
  }),
  select({
    id: 'maxHigh',
    key: 'hi',
    label: 'Not too hot: daytime high at most',
    short: 'Not too hot',
    group: 'weather',
    placement: 'more',
    monthly: true,
    options: highMaxOptions,
    same: (a, b) => a != null && b != null && near(a, b),
    // Compared as displayed, so a city shown at 80°F passes "At most 80°F".
    test: (c, ctx, v) => {
      const h = c.months[ctx.month].high;
      return h == null || shownTemp(h, ctx.units) <= shownTemp(v, ctx.units);
    },
    chipLabel: (v) => `Highs at most ${fmtTemp(v)}`,
    toUrl: highToUrl,
    fromUrl: (s, ctx) => ceilOption(parseHigh(s), highMaxOptions(ctx)),
    normalize: (v, ctx) => ceilOption(v, highMaxOptions(ctx))
  }),
  select({
    id: 'maxRain',
    key: 'rain',
    label: 'Rain days at most',
    short: 'Rain',
    group: 'weather',
    placement: 'more',
    monthly: true,
    options: () => RAIN_STEPS,
    test: (c, ctx, v) => {
      const r = c.months[ctx.month].rain;
      return r == null || r <= v;
    },
    chipLabel: (v) => `At most ${v} rain days`,
    fromUrl: (s) => ceilOption(Number(s), RAIN_STEPS)
  }),
  select({
    id: 'air',
    key: 'air',
    label: 'Air quality',
    short: 'Air',
    group: 'airsafety',
    placement: 'more',
    monthly: true,
    options: () => AIR_OPTIONS,
    test: (c, ctx, v) => AIR_OK[v].includes(c.months[ctx.month].airCat),
    chipLabel: (v) => (v === 'good' ? 'Good air only' : 'Air moderate or better'),
    fromUrl: (s) => (Object.hasOwn(AIR_OK, s) ? s : null)
  }),
  select({
    id: 'minSafety',
    key: 'safety',
    label: 'Safety at least',
    short: 'Safety',
    group: 'airsafety',
    placement: 'more',
    monthly: false,
    options: () => SAFETY_OPTIONS,
    test: (c, _ctx, v) => (c.safety?.score ?? 0) >= v,
    chipLabel: (v) => (SAFETY_OPTIONS.find((o) => o.v === v)?.label.replace(/ \(\d+\+\)$/, '') ?? safetyLabel(v)),
    // Old 58 / 70 values and any free number snap down to an offered band.
    fromUrl: (s) => snapSafetyFloor(s)
  }),
  toggle({
    id: 'nonSchengen',
    key: 'ns',
    label: 'Outside Schengen',
    glyph: '◆',
    group: 'limits',
    placement: 'more',
    // Offered while the Schengen warning is on in Settings, or when set.
    visible: (ctx, values) => !!ctx?.schengenWarn || values?.nonSchengen === true,
    monthly: false,
    test: (c) => !c.schengen
  }),
  // Good value (goodValue.js): great or good this month at a price in the
  // cheapest third of ALL cities (for one, in US dollars), so neither another
  // filter nor party size nor currency changes who passes. Last in the URL
  // order, so old links rebuild to the same address. The retired `sort=value`
  // and `cw=` keys are not read as this filter.
  toggle({
    id: 'goodValue',
    key: 'gv',
    label: 'Good value',
    chipLabel: (_v, ctx) => `Good value${inMonth(ctx)}`,
    group: 'value',
    placement: 'primary',
    monthly: true,
    test: (c, ctx) => goodValueAt(c, ctx.month)
  }),
  // My year only, and kept out of links: the English notes are editorial.
  toggle({
    id: 'englishOk',
    key: null,
    label: 'English-friendly',
    group: 'language',
    placement: 'more',
    views: ['year'],
    monthly: false,
    test: (c) => (c.english?.tier ?? 0) >= 2
  })
];

export const FILTER_BY_ID = Object.fromEntries(FILTERS.map((f) => [f.id, f]));

// Filters in one of GROUPS (every view).
export const filtersIn = (group) => FILTERS.filter((f) => f.group === group);

const fresh = (f) => (Array.isArray(f.default) ? [...f.default] : f.default);
export const defaultFilterValues = () => Object.fromEntries(FILTERS.map((f) => [f.id, fresh(f)]));

// Cities: the one reactive object holding every Cities filter value (URL-backed).
export const filterState = $state(defaultFilterValues());

// Everything a filter's options, test, label or visibility may depend on. The
// month comes from the page; the rest from Settings. A second argument (the old
// lens) is accepted and ignored.
export const filterCtx = (month) => ({
  month,
  party: prefs.party === 'couple' ? 'couple' : 'solo',
  currency: prefs.currency,
  units: prefs.units,
  swim: prefs.swim === true,
  schengenWarn: prefs.schengenWarn !== false
});

export const placementOf = (f, ctx, values = filterState) =>
  typeof f.placement === 'function' ? f.placement(ctx, values) : (f.placement ?? 'more');

const isVisible = (f, ctx, values) => !f.visible || f.visible(ctx, values);

// The filters a view offers right now: [{ filter, placement }] in registry order.
export function filtersFor(view, ctx, values = filterState) {
  return FILTERS.filter((f) => f.views.includes(view) && isVisible(f, ctx, values)).map((f) => ({
    filter: f,
    placement: placementOf(f, ctx, values)
  }));
}

// The tag's text, also used to name set filters in an empty state.
export function chipText(f, ctx, values = filterState) {
  const v = f.chipLabel(values[f.id], ctx);
  return f.chipNoun ? `${f.chipNoun}: ${v}` : v;
}

// Set filters (each one is a removable tag). ctx is accepted for symmetry.
export const activeFilters = (_ctx, values = filterState) => FILTERS.filter((f) => f.isActive(values[f.id]));
export const activeCount = (ctx, values = filterState) => activeFilters(ctx, values).length;

export function clearFilter(id, values = filterState) {
  values[id] = fresh(FILTER_BY_ID[id]);
}

export function clearAllFilters(values = filterState) {
  for (const f of FILTERS) values[f.id] = fresh(f);
}

// Run after a stay-limit switch changes (Settings, or "This doesn't apply to
// me"). Turning the Schengen warning off hides "Outside Schengen" (plan §7), so
// a set one is cleared in both views rather than left filtering out of sight.
// A link that sets it while the warning is off still applies it, as a tag.
export function syncStayLimitFilters() {
  if (prefs.schengenWarn !== false) return;
  for (const values of [filterState, yearFilters]) if (values.nonSchengen) clearFilter('nonSchengen', values);
}

export function setFilter(id, v, values = filterState) {
  values[id] = v;
}

const setOnes = (values) => FILTERS.filter((f) => f.isActive(values[f.id]));

function passes(c, ctx, values, on) {
  for (const f of on) if (!f.test(c, ctx, values[f.id])) return false;
  return true;
}

export function applyFilters(list, ctx, values = filterState) {
  const on = setOnes(values);
  if (!on.length) return list;
  return list.filter((c) => passes(c, ctx, values, on));
}

// Would `city` pass every set filter in month `mIdx`?
export function monthPassesFilters(city, mIdx, ctx, values = filterState) {
  return passes(city, { ...ctx, month: mIdx }, values, setOnes(values));
}

// Does a stay of `len` months from `start` (wrapping Dec→Jan) pass? Every month
// must pass every set filter; filters that ignore the month are checked once.
export function stayPassesFilters(city, start, len, ctx, values = filterState) {
  const on = setOnes(values);
  if (!on.length) return true;
  const once = on.filter((f) => !f.monthly);
  const each = on.filter((f) => f.monthly);
  if (!passes(city, ctx, values, once)) return false;
  for (let j = 0; j < len; j++) if (!passes(city, { ...ctx, month: (start + j) % 12 }, values, each)) return false;
  return true;
}

// How many of `list` would match if filter `id` were set to `v` (its default
// for "Any") with every other set filter kept. For the counts in menus.
export function countFor(id, v, list, ctx, values = filterState) {
  const trial = { ...values, [id]: v };
  const on = setOnes(trial);
  if (!on.length) return list.length;
  let n = 0;
  for (const c of list) if (passes(c, ctx, trial, on)) n++;
  return n;
}

// Draw swim marks and sea temperature? Settings' Swimming switch, or a set swim
// filter (also from an old link) for this visit.
export const showSwim = (values = filterState) => prefs.swim === true || values.swimOnly === true || values.minWater != null;

// Re-snap values whose options depend on context (party, currency, units).
export function normalizeFilters(ctx, values = filterState) {
  for (const f of FILTERS) {
    if (!f.normalize) continue;
    const cur = values[f.id];
    const next = f.normalize(cur, ctx);
    const same = Array.isArray(cur) ? next.length === cur.length : f.same ? (cur == null ? next == null : f.same(cur, next)) : cur === next;
    if (!same) values[f.id] = next;
  }
}

// ── Where: named places over the Regions filter ──
// "Anywhere", the place's name, a single region's plain name, or "Several places".
export const placeLabel = (values = filterState) => placeLabelFor(values.regions, regions);
// The place the Regions value is exactly, or null for another mix.
export const currentPlace = (values = filterState) => placeOfFor(values.regions, regions);
// Set Regions to a place (an id from PLACES; 'anywhere' clears it).
export function setPlace(id, values = filterState) {
  values.regions = regionsForPlace(id, regions);
}
// The Regions value a place would set, for countFor('regions', …).
export const placeRegions = (id) => regionsForPlace(id, regions);

// ── URL (Cities only) ──
const IN_URL = FILTERS.filter((f) => f.key);
export const FILTER_KEYS = IN_URL.map((f) => f.key);

// Values from a query string; absent keys are left out (callers fall back to
// defaults), so `null` means "no filter params at all".
export function filtersFromQuery(q, ctx) {
  const out = {};
  let any = false;
  for (const f of IN_URL) {
    if (!q.has(f.key)) continue;
    const v = f.fromUrl(q.get(f.key) ?? '', ctx);
    if (f.isActive(v)) {
      out[f.id] = v;
      any = true;
    }
  }
  return any ? out : null;
}

export function writeFiltersToQuery(q, values, ctx) {
  for (const f of IN_URL) {
    q.delete(f.key);
    const v = values?.[f.id];
    if (v == null || !f.isActive(v)) continue;
    const s = f.toUrl(v, ctx);
    if (s != null && s !== '') q.set(f.key, s);
  }
}

// Replace the URL-backed state from parsed URL values (missing ones reset).
// In-memory-only filters (no key) keep their value, e.g. across Back/Forward.
export function loadFilters(values) {
  for (const f of IN_URL) filterState[f.id] = values && values[f.id] !== undefined ? values[f.id] : fresh(f);
}

// Count of cities the registry would keep, for "N of M" lines.
export const totalCities = () => cities.length;

// ── My year: its own values, saved on this device ──
const YEAR_STORE = 'atlas.year.filters.v1';
const OLD_YEAR_STORE = 'atlas.route.filters.v1'; // planner.js shape; read once, never deleted

// A stored value made safe: wrong types reset, numbers snap onto today's
// options (through the same parser links use), unknown fields are ignored.
function cleanValue(f, v, ctx) {
  if (f.kind === 'toggle') return v === true;
  if (f.kind === 'multi') return Array.isArray(v) ? f.normalize(v.filter((x) => typeof x === 'string'), ctx) : fresh(f);
  if (v == null || !f.fromUrl) return fresh(f);
  const out = f.fromUrl(String(v), ctx);
  return out === undefined ? fresh(f) : out;
}

export function yearFiltersFrom(saved, ctx) {
  const out = defaultFilterValues();
  if (!saved || typeof saved !== 'object') return out;
  for (const f of FILTERS) if (Object.hasOwn(saved, f.id)) out[f.id] = cleanValue(f, saved[f.id], ctx);
  return out;
}

// The registry's option values in USD and friends, for the old-shape migration.
export function migrationSteps(ctx) {
  return {
    regions,
    budgetSteps: budgetOptions(ctx).map((o) => o.v),
    safetyFloors: SAFETY_OPTIONS.map((o) => o.v),
    rainSteps: RAIN_STEPS.map((o) => o.v)
  };
}

function readJson(key) {
  if (typeof localStorage === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function loadYearFilters() {
  const ctx = filterCtx(0);
  const saved = readJson(YEAR_STORE);
  if (saved && typeof saved === 'object') return { values: yearFiltersFrom(saved, ctx), stored: true };
  const old = readJson(OLD_YEAR_STORE);
  return { values: yearFiltersFrom(migrateYearFilters(old, migrationSteps(ctx)), ctx), stored: false };
}

const yearLoaded = loadYearFilters();

// My year: every filter value, the same fields as filterState.
export const yearFilters = $state(yearLoaded.values);

// Saved on any change. Nothing is written until the values differ from what
// was loaded, so the first load (or a migration) leaves storage untouched.
if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
  $effect.root(() => {
    let last = JSON.stringify(yearLoaded.values);
    $effect(() => {
      const value = JSON.stringify(yearFilters);
      if (value === last) return;
      last = value;
      try {
        localStorage.setItem(YEAR_STORE, value);
      } catch {}
    });
  });
}
