<script>
  import MonthStrip from './MonthStrip.svelte';
  import { stripCells, qolFor, valueFor, whyNow, fmtMoney, cityCost, partyWord, isFavorite, toggleFavorite, MONTHS } from './data.svelte.js';
  import { stripSummary } from './stripSummary.js';

  // compare: null outside compare mode; { on, full } while picking. The
  // control lives *outside* the card's button (no nested interactive) as a
  // labelled strip attached under it, so it only exists while the user has
  // asked to compare — browse stays exactly as calm as before.
  // onaddtoyear: null unless the parent wants the "+ Year" shortcut shown;
  // finding: a plain-words line (e.g. the Best Value win) that replaces the
  // usual one-line finding when there is one.
  let { city, month, preset, mode, costWeight, heroKey = null, openKey = null, onopen, compare = null, oncompare, onaddtoyear = null, finding = null } = $props();

  const faved = $derived(isFavorite(city.key));

  // Wear the shared `city-hero` name only while this card is the one morphing to
  // or from the sheet, and only in the snapshot where the sheet isn't its match
  // — so the card title and the sheet title are never both tagged at once.
  const hero = $derived(heroKey === city.key && openKey !== city.key);

  const cells = $derived(stripCells(city, preset));
  const score = $derived(
    mode === 'value' ? valueFor(city, month, preset, costWeight) : qolFor(city, month, preset)
  );
  // The strip is colour-only, so the card's accessible name carries its year.
  const yearSummary = $derived(stripSummary(cells));
  const why = $derived(whyNow(city, month));
  const m = $derived(city.months[month]);
</script>

