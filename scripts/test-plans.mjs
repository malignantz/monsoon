// Checks saved plans: the pure helpers in src/lib/plans.js (plain node), then
// the live API in src/lib/route.svelte.js (plans, switching, undo) through
// Vite's SSR loader, starting from an old single-plan `atlas.route.v1`.
// Persistence (the browser-only effect) is checked in the browser.
// Run: node scripts/test-plans.mjs
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import * as P from '../src/lib/plans.js';

let failed = 0;
let passed = 0;
async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ok  ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n      ${e.message}`);
  }
}

const st = (key, start, len) => ({ key, start, len });
const NOW = 1767182400000;

// ---- plans.js ----
await test('first load builds one plan from the old key (object, bare array, junk)', () => {
  const a = P.readPlans(null, { oldRoute: { name: 'Asia', stays: [st('bkk', 0, 2)] }, now: NOW });
  assert.equal(a.v, 1);
  assert.equal(a.plans.length, 1);
  assert.equal(a.currentId, a.plans[0].id);
  assert.deepEqual(a.plans[0], { id: a.currentId, name: 'Asia', stays: [st('bkk', 0, 2)], updated: NOW });
  const b = P.readPlans(undefined, { oldRoute: [st('bkk', 3, 1)], now: NOW });
  assert.deepEqual([b.plans[0].name, b.plans[0].stays], ['', [st('bkk', 3, 1)]]);
  for (const junk of [null, 'x', 42, { stays: 'no' }]) {
    const c = P.readPlans('nope', { oldRoute: junk, now: NOW });
    assert.equal(c.plans.length, 1);
    assert.deepEqual(c.plans[0].stays, []);
  }
});

await test('stored plans load forgivingly: bad stays and plans drop alone, ids unique, cap 12, current falls back', () => {
  const raw = {
    v: 1,
    currentId: 'gone',
    plans: [
      { id: 'a', name: '  Summer  ', stays: [st('x', 0, 2), st('y', 1, 1), { key: 'z', start: 14, len: 1 }], updated: 5 },
      null,
      { id: 'a', name: 7, stays: 'bad' },
      ...Array.from({ length: 15 }, (_, i) => ({ id: `p${i}`, name: `P${i}`, stays: [] }))
    ]
  };
  const s = P.readPlans(raw, { now: NOW });
  assert.equal(s.plans.length, P.MAX_PLANS);
  assert.equal(new Set(s.plans.map((p) => p.id)).size, P.MAX_PLANS);
  assert.equal(s.currentId, 'a');
  assert.deepEqual(s.plans[0], { id: 'a', name: 'Summer', stays: [st('x', 0, 2)], updated: 5 });
  assert.equal(s.plans[1].name, '');
  assert.deepEqual(s.plans[1].stays, []);
  // A sanitizer from the app is used for every plan.
  const seen = [];
  P.readPlans(raw, { sanitize: (x) => (seen.push(x), []), now: NOW });
  assert.equal(seen.length, 11); // the first plan + p0…p9 (cap 12); the bad-stays plan is not passed in
  assert.equal(P.readPlans({ v: 1, plans: [] }, { now: NOW }).plans.length, 1);
});

await test('add, rename, duplicate and switch return new states and never mutate', () => {
  const s0 = P.readPlans(null, { oldRoute: { name: '', stays: [st('a', 0, 3)] }, now: NOW });
  const frozen = JSON.stringify(s0);
  const r = P.addPlan(s0, { name: 'x'.repeat(80), stays: [st('b', 4, 1)], now: NOW });
  assert.ok(r.ok);
  assert.equal(r.state.currentId, r.id);
  assert.equal(r.state.plans[1].name.length, P.NAME_MAX);
  const ren = P.renameIn(r.state, r.id, '  Winter sun ', NOW + 1);
  assert.equal(ren.plans[1].name, 'Winter sun');
  assert.equal(ren.plans[1].updated, NOW + 1);
  const d = P.duplicateIn(ren, s0.currentId, { now: NOW });
  assert.ok(d.ok);
  assert.equal(d.state.plans[1].name, 'Copy of My year');
  assert.deepEqual(d.state.plans[1].stays, [st('a', 0, 3)]);
  assert.notEqual(d.state.plans[1].stays, s0.plans[0].stays);
  assert.equal(d.state.currentId, d.id);
  assert.equal(P.switchTo(d.state, s0.currentId).currentId, s0.currentId);
  assert.equal(P.switchTo(d.state, 'nope'), d.state);
  assert.equal(JSON.stringify(s0), frozen);
});

await test('the plan limit is 12', () => {
  let s = P.readPlans(null, { now: NOW });
  for (let i = 1; i < P.MAX_PLANS; i++) s = P.addPlan(s, { now: NOW }).state;
  assert.equal(s.plans.length, 12);
  assert.deepEqual(P.addPlan(s, {}), { ok: false, reason: 'limit' });
  assert.deepEqual(P.duplicateIn(s, s.plans[0].id), { ok: false, reason: 'limit' });
});

await test('delete: the last plan leaves one empty plan; the current one hands over to a neighbour', () => {
  let s = P.readPlans(null, { oldRoute: { name: 'A', stays: [st('a', 0, 1)] }, now: NOW });
  const a = s.currentId;
  s = P.addPlan(s, { name: 'B', now: NOW }).state;
  const b = s.currentId;
  s = P.addPlan(s, { name: 'C', now: NOW }).state;
  const c = s.currentId;
  assert.equal(P.deleteIn(P.switchTo(s, b), b).currentId, c); // next one
  assert.equal(P.deleteIn(s, c).currentId, b); // the one before, at the end
  assert.equal(P.deleteIn(s, a).currentId, c); // not current: unchanged
  const only = P.readPlans(null, { oldRoute: { name: 'A', stays: [st('a', 0, 1)] }, now: NOW });
  const left = P.deleteIn(only, only.currentId);
  assert.equal(left.plans.length, 1);
  assert.notEqual(left.currentId, only.currentId);
  assert.deepEqual([left.plans[0].name, left.plans[0].stays], ['', []]);
  assert.equal(P.deleteIn(s, 'nope'), s);
});

await test('same stays compare in any order; findSame skips empty stays', () => {
  assert.ok(P.sameStays([st('a', 0, 2), st('b', 3, 1)], [st('b', 3, 1), st('a', 0, 2)]));
  assert.ok(!P.sameStays([st('a', 0, 2)], [st('a', 0, 3)]));
  assert.ok(!P.sameStays([st('a', 0, 2)], [st('a', 0, 2), st('b', 3, 1)]));
  let s = P.readPlans(null, { oldRoute: { stays: [st('a', 0, 2), st('b', 3, 1)] }, now: NOW });
  s = P.addPlan(s, { now: NOW }).state;
  assert.equal(P.findSame(s, [st('b', 3, 1), st('a', 0, 2)]), s.plans[0].id);
  assert.equal(P.findSame(s, []), null);
  assert.equal(P.findSame(s, [st('c', 0, 1)]), null);
});

await test('a move must stay in range and not overlap; it may wrap Dec→Jan', () => {
  const stays = [st('a', 2, 2), st('b', 5, 2), st('c', 10, 1)];
  assert.deepEqual(P.checkMove(stays, 0, { start: 1, len: 4 }), { ok: true });
  assert.deepEqual(P.checkMove(stays, 0, { start: 3, len: 3 }), { ok: false, reason: 'overlap' });
  assert.deepEqual(P.checkMove(stays, 2, { start: 11, len: 3 }), { ok: true }); // Dec, Jan, Feb
  assert.deepEqual(P.checkMove(stays, 2, { start: 11, len: 4 }), { ok: false, reason: 'overlap' }); // Mar is a's
  assert.deepEqual(P.checkMove(stays, 1, { start: 9, len: 2 }), { ok: false, reason: 'overlap' }); // Nov is c's
  assert.deepEqual(P.checkMove(stays, 0, { start: 2, len: 2 }), { ok: true });
  assert.deepEqual(P.checkMove(stays, 0, { start: 12, len: 1 }), { ok: false, reason: 'range' });
  assert.deepEqual(P.checkMove(stays, 0, { start: 0, len: 0 }), { ok: false, reason: 'range' });
  assert.deepEqual(P.checkMove(stays, 5, { start: 0, len: 1 }), { ok: false, reason: 'range' });
  assert.equal(P.monthsFilled([st('a', 11, 2), st('b', 3, 1)]), 3);
});

// ---- route.svelte.js (live API) ----
const store = new Map([['atlas.route.v1', JSON.stringify({ name: 'Old year', stays: [{ key: 'lisbon', start: 3, len: 2 }, { key: 'nowhere', start: 0, len: 1 }] })]]);
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k)
};

const server = await createServer({ logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
try {
  const R = await server.ssrLoadModule('/src/lib/route.svelte.js');
  const keys = () => R.route.stays.map((s) => `${s.key}@${s.start}+${s.len}`).join(' ');

  await test('the old saved plan loads as the one current plan (bad stay dropped)', () => {
    assert.equal(R.route.name, 'Old year');
    assert.equal(keys(), 'lisbon@3+2');
    const list = R.planList();
    assert.equal(list.length, 1);
    assert.deepEqual({ ...list[0], id: undefined, stays: undefined }, { id: undefined, name: 'Old year', stays: undefined, months: 2, current: true });
    assert.equal(R.currentPlanId(), list[0].id);
  });

  await test('addCity records an "add" undo point and keeps its result shape', () => {
    const r = R.addCity('porto', { start: 3, len: 2 });
    assert.equal(r.ok, true);
    assert.equal(r.bumped, true);
    assert.equal(r.start, 5);
    assert.equal(R.route.stays.at(-1), r.stay);
    assert.deepEqual(R.undoInfo(), { kind: 'add', label: 'Porto added' });
    assert.ok(R.undo());
    assert.equal(keys(), 'lisbon@3+2');
    assert.equal(R.undoInfo(), null);
  });

  await test('remove, clear, replace and move each undo; a later edit drops the undo point', () => {
    R.addCity('porto', { start: 6, len: 1 });
    assert.deepEqual(R.removeStay(R.route.stays[0]), { ok: true });
    assert.deepEqual(R.undoInfo(), { kind: 'remove', label: 'Lisbon removed' });
    R.undo();
    assert.equal(keys(), 'lisbon@3+2 porto@6+1');
    assert.deepEqual(R.moveStay(0, { start: 5, len: 2 }), { ok: false, reason: 'overlap' });
    assert.deepEqual(R.moveStay(0, { start: 13 }), { ok: false, reason: 'range' });
    assert.deepEqual(R.moveStay(R.route.stays[1], { start: 11, len: 3 }), { ok: true });
    assert.equal(keys(), 'lisbon@3+2 porto@11+3');
    assert.deepEqual(R.undoInfo(), { kind: 'move', label: 'Porto moved' });
    R.route.stays = [...R.route.stays]; // same content: still undoable
    assert.ok(R.undoInfo());
    R.route.name = 'Edited'; // any other change drops it
    assert.equal(R.undoInfo(), null);
    assert.equal(R.undo(), false);
    assert.equal(keys(), 'lisbon@3+2 porto@11+3');
    R.clearPlan();
    assert.equal(keys(), '');
    assert.deepEqual(R.undoInfo(), { kind: 'clear', label: 'Plan cleared' });
    R.undo();
    assert.equal(keys(), 'lisbon@3+2 porto@11+3');
    R.replaceStays([{ key: 'tokyo', start: 0, len: 3 }, { key: 'nowhere', start: 4, len: 1 }], { name: 'Example' });
    assert.equal(keys(), 'tokyo@0+3');
    assert.equal(R.route.name, 'Example');
    assert.equal(R.undoInfo().kind, 'replace');
    R.undo();
    assert.equal(R.route.name, 'Edited');
    R.fillRoute([{ key: 'bangkok', start: 6, len: 2 }]);
    assert.deepEqual(R.undoInfo(), { kind: 'fill', label: 'Open months filled' });
    assert.equal(R.adoption()?.kind, 'fill'); // the old banner still works
    R.dismissUndo();
    assert.equal(R.undoInfo(), null);
  });

  await test('plans: new, rename, switch, duplicate, save a shared plan, find it, delete with undo', () => {
    const first = R.currentPlanId();
    const before = keys();
    const n = R.newPlan('  Second  ');
    assert.ok(n.ok);
    assert.equal(R.currentPlanId(), n.id);
    assert.equal(R.route.name, 'Second');
    assert.equal(keys(), '');
    R.addCity('tokyo', { start: 0, len: 1 });
    R.renamePlan(first, 'First renamed');
    assert.ok(R.switchPlan(first));
    assert.equal(R.route.name, 'First renamed');
    assert.equal(keys(), before);
    assert.deepEqual(R.planList().map((p) => [p.name, p.months, p.current]), [['First renamed', 7, true], ['Second', 1, false]]);
    const shared = [{ key: 'mexico-city', start: 1, len: 2 }];
    assert.equal(R.findSamePlan(shared), null);
    const s = R.savePlan(shared, 'From a friend');
    assert.ok(s.ok);
    assert.equal(R.currentPlanId(), s.id);
    assert.deepEqual(R.undoInfo(), { kind: 'save-plan', label: 'Saved to your plans' });
    assert.equal(R.findSamePlan([...shared]), s.id);
    R.undo();
    assert.equal(R.planList().length, 2);
    assert.equal(R.currentPlanId(), first);
    const d = R.duplicatePlan(first);
    assert.ok(d.ok);
    assert.equal(R.route.name, 'Copy of First renamed');
    assert.deepEqual(R.deletePlan(d.id), { ok: true });
    assert.deepEqual(R.undoInfo(), { kind: 'delete-plan', label: 'Plan deleted' });
    assert.equal(R.planList().length, 2);
    R.undo();
    assert.equal(R.planList().length, 3);
    assert.equal(R.currentPlanId(), d.id);
    for (const p of R.planList()) R.deletePlan(p.id);
    assert.equal(R.planList().length, 1);
    assert.equal(R.planList()[0].months, 0);
    while (R.planList().length < R.MAX_PLANS) assert.ok(R.newPlan().ok);
    assert.deepEqual(R.newPlan(), { ok: false, reason: 'limit' });
    assert.deepEqual(R.savePlan(shared), { ok: false, reason: 'limit' });
    assert.equal(R.undoInfo(), null);
  });
} finally {
  await server.close();
}

console.log(failed ? `\n${failed} failed, ${passed} passed` : `\nall ${passed} plan checks passed`);
process.exit(failed ? 1 : 0);
