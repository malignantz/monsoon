// Pure helpers and copy for the itinerary generator on My Year: the places a
// user can say they must be in, a plain sentence per "Build me a year" style, and
// the one-line "why" shown beside each generated stay and each city-picker row.
//
// Imports only from data.svelte.js (cityByKey, scoring, formatters), so it runs
// straight from Node through Vite's SSR loader — see scripts/check-seeds.mjs.
// Costs are USD (data.svelte.js fmtMoney); copy is plain, sentence-case, specific.
import {
  MONTHS,
  regions,
  cityByKey,
  cityCost,
  qolFor,
  band,
  eventsInMonth,
  fmtMoney,
  stayMonths,
  monthOccupancy,
  schengenCheck
} from './data.svelte.js';
import { REGION_NAMES } from './places.js';
import { MONTH_NAMES } from './months.js';

// ---- Anchors: "I must be in <place> in <month>" ----
// Broad groups first (the way people actually say it), then every region as-is.
// Each group keeps only regions the dataset has, and is dropped if none remain.
const GROUPS = [
  { id: 'europe', label: 'Europe', regions: ['E Europe', 'S Europe', 'W Europe', 'N Europe'] },
  { id: 'asia', label: 'Asia', regions: ['SE Asia', 'E Asia', 'W Asia', 'Central Asia'] },
  { id: 'latam', label: 'Latin America', regions: ['LATAM', 'S America'] }
];

export const ANCHOR_PLACES = [
  ...GROUPS.map((g) => ({ ...g, regions: g.regions.filter((r) => regions.includes(r)) })).filter(
    (g) => g.regions.length
  ),
  ...regions.map((r) => ({ id: 'r:' + r, label: REGION_NAMES[r] ?? r, regions: [r] }))
];

// [{place: id, month: 0-11}] → engine anchors [{month, regions, label}]; unknown ids are skipped.
export function resolveAnchors(list) {
  const out = [];
  for (const a of list ?? []) {
    const place = ANCHOR_PLACES.find((p) => p.id === a?.place);
    if (place) out.push({ month: a.month, regions: [...place.regions], label: place.label });
  }
  return out;
}

// The planning styles, in plain words, and one true sentence per style about
// how it picks. The sentence names a stay limit only while that warning is on
// (`rules` = stayLimits()), because only then does the planner hold to it.
export const STYLES = [
  { id: 'quality', label: 'Best Score' },
  { id: 'value', label: 'Best for the money' },
  { id: 'festival', label: 'Festivals' },
  { id: 'nonschengen', label: 'Outside Schengen' },
  { id: 'favorites', label: 'From favorites' }
];

function limitsPhrase({ schengen = true, residency = true } = {}) {
  const bits = [];
  if (schengen) bits.push('within Schengen 90/180');
  if (residency) bits.push('under 183 days in one country');
  return bits.join(' and ');
}

export function styleBlurb(style, rules) {
  const lim = limitsPhrase(rules);
  const keep = lim ? ` It keeps the year ${lim}.` : '';
  switch (style) {
    case 'value':
      return `Each stretch takes a city with a good Score for a low price.${keep}`;
    case 'festival':
      return `Like Best Score, but it picks a stretch with a major festival when the Scores are close.${keep}`;
    case 'nonschengen':
      return `Only cities outside the Schengen area, so the 90/180 count never starts.${rules?.residency === false ? '' : ' It keeps the year under 183 days in one country.'}`;
    case 'favorites':
      return `Only cities you marked as favorites.${keep}`;
    default:
      return `Each stretch takes the city with the highest Score, with a nudge toward new regions.${keep}`;
  }
}

// 'Bali (Canggu/Ubud)' → 'Bali'. Names with no trailing parenthetical pass through.
export const shortName = (name) => String(name ?? '').replace(/\s*\([^)]*\)\s*$/, '');

const nameOf = (key) => shortName(cityByKey.get(key)?.name ?? key);
const avg = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

// The headline event of the given months: highest tier first, earliest month on
// ties (months are in the order the stay runs). → { name, month } | null
function topEvent(city, months, minTier) {
  let best = null;
  for (const m of months) {
    const ev = eventsInMonth(city, m, minTier)[0]; // already highest tier first
    if (ev && (!best || ev.tier > best.tier)) best = { name: shortName(ev.name), tier: ev.tier, month: m };
  }
  return best;
}

