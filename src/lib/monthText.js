// The words behind the Cities screen: cities grouped by colour for a month,
// group headings, a one-line finding per city and month, reasons for and
// against, how long a good run lasts, the next good month and the status line.
// Ported from the 2026-12-25 home design (design-lab/final/app.js) onto the
// app's own city objects (city.months[m]: high °F, rain days, airCat, risk,
// riskNote, season, …).
//
// Pure: no runes and no data imports, so node tests run it on the real bundle.
// Scores are injected. Most functions take `scores`, the city's twelve Scores
// (0-100), e.g. `city.months.map((_, m) => qolFor(city, m))` or
// `stripCells(city).map((x) => x.q)`; groupCities takes a score function.
//
// Words (plan §3): Score; great / good / okay / poor. Short plain sentences,
// sentence case, no em dashes.
import { MONTHS, MONTH_NAMES } from './months.js';
import { stripSummary } from './stripSummary.js';

export { MONTHS, MONTH_NAMES };

// ── Colours ──
// Keys match data.svelte.js band() and the band-* CSS classes; WORD is what
// people read.
export const BANDS = ['great', 'good', 'ok', 'bad'];
export const BAND_WORD = { great: 'great', good: 'good', ok: 'okay', bad: 'poor' };
export function bandOf(score) {
  if (score >= 85) return 'great';
  if (score >= 75) return 'good';
  if (score >= 65) return 'ok';
  return 'bad';
}
export const isGood = (score) => score >= 75; // great or good

const up = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
export const plural = (n, word, words = `${word}s`) => `${n} ${n === 1 ? word : words}`;
export const citiesText = (n) => plural(n, 'city', 'cities');

// ── Months as text ──
// [4, 5, 6, 9] → "May to July and October"; twelve months → "every month".
// Runs wrap Dec→Jan ("November to February").
export function monthRanges(list) {
  const months = [...new Set(list)].filter((m) => Number.isInteger(m) && m >= 0 && m < 12).sort((a, b) => a - b);
  if (!months.length) return '';
  if (months.length === 12) return 'every month';
  const has = new Set(months);
  const parts = [];
  for (const i of months) {
    if (has.has((i + 11) % 12)) continue;
    let e = i;
    while (has.has((e + 1) % 12)) e = (e + 1) % 12;
    parts.push(i === e ? MONTH_NAMES[i] : `${MONTH_NAMES[i]} ${e === (i + 1) % 12 ? 'and' : 'to'} ${MONTH_NAMES[e]}`);
  }
  if (parts.length === 1) return parts[0];
  const glue = parts.some((p) => p.includes(' and ')) ? ', and ' : ' and ';
  return parts.slice(0, -1).join(', ') + glue + parts.at(-1);
}

const monthsWhere = (pred) => MONTHS.map((_, i) => i).filter(pred);

// ── Runs of good months ──
// The first month after `m` that is not good, or -1 when every other month is.
export function goodRunEnd(scores, m) {
  for (let k = 1; k < 12; k++) if (!isGood(scores[(m + k) % 12])) return (m + k) % 12;
  return -1;
}

// How many good months in a row start at `m` (0 when `m` is not good, 12 all year).
export function goodRunLength(scores, m) {
  if (!isGood(scores[m])) return 0;
  const end = goodRunEnd(scores, m);
  return end < 0 ? 12 : (end - m + 12) % 12;
}

// The next good month after `m`, or -1 when no other month is good.
export function nextGoodMonth(scores, m) {
  for (let k = 1; k < 12; k++) if (isGood(scores[(m + k) % 12])) return (m + k) % 12;
  return -1;
}

