<script>
  // The table view of the same cities the cards show. The parent (Cities) owns
  // all filtering and hands us an already-filtered list; we only sort, by the
  // column headers (Score first by default). `order` reports the row keys as
  // sorted, so the city page's ←/→ steps through the table as it is seen.
  // compare: null outside compare mode; { keys, full } while picking: each row
  // then leads with a checkbox (the row click still opens the city).
  import ScoreInfo from './ScoreInfo.svelte';
  import Legend from './Legend.svelte';
  import MonthStrip from './MonthStrip.svelte';
  import WaterChip from './WaterChip.svelte';
  import GoodValueTag from './GoodValueTag.svelte';
  import { stripCells, fmtMoney, cityCost, prefs, stayLimits, goodValueAt } from './data.svelte.js';
  import { showSwim, seaTempC } from './filters.svelte.js';
  import { bandOf, yearSummary } from './monthText.js';

  let { cities, month, onopen, order = $bindable([]), compare = null, oncompare, onaddtoyear = null } = $props();

  let sortKey = $state('score');
  let sortDir = $state(-1);

  const swim = $derived(showSwim());
  const schengenOn = $derived(stayLimits().schengen);
  const forWho = $derived(prefs.party === 'couple' ? 'for two' : 'for one');

  const COLS = $derived([
    { k: 'name', label: 'City', sort: true },
    { k: 'strip', label: 'Year', sort: false },
    { k: 'score', label: 'Score', sort: true, num: true, info: true },
    { k: 'weather', label: 'Weather', sort: true, num: true, sub: true },
    { k: 'air', label: 'Air', sort: true, num: true, sub: true },
    { k: 'safety', label: 'Safety', sort: true, num: true, sub: true },
    ...(swim ? [{ k: 'sea', label: 'Sea', sort: true, num: true }] : []),
    { k: 'cost', label: `A month ${forWho}`, sort: true, num: true }
  ]);

  function setSort(k) {
    if (sortKey === k) sortDir = -sortDir;
    else {
      sortKey = k;
      sortDir = k === 'name' || k === 'cost' ? 1 : -1;
    }
  }

  // A Sea sort falls back to Score once Swimming is switched off.
  const activeSort = $derived(sortKey === 'sea' && !swim ? 'score' : sortKey);

  const rows = $derived.by(() => {
    const list = cities.map((c) => {
      const m = c.months[month];
      const cells = stripCells(c).map((x) => {
        const q = Math.round(x.q);
        return { ...x, q, band: bandOf(q) };
      });
      return {
        c,
        name: c.name,
        score: cells[month].q,
        weather: m.weather,
        air: m.air,
        safety: c.safety?.score ?? 0,
        sea: seaTempC(c, month) ?? -99,
        cells,
        cost: cityCost(m),
        value: goodValueAt(c, month)
      };
    });
    const k = activeSort;
    return list.sort((a, b) => {
      const va = a[k];
      const vb = b[k];
      const d = (typeof va === 'string' ? va.localeCompare(vb) : va - vb) * sortDir;
      return d || a.name.localeCompare(b.name);
    });
  });

  $effect(() => {
    order = rows.map((r) => r.c.key);
  });

  const shade = (v) => ({ great: 'g1', good: 'g2', ok: 'g3', bad: 'g4' })[bandOf(v)];
  const sortWords = (k) => {
    const col = COLS.find((x) => x.k === k);
    const name = col ? col.label.toLowerCase() : k;
    if (k === 'name') return sortDir > 0 ? 'name, A to Z' : 'name, Z to A';
    if (k === 'cost') return sortDir > 0 ? 'price, cheapest first' : 'price, dearest first';
    return `${name}, ${sortDir < 0 ? 'highest first' : 'lowest first'}`;
  };
</script>

<div class="tablecap">
  <Legend />
  <span class="sortnote">Sorted by {sortWords(activeSort)}. Click a column to sort.</span>
</div>

