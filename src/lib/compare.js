// Compare: the in-progress selection (2–3 cities) and the plain-words findings
// the comparison leads with. All maths goes through data.svelte.js (qolFor,
// cityCost, stripCells) so a comparison always agrees with the cards, the
// table and the city page: one Score, the visitor's party and currency.
import { cityByKey, canonicalKey, qolFor, isGood, cityCost, stripCells, fmtMoney, stayLimits, prefs, MONTHS } from './data.svelte.js';

export const MAX_COMPARE = 3;

// Session-only: a half-built comparison survives a reload or a visit to a
// city sheet, but a new visit starts clean (sessionStorage, not localStorage).
const SESSION_KEY = 'atlas.compare.v1';

// Renamed cities migrate, unknown keys drop, duplicates collapse, max three.
export function sanitizeCompare(keys) {
  if (!Array.isArray(keys)) return [];
  const out = [];
  for (const raw of keys) {
    if (typeof raw !== 'string') continue;
    const key = canonicalKey(raw.toLowerCase());
    if (!cityByKey.has(key) || out.includes(key)) continue;
    out.push(key);
    if (out.length === MAX_COMPARE) break;
  }
  return out;
}

export function loadCompare() {
  try {
    return sanitizeCompare(JSON.parse(sessionStorage.getItem(SESSION_KEY))?.keys);
  } catch {
    return [];
  }
}

export function saveCompare(keys) {
  try {
    if (keys.length) sessionStorage.setItem(SESSION_KEY, JSON.stringify({ keys }));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {}
}

// Indexes of the best number(s) in a row, or an empty set when the row doesn't
// separate the cities (all equal, or fewer than two comparable numbers).
// dir: 'high' | 'low'. Numbers compare as displayed (pass rounded numbers), so
// two cells that read the same are never told apart.
export function bestOf(row, dir) {
  const nums = row.map((v, i) => [v, i]).filter(([v]) => typeof v === 'number' && Number.isFinite(v));
  if (nums.length < 2) return new Set();
  const target = dir === 'low' ? Math.min(...nums.map(([v]) => v)) : Math.max(...nums.map(([v]) => v));
  const winners = nums.filter(([v]) => v === target).map(([, i]) => i);
  return winners.length === nums.length ? new Set() : new Set(winners);
}

const list = (names) =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;

// A few plain sentences that say what the grid shows, in the order a slow
// traveler weighs it: the month's Score, the money, the shape of the year,
// then the Schengen catch (only while that warning is on). Kept to the
// differences that actually exist. Extra arguments are ignored.
export function compareFindings(cities, month) {
  if (cities.length < 2) return [];
  const mon = MONTHS[month];
  const party = prefs.party === 'solo' ? 'for one person' : 'for two';
  const rows = cities.map((c) => ({
    name: c.name,
    q: Math.round(qolFor(c, month)),
    cost: Math.round(cityCost(c.months[month])),
    good: stripCells(c).filter((x) => isGood(x.q)).length,
    schengen: !!c.schengen
  }));
  const out = [];

  // Score for the month.
  const byQ = [...rows].sort((a, b) => b.q - a.q);
  const top = byQ.filter((r) => r.q === byQ[0].q);
  if (top.length === rows.length) {
    out.push(`${list(rows.map((r) => r.name))} have the same Score in ${mon} (${byQ[0].q}).`);
  } else if (top.length > 1) {
    out.push(`${list(top.map((r) => r.name))} share the top Score in ${mon} (${byQ[0].q}).`);
  } else if (rows.length === 2) {
    const gap = byQ[0].q - byQ[1].q;
    out.push(`${byQ[0].name} scores ${gap} higher in ${mon}.`);
  } else {
    const rest = byQ.slice(1).map((r) => `${byQ[0].q - r.q} above ${r.name}`);
    out.push(`${byQ[0].name} scores highest in ${mon}: ${list(rest)}.`);
  }

  // Monthly cost for the visitor's party. Gaps under $25 (US dollars, whatever
  // the display currency) read as "the same".
  const byCost = [...rows].sort((a, b) => a.cost - b.cost);
  const cheap = byCost[0];
  const spread = byCost[byCost.length - 1].cost - cheap.cost;
  if (spread < 25) {
    out.push(`They cost about the same in ${mon}: ${fmtMoney(cheap.cost)} a month ${party}.`);
  } else if (rows.length === 2) {
    out.push(`${cheap.name} costs ${fmtMoney(spread)} a month less ${party}.`);
  } else {
    const rest = byCost.slice(1).filter((r) => r.cost - cheap.cost >= 25).map((r) => `${fmtMoney(r.cost - cheap.cost)} a month less than ${r.name}`);
    out.push(`${cheap.name} costs the least ${party}: ${list(rest)}.`);
  }

  // The shape of the year: great or good months.
  const goods = new Set(rows.map((r) => r.good));
  if (goods.size > 1) {
    const parts = [...rows].sort((a, b) => b.good - a.good).map((r, i) => (i === 0 ? `${r.name} has ${r.good} great or good months` : `${r.name} ${r.good}`));
    out.push(`Across the year, ${list(parts)}.`);
  }

  // Schengen: only worth a line when the warning is on and the cities differ.
  const sch = rows.filter((r) => r.schengen);
  if (stayLimits().schengen && sch.length && sch.length < rows.length) {
    out.push(
      sch.length === 1
        ? `Only ${sch[0].name} counts toward the Schengen limit of 90 days in any 180.`
        : `${list(sch.map((r) => r.name))} count toward the Schengen limit of 90 days in any 180. ${list(rows.filter((r) => !r.schengen).map((r) => r.name))} does not.`
    );
  }

  return out;
}
