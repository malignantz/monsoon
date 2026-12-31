// Back closes the top panel, and nothing else.
//
// Every panel that is not a place of its own (Settings, How it works,
// Methodology, About, the filter menus, Add to my year, the My year picker,
// the stay-limit panels, the plan menu) opens a history entry with the same
// URL. Browser Back then lands on the entry under it, and the panel closes.
// Closing it any other way (a button, Escape, a click outside) steps back over
// its entry, so no stray entry is left for Back to stop on.
//
//   use:backClose={onclose}          on a panel's root element (mount = open)
//   const id = openLayer(onBack)     by hand; closeLayer(id) when it closes
//
// The city page and the comparison change the URL, so App pushes those
// itself; it uses pushEntry() and goBack() from here so the two kinds of
// entry share one count of our own Back steps. App's popstate handler calls
// popLayers() first and does nothing more when it returns 'wait'.
//
// Entries carry `lt` (this layer's id) and `layer` (the id of the panel open
// under whatever is on show). An entry whose panel has closed is "dead": Back
// steps straight over it.

const entries = []; // our layer entries in history, bottom to top
const open = new Map(); // id -> onBack, the panels open now
let seq = 0;
let pending = 0; // our own history steps whose popstate has not landed yet
let queued = false;
let waiting = []; // panels opened while one of our steps was in flight

const here = () => location.pathname + location.search + location.hash;
const state = () => history.state ?? {};

// True while one of our own Back steps is due or in flight: App's URL sync
// must not push or rewrite then (it rewrites once the step lands).
export const historyBusy = () => pending > 0 || queued;

function trailingDead() {
  let n = 0;
  for (let i = entries.length - 1; i >= 0 && !open.has(entries[i]); i--) n++;
  return n;
}

function reconcile() {
  queued = false;
  const n = trailingDead();
  if (!n) return;
  // Only step when the entry on show is our top one (not, say, a city page
  // opened above it): otherwise just forget the dead ones.
  const onTop = state().lt === entries.at(-1);
  entries.splice(entries.length - n, n);
  if (!onTop) return;
  pending++;
  history.go(-n);
}

export function openLayer(onBack) {
  const id = `${Date.now().toString(36)}.${++seq}`;
  open.set(id, onBack);
  // A push now would land under the step still in flight (a click on one menu
  // right after another closed): push once that step lands.
  if (pending > 0) {
    waiting.push(id);
    return id;
  }
  push(id);
  return id;
}

function push(id) {
  const next = { ...state(), layer: id, lt: id };
  // A panel closed in this same moment (one panel handing over to another):
  // reuse its entry instead of stepping back and pushing again.
  if (queued && entries.length && !open.has(entries.at(-1)) && state().lt === entries.at(-1)) {
    entries[entries.length - 1] = id;
    history.replaceState(next, '', here());
  } else {
    entries.push(id);
    history.pushState(next, '', here());
  }
}

function landed() {
  const ids = waiting.filter((id) => open.has(id));
  waiting = [];
  for (const id of ids) push(id);
}

export function closeLayer(id) {
  if (!open.delete(id)) return; // already closed (by Back)
  if (waiting.includes(id)) {
    waiting = waiting.filter((w) => w !== id);
    return;
  }
  if (!queued && trailingDead()) {
    queued = true;
    queueMicrotask(reconcile);
  }
}

// A Svelte action: the panel opens a layer on mount and closes it on destroy.
export function backClose(node, onBack) {
  let cb = onBack;
  const id = openLayer(() => cb?.());
  return {
    update(next) {
      cb = next;
    },
    destroy() {
      closeLayer(id);
    }
  };
}

// App's own entries (city page, comparison, a view change): keep the id of
// the panel they sit over, so Back from them does not close that panel.
export function pushEntry(st, url) {
  const layer = state().layer;
  history.pushState(layer ? { ...st, layer } : st, '', url);
}

// Step back over an entry App pushed (closing the city page or comparison).
export function goBack() {
  pending++;
  history.back();
}

// Call first in the popstate handler. Returns
//   'wait'  more of our own steps are coming: do nothing yet
//   'own'   our step landed or panels closed: keep in-memory state and
//           rewrite the entry on show to match it
//   null    not ours: handle the URL as usual
export function popLayers() {
  if (pending > 0) {
    pending--;
    if (pending > 0) return 'wait';
    landed();
    return 'own';
  }
  const cur = state().layer;
  const at = cur ? entries.indexOf(cur) : -1;
  if (cur && at < 0) {
    // Forward onto the entry of a panel that has closed: make it a plain one.
    const { layer, lt, ...rest } = state();
    history.replaceState(rest, '', here());
    return 'own';
  }
  // Everything above the entry we landed on has been left: close those panels,
  // top first.
  const left = entries.splice(at + 1);
  let closed = false;
  for (const id of left.reverse()) {
    const cb = open.get(id);
    if (!cb) continue;
    open.delete(id);
    closed = true;
    cb();
  }
  // Landed on a dead entry (a panel that handed over to the one just closed):
  // step over it too.
  if (cur && state().lt === cur && !open.has(cur)) {
    const n = trailingDead();
    entries.splice(entries.length - n, n);
    pending++;
    history.go(-n);
    return 'wait';
  }
  return closed ? 'own' : null;
}