// ── Plain wording for the data's short hazard notes ──
const PLAIN = {
  'Flooding risk': 'a risk of flooding',
  'Typhoon season begins': 'the start of typhoon season',
  'Typhoon & severe flooding': 'typhoons and severe flooding',
  'Typhoon & flooding': 'typhoons and flooding',
  'Tail of wet season': 'the last of the wet season',
  'Peak wet season': 'the height of the wet season',
  'Wettest stretch': 'the wettest weeks',
  'Peak heat': 'the worst of the heat',
  'Heat building': 'rising heat',
  'Still hot': 'lingering heat',
  'Hot & humid': 'hot, humid days',
  'Cold/fog inversions': 'cold and fog',
  'Cold winter & inversions': 'winter cold',
  'Hottest, dusty pre-monsoon': 'the hottest, dustiest weeks',
  'Onset of heat+humidity': 'rising heat and humidity',
  'Regional haze season': 'smoke haze',
  'Transboundary haze': 'smoke haze from across the border',
  'Haze can linger': 'lingering smoke haze',
  'Onset of extreme heat': 'the start of extreme heat',
  'Hot & busy': 'heat and crowds',
  'Wettest month': 'the wettest month',
  'Wettest months': 'the wettest months',
  'Plum rains / early typhoon': 'early summer rains and typhoons',
  'Typhoon season, hot': 'heat and typhoon season',
  'Typhoon season, hot & humid': 'heat and typhoon season',
  'Typhoon tail': 'the last of typhoon season',
  'Wet, windy winter': 'wet, windy weather',
  'Wettest, cold fronts': 'heavy rain and cold spells',
  'Hot, dry': 'dry heat',
  'Hottest month': 'the hottest month',
  'Central-coast rain season': 'the rainy season',
  'Flood/typhoon-season rain risk': 'heavy rain, with a risk of floods',
  'Rain/typhoon season': 'rain and typhoon season',
  'Summer rain season': 'summer rains',
  'Heavy rainy season': 'heavy rains',
  'Monsoon rains & humidity, early typhoons': 'monsoon rain and early typhoons',
  'Southwest monsoon peak (rough seas)': 'monsoon weather and rough seas',
  'Winter smog (heating season, inversions)': 'winter smog'
};

// A hazard note in lower-case plain words ("typhoons and flooding").
export function hazardText(note) {
  if (!note) return '';
  if (PLAIN[note]) return PLAIN[note];
  const t = String(note)
    .replace(/\s*\(.*?\)/g, '')
    .replace(/\s*&\s*/g, ' and ')
    .replace(/\s*\+\s*/g, ' and ')
    .replace(/\s*\/\s*/g, ' and ')
    .trim();
  return t.charAt(0).toLowerCase() + t.slice(1);
}

const hazardOf = (x) => (x.risk >= 1 || x.riskNote ? x.riskNote || (x.risk === 2 ? 'severe weather' : 'rough weather') : '');

// The month's main drawback in a few words, or '' when there is none worth naming.
export function trouble(x) {
  const h = hazardOf(x);
  if (h) return hazardText(h);
  if (x.airCat === 'Very Unhealthy') return 'very unhealthy air';
  if (x.airCat === 'Unhealthy') return 'unhealthy air';
  if (x.high > 90) return 'very hot days';
  if (x.rain >= 15) return 'a lot of rain';
  if (x.high < 45) return 'cold days'; // the same cut-offs as heatWord
  if (x.rain >= 11) return 'frequent rain';
  if (x.high < 60) return 'cool days';
  if (x.season === 'Off') return 'the quiet season';
  return '';
}

// Weather words from °F and rain days.
export const heatWord = (f) => (f < 45 ? 'Cold' : f < 60 ? 'Cool' : f < 72 ? 'Mild' : f < 86 ? 'Warm' : f < 93 ? 'Hot' : 'Very hot');
export const wetWord = (d) => (d <= 4 ? 'dry' : d <= 8 ? 'mostly dry' : d <= 14 ? 'some rain' : 'rainy');
// "Warm and dry", "Mild with some rain".
export function skyText(x) {
  const w = wetWord(x.rain ?? 0);
  return `${heatWord(x.high ?? 70)}${w === 'some rain' ? ' with ' : ' and '}${w}`;
}

