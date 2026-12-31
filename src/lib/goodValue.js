// "Good value": a fixed-rule mark, never a number, and it never changes a Score.
// Pure (no runes), so Node tests and the static SEO build can import it.
//
// The rule: a city is Good value in a month when
//   (a) its Score that month is great or good (rounded Score 75 or more), and
//   (b) its monthly cost that month is in the cheapest third of ALL cities.
//
// (b) always compares the cost for one person in US dollars (`cost1`, the
// data's own basis), so the mark does not flip with party size or currency, and
// it ranks every city, not only the ones a filter left, so filters never change
// who has the mark. The cut is the cost of the city at rank ceil(N / 3) when
// all N cities are sorted cheapest first; every city costing no more than that
// passes. Equal prices therefore always get the same answer, whatever the
// order of the list (ties are handled the same way every time).
import { isGood } from './scoreBand.js';

export const GOOD_VALUE = 'Good value';
export const VALUE_SHARE = 1 / 3;
export const GOOD_VALUE_RULE = 'Good value: a great or good month at a price in the cheapest third of all cities that month.';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// The one cost basis for the mark: for one person, US dollars.
export const valueCost = (city, m) => {
  const v = city?.months?.[m]?.cost1;
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
};

// Cut per month, computed once per list (WeakMap: a new list gets new cuts).
const cache = new WeakMap();

export function valueCut(list, m) {
  let cuts = cache.get(list);
  if (!cuts) {
    cuts = new Array(12).fill(undefined);
    cache.set(list, cuts);
  }
  if (cuts[m] === undefined) {
    const costs = [];
    for (const c of list) {
      const v = valueCost(c, m);
      if (v != null) costs.push(v);
    }
    costs.sort((a, b) => a - b);
    cuts[m] = costs.length ? costs[Math.max(0, Math.ceil(costs.length * VALUE_SHARE) - 1)] : null;
  }
  return cuts[m];
}

// Is the month's price in the cheapest third of `list` (all cities)?
export function inCheapestThird(city, m, list) {
  const cut = valueCut(list, m);
  const v = valueCost(city, m);
  return cut != null && v != null && v <= cut;
}

// The mark. `score` is the city's Score that month (unrounded is fine: it is
// rounded here, like the badge); `list` is every city.
export function isGoodValue(city, m, score, list) {
  return isGood(score) && inCheapestThird(city, m, list);
}

// The city page line for a marked month.
export const goodValueLine = (m) => `Good value in ${MONTH_NAMES[m]}: a good month at a price in the cheapest third of cities.`;
