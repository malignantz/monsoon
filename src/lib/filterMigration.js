// One-time move of My year's old saved filters (localStorage
// `atlas.route.filters.v1`, the planner.js DEFAULT_FILTERS shape) onto the
// shared registry's values (filters.svelte.js, saved as `atlas.year.filters.v1`).
// Pure, so node tests import it directly.
//
// Every value moves toward the looser choice, so nobody finds fewer cities
// after the move than before it:
//   regions      all selected (or the old explicit full list) → [] (anywhere);
//                a subset stays that subset
//   maxCost      → maxBudget, snapped up to the next budget step (cleared above
//                the last one)
//   minSafety    → nearest safety floor at or below it (cleared below the first)
//   minAir       97+ → 'good', 82+ → 'moderate', anything lower → cleared
//   maxRain      snapped up to the next rain step (cleared above the last)
//   englishOk, nonSchengen, swimOnly carry over (and the even older numeric
//   `english` 2+ means englishOk)

// The regions that existed before Central Asia was added. Older builds saved
// "no region filter" as the explicit full list of regions at the time, so a
// saved list holding all of these is that old "all", not a real selection.
export const LEGACY_REGIONS = ['Africa', 'E Asia', 'E Europe', 'LATAM', 'N America', 'N Europe', 'Oceania', 'S America', 'S Europe', 'SE Asia', 'W Asia', 'W Europe'];

const num = (v) => {
  if (v === '' || v == null || typeof v === 'boolean') return null;
  const n = typeof v === 'number' ? v : parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

// Smallest step ≥ v, or null past the last one.
const ceilTo = (v, steps) => [...steps].sort((a, b) => a - b).find((s) => s >= v - 0.01) ?? null;
// Largest step ≤ v, or null below the first one.
const floorTo = (v, steps) => [...steps].sort((a, b) => a - b).reduce((r, s) => (s <= v + 0.01 ? s : r), null);

// old: the parsed old blob (anything; junk gives {}).
// opts: { regions: every region name now, budgetSteps: the budget filter's
//         option values (USD) for the visitor's party and currency,
//         safetyFloors: the safety filter's option values, rainSteps: the
//         rain filter's option values }
// Returns only the registry values it sets: { regions?, maxBudget?, minSafety?,
// air?, maxRain?, englishOk?, nonSchengen?, swimOnly? }.
export function migrateYearFilters(old, { regions = [], budgetSteps = [], safetyFloors = [], rainSteps = [] } = {}) {
  if (!old || typeof old !== 'object' || Array.isArray(old)) return {};
  const out = {};

  if (Array.isArray(old.regions)) {
    const saved = new Set(old.regions.filter((r) => typeof r === 'string'));
    const kept = regions.filter((r) => saved.has(r));
    const all = !kept.length || kept.length === regions.length || LEGACY_REGIONS.every((r) => saved.has(r));
    out.regions = all ? [] : kept;
  }

  const cost = num(old.maxCost);
  if (cost != null) out.maxBudget = ceilTo(cost, budgetSteps);

  const safety = num(old.minSafety);
  if (safety != null) out.minSafety = floorTo(safety, safetyFloors);

  const air = num(old.minAir);
  if (air != null) out.air = air >= 97 ? 'good' : air >= 82 ? 'moderate' : null;

  const rain = num(old.maxRain);
  if (rain != null) out.maxRain = ceilTo(rain, rainSteps);

  if (old.englishOk === true || (typeof old.english === 'number' && old.english >= 2)) out.englishOk = true;
  if (old.nonSchengen === true) out.nonSchengen = true;
  if (old.swimOnly === true) out.swimOnly = true;

  // Drop the cleared ones so callers fall back to defaults field by field.
  for (const k of Object.keys(out)) if (out[k] == null) delete out[k];
  return out;
}
