<script>
  // One city on the Cities screen. The same markup is a card on phones and
  // tablets and a board row from 1200px (the month header above names the
  // months, so the strip drops its letters there).
  //
  //   name and country, the twelve-month strip (with its year in words for
  //   screen readers), a one-line finding, the monthly price for the visitor's
  //   party, and one score badge: the Score and its colour word.
  //
  // The whole card opens the city (a stretched button behind the name); the
  // heart, "Add to my year" and the compare tick sit above it as their own
  // buttons, so nothing interactive is nested.
  import MonthStrip from './MonthStrip.svelte';
  import WaterChip from './WaterChip.svelte';
  import GoodValueTag from './GoodValueTag.svelte';
  import { stripCells, fmtMoney, cityCost, prefs, isFavorite, toggleFavorite, stayLimits, goodValueAt } from './data.svelte.js';
  import { showSwim } from './filters.svelte.js';
  import { BAND_WORD, bandOf, finding as findingText, yearSummary, MONTH_NAMES } from './monthText.js';

  // compare: null outside compare mode; { on, full } while picking.
  let { city, month, heroKey = null, openKey = null, onopen, compare = null, oncompare, onaddtoyear = null } = $props();

  const faved = $derived(isFavorite(city.key));

  // Wear the shared `city-hero` name only while this card is the one morphing to
  // or from the sheet, and only in the snapshot where the sheet isn't its match
  // — so the card title and the sheet title are never both tagged at once.
  const hero = $derived(heroKey === city.key && openKey !== city.key);

  // The badge shows the Score rounded; its colour and word follow that same
  // number, so "85" always reads "great".
  const cells = $derived(
    stripCells(city).map((x) => {
      const q = Math.round(x.q);
      return { ...x, q, band: bandOf(q) };
    })
  );
  const scores = $derived(cells.map((x) => x.q));
  const score = $derived(scores[month]);
  const band = $derived(bandOf(score));
  const summary = $derived(yearSummary(scores));
  const line = $derived(findingText(city, month, scores));
  const forWho = $derived(prefs.party === 'couple' ? 'for two' : 'for one');
  const swim = $derived(showSwim());
  const schengen = $derived(stayLimits().schengen && city.schengen);
  const value = $derived(goodValueAt(city, month));
</script>

