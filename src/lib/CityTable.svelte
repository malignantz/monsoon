<script>
  import ScoreInfo from './ScoreInfo.svelte';
  import Legend from './Legend.svelte';
  import CostWeight from './CostWeight.svelte';
  import MonthStrip from './MonthStrip.svelte';
  import { stripSummary } from './stripSummary.js';
  import { stripCells, qolFor, valueFor, fmtMoney, swimNow, MONTHS, cityCost, partyWord, prefs } from './data.svelte.js';

  // Dense view of the same ranking the cards show. The parent (This month) owns
  // all filtering and hands us an already-filtered list; we only sort columns.
  // `order` reports the row keys as currently sorted, so the city sheet's ←/→
  // can step through the table in the order the user sees it.
  // compare: null outside compare mode; { keys, full } while picking — each
  // row then leads with a checkbox (the row click still opens the sheet).
  let { cities, month, preset, costWeight, oncostweight, onopen, order = $bindable([]), compare = null, oncompare, onaddtoyear = null } = $props();

  let sortKey = $state('qol');
  let sortDir = $state(-1);

  const COLS = $derived([
    { k: 'name',  label: 'City',      num: false },
    { k: 'strip', label: 'Year',      num: false, plain: true, tip: 'Each city’s twelve months; the selected month is outlined' },
    { k: 'qol',   label: 'Score',      num: true, tip: 'Best month money aside: weather, safety, air quality, seasonality & events · 0-100' },
    { k: 'value', label: 'Best Value', num: true, tip: 'Score relative to cost, weighted as you set it in ⓘ · unitless index, compare cities only' },
    { k: 'weather', label: 'Weather', num: true, tip: 'Temperature & sunshine comfort · 0–100' },
    { k: 'air',   label: 'Air',       num: true, tip: 'Air quality (PM2.5) · 100 = cleanest in dataset' },
    { k: 'safety', label: 'Safety',   num: true, tip: 'Violent crime, everyday crime and road deaths · 100 = safest · levels: Very safe 88+, Safe 80+, Fairly safe 68+, Take care 55+' },
    { k: 'cost',  label: `${partyWord() === 'solo' ? 'Solo' : 'Couple'} /mo`, num: true, tip: `Estimated monthly cost of living, ${partyWord()} (${prefs.currency === 'USD' ? 'USD' : prefs.currency + ', converted from USD; estimate'})` }
  ]);

  function setSort(k) {
    if (sortKey === k) sortDir = -sortDir;
    else {
      sortKey = k;
      sortDir = k === 'name' ? 1 : -1;
    }
  }

  const rows = $derived.by(() => {
    const list = cities.map((c) => {
      const m = c.months[month];
      return {
        c,
        name: c.name,
        region: c.region,
        qol: qolFor(c, month, preset),
        value: valueFor(c, month, preset, costWeight),
        weather: m.weather,
        air: m.air,
        safety: c.safety?.score ?? 0,
        cells: stripCells(c, preset),
        cost: cityCost(m),
        risk: m.risk,
        riskNote: m.riskNote,
        schengen: c.schengen,
        swim: swimNow(c, month)
      };
    });
    return list.sort((a, b) => {
      const va = a[sortKey];
      const vb = b[sortKey];
      const primary = (typeof va === 'string' ? va.localeCompare(vb) : va - vb) * sortDir;
      // Best Value tiebreaker (within 1pt): cheaper first.
      if (sortKey === 'value' && Math.abs(va - vb) < 1.0) return a.cost - b.cost;
      return primary;
    });
  });

  $effect(() => {
    order = rows.map((r) => r.c.key);
  });

  function shade(v) {
    if (v >= 85) return 'g1';
    if (v >= 75) return 'g2';
    if (v >= 65) return 'g3';
    return 'g4';
  }

  function sortLabel(k) {
    return COLS.find((col) => col.k === k)?.label ?? k;
  }
</script>