// ── One city, one month ──
// What comes next: "Good until March, then heavy rains." / "Its last good
// month, then only okay." / "Good all year." / "Better from May." / "No month
// here scores as good."
export function outlook(city, m, scores) {
  if (isGood(scores[m])) {
    const e = goodRunEnd(scores, m);
    if (e < 0) return 'Good all year.';
    const last = (e + 11) % 12;
    const t = trouble(city.months[e]);
    const then = t || (bandOf(scores[e]) === 'bad' ? 'poor' : 'only okay');
    return `${last === m ? 'Its last good month' : `Good until ${MONTH_NAMES[last]}`}, then ${then}.`;
  }
  const n = nextGoodMonth(scores, m);
  return n < 0 ? 'No month here scores as good.' : `Better from ${MONTH_NAMES[n]}.`;
}

// The one-line finding on a card: the weather (or the month's main drawback)
// and the outlook. "Warm and dry. Good until March, then heavy rains."
export function finding(city, m, scores) {
  const x = city.months[m];
  const t = trouble(x);
  return isGood(scores[m]) || !t ? `${skyText(x)}. ${outlook(city, m, scores)}` : `${up(t)}. ${outlook(city, m, scores)}`;
}

// "December is a great month here."
export function verdictText(m, score) {
  const b = bandOf(score);
  const a = { great: 'a great', good: 'a good', ok: 'an okay', bad: 'a poor' }[b];
  return `${MONTH_NAMES[m]} is ${a} month here.`;
}

const defaultTemp = (f) => `${Math.round(f)}°F`;

// Reasons for and against a month: { pro: [string], con: [string] }.
// opts.fmtTemp(°F) formats temperatures in the visitor's units (data.svelte.js
// fmtTemp); opts.safetyLabel(score) names a safety level (safetyBands.js);
// opts.swim adds the swim season line (only when swim marks show, showSwim()).
export function reasons(city, m, { fmtTemp = defaultTemp, safetyLabel = null, swim = false } = {}) {
  const x = city.months[m];
  const pro = [];
  const con = [];
  if (x.high != null) (x.high >= 60 && x.high <= 86 ? pro : con).push(`${heatWord(x.high)}, with highs near ${fmtTemp(x.high)}`);
  if (x.rain != null) {
    const rd = plural(x.rain, 'rain day');
    (x.rain <= 10 ? pro : con).push(`${up(wetWord(x.rain))}, ${rd} a month`);
  }
  if (x.airCat === 'Good') pro.push('Clean air');
  else if (x.airCat === 'Moderate') pro.push('Moderate air quality');
  else if (x.airCat) con.push({ Mediocre: 'Air that is not very clean', Unhealthy: 'Unhealthy air' }[x.airCat] ?? 'Very unhealthy air');
  const h = hazardOf(x);
  if (h) con.push(up(hazardText(h)));
  if (swim && city.swim?.months?.includes(m + 1)) pro.push(`Swimming season${city.swim.name ? ` at ${city.swim.name}` : ''}`);
  if (x.season === 'Peak') pro.push('When most visitors choose to come');
  else if (x.season === 'In') pro.push('A popular time to visit');
  else if (x.season === 'Off') con.push('The quiet season, when fewest visitors come');
  const s = city.safety?.score;
  if (Number.isFinite(s)) {
    const name = safetyLabel?.(s);
    (s >= 68 ? pro : con).push(name ? `${name}, safety ${Math.round(s)} out of 100` : `Safety ${Math.round(s)} out of 100`);
  }
  return { pro, con };
}

// The city's best months: "Best in May to July, 88. Weaker months: November
// to February." Or "Good all year." / "No month scores as good."
export function bestText(scores) {
  const rounded = scores.map((q) => Math.round(q));
  const hi = Math.max(...rounded);
  const best = monthsWhere((i) => rounded[i] === hi);
  const weak = monthsWhere((i) => !isGood(scores[i]));
  const tail = !weak.length ? 'Good all year.' : weak.length === 12 ? 'No month scores as good.' : `Weaker months: ${monthRanges(weak)}.`;
  return `Best in ${monthRanges(best)}, ${hi}. ${tail}`;
}

// For screen readers: the strip's twelve colours in words ("Best months:
// Apr–Jun, Sep–Oct."), from stripSummary.js.
export const yearSummary = (scores) => stripSummary(scores.map((q) => ({ q, band: bandOf(q) })));

