// The traveller's plans, and `route`: the live object for the current one.
//
// Any surface (city sheet, cards, My year) can add to the current plan
// directly; My year drives the editing UI and the plan switcher. Code that reads
// or assigns `route.stays` / `route.name` works on the current plan.
//
// Storage:
//   `atlas.plans.v1`  { v: 1, currentId, plans: [{ id, name, stays, updated }] }
//                     (all plans; pure helpers in plans.js)
//   `atlas.route.v1`  { name, stays }: the current plan, mirrored so an older
//                     build still finds it. The first load builds the plans
//                     from it (older builds saved a bare stays array; that is
//                     read as an unnamed plan).
// Each stay is `{ key, start (0-11), len (1-12) }`.
//
// Loading is forgiving: renamed city keys migrate through SLUG_ALIASES and a
// stay that no longer resolves (unknown city, bad range, overlap) is dropped on
// its own, so one stale key can't wipe a whole saved plan.
//
// Undo: one level, shared by clearPlan, removeStay, replaceStays, moveStay,
// fillRoute, addCity, deletePlan and savePlan. It lasts until any other change
// to the plans (so it never throws away a later edit) and is not saved.
import { untrack } from 'svelte';
import { cityByKey, monthOccupancy, sanitizeStays } from './data.svelte.js';
import {
  MAX_PLANS,
  readPlans,
  addPlan,
  renameIn,
  duplicateIn,
  deleteIn,
  switchTo,
  findSame,
  checkMove,
  monthsFilled,
  fingerprint,
  cleanName
} from './plans.js';

export { MAX_PLANS };

const STORE = 'atlas.route.v1';
const PLANS_STORE = 'atlas.plans.v1';

function readJson(key) {
  if (typeof localStorage === 'undefined') return null;
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

const loaded = readPlans(readJson(PLANS_STORE), { oldRoute: readJson(STORE), sanitize: sanitizeStays });
const loadedCurrent = loaded.plans.find((p) => p.id === loaded.currentId);

// Every plan, with the current one's name and stays as they were when it last
// stopped being current (the live values are in `route`). Replaced, never
// mutated, so reads stay cheap.
let store = $state.raw(loaded);

// The live current plan. Mutate `route.stays` / `route.name` and persistence +
// every derived view (occupancy, stats, Schengen) update automatically.
export const route = $state({ stays: loadedCurrent.stays, name: loadedCurrent.name });

const plainStays = (stays) => stays.map((s) => ({ key: s.key, start: s.start, len: s.len }));

// The whole state with the live current plan folded in.
function fullState() {
  const id = store.currentId;
  return {
    ...store,
    plans: store.plans.map((p) => (p.id === id ? { ...p, name: route.name, stays: plainStays(route.stays) } : p))
  };
}

// Make `next` the state: the plans store, and `route` for its current plan.
function commit(next) {
  const cur = next.plans.find((p) => p.id === next.currentId) ?? next.plans[0];
  store = next;
  route.stays = plainStays(cur.stays);
  route.name = cur.name;
}

// ---- Undo ----
let undoPoint = $state.raw(null); // { kind, label, before, after }

function remember(kind, label, before) {
  undoPoint = { kind, label, before, after: fingerprint(fullState()) };
}

// { kind, label } while Undo applies, else null. kind: 'clear' | 'remove' |
// 'replace' | 'move' | 'fill' | 'delete-plan' | 'save-plan' | 'add'.
export function undoInfo() {
  const u = undoPoint;
  if (!u || fingerprint(fullState()) !== u.after) return null;
  return { kind: u.kind, label: u.label };
}

export function undo() {
  if (!undoInfo()) return false;
  const before = undoPoint.before;
  undoPoint = null;
  commit(before);
  return true;
}

export function dismissUndo() {
  undoPoint = null;
}

// Runs `fn` (which changes the plans) and records an undo point for it.
function undoable(kind, label, fn) {
  const before = fullState();
  const out = fn();
  if (out?.ok !== false) remember(kind, typeof label === 'function' ? label(out) : label, before);
  return out;
}

const cityName = (key) => String(cityByKey.get(key)?.name ?? 'Stay').replace(/\s*\([^)]*\)\s*$/, '');