<div class="tablecap">
  <Legend />
  <ScoreInfo title="Best Value index" align="right">
    <p>Score divided by monthly cost (in $1,000s) raised to the cost weight. Low weight: a great month at a fair price wins. Full weight is the classic Score per $1,000, where cheapness dominates.</p>
    <div class="pop-dial">
      <CostWeight value={costWeight} onchange={oncostweight} context="table" compact />
    </div>
    <p class="src">A unitless index — compare cities, don't read it as $ per anything.</p>
  </ScoreInfo>
</div>

<div class="tableouter">
  <div class="tablewrap">
    <table>
      <thead>
        <tr>
          {#each COLS as col}
            <th
              class="c-{col.k}"
              class:numh={col.num}
              class:sorted={sortKey === col.k}
              aria-sort={sortKey === col.k ? (sortDir < 0 ? 'descending' : 'ascending') : undefined}
            >
              {#if col.plain}
                <span class="thplain" title={col.tip}>{col.label}</span>
              {:else}
                <button type="button" class="thbtn" title={col.tip} onclick={() => setSort(col.k)}>
                  {col.label}{#if col.num}<span class="sort-arrow">{sortKey === col.k ? (sortDir < 0 ? '↓' : '↑') : '⇅'}</span>{/if}
                </button>
              {/if}
            </th>
          {/each}
        </tr>
      </thead>
      <tbody>
        {#each rows as r (r.c.key)}
          <!-- The whole row stays a mouse target; the city name is the real,
               focusable button, so keyboard and screen-reader users can open it. -->
          {@const picked = !!compare?.keys.includes(r.c.key)}
          <tr
            class:picked
            onclick={(e) => {
              if (e.target.closest?.('.tcmp')) return;
              onopen(r.c.key);
            }}
          >
            <td class="city">
              {#if compare}
                <label class="tcmp" title={compare.full && !picked ? 'Three cities picked — remove one to add another' : `Compare ${r.name}`}>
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
                  onopen(r.c.key);
                }}
              >{r.name}</button>
              <em>{r.region}{r.schengen ? ' ◆' : ''}{r.swim ? ' ≋' : ''}{#if r.risk >= 1}
                  <span class="hz" title={r.riskNote}>⚠</span>{/if}</em>
              </span>
              {#if onaddtoyear}
                <button
                  type="button"
                  class="tadd"
                  aria-label="Add {r.name} to my year, from {MONTHS[month]}"
                  title="Add to my year from {MONTHS[month]}"
                  onclick={(e) => {
                    e.stopPropagation();
                    onaddtoyear(r.c.key, month);
                  }}
                >+</button>
              {/if}
            </td>
            <td class="c-strip">
              <div class="tstrip"><MonthStrip cells={r.cells} selected={month} /></div>
              <span class="sr-only">{stripSummary(r.cells)}</span>
            </td>
            <td class="num {shade(r.qol)}">{Math.round(r.qol)}</td>
            <td class="num">{r.value.toFixed(1)}</td>
            <td class="num c-weather {shade(r.weather)}">{Math.round(r.weather)}</td>
            <td class="num c-air {shade(r.air)}">{Math.round(r.air)}</td>
            <td class="num c-safety {shade(r.safety)}">{Math.round(r.safety)}</td>
            <td class="num">{fmtMoney(r.cost)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>
<p class="count">{rows.length} {rows.length === 1 ? 'city' : 'cities'} · sorted by {sortLabel(sortKey)}</p>

<style>
  .tablecap {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin: 0 2px 10px;
  }

  .tablecap :global(.wrap) { margin-bottom: 0; }

  @media (max-width: 700px) {
    .tablecap { align-items: flex-start; margin: 12px 2px 10px; }
  }

  .pop-dial { margin: 2px 0 4px; }

  .tableouter { position: relative; }

  th:first-child,
  td.city {
    position: sticky;
    left: 0;
    z-index: 1;
    background: var(--card);
  }

  tbody tr:hover td.city { background: var(--paper-2); }

  /* Compare mode: a checkbox leads each city cell; picked rows wear the soft
     terracotta filter accent (the checkbox carries the state too). */
  .cityinfo {
    display: inline-block;
    vertical-align: middle;
  }

  .tcmp {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    vertical-align: middle;
    margin: -6px 4px -6px -8px;
    padding: 6px 6px;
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

  /* "+": add this city to the year from the selected month. Quiet until the row
     is hovered or something in the city cell has focus; touch has no hover, so
     there it is always shown. Sits after the name block, inside the nowrap cell. */
  .tadd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    vertical-align: middle;
    width: 24px;
    height: 24px;
    margin-left: 8px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    line-height: 1;
    color: var(--ink-2);
    cursor: pointer;
    opacity: 0;
    transition: opacity 0.12s ease, color 0.12s ease, border-color 0.12s ease;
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

  @media (max-width: 700px) {
    .tcmp {
      min-width: 40px;
      min-height: 40px;
      margin: -8px 2px -8px -10px;
    }
  }

  /* Coarse pointers: the 24px pill stays as drawn, and a transparent ::before
     stretches the target to 40px without growing the row. */
  @media (hover: none) and (pointer: coarse) {
    .tadd { position: relative; }

    .tadd::before {
      content: '';
      position: absolute;
      inset: -8px;
    }
  }

  .tablewrap {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 14px;
    overflow-x: auto;
  }

  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }

  /* Number columns hug their content (width 1%); the strip column takes the
     slack. */
  th,
  td {
    width: 1%;
    padding-left: 12px;
    padding-right: 12px;
  }

  th.c-strip,
  td.c-strip { width: auto; }

  .tstrip {
    min-width: 150px;
    padding-right: 12px;
  }

  th.c-strip,
  td.c-strip { text-align: left; }

  .thplain { cursor: default; }

  th {
    text-align: right;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-3);
    padding-top: 12px;
    padding-bottom: 8px;
    cursor: pointer;
    user-select: none;
    white-space: nowrap;
  }

  th:first-child { text-align: left; }
  th:not(.c-strip):hover { color: var(--ink); }

  .thbtn {
    position: relative;
    text-align: inherit;
    background: none;
    border: none;
    padding: 0;
    font: inherit;
    color: inherit;
    letter-spacing: inherit;
    text-transform: inherit;
    white-space: inherit;
  }

  .hz { cursor: help; }

  /* Hangs off the label's right edge so headers end exactly where their numbers
     do. */
  .sort-arrow {
    position: absolute;
    left: 100%;
    margin-left: 3px;
    font-size: 9px;
    opacity: 0;
    transition: opacity 0.12s;
  }

  th:hover .sort-arrow { opacity: 0.45; }
  th.sorted .sort-arrow { opacity: 1; }

  td {
    padding-top: 8px;
    padding-bottom: 8px;
    border-top: 1px solid var(--line-soft);
    text-align: right;
    white-space: nowrap;
  }

  tbody tr { cursor: pointer; }
  tbody tr:hover { background: var(--paper-2); }

  .city {
    text-align: left;
    font-weight: 600;
  }

  .cityname {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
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
    font-size: 11px;
    color: var(--ink-3);
  }

  .g1 { color: var(--teal); font-weight: 600; }
  .g2 { color: var(--band-good-text); }
  .g3 { color: var(--band-ok-text); }
  .g4 { color: var(--band-bad-text); }

  .count {
    font-size: 12px;
    color: var(--ink-3);
    margin: 10px 2px 60px;
  }

  /* Narrower screens drop the year strip, and phones the three sub-scores (they
     are all in the city sheet), so the table fits without sideways scrolling. */
  @media (max-width: 1000px) {
    .c-strip { display: none; }

    th.c-name,
    td.city { width: auto; }
  }

  @media (max-width: 700px) {
    .c-weather,
    .c-air,
    .c-safety { display: none; }

    th,
    td {
      padding-left: 6px;
      padding-right: 6px;
    }

    th:first-child,
    td.city { padding-left: 12px; }

    th:last-child,
    td:last-child { padding-right: 12px; }

    /* Two-word headers stack rather than widen the table. */
    th {
      font-size: 10.5px;
      letter-spacing: 0.02em;
      white-space: normal;
      vertical-align: bottom;
    }

    td.city { white-space: normal; }

    /* Beside the compare checkbox the name wraps instead of dropping below it. */
    .tcmp + .cityinfo { max-width: calc(100% - 46px); }
  }
</style>
