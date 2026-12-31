// Saved plans as plain data. Pure (no runes), so node tests import it directly;
// route.svelte.js holds the live state and calls these.
//
// Shape on disk (localStorage `atlas.plans.v1`):
//   { v: 1, currentId, plans: [{ id, name, stays, updated }] }
// where `stays` is [{ key, start (0-11), len (1-12) }] and `updated` a ms
// timestamp. Plans keep the order they were made in. An unnamed plan has
// name '' (screens show "My year").
//
// Every function here returns a new state object and never mutates its input.
// Functions that read stays take a `sanitize(stays) → stays` (data.svelte.js
// sanitizeStays in the app: renamed keys migrate, unknown cities, bad ranges and
// overlaps drop out one by one); the default only checks the shape.

export const PLANS_VERSION = 1;
export const MAX_PLANS = 12;
export const NAME_MAX = 60; // the same cap as a shared plan's name (`n=`)

export const cleanName = (name) => (typeof name === 'string' ? name.trim().slice(0, NAME_MAX) : '');

const inRange = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

// Shape-only stay check (unknown cities are not caught here).
export function basicSanitize(stays) {
  const occ = Array(12).fill(false);
  const out = [];
  for (const s of Array.isArray(stays) ? stays : []) {
    if (!s || typeof s.key !== 'string' || !s.key || !inRange(s.start, 0, 11) || !inRange(s.len, 1, 12)) continue;
    const months = stayMonthList(s);
    if (months.some((m) => occ[m])) continue;
    months.forEach((m) => (occ[m] = true));
    out.push({ key: s.key, start: s.start, len: s.len });
  }
  return out;
}

// Months (0-11) a stay covers, wrapping Dec→Jan the same way monthOccupancy does.
export const stayMonthList = (s) => Array.from({ length: s.len }, (_, i) => (s.start + i) % 12);

// How many months of the year the stays fill.
export function monthsFilled(stays) {
  const occ = new Set();
  for (const s of stays ?? []) for (const m of stayMonthList(s)) occ.add(m);
  return occ.size;
}

const copyStays = (stays) => (stays ?? []).map((s) => ({ key: s.key, start: s.start, len: s.len }));

let counter = 0;
// A short id not in `taken`.
export function makeId(taken = [], now = Date.now()) {
  const have = new Set(taken);
  let id;
  do id = `p${now.toString(36)}${(counter++).toString(36)}`;
  while (have.has(id));
  return id;
}

const plan = (id, name, stays, updated) => ({ id, name: cleanName(name), stays: copyStays(stays), updated });

// One plan from the old single-plan key (`atlas.route.v1`): `{ name, stays }`
// or an even older bare stays array. Anything else gives one empty plan.
export function fromOldRoute(raw, { sanitize = basicSanitize, now = Date.now() } = {}) {
  const stays = Array.isArray(raw) ? raw : raw?.stays;
  const name = !Array.isArray(raw) && typeof raw?.name === 'string' ? raw.name : '';
  const id = makeId([], now);
  return { v: PLANS_VERSION, currentId: id, plans: [plan(id, name, Array.isArray(stays) ? sanitize(stays) : [], now)] };
}

// Read the stored plans, forgiving like the old loader: a bad plan is dropped
// on its own, ids are made unique, at most MAX_PLANS are kept, an unknown
// currentId falls back to the first plan, and an empty list becomes one empty
// plan. `raw` not a plans object at all → built from `oldRoute`.
export function readPlans(raw, { oldRoute = null, sanitize = basicSanitize, now = Date.now() } = {}) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.plans)) return fromOldRoute(oldRoute, { sanitize, now });
  const plans = [];
  const ids = new Set();
  for (const p of raw.plans) {
    if (plans.length >= MAX_PLANS) break;
    if (!p || typeof p !== 'object') continue;
    let id = typeof p.id === 'string' && p.id ? p.id : null;
    if (!id || ids.has(id)) id = makeId([...ids], now);
    ids.add(id);
    const stays = Array.isArray(p.stays) ? sanitize(p.stays) : [];
    plans.push(plan(id, p.name, stays, Number.isFinite(p.updated) ? p.updated : now));
  }
  if (!plans.length) return fromOldRoute(null, { sanitize, now });
  const currentId = plans.some((p) => p.id === raw.currentId) ? raw.currentId : plans[0].id;
  return { v: PLANS_VERSION, currentId, plans };
}

