// Shareable, bookmarkable browse state in the query string.
//
// Params this module owns (all optional; app defaults emit none, so a fresh
// visit stays at a clean URL):
//   view=year            My year (Cities is the default; `view=month` means
//                        Cities and only appears alongside a shared `?i=` plan,
//                        whose default surface is My year)
//   m=oct                selected month (omitted when it is the current month)
//   layout=table         table density (cards is the default)
//   region=se-asia,latam and the other filter keys (b, score, swim, water, hi,
//                        warm, rain, air, safety, ns): the Cities filters,
//                        owned by the registry in filters.svelte.js, which
//                        writes and reads them (defaults omitted). Search text
//                        never rides; My year's filters stay on the device.
//   city=<key>           open city sheet (pre-existing, unchanged)
//   compare=lisbon,porto open the comparison (2–3 city keys, comma-joined, in
//                        the order picked); like `city`, it pins `m` so a shared
//                        comparison opens on the sender's month. Always rides on
//                        Cities: the comparison opens over the list.
//   sort, cw             retired with Best Value (2026-12-31): still owned, so
//                        an old link opens normally and they drop from the
//                        address on the next write, but never read or written.
//
// Everything else in the query (`i`, `route`, `n`, utm_*, …) is passed through
// untouched, so shared-plan and campaign links keep working.
import { MONTHS } from './data.svelte.js';
import { FILTER_KEYS, filtersFromQuery, writeFiltersToQuery, filterCtx } from './filters.svelte.js';

const MONTH_PARAMS = MONTHS.map((m) => m.toLowerCase());
const OWNED = ['view', 'm', 'sort', 'cw', 'layout', 'city', 'compare', ...FILTER_KEYS];
export const OWNED_KEYS = OWNED;
// Passed through, never owned: shared plans and their name, the readable plan
// fallback, static-page entry. scripts/test-filters.mjs checks no key is used twice.
export const PASSTHROUGH_KEYS = ['i', 'route', 'n', 'from'];

export function parseMonth(v) {
  if (v == null || v === '') return null;
  const i = MONTH_PARAMS.indexOf(String(v).toLowerCase().slice(0, 3));
  if (i >= 0) return i;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n - 1 : null;
}

export const monthParam = (i) => MONTH_PARAMS[i];

// Read the owned params. Each field is null when absent so callers can fall
// back to saved prefs / defaults field by field.
export function readUrlState(search = location.search) {
  const q = new URLSearchParams(search);
  const view = q.get('view');
  const layout = q.get('layout');
  return {
    view: view === 'year' || view === 'month' ? view : null,
    month: parseMonth(q.get('m')),
    // `sort` and `cw` are retired: an old link's values are ignored (and the
    // keys dropped on the next write, since they are still owned).
    density: layout === 'table' || layout === 'cards' ? layout : null,
    // Only the filters the link sets ({id: value}), or null when it sets none.
    // Party, currency and units come from this visitor's Settings, so a budget
    // or temperature cap is re-snapped onto their own steps.
    filters: filtersFromQuery(q, filterCtx(0)),
    city: q.get('city') || null,
    // Raw keys (unvalidated, possibly stale spellings); App canonicalises them
    // against the bundle and decides whether there are enough to open.
    compare: q.has('compare') ? (q.get('compare') ?? '').split(',').map((k) => k.trim()).filter(Boolean) : null
  };
}

// Build path+query for the given state, preserving params we don't own.
export function buildUrl(state, { defaultView = 'month', currentMonth, search = location.search } = {}) {
  const q = new URLSearchParams(search);
  for (const k of OWNED) q.delete(k);
  if (state.view !== defaultView) q.set('view', state.view);
  const compare = state.view === 'month' && state.compare?.length ? state.compare : null;
  if (compare) q.set('compare', compare.join(','));
  if (state.city) q.set('city', state.city);
  // A city or comparison link always pins its month, so a shared sheet opens on
  // the month the sharer was looking at; list views only pin a non-current month.
  if (state.city || compare || (state.view === 'month' && state.month !== currentMonth)) q.set('m', monthParam(state.month));
  if (state.view === 'month') {
    if (state.density === 'table') q.set('layout', 'table');
    writeFiltersToQuery(q, state.filters, filterCtx(state.month));
  }
  const qs = q.toString().replace(/%2C/gi, ',');
  return location.pathname + (qs ? `?${qs}` : '') + location.hash;
}

// Share link for one city's sheet at a given month — what the sheet's Share
// button should emit (?city=<key>&m=<mon>). Clean origin+path, no other state.
export function cityShareUrl(key, month) {
  const u = new URL(location.origin + location.pathname);
  u.searchParams.set('city', key);
  if (Number.isInteger(month) && month >= 0 && month < 12) u.searchParams.set('m', monthParam(month));
  return u.toString();
}

// Share link for a comparison (?compare=a,b&m=<mon>) — what the comparison's
// Share button emits. Clean origin+path, no other state.
export function compareShareUrl(keys, month) {
  const u = new URL(location.origin + location.pathname);
  u.searchParams.set('compare', keys.join(','));
  if (Number.isInteger(month) && month >= 0 && month < 12) u.searchParams.set('m', monthParam(month));
  return u.toString().replace(/%2C/gi, ',');
}