<div class="cardwrap" class:comparing={!!compare} class:picked={compare?.on}>
  <div class="cardbox">
    <button type="button" class="card" class:withadd={!!onaddtoyear} onclick={() => onopen(city.key)}>
      <div class="top">
        <div class="names">
          <span class="city-name" style:view-transition-name={hero ? 'city-hero' : undefined}>{city.name}</span>
          <span class="country">{city.country}</span>
        </div>
        <div class="score {mode === 'value' ? 'neutral' : `band-${cells[month].band}`}">
          <span class="num big">{Math.round(score)}</span>
          <span class="lbl">{mode === 'value' ? 'Best Value' : 'Score'}</span>
        </div>
      </div>

      <MonthStrip {cells} selected={month} />
      <span class="sr-only">{yearSummary}</span>

      <p class="why">{finding ?? (why || city.draw)}</p>

      <div class="meta">
        <span class="num cost">{fmtMoney(cityCost(m))}<em>/mo {partyWord()}</em></span>
        <span class="tags">
          <span class="tag">{city.region}</span>
          {#if city.schengen}<span class="tag schengen">◆ Schengen</span>{/if}
          {#if m.risk >= 1}<span class="tag hazard" title={m.riskNote}>hazard</span>{/if}
        </span>
      </div>
    </button>

    {#if onaddtoyear}
      <button
        type="button"
        class="addyear"
        aria-label="Add {city.name} to my year, from {MONTHS[month]}"
        title="Add to my year from {MONTHS[month]}"
        onclick={() => onaddtoyear(city.key, month)}
      >+ Year</button>
    {/if}

    <button
      type="button"
      class="fav"
      class:on={faved}
      aria-pressed={faved}
      aria-label={faved ? `Remove ${city.name} from favorites` : `Save ${city.name} to favorites`}
      title={faved ? 'Saved' : 'Save'}
      onclick={() => toggleFavorite(city.key)}
    >{faved ? '♥' : '♡'}</button>
  </div>

  {#if compare}
    <label class="cmp" class:on={compare.on} class:off={compare.full && !compare.on} title={compare.full && !compare.on ? 'Three cities picked — remove one to add another' : undefined}>
      <input
        type="checkbox"
        checked={compare.on}
        disabled={compare.full && !compare.on}
        aria-label="Compare {city.name}"
        onchange={() => oncompare(city.key)}
      />
      <span class="box" aria-hidden="true"></span>
      <span class="cmp-l" aria-hidden="true">{compare.on ? 'Comparing' : compare.full ? 'Compare · 3 picked' : 'Compare'}</span>
    </label>
  {/if}
</div>

<style>
  /* Equal-height cards in a grid row: the wrapper and the card both stretch, and
     the meta row is pinned to the bottom. */
  .cardwrap {
    display: flex;
    flex-direction: column;
  }

  .cardbox {
    position: relative;
    display: flex;
    flex: 1;
  }

  /* The heart ends the meta row (outside the card's button, so no nested
     interactive). 30px drawn; the .meta padding reserves its width, so nothing
     sits beside the score badge. */
  .fav {
    position: absolute;
    bottom: 11px;
    right: 9px;
    z-index: var(--z-raised);
    width: 30px;
    height: 30px;
    display: flex;
    align-items: center;
    justify-content: center;
    border: none;
    background: none;
    border-radius: 999px;
    font-size: 17px;
    line-height: 1;
    color: var(--ink-3);
    cursor: pointer;
    opacity: 0.75;
    transition: opacity 0.15s ease, color 0.15s ease, transform 0.12s ease, translate 0.15s ease;
  }

  /* A quiet outline at rest, full on hover/focus and once saved. */
  .cardwrap:hover .fav,
  .fav:focus-visible,
  .fav.on {
    opacity: 1;
  }

  .fav:hover { color: var(--terra); transform: scale(1.12); }

  .fav.on { color: var(--terra); }

  /* Ride along with the card's hover lift so the heart stays on its row. */
  .cardwrap:has(.card:hover) .fav { translate: 0 -3px; }

  /* Coarse pointers: a ::before stretches the target to the 44px tap floor
     without growing the drawn heart. */
  @media (hover: none) and (pointer: coarse) {
    .fav { opacity: 1; }

    .fav::before {
      content: '';
      position: absolute;
      inset: -7px;
    }
  }

  /* "+ Year": a quiet pill on the meta row's right edge, outside the card's
     button (no nested interactive) like the heart. Position: the card is 1px
     border + 14px bottom padding; the meta row is ~21px tall, so its centre sits
     ~25px up from the box's bottom — a 24px pill at bottom: 13px is centred on
     it, and right: 44px sits just left of the heart. */
  .addyear {
    position: absolute;
    right: 44px;
    bottom: 13px;
    z-index: var(--z-raised);
    height: 24px;
    padding: 0 9px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font: inherit;
    font-size: 12px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    color: var(--ink-2);
    cursor: pointer;
    opacity: 0;
    transition: opacity 0.15s ease, color 0.15s ease, border-color 0.15s ease, transform 0.15s ease;
  }

  /* Like the heart: discoverable on hover/focus, so browse stays calm. */
  .cardwrap:hover .addyear,
  .addyear:focus-visible {
    opacity: 1;
  }

  .addyear:hover,
  .addyear:focus-visible {
    border-color: var(--terra);
    color: var(--terra-deep);
  }

  /* Ride along with the card's 3px hover lift so the pill stays on its row, and
     keep the card lifted while the pointer is on the pill (it sits outside the
     card's button, so moving onto it would otherwise drop the card under it). */
  .cardwrap:has(.card:hover, .addyear:hover) .addyear { transform: translateY(-3px); }

  .cardwrap:not(.comparing):has(.addyear:hover) .card {
    transform: translateY(-3px);
    border-color: var(--ink-3);
    box-shadow: 0 10px 24px -14px rgba(33, 36, 30, 0.35);
  }

  /* Room for the pill (54px wide + 44px inset − 16px gutter + 8px gap ≈ 90px).
     The tags wrap inside what is left instead of running under it. */
  .card.withadd .meta { padding-right: 90px; }

  /* Touch has no hover: always shown, 32px tall, and a ::before stretches the
     target to the 44px tap floor without growing the drawn pill. */
  @media (hover: none) and (pointer: coarse) {
    .addyear {
      opacity: 1;
      height: 32px;
      padding: 0 11px;
      right: 48px;
      bottom: 9px;
    }

    .card.withadd .meta { padding-right: 98px; }

    .addyear::before {
      content: '';
      position: absolute;
      inset: -6px -4px;
    }
  }

  .card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    text-align: left;
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 16px 16px 14px;
    font: inherit;
    color: inherit;
    width: 100%;
    transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
  }

  .card:hover {
    transform: translateY(-3px);
    border-color: var(--ink-3);
    box-shadow: 0 10px 24px -14px rgb(var(--shade-rgb) / 0.35);
  }

  /* ── Compare mode ──
     The card and its compare strip read as one object: the card gives up its
     bottom radius and its hover lift (which would tear it off the strip). */
  .comparing .card {
    border-radius: 14px 14px 0 0;
  }

  .comparing .card:hover {
    transform: none;
    box-shadow: none;
  }

  .picked .card,
  .picked .card:hover { border-color: var(--terra); }

  .cmp {
    display: flex;
    align-items: center;
    gap: 9px;
    height: 38px;
    margin-top: -1px;
    padding: 0 16px;
    border: 1px solid var(--line);
    border-radius: 0 0 14px 14px;
    background: var(--paper-2);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink-2);
    cursor: pointer;
    user-select: none;
    transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  }

  .cmp:hover { color: var(--ink); border-color: var(--ink-3); }

  .cmp.on {
    background: var(--terra-soft);
    border-color: var(--terra);
    color: var(--terra-deep);
  }

  .cmp.off {
    cursor: default;
    color: var(--ink-3);
  }

  .cmp.off:hover { border-color: var(--line); color: var(--ink-3); }

  /* Native checkbox for semantics and keyboard (Space); the drawn box is the
     visual, with a tick when picked — state never rides on colour alone. */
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
    width: 15px;
    height: 15px;
    border: 1.5px solid var(--ink-3);
    border-radius: 4px;
    background: var(--card);
  }

  .cmp.on .box {
    background: var(--terra);
    border-color: var(--terra);
  }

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
    outline-offset: 2px;
  }

  @media (max-width: 700px) {
    .cmp { height: var(--tap); }
  }

  .top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 10px;
  }

  .names {
    min-width: 0;
  }

  .city-name {
    display: block;
    font-family: var(--display);
    font-size: 21px;
    font-weight: 580;
    line-height: 1.15;
  }

  .country {
    font-size: 12.5px;
    color: var(--ink-2);
  }

  .score {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 64px;
    flex-shrink: 0;
    border-radius: 10px;
    padding: 6px 8px 4px;
  }

  .neutral {
    background: var(--card);
    color: var(--ink);
    border: 1px solid var(--line);
  }

  .band-great { background: var(--band-great); color: var(--band-great-ink); }
  .band-good { background: var(--band-good); color: var(--band-good-ink); }
  .band-ok { background: var(--band-ok); color: var(--band-ok-ink); }
  .band-bad { background: var(--band-bad); color: var(--band-bad-ink); }

  .big {
    font-size: 22px;
    font-weight: 600;
    line-height: 1;
  }

  .lbl {
    font-size: 11px;
    letter-spacing: 0;
    text-transform: uppercase;
    white-space: nowrap;
  }

  .why {
    margin: 0;
    font-family: var(--display);
    font-style: italic;
    font-size: 14px;
    color: var(--ink-2);
    min-height: 1.4em;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  .meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 8px;
    border-top: 1px solid var(--line-soft);
    padding: 10px 24px 0 0;
    margin-top: auto;
  }

  .cost {
    font-size: 14px;
    font-weight: 500;
  }

  /* With the pill present the cost keeps its line and the tags take the slack. */
  .card.withadd .cost {
    flex: none;
    white-space: nowrap;
  }

  .cost em {
    font-style: normal;
    font-size: 11px;
    color: var(--ink-3);
    font-family: var(--sans);
  }

  .tags {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: 5px;
  }

  .tag {
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.03em;
    color: var(--ink-2);
    background: var(--paper-2);
    border-radius: 999px;
    padding: 2.5px 9px;
    white-space: nowrap;
  }

  /* 320px phone: a Schengen tag plus the cost and the 68px "+ Year" pill leaves
     no slack, so tighten the tags a little rather than let them run under it. */
  @media (max-width: 340px) {
    .tag {
      padding: 2.5px 7px;
      letter-spacing: 0;
    }
  }

  .tag.schengen {
    color: var(--schengen);
    background: var(--schengen-soft);
  }

  .tag.hazard {
    color: var(--hazard);
    background: var(--hazard-soft);
  }
</style>