// ---- Persistence ----
// Nothing is written until the plans actually differ from what was loaded. The
// loaded plans are either identical to what's stored or a lossy cleanup of it
// (dropped stays, an unreadable blob, the move from the old key), and echoing
// that back on boot would make the loss permanent before the user has touched
// anything. The first real edit writes the clean form. $effect.root is the
// supported way to run an effect outside a component; it lives for the app's
// lifetime, which is exactly what a persistence effect wants.
if (typeof window !== 'undefined') {
  $effect.root(() => {
    let lastPlans = JSON.stringify(loaded);
    let lastRoute = JSON.stringify({ name: loadedCurrent.name, stays: loadedCurrent.stays });
    let lastCurrent = { id: loaded.currentId, value: lastRoute };
    $effect(() => {
      const routeValue = JSON.stringify({ name: route.name, stays: plainStays(route.stays) });
      const id = store.currentId;
      untrack(() => {
        // The current plan changed in place: stamp it.
        if (lastCurrent.id === id && lastCurrent.value !== routeValue) {
          store = { ...store, plans: store.plans.map((p) => (p.id === id ? { ...p, updated: Date.now() } : p)) };
        }
        lastCurrent = { id, value: routeValue };
        const plansValue = JSON.stringify(fullState());
        try {
          if (plansValue !== lastPlans) {
            lastPlans = plansValue;
            localStorage.setItem(PLANS_STORE, plansValue);
          }
          if (routeValue !== lastRoute) {
            lastRoute = routeValue;
            localStorage.setItem(STORE, routeValue);
          }
        } catch {}
      });
    });
  });
}

// ---- Plans ----
// [{ id, name, stays, months, current }] in the order they were made. `name`
// may be '' (show "My year"); `months` is how many months the plan fills.
export function planList() {
  return fullState().plans.map((p) => ({
    id: p.id,
    name: p.name,
    stays: p.stays,
    months: monthsFilled(p.stays),
    current: p.id === store.currentId
  }));
}

export const currentPlanId = () => store.currentId;

export function switchPlan(id) {
  if (id === store.currentId || !store.plans.some((p) => p.id === id)) return false;
  commit(switchTo(fullState(), id));
  return true;
}

// A new empty plan, made current: { ok: true, id } | { ok: false, reason: 'limit' }.
export function newPlan(name = '') {
  const r = addPlan(fullState(), { name });
  if (!r.ok) return r;
  commit(r.state);
  return { ok: true, id: r.id };
}

// "Save to my plans" on a shared link: the stays become a new plan, made
// current. { ok: true, id } | { ok: false, reason: 'limit' }. Undo removes it.
export function savePlan(stays, name = '') {
  return undoable('save-plan', 'Saved to your plans', () => {
    const r = addPlan(fullState(), { name, stays: sanitizeStays(stays ?? []) });
    if (!r.ok) return r;
    commit(r.state);
    return { ok: true, id: r.id };
  });
}

// The id of a saved plan with the same stays (any order), else null.
export const findSamePlan = (stays) => findSame(fullState(), stays);

// Trimmed, at most 60 characters ('' = unnamed).
export function renamePlan(id, name) {
  if (id === store.currentId) route.name = cleanName(name);
  else store = renameIn(store, id, name);
}

// A copy right after the original, made current: like newPlan's result.
export function duplicatePlan(id) {
  const r = duplicateIn(fullState(), id);
  if (!r.ok) return r;
  commit(r.state);
  return { ok: true, id: r.id };
}

// Deleting the last plan leaves one empty plan; deleting the current one
// switches to its neighbour. Undo brings it back.
export function deletePlan(id) {
  if (!store.plans.some((p) => p.id === id)) return { ok: false, reason: 'unknown' };
  return undoable('delete-plan', 'Plan deleted', () => {
    commit(deleteIn(fullState(), id));
    return { ok: true };
  });
}

// ---- Editing the current plan (each records an undo point) ----
const indexOfStay = (ref) => (Number.isInteger(ref) ? (ref >= 0 && ref < route.stays.length ? ref : -1) : route.stays.indexOf(ref));

export function clearPlan() {
  if (!route.stays.length) return { ok: false, reason: 'empty' };
  return undoable('clear', 'Plan cleared', () => {
    route.stays = [];
    return { ok: true };
  });
}

// stayRef: the stay object from route.stays, or its index.
export function removeStay(stayRef) {
  const i = indexOfStay(stayRef);
  if (i < 0) return { ok: false, reason: 'unknown' };
  const key = route.stays[i].key;
  return undoable('remove', `${cityName(key)} removed`, () => {
    route.stays = route.stays.filter((_, j) => j !== i);
    return { ok: true };
  });
}

// "Use this example": the current plan's stays become `stays` (and its name
// `name`, when given).
export function replaceStays(stays, { name } = {}) {
  return undoable('replace', 'Plan replaced', () => {
    route.stays = sanitizeStays(stays ?? []);
    if (typeof name === 'string') route.name = cleanName(name);
    return { ok: true };
  });
}

// Move or resize one stay. It may wrap Dec→Jan but must not overlap another.
// → { ok: true } | { ok: false, reason: 'overlap' | 'range' }
export function moveStay(stayRef, { start, len } = {}) {
  const i = indexOfStay(stayRef);
  if (i < 0) return { ok: false, reason: 'range' };
  const s = route.stays[i];
  const next = { start: start ?? s.start, len: len ?? s.len };
  const check = checkMove(plainStays(route.stays), i, next);
  if (!check.ok) return check;
  if (next.start === s.start && next.len === s.len) return { ok: true };
  return undoable('move', `${cityName(s.key)} moved`, () => {
    route.stays = route.stays.map((x, j) => (j === i ? { key: x.key, ...next } : x));
    return { ok: true };
  });
}