export const currentOf = (state) => state.plans.find((p) => p.id === state.currentId) ?? state.plans[0];

export function switchTo(state, id) {
  if (!state.plans.some((p) => p.id === id)) return state;
  return { ...state, currentId: id };
}

// Add a plan (and make it current): { ok: true, state, id } or
// { ok: false, reason: 'limit' }.
export function addPlan(state, { name = '', stays = [], now = Date.now(), id = null } = {}) {
  if (state.plans.length >= MAX_PLANS) return { ok: false, reason: 'limit' };
  const pid = id ?? makeId(state.plans.map((p) => p.id), now);
  return { ok: true, id: pid, state: { ...state, currentId: pid, plans: [...state.plans, plan(pid, name, stays, now)] } };
}

export function renameIn(state, id, name, now = Date.now()) {
  return { ...state, plans: state.plans.map((p) => (p.id === id ? { ...p, name: cleanName(name), updated: now } : p)) };
}

// What a plan is called on screen: its name, or "Plan 1", "Plan 2"… by its
// place in the list when it has none. Display only: nothing is stored.
export function planLabel(name, index) {
  return String(name ?? '').trim() || `Plan ${index + 1}`;
}

// "Copy of Summer in Asia" ("Copy of Plan 1" for an unnamed plan), right
// after the original, and current.
export function duplicateIn(state, id, { now = Date.now() } = {}) {
  const src = state.plans.find((p) => p.id === id);
  if (!src) return { ok: false, reason: 'unknown' };
  if (state.plans.length >= MAX_PLANS) return { ok: false, reason: 'limit' };
  const pid = makeId(state.plans.map((p) => p.id), now);
  const copy = plan(pid, `Copy of ${planLabel(src.name, state.plans.indexOf(src))}`, src.stays, now);
  const at = state.plans.indexOf(src) + 1;
  const plans = [...state.plans.slice(0, at), copy, ...state.plans.slice(at)];
  return { ok: true, id: pid, state: { ...state, currentId: pid, plans } };
}

// Delete a plan. Deleting the last one leaves one empty plan; deleting the
// current one makes its neighbour current (the next one, else the one before).
export function deleteIn(state, id, { now = Date.now() } = {}) {
  const at = state.plans.findIndex((p) => p.id === id);
  if (at < 0) return state;
  const plans = state.plans.filter((p) => p.id !== id);
  if (!plans.length) {
    const pid = makeId([id], now);
    return { ...state, currentId: pid, plans: [plan(pid, '', [], now)] };
  }
  const currentId = state.currentId === id ? plans[Math.min(at, plans.length - 1)].id : state.currentId;
  return { ...state, currentId, plans };
}

const stayKey = (s) => `${s.key}~${s.start}~${s.len}`;

// The same stays, in any order.
export function sameStays(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  const x = a.map(stayKey).sort();
  const y = b.map(stayKey).sort();
  return x.every((k, i) => k === y[i]);
}

// The id of a plan with the same stays, else null. Empty stays never match.
export function findSame(state, stays) {
  if (!Array.isArray(stays) || !stays.length) return null;
  return state.plans.find((p) => sameStays(p.stays, stays))?.id ?? null;
}

// Can stays[index] move to { start, len }? It may wrap Dec→Jan but must not
// overlap any other stay. → { ok: true } | { ok: false, reason: 'range' | 'overlap' }
export function checkMove(stays, index, { start, len }) {
  if (!inRange(index, 0, (stays?.length ?? 0) - 1)) return { ok: false, reason: 'range' };
  if (!inRange(start, 0, 11) || !inRange(len, 1, 12)) return { ok: false, reason: 'range' };
  const taken = new Set();
  stays.forEach((s, i) => {
    if (i !== index) for (const m of stayMonthList(s)) taken.add(m);
  });
  return stayMonthList({ start, len }).some((m) => taken.has(m)) ? { ok: false, reason: 'overlap' } : { ok: true };
}

// The comparable form of a plans state (no timestamps), for "has anything
// changed since?" checks.
export const fingerprint = (state) =>
  JSON.stringify({ c: state.currentId, p: state.plans.map((p) => [p.id, p.name, p.stays.map(stayKey)]) });