// Why the generator put this stay here, in short plain sentences, at most
// four, in the order anchor → merit/festival → how it fit → runner-up → new
// region. leg: an entry of planYear().legs. opts: { style }.
export function legWhy(leg, { style = 'quality' } = {}) {
  const c = cityByKey.get(leg.key);
  if (!c) return '';
  const months = stayMonths(leg);
  const bits = [];

  if (leg.anchor) {
    const m = leg.anchorMonth ?? months[0];
    bits.push(`${leg.anchor} in ${MONTH_NAMES[m]}, as you asked.`);
  }

  const q = Math.round(avg(months.map((m) => qolFor(c, m))));
  const merit =
    style === 'value'
      ? `Score ${q} at ${fmtMoney(avg(months.map((m) => cityCost(c.months[m]))))} a month.`
      : `Score ${q}.`;
  const ev = topEvent(c, months, 3);
  const fest = ev ? (leg.len > 1 ? `${ev.name} in ${MONTH_NAMES[ev.month]}.` : `${ev.name}.`) : null;
  if (style === 'festival') {
    if (fest) bits.push(fest);
    bits.push(merit);
  } else {
    bits.push(merit);
    if (fest) bits.push(fest);
  }

  if (leg.trimmed) bits.push(`${leg.len} ${leg.len === 1 ? 'month' : 'months'} keeps the Schengen days under 90.`);
  if (leg.stretched?.length) bits.push(`Stays on through ${MONTH_NAMES[leg.stretched[leg.stretched.length - 1]]}.`);

  bits.push(leg.runnerUp ? `Next best: ${nameOf(leg.runnerUp)}.` : 'The only city that fit.');
  if (leg.newRegion) bits.push('A new part of the world for the year.');
  return bits.slice(0, 4).join(' ');
}

const PHASE = { Peak: 'peak season', In: 'in season', Shoulder: 'shoulder season', Off: 'off season' };

// Why THIS candidate is worth adding for the window it would fill, for the My Year
// city-picker rows. prospect: { start, len } | null; stays: the user's current
// stays (may include this very city). At most three bits; '' when nothing is
// worth saying (or there is no window). `rules` = stayLimits(): "outside
// Schengen" is a reason only while the Schengen warning is on.
export function pickWhy(city, prospect, stays, rules = { schengen: true }) {
  if (!city || !prospect) return '';
  const months = stayMonths(prospect);
  const bits = [];

  const ev = topEvent(city, months, 2);
  if (ev) bits.push(prospect.len > 1 ? `${ev.name} in ${MONTHS[ev.month]}` : ev.name);

  // Only ever says "cheaper" — a dearer candidate is just not mentioned.
  const occ = monthOccupancy(stays ?? []);
  const nb = occ[(prospect.start + 11) % 12] ?? occ[(prospect.start + prospect.len) % 12];
  const nbCity = nb && nb.key !== city.key ? cityByKey.get(nb.key) : null;
  if (nbCity) {
    const nbCost = avg(stayMonths(nb).map((m) => cityCost(nbCity.months[m])));
    const diff = nbCost - avg(months.map((m) => cityCost(city.months[m])));
    if (diff >= 100) bits.push(`${fmtMoney(diff)}/mo cheaper than your ${shortName(nbCity.name)} stay`);
  }

  if (rules?.schengen !== false && !city.schengen) {
    const sch = schengenCheck(stays ?? []);
    if (sch.anySchengen && sch.remaining < 30) bits.push('outside Schengen');
  }

  if (months.every((m) => band(qolFor(city, m)) === 'great')) {
    const first = MONTHS[months[0]];
    const last = MONTHS[months[months.length - 1]];
    bits.push(months.length === 1 ? `great in ${first}` : `great from ${first} to ${last}`);
  }

  if (stays?.length && !stays.some((s) => cityByKey.get(s.key)?.region === city.region)) {
    bits.push('new region for your year');
  }

  if (!bits.length) {
    const phase = PHASE[city.months[months[0]]?.season];
    if (phase) bits.push(phase);
  }
  return bits.slice(0, 3).join(' · ');
}