<div class="tablewrap">
  <table>
    <thead>
      <tr>
        {#each COLS as col (col.k)}
          <th
            class="c-{col.k}"
            class:numh={col.num}
            class:sub={col.sub}
            class:sorted={activeSort === col.k}
            aria-sort={activeSort === col.k ? (sortDir < 0 ? 'descending' : 'ascending') : undefined}
            scope="col"
          >
            {#if col.sort}
              <button type="button" class="thbtn" onclick={() => setSort(col.k)}>
                {col.label}<span class="sort-arrow" aria-hidden="true">{activeSort === col.k ? (sortDir < 0 ? '↓' : '↑') : '↕'}</span>
              </button>
              {#if col.info}
                <ScoreInfo align="right" />
              {/if}
            {:else}
              <span class="thplain">{col.label}</span>
            {/if}
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each rows as r (r.c.key)}
        {@const picked = !!compare?.keys.includes(r.c.key)}
        <!-- The whole row is a mouse target; the city name is the real,
             focusable button, so keyboard and screen-reader users can open it. -->
        <tr
          class:picked
          onclick={(e) => {
            if (e.target.closest?.('.tcmp, .tadd')) return;
            onopen(r.c.key);
          }}
        >
          <td class="city">
            <span class="cell-in">
              {#if compare}
                <label class="tcmp" title={compare.full && !picked ? 'Three cities picked. Remove one to add another.' : undefined}>
                  <input
                    type="checkbox"
                    checked={picked}
                    disabled={compare.full && !picked}
                    aria-label="Compare {r.name}"
                    onchange={() => oncompare(r.c.key)}
                  />
                </label>
              {/if}
              <span class="cityinfo">
                <button
                  type="button"
                  class="cityname"
                  onclick={(e) => {
                    e.stopPropagation();
                    onopen(r.c.key, e.currentTarget);
                  }}
                >{r.name}</button>
                <em>{r.c.country}{#if schengenOn && r.c.schengen}<span class="sch" title="In the Schengen area">&nbsp;◆</span>{/if}</em>
              </span>
              {#if onaddtoyear}
                <button
                  type="button"
                  class="tadd"
                  aria-label="Add {r.name} to my year"
                  title="Add to my year"
                  onclick={(e) => {
                    e.stopPropagation();
                    onaddtoyear(r.c.key, month);
                  }}
                >+</button>
              {/if}
            </span>
          </td>
          <td class="c-strip">
            <div class="tstrip"><MonthStrip cells={r.cells} selected={month} /></div>
            <span class="sr-only">{yearSummary(r.cells.map((x) => x.q))}</span>
          </td>
          <td class="num {shade(r.score)}">{r.score}</td>
          <td class="num sub {shade(r.weather)}">{Math.round(r.weather)}</td>
          <td class="num sub {shade(r.air)}">{Math.round(r.air)}</td>
          <td class="num sub {shade(r.safety)}">{Math.round(r.safety)}</td>
          {#if swim}<td class="c-sea"><WaterChip city={r.c} {month} /></td>{/if}
          <td class="num c-cost">{fmtMoney(r.cost)}{#if r.value}<span class="tgv"><GoodValueTag /></span>{/if}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
<p class="count">{rows.length} {rows.length === 1 ? 'city' : 'cities'}. Weather, Air and Safety are parts of the Score, each out of 100.</p>

<style>
  .tablecap {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 6px 16px;
    margin: 14px 2px 10px;
  }

  .sortnote {
    font-size: 13px;
    color: var(--ink-2);
  }

  th:first-child,
  td.city {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--card);
  }

  tbody tr:hover td.city { background: var(--paper-2); }

  .cell-in {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .cityinfo { min-width: 0; flex: 1; }

  .tcmp {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 40px;
    min-height: 40px;
    margin: -8px 0 -8px -10px;
    cursor: pointer;
  }

  .tcmp input {
    width: 16px;
    height: 16px;
    margin: 0;
    accent-color: var(--terra);
    cursor: pointer;
  }

  .tcmp input:disabled { cursor: default; }

  /* "+": add this city to my year. Quiet until the row is hovered or has
     focus; touch has no hover, so there it always shows. */
  .tadd {
    position: relative;
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    margin-left: 6px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font: 500 16px/1 var(--mono);
    color: var(--ink-2);
    cursor: pointer;
    opacity: 0;
    transition: opacity 0.12s ease, color 0.12s ease, border-color 0.12s ease;
  }

  /* The drawn pill stays small; the target reaches 44px. */
  .tadd::before {
    content: '';
    position: absolute;
    inset: -8px;
  }

  tbody tr:hover .tadd,
  td.city:focus-within .tadd { opacity: 1; }

  .tadd:hover,
  .tadd:focus-visible {
    border-color: var(--terra);
    color: var(--terra-deep);
  }

  @media (hover: none) and (pointer: coarse) {
    .tadd { opacity: 1; }
  }

  tbody tr.picked td,
  tbody tr.picked td.city { background: var(--terra-soft); }

  .tablewrap {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 14px;
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 14px;
  }

  /* Number columns hug their content; the strip column takes the slack. */
  th,
  td {
    width: 1%;
    padding-left: 12px;
    padding-right: 12px;
  }

  th.c-strip,
  td.c-strip {
    width: auto;
    text-align: left;
  }

  .tstrip {
    min-width: 150px;
    padding-right: 12px;
  }

  th {
    text-align: right;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-2);
    padding-top: 10px;
    padding-bottom: 6px;
    white-space: nowrap;
  }

  th:first-child { text-align: left; }

  .thplain { display: inline-block; min-height: var(--tap); line-height: var(--tap); }

  .thbtn {
    min-height: var(--tap);
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: inherit;
    text-align: inherit;
    white-space: inherit;
    cursor: pointer;
  }

  .thbtn:hover { color: var(--ink); }
  th.sorted .thbtn { color: var(--ink); }

  .sort-arrow {
    display: inline-block;
    width: 1em;
    margin-left: 2px;
    font-size: 11px;
    opacity: 0.4;
  }

  th.sorted .sort-arrow { opacity: 1; }

  /* Good value sits under the price, quietly. */
  .tgv { display: block; margin-top: 3px; line-height: 1; }

  td {
    padding-top: 8px;
    padding-bottom: 8px;
    border-top: 1px solid var(--line-soft);
    text-align: right;
    white-space: nowrap;
  }

  td.c-sea { text-align: right; }

  tbody tr { cursor: pointer; }
  tbody tr:hover { background: var(--paper-2); }

  .city {
    text-align: left;
    font-weight: 600;
  }

  .cityname {
    min-height: 28px;
    padding: 0;
    border: none;
    background: none;
    font: 580 16px/1.2 var(--display);
    color: inherit;
    text-align: left;
  }

  .cityname:hover {
    text-decoration: underline;
    text-decoration-color: var(--terra);
    text-underline-offset: 3px;
  }

  .city em {
    display: block;
    font-style: normal;
    font-weight: 400;
    font-size: 12px;
    color: var(--ink-2);
  }

  .sch { color: var(--schengen); }

  .num { font-family: var(--mono); }

  .g1 { color: var(--teal); font-weight: 600; }
  .g2 { color: var(--band-good-text); }
  .g3 { color: var(--band-ok-text); }
  .g4 { color: var(--band-bad-text); }

  .count {
    font-size: 13px;
    color: var(--ink-2);
    margin: 10px 2px 24px;
  }

  /* Narrower screens drop the year strip, and phones the three parts of the
     Score (they are all on the city page), so the table fits without sideways
     scrolling. */
  @media (max-width: 1000px) {
    .c-strip { display: none; }

    th.c-name,
    td.city { width: auto; }
  }

  @media (max-width: 700px) {
    .sub { display: none; }

    th,
    td {
      padding-left: 6px;
      padding-right: 6px;
    }

    th:first-child,
    td.city { padding-left: 12px; }

    th:last-child,
    td:last-child { padding-right: 12px; }

    th { white-space: normal; vertical-align: bottom; }

    td.city { white-space: normal; }
  }
</style>
