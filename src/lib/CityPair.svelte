<script module>
  import { isGood } from './scoreBand.js';
  // Two cities that cover for each other: city A is good in one run of months
  // (it must be good in the chosen month), city B is good in every other month.
  // Chosen from the cities that pass the current filters; when none do, the
  // example keeps only the budget and says so. Pure, so it is easy to test.
  //
  //   pickPair(list, { month, score(c, m), cost(c, m), passes(c, m), passesLoose(c, m),
  //                    schengen, top }) → { a, b, good, bad, loose } | null
  const GOOD = isGood; // from the rounded Score
  const months12 = (f) => [...Array(12).keys()].filter(f);

  function km(a, b) {
    const r = Math.PI / 180;
    const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }

  function find(list, { month, score, cost, passes, schengen, top }) {
    const sc = new Map(list.map((c) => [c, months12((i) => true).map((i) => score(c, i))]));
    const ok = new Map(list.map((c) => [c, new Set(months12((i) => passes(c, i)))]));
    let best = null;
    let bestScore = -1e9;
    for (const a of list) {
      const qa = sc.get(a);
      if (!GOOD(qa[month])) continue;
      const good = months12((i) => GOOD(qa[i]));
      const bad = months12((i) => !GOOD(qa[i]));
      if (bad.length < 3 || bad.length > 9 || good.some((i) => !ok.get(a).has(i))) continue;
      // One unbroken run of good months, so the year is two stays, not five.
      if (good.filter((i) => !good.includes((i + 11) % 12)).length !== 1) continue;
      for (const b of list) {
        if (a === b) continue;
        if (schengen && ((a.schengen && good.length > 3) || (b.schengen && bad.length > 3))) continue;
        const qb = sc.get(b);
        if (bad.some((i) => !GOOD(qb[i]) || !ok.get(b).has(i))) continue;
        const s =
          (good.reduce((t, i) => t + qa[i], 0) + bad.reduce((t, i) => t + qb[i], 0)) / 12 -
          km(a, b) / 2000 -
          (cost(a, month) + cost(b, month)) / 1000 +
          (top.includes(a) ? 3 : 0) -
          Math.abs(good.length - 6);
        if (s > bestScore) {
          bestScore = s;
          best = { a, b, good, bad };
        }
      }
    }
    return best;
  }

  export function pickPair(list, opts) {
    const p = find(list, opts);
    if (p) return { ...p, loose: false };
    if (!opts.passesLoose) return null;
    const q = find(list, { ...opts, passes: opts.passesLoose });
    return q ? { ...q, loose: true } : null;
  }
</script>

<script>
  import MonthStrip from './MonthStrip.svelte';
  import { stripCells } from './data.svelte.js';
  import { bandOf, monthRanges } from './monthText.js';

  // pair: the result of pickPair. onopen(key, el), onplan(): open My year.
  let { pair, onopen, onplan = null } = $props();

  const short = (c) => c.name.replace(/\s*\([^)]*\)$/, '');
  const cellsOf = (c) =>
    stripCells(c).map((x) => {
      const q = Math.round(x.q);
      return { ...x, q, band: bandOf(q) };
    });
  const inA = $derived((i) => pair.good.includes(i));
  const aCells = $derived(cellsOf(pair.a));
  const bCells = $derived(cellsOf(pair.b));

  // The line that moves from A's strip to B's and back, month by month.
  const path = $derived.by(() => {
    const f = inA;
    let d = `M0 ${f(0) ? 3 : 25}`;
    for (let i = 0; i < 12; i++) {
      const y = f(i) ? 3 : 25;
      if (i && f(i) !== f(i - 1)) d += `C${i} ${28 - y} ${i} ${y} ${i + 0.3} ${y}`;
      d += `H${i + (i < 11 && f(i) !== f(i + 1) ? 0.7 : 1)}`;
    }
    return d;
  });
</script>

<section class="pair" aria-labelledby="pair-h">
  <h2 id="pair-h">When one city turns, another is good</h2>
  <div class="pn a">
    <button type="button" class="name" onclick={(e) => onopen(pair.a.key, e.currentTarget)}>{short(pair.a)}</button>
    <span>{monthRanges(pair.good)}</span>
  </div>
  <div class="ps" aria-hidden="true">
    <MonthStrip cells={aCells} size="md" offMonths={(i) => !inA(i)} />
    <svg class="route" viewBox="0 0 12 28" preserveAspectRatio="none">
      <path d={path} fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke" />
    </svg>
    <MonthStrip cells={bCells} size="md" letters offMonths={inA} />
  </div>
  <div class="pn b">
    <button type="button" class="name" onclick={(e) => onopen(pair.b.key, e.currentTarget)}>{short(pair.b)}</button>
    <span>{monthRanges(pair.bad)}</span>
  </div>
  <div class="pt">
    <p>
      Stay in {short(pair.a)} all year and only {pair.good.length} months are good. Spend {monthRanges(pair.bad)} in {short(pair.b)} and all twelve are.
      {#if pair.loose}<span class="loose">{pair.kept ? `No pair matches all your filters, so this example keeps only ${pair.kept}.` : 'No pair matches your filters, so this example leaves them out.'}</span>{/if}
    </p>
    {#if onplan}<button type="button" class="more" onclick={onplan}>Plan my year</button>{/if}
  </div>
</section>

<style>
  .pair {
    display: grid;
    grid-template-areas: 'h' 'a' 's' 'b' 't';
    gap: 6px;
    margin: 30px 0 30px;
    padding: 18px 0 20px;
    border: solid var(--ink);
    border-width: 1px 0;
  }

  h2 {
    grid-area: h;
    margin: 0 0 6px;
    font-size: 23px;
  }

  .pn {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 2px 12px;
  }

  .pn span { font-size: 13.5px; color: var(--ink-2); }
  .pn.a { grid-area: a; }
  .pn.b { grid-area: b; }
  .ps { grid-area: s; min-width: 0; }
  .pt { grid-area: t; }

  .name {
    min-height: var(--tap);
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    font: 580 21px/1.15 var(--display);
    color: var(--ink);
  }

  .name:hover { text-decoration: underline; text-decoration-color: var(--terra); text-underline-offset: 3px; }

  .route {
    display: block;
    width: 100%;
    height: 28px;
    margin: 6px 0;
    color: var(--ink);
  }

  .pt p { margin: 4px 0 12px; }

  .loose {
    display: block;
    margin-top: 4px;
    font-size: 13.5px;
    color: var(--ink-2);
  }

  .more {
    min-height: var(--tap);
    padding: 0 20px;
    border: 1px solid var(--ink-3);
    border-radius: 999px;
    background: none;
    font-size: 14px;
    font-weight: 600;
  }

  .more:hover { background: var(--paper-2); }

  @media (min-width: 1200px) {
    .pair {
      grid-template:
        'h h h' auto
        'a s t' 1fr
        'b s t' 1fr / var(--board-who) var(--board-strip) 1fr;
      column-gap: var(--board-gap);
      row-gap: 4px;
    }

    .pn { display: block; }
    .pn span { display: block; }
    .pn.b { align-self: end; padding-bottom: 4px; }
    .name { min-height: 0; }
    .pt { align-self: center; padding-left: 6px; }
    .pt p { margin-top: 0; }
  }
</style>