// ── Swimming (only when swim marks show) ──
// Plan §8 words for sea temperature (°C).
export function waterWord(c) {
  if (c < 16) return 'cold';
  if (c < 18) return 'bracing';
  if (c < 20) return 'cool';
  if (c < 25) return 'comfortable';
  if (c < 29) return 'warm';
  return 'bath-warm';
}

const defaultWater = (c) => `${Math.round(c)}°C`;

// The chosen month's swim line, or '' for a city with no swim spot. Never gives
// cold as the reason when the sea is warm. opts.fmtWater(°C) formats the sea
// temperature in the visitor's units.
//   in season:          "Good for swimming in July. Sea about 29°C (bath-warm)."
//   out, sea under 20:  "Sea about 14°C in January: cold."
//   out, warmer sea:    "Outside the usual swim season. <the city's note>"
export function swimLine(city, m, { fmtWater = defaultWater } = {}) {
  const sw = city.swim;
  if (!sw || !Array.isArray(sw.months)) return '';
  const w = sw.water?.c?.[m];
  const sea = typeof w === 'number' && Number.isFinite(w) ? w : null;
  if (sw.months.includes(m + 1)) {
    return `Good for swimming in ${MONTH_NAMES[m]}.${sea != null ? ` Sea about ${fmtWater(sea)} (${waterWord(sea)}).` : ''}`;
  }
  if (sea != null && sea < 20) return `Sea about ${fmtWater(sea)} in ${MONTH_NAMES[m]}: ${waterWord(sea)}.`;
  // The city's own note, with any em dash in it turned into a comma.
  const note = typeof sw.note === 'string' ? sw.note.trim().replace(/\s*—\s*/g, ', ').replace(/[.\s]*$/, '') : '';
  return `Outside the usual swim season.${note ? ` ${up(note)}.` : ''}`;
}

// ── Many cities, one month ──
// How many to show in each group before "Show all" (a group only one longer
// than its limit shows whole).
export const GROUP_LIMIT = { great: 6, good: 6, ok: 3, bad: 3 };
export const shownInGroup = (group, open = false) => (open || group.cities.length <= group.limit + 1 ? group.cities.length : group.limit);

// "Great in December"
export const groupHeading = (band, m) => `${up(BAND_WORD[band])} in ${MONTH_NAMES[m]}`;
// "12 cities, cheapest first"
export const groupNote = (n) => `${citiesText(n)}${n > 1 ? ', cheapest first' : ''}`;

// Cities grouped by colour for month `m`, cheapest first (higher Score breaks
// a tie, then name). Empty groups are left out. Poor cities are `rest: true`:
// screens keep them behind "Show all".
//   opts.score(city, m) → Score, opts.cost(city, m) → monthly cost
//   → [{ band, word, heading, note, limit, rest, cities }]
export function groupCities(list, m, { score, cost }) {
  const rows = list.map((c) => ({ c, q: score(c, m), k: cost(c, m) }));
  return BANDS.map((b) => {
    const inBand = rows
      .filter((r) => bandOf(r.q) === b)
      .sort((x, y) => x.k - y.k || y.q - x.q || String(x.c.name).localeCompare(String(y.c.name)))
      .map((r) => r.c);
    if (!inBand.length) return null;
    return {
      band: b,
      word: BAND_WORD[b],
      heading: groupHeading(b, m),
      note: groupNote(inBand.length),
      limit: GROUP_LIMIT[b],
      rest: b === 'bad',
      cities: inBand
    };
  }).filter(Boolean);
}

// The status line above the groups.
//   no filters:  "41 of 121 cities are great or good in December."
//   filters:     "64 of 121 cities match. 30 are great or good in December."
//   none match:  "No cities match these filters."
export function statusText({ matched, total, good, month, filtered }) {
  if (!matched) return 'No cities match these filters.';
  const g = `${good} ${good === 1 ? 'is' : 'are'} great or good in ${MONTH_NAMES[month]}.`;
  if (!filtered) return `${good} of ${citiesText(total)} ${good === 1 ? 'is' : 'are'} great or good in ${MONTH_NAMES[month]}.`;
  return `${matched} of ${citiesText(total)} match. ${up(g)}`;
}