<article class="cardwrap" class:comparing={!!compare} class:picked={compare?.on}>
  <div class="who">
    <h3>
      <button type="button" class="open" onclick={(e) => onopen(city.key, e.currentTarget)}>
        <span class="city-name" style:view-transition-name={hero ? 'city-hero' : undefined}>{city.name}</span>
      </button>
    </h3>
    <p class="country">
      <span>{city.country}</span>
      {#if schengen}<span class="sch" title="In the Schengen area: 90 days in any 180 across all its countries"><span aria-hidden="true">◆</span> Schengen</span>{/if}
      {#if swim}<WaterChip {city} {month} />{/if}
    </p>
  </div>

  <div class="badge band-{band}">
    <b class="num">{score}</b><span>{BAND_WORD[band]}</span>
    <span class="sr-only">Score for {MONTH_NAMES[month]}</span>
  </div>

  <div class="yr">
    <MonthStrip {cells} selected={month} size="md" letters />
    <span class="sr-only">{summary}</span>
  </div>

  <p class="find">{line}</p>

  <div class="foot">
  <p class="cost"><b class="num">{fmtMoney(cityCost(city.months[month]))}</b><span class="per">{' '}a month {forWho}</span>{#if value}{' '}<span class="gvw"><GoodValueTag /></span>{/if}</p>

  <div class="acts">
    <button
      type="button"
      class="fav"
      class:on={faved}
      aria-pressed={faved}
      aria-label="Favorite {city.name}"
      title={faved ? 'Remove from favorites' : 'Add to favorites'}
      onclick={() => toggleFavorite(city.key)}
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M12 20.3s-7.6-4.6-7.6-10.4A4.3 4.3 0 0 1 12 7.4a4.3 4.3 0 0 1 7.6 2.5c0 5.8-7.6 10.4-7.6 10.4Z" fill={faved ? 'currentColor' : 'none'} stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
      </svg>
    </button>
    {#if onaddtoyear}
      <button
        type="button"
        class="add"
        aria-label="Add {city.name} to my year"
        title="Add to my year"
        onclick={() => onaddtoyear(city.key, month)}
      ><span aria-hidden="true">+</span><span class="add-l" aria-hidden="true">Add to my year</span><span class="add-s" aria-hidden="true">My year</span></button>
    {/if}
  </div>
  </div>

  {#if compare}
    <label class="cmp" class:on={compare.on} class:off={compare.full && !compare.on} title={compare.full && !compare.on ? 'Three cities picked. Remove one to add another.' : undefined}>
      <input
        type="checkbox"
        checked={compare.on}
        disabled={compare.full && !compare.on}
        aria-label="Compare {city.name}"
        onchange={() => oncompare(city.key)}
      />
      <span class="box" aria-hidden="true"></span>
      <span class="cmp-l" aria-hidden="true">{compare.on ? 'Comparing' : compare.full ? 'Three picked' : 'Compare'}</span>
    </label>
  {/if}
</article>

<style>
  .cardwrap {
    position: relative;
    container-type: inline-size;
    display: grid;
    grid-template:
      'w b' auto
      's s' auto
      'f f' 1fr
      'c c' auto
      'k k' auto / minmax(0, 1fr) auto;
    gap: 10px 10px;
    padding: 15px 16px 6px;
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 14px;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;
  }

  .cardwrap:hover {
    border-color: var(--ink-3);
    box-shadow: 0 10px 24px -16px rgb(var(--shade-rgb) / 0.35);
  }

  .picked,
  .picked:hover { border-color: var(--terra); }

  .who { grid-area: w; min-width: 0; }
  .badge { grid-area: b; }
  .yr { grid-area: s; min-width: 0; }
  .find { grid-area: f; }
  .foot { grid-area: c; }
  .cmp { grid-area: k; }

  h3 {
    margin: 0;
    font-size: inherit;
  }

  /* The name's button stretches over the whole card. */
  .open {
    padding: 0;
    border: 0;
    background: none;
    text-align: left;
    font: 580 21px/1.15 var(--display);
    color: var(--ink);
  }

  .open::after {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }

  .open:focus-visible { outline: none; }

  .open:focus-visible::after {
    outline: 2px solid var(--terra);
    outline-offset: -2px;
    border-radius: 13px;
  }

  .city-name { display: inline-block; }

  .country {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 10px;
    margin: 2px 0 0;
    font-size: 13px;
    color: var(--ink-2);
  }

  .sch {
    font-size: 12px;
    font-weight: 600;
    color: var(--schengen);
    white-space: nowrap;
  }

  .badge {
    align-self: flex-start;
    justify-self: end;
    min-width: 58px;
    padding: 7px 8px 5px;
    border-radius: 10px;
    text-align: center;
    line-height: 1;
  }

  .badge b {
    display: block;
    font: 600 21px/1 var(--mono);
  }

  .badge > span:not(.sr-only) {
    font-size: 12px;
    font-weight: 600;
    line-height: 1.35;
  }

  .band-great { background: var(--band-great); color: var(--band-great-ink); }
  .band-good { background: var(--band-good); color: var(--band-good-ink); box-shadow: inset 0 0 0 1px var(--band-good-edge); }
  .band-ok { background: var(--band-ok); color: var(--band-ok-ink); box-shadow: inset 0 0 0 1px var(--band-ok-edge); }
  .band-bad { background: var(--band-bad); color: var(--band-bad-ink); }

  .find {
    margin: 0;
    font: italic 400 15px/1.4 var(--display);
    color: var(--ink-2);
  }

  .cost {
    align-self: center;
    margin: 0;
    font-size: 13px;
    color: var(--ink-2);
  }

  .cost b {
    font: 500 16px var(--mono);
    color: var(--ink);
  }

  .gvw { margin-left: 4px; }

  /* The bottom row: price on the left, the buttons on the right, one rule above. */
  .foot {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 8px;
    border-top: 1px solid var(--line-soft);
    padding-top: 2px;
    margin-top: -2px;
  }

  .acts {
    position: relative;
    z-index: var(--z-raised);
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 2px;
    margin-right: -8px;
  }

  .fav,
  .add {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: var(--tap);
    height: var(--tap);
    border: 0;
    background: none;
    border-radius: 999px;
    color: var(--ink-2);
    cursor: pointer;
  }

  .fav:hover,
  .fav.on { color: var(--terra); }

  .add {
    gap: 5px;
    padding: 0 10px;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
  }

  .add > span:first-child {
    font: 500 18px/1 var(--mono);
  }

  .add:hover { color: var(--terra-deep); background: var(--paper-2); }

  /* ── Compare tick ── */
  .cmp {
    position: relative;
    z-index: var(--z-raised);
    display: flex;
    align-items: center;
    gap: 9px;
    min-height: var(--tap);
    margin: 0 -16px -6px;
    padding: 0 16px;
    border-top: 1px solid var(--line);
    border-radius: 0 0 13px 13px;
    background: var(--paper-2);
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-2);
    cursor: pointer;
    user-select: none;
  }

  .cmp:hover { color: var(--ink); }
  .cmp.on { background: var(--terra-soft); color: var(--terra-deep); }
  .cmp.off { cursor: default; color: var(--ink-3); }

  .cmp input {
    position: absolute;
    width: 1px;
    height: 1px;
    opacity: 0;
    pointer-events: none;
  }

  .box {
    position: relative;
    flex: none;
    width: 16px;
    height: 16px;
    border: 1.5px solid var(--ink-3);
    border-radius: 4px;
    background: var(--card);
  }

  .cmp.on .box { background: var(--terra); border-color: var(--terra); }

  .cmp.on .box::after {
    content: '';
    position: absolute;
    left: 4px;
    top: 1px;
    width: 4px;
    height: 8px;
    border: solid var(--on-terra);
    border-width: 0 2px 2px 0;
    transform: rotate(45deg);
  }

  .cmp.off .box { opacity: 0.5; }

  .cmp:has(input:focus-visible) {
    outline: 2px solid var(--terra);
    outline-offset: -2px;
  }

  /* A narrow card says "+ My year"; the button's name stays "Add … to my year". */
  .add-s { display: none; }

  @container (max-width: 380px) {
    .add-l { display: none; }
    .add-s { display: inline; }
    .add { padding: 0 8px; }
  }

  /* ── The board: one row per city under the month header ──
     Columns match the header in ThisMonth (--board-cols). */
  @media (min-width: 1200px) {
    .cardwrap {
      grid-template: auto / var(--board-cols);
      column-gap: var(--board-gap);
      align-items: center;
      min-height: 70px;
      padding: 8px 0;
      background: none;
      border: 0;
      border-bottom: 1px solid var(--line);
      border-radius: 0;
    }

    .cardwrap:hover {
      background: rgb(var(--ink-rgb) / 0.045);
      box-shadow: none;
    }

    .picked { background: var(--terra-soft); }

    .who,
    .badge,
    .yr,
    .find,
    .cost,
    .acts,
    .cmp { grid-row: 1; }

    .who { grid-column: 1; }
    .yr { grid-column: 2; }
    .find { grid-column: 3; }
    .cost { grid-column: 4; }
    .badge { grid-column: 5; }
    .acts,
    .cmp { grid-column: 6; }

    .open:focus-visible::after { border-radius: 6px; }

    .badge {
      align-self: center;
      justify-self: end;
      min-width: 0;
      width: 100%;
    }

    .find { font-size: 15px; line-height: 1.35; }

    .foot { display: contents; }

    .cost { text-align: right; }
    .per { display: none; }
    .gvw { display: block; margin: 2px 0 0; line-height: 1; }

    .acts { margin: 0; justify-content: flex-start; }
    .add-l,
    .add-s { display: none; }
    .add { padding: 0; }

    /* While comparing, the tick takes the buttons' column. */
    .comparing .acts { display: none; }

    .cmp {
      margin: 0;
      padding: 0 4px;
      border: 0;
      border-radius: 8px;
      background: none;
    }

    .cmp.on { background: none; }
  }
</style>