// ---- Placing a city (unchanged behaviour; now with Undo) ----
// First open month at or after `from`, walking forward and wrapping Dec→Jan;
// -1 when the year is full. `from` outside 0-11 starts the search at Jan.
export function nextOpenMonth(from, occ = monthOccupancy(route.stays)) {
  const base = from >= 0 && from <= 11 ? from : 0;
  for (let i = 0; i < 12; i++) {
    const m = (base + i) % 12;
    if (occ[m] === null) return m;
  }
  return -1;
}

// Length of the open run of months starting at `from` (wraps Dec→Jan).
export function freeRun(from, occ = monthOccupancy(route.stays)) {
  let n = 0;
  while (n < 12 && occ[(from + n) % 12] === null) n++;
  return n;
}

// Add a city to the current plan. Tries to place it at `start` for `len`
// months; if that month is taken, moves forward to the next open month after it
// (the first open month of the year when unspecified) and fits the stay into
// the available run. Returns a result describing what happened so callers can
// confirm with an accurate message and offer Undo.
//
//   { ok: true, stay, start, len, bumped }   placed (bumped: requested month was taken)
//   { ok: false, reason: 'full' | 'unknown' } nothing changed
export function addCity(key, { start = -1, len = 2 } = {}) {
  if (!cityByKey.has(key)) return { ok: false, reason: 'unknown' };
  const occ = monthOccupancy(route.stays);
  let s = start;
  const requested = start;
  if (s < 0 || s > 11 || occ[s] !== null) s = nextOpenMonth(s, occ);
  if (s < 0) return { ok: false, reason: 'full' };
  const length = Math.max(1, Math.min(len, freeRun(s, occ)));
  return undoable('add', `${cityName(key)} added`, () => {
    route.stays = [...route.stays, { key, start: s, len: length }];
    // Return the *stored* element, not the literal above: $state deep-proxies array
    // members, so the proxy is what removeStayRef must match by reference (Undo).
    const stay = route.stays[route.stays.length - 1];
    return { ok: true, stay, start: s, len: length, bumped: requested >= 0 && requested <= 11 && requested !== s };
  });
}

// Remove a specific stay (by reference), with no undo point. Used by the old
// Undo toasts and by My year's controls; new code calls removeStay.
export function removeStayRef(stay) {
  route.stays = route.stays.filter((s) => s !== stay);
}

// ---- Adopting a shared year (and filling the open months) ----
// @deprecated adoptRoute, undoAdoption, keepAdoption and adoption(): a shared
// link now opens as a preview and is saved beside the visitor's plans with
// savePlan; undo goes through undoInfo/undo. Kept for the old My year screen.
//
// A shared link (?i=…) becomes the visitor's own year in one of two ways:
//   'auto'  a visitor with no saved year lands on it: App adopts it on load as
//           their starting point (there is nothing of theirs to protect);
//   'copy'  a returning visitor previewing it read-only presses Save a copy,
//           replacing the year they had.
// A third kind is not a shared year at all:
//   'fill'  My year's "Fill the open months" appends generated stays to the
//           year in place (see fillRoute).
// In every case My year shows a one-line banner with Undo until the first edit
// (after which an Undo would silently throw that edit away), Undo, or Keep.
// Held here rather than in My year so it survives switching views.
let adoptionRaw = $state.raw(null);

// { kind: 'auto' | 'copy' | 'fill', prev: { name, stays }, count? } while the
// banner applies, else null. `count` is only set for 'fill': stays added.
export const adoption = () => (adoptionRaw && route.stays === adoptionRaw.adopted ? adoptionRaw : null);

export function adoptRoute(stays, name, kind) {
  const prev = { name: route.name, stays: route.stays.map((s) => ({ ...s })) };
  route.stays = stays.map((s) => ({ ...s }));
  if (name || kind === 'auto') route.name = name ?? '';
  // Hold the stored proxy (not the literal) so the identity check above works.
  adoptionRaw = { kind, prev, adopted: route.stays };
}

// Append generated stays to the current plan (My year's "Fill the open
// months"). Records an undo point ('fill') and, for the old screen, the same
// Undo banner as an adoption until the first edit.
export function fillRoute(added) {
  undoable('fill', 'Open months filled', () => {
    const prev = { name: route.name, stays: route.stays.map((s) => ({ ...s })) };
    route.stays = [...route.stays, ...added.map((s) => ({ ...s }))];
    // Hold the stored proxy (not the literal) so the identity check above works.
    adoptionRaw = { kind: 'fill', prev, adopted: route.stays, count: added.length };
  });
}

export function undoAdoption() {
  if (!adoptionRaw) return;
  route.stays = adoptionRaw.prev.stays;
  route.name = adoptionRaw.prev.name;
  adoptionRaw = null;
}

export function keepAdoption() {
  adoptionRaw = null;
}
