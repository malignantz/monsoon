<script>
  // "How it works": the tutorial. Short headed sections in the plan §3 words,
  // in the order a visitor meets things: Cities, the Score, filters, My year,
  // sharing, stay limits, swimming, where the numbers come from. Opened from the
  // header on every width. onmethod opens Methodology and onsettings opens
  // Settings; each button hides when no handler is passed.
  import { focusTrap } from './focusTrap.js';
  import { cities, SCORE_WEIGHTS } from './data.svelte.js';
  import { SCORE_COLOURS } from './scoreWords.js';

  let { onclose, onmethod, onsettings } = $props();

  const BRAND_BANDS = ['ok', 'ok', 'good', 'good', 'good', 'great', 'great', 'good', 'good', 'good', 'ok', 'ok'];

  // A sample year for the month strip illustration.
  const STRIP = ['bad', 'ok', 'good', 'great', 'great', 'good', 'ok', 'bad', 'ok', 'good', 'great', 'good'];
  const LETTERS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

  const pct = (x) => Math.round(x * 100);
  const PARTS = [
    { label: 'Weather', w: SCORE_WEIGHTS.weather },
    { label: 'Safety', w: SCORE_WEIGHTS.safety },
    { label: 'Air', w: SCORE_WEIGHTS.air },
    { label: 'Crowds and season', w: SCORE_WEIGHTS.season },
    { label: 'Festivals', w: SCORE_WEIGHTS.events }
  ];

  function go(handler) {
    handler?.();
  }
</script>

<div class="scrim">
  <button type="button" class="scrim-back" aria-label="Close how it works" tabindex="-1" onclick={onclose}></button>
  <div class="card" role="dialog" aria-modal="true" aria-labelledby="howto-h" tabindex="-1" use:focusTrap={{ onescape: onclose }}>
    <button type="button" class="x" onclick={onclose} aria-label="Close how it works">×</button>

    <header class="head">
      <span class="mark" aria-hidden="true">
        {#each BRAND_BANDS as b}<span class="bcell band-{b}"></span>{/each}
      </span>
      <p class="kicker">Guide</p>
      <h1 id="howto-h">How it works</h1>
    </header>

    <section class="q" aria-labelledby="h-for">
      <h2 id="h-for">What Monsoon is for</h2>
      <p>A city can be lovely in May and hard work in August. Monsoon scores {cities.length} cities for
        every month, so you can see where to live for a month or two, and when.</p>
    </section>

    <section class="q" aria-labelledby="h-cities">
      <h2 id="h-cities">Cities</h2>
      <p>Pick a month at the top. Cities are grouped into great, good and okay for that month, cheapest
        first in each group. The rest wait behind "Show all".</p>
      <p>Open a city to see its whole year: weather, prices, safety, air and festivals. The strip on each
        city is its twelve months.</p>
      <div class="strip" aria-hidden="true">
        {#each STRIP as b, i}
          <span class="scell"><span class="sbar band-{b}"></span><span class="sl">{LETTERS[i]}</span></span>
        {/each}
      </div>
    </section>

    <section class="q" aria-labelledby="h-score">
      <h2 id="h-score">The Score</h2>
      <p>Each city gets a Score out of 100 for each month. It is the same for everyone. Low safety pulls
        the whole Score down, so good weather cannot hide a risky place.</p>
      <ul class="parts">
        {#each PARTS as p}
          <li>
            <span class="plab">{p.label}</span>
            <span class="pbar"><span class="pfill" style="width:{pct(p.w) * 2.5}%"></span></span>
            <span class="ppct num">{pct(p.w)}%</span>
          </li>
        {/each}
      </ul>
      <p>The colour says the same thing in a word:</p>
      <ul class="swatches">
        {#each SCORE_COLOURS as c}
          <li><span class="sw band-{c.band}" aria-hidden="true"></span><b>{c.word}</b><span class="range">{c.range}</span></li>
        {/each}
      </ul>
      <p class="small">One setting changes the Score: Include women's safety.</p>
    </section>

    <section class="q" aria-labelledby="h-filters">
      <h2 id="h-filters">Filters</h2>
      <p>Filters only hide cities. They never change a Score. Use Budget and Where for the big choices.
        "More filters" holds the rest: weather, rain, air, safety, the lowest Score you will take, and
        your favorites.</p>
      <p>Each filter you set shows as a tag. Remove the tag to remove the filter, or clear them all at
        once.</p>
      <p><b>Good value</b> marks a city in a month when the month is great or good and its price is in
        the cheapest third of all cities that month. Prices are compared for one person, so the mark
        stays the same whoever is traveling. It is a mark, not a number, and it never changes a Score.
        Tap "Good value" beside Budget and Where to see only those cities.</p>
    </section>

    <section class="q" aria-labelledby="h-year">
      <h2 id="h-year">My year</h2>
      <p>Add a city to My year, then choose the month it starts and how many months you stay. Each stay
        can be moved or removed later. If you remove something by mistake, press Undo.</p>
      <p>The planner can fill the open months with good cities for you. You can keep several plans and
        switch between them.</p>
    </section>

    <section class="q" aria-labelledby="h-share">
      <h2 id="h-share">Sharing</h2>
      <p>"Share this plan" makes a link you can send. Opening someone's link shows their plan as a
        preview. "Save to my plans" keeps it beside your own. It never replaces anything.</p>
    </section>

    <section class="q" aria-labelledby="h-limits">
      <h2 id="h-limits">Stay limits</h2>
      <p>My year warns you when a plan has more than 90 days in the Schengen area in any 180 days. It
        also warns you when a plan puts 183 days or more in one country, the usual mark for tax
        residency. Both warnings can be turned off.</p>
      {#if onsettings}
        <button type="button" class="link" onclick={() => go(onsettings)}>Open Settings</button>
      {/if}
    </section>

    <section class="q" aria-labelledby="h-swim">
      <h2 id="h-swim">Swimming</h2>
      <p>Turn on Swimming in Settings to add swim marks and sea temperature to cities and plans. It is
        off unless you turn it on.</p>
      {#if onsettings}
        <button type="button" class="link" onclick={() => go(onsettings)}>Turn on Swimming</button>
      {/if}
    </section>

    <section class="q" aria-labelledby="h-numbers">
      <h2 id="h-numbers">Where the numbers come from</h2>
      <p>Weather and air come from measured and modelled data. Safety comes from crime and road
        figures. Prices come from rent listings and cited cost pages. Sea temperature is the NOAA OISST
        monthly average. Some inputs are set by hand, and each city page says which.</p>
      {#if onmethod}
        <button type="button" class="link" onclick={() => go(onmethod)}>Read the full method</button>
      {/if}
    </section>

    <footer class="foot">
      <p class="disclaim">A planning guide, not a booking site. Check visas, advisories and local
        conditions before you travel.</p>
      <button type="button" class="cta" onclick={onclose}>Got it</button>
    </footer>
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    background: var(--scrim);
    z-index: 60;
    overflow-y: auto;
    overflow-x: hidden;
    padding: 6vh 16px;
  }

  .scrim-back {
    position: fixed;
    inset: 0;
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    cursor: default;
  }

  .card {
    position: relative;
    z-index: 1;
    max-width: 620px;
    margin: 0 auto;
    background: var(--paper);
    border-radius: 18px;
    border: 1px solid var(--line);
    padding: 28px 34px 22px;
    outline: none;
  }

  .x {
    position: absolute;
    top: 12px;
    right: 12px;
    width: 44px;
    height: 44px;
    border: none;
    border-radius: 999px;
    background: none;
    color: var(--ink-2);
    font-size: 22px;
    line-height: 1;
    cursor: pointer;
  }

  .x:hover { color: var(--ink); background: var(--paper-2); }

  .head { margin-bottom: 4px; padding-right: 40px; }

  .mark {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 2px;
    width: 132px;
    margin-bottom: 12px;
  }

  .bcell { height: 6px; border-radius: 2px; }
  .band-great { background: var(--band-great); }
  .band-good { background: var(--band-good); }
  .band-ok { background: var(--band-ok); }
  .band-bad { background: var(--band-bad); }

  .kicker {
    font-size: 11px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--ink-3);
    margin: 0;
  }

  h1 {
    font-size: clamp(26px, 5vw, 34px);
    font-weight: 600;
    letter-spacing: -0.01em;
    margin: 4px 0 0;
  }

  .q {
    padding: 16px 0;
    border-top: 1px solid var(--line-soft);
  }

  .q:first-of-type { border-top-color: var(--line); }

  h2 {
    font-family: var(--sans);
    font-size: 15px;
    font-weight: 650;
    color: var(--ink);
    margin: 0;
  }

  .q p {
    font-size: 13.5px;
    color: var(--ink-2);
    margin: 7px 0 0;
    line-height: 1.55;
  }

  .q p.small { font-size: 12.5px; color: var(--ink-3); }

  .strip {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 3px;
    max-width: 300px;
    margin-top: 12px;
  }

  .scell { display: flex; flex-direction: column; align-items: center; gap: 3px; }
  .sbar { display: block; width: 100%; height: 14px; border-radius: 3px; }
  .sl { font-size: 10px; color: var(--ink-3); font-family: var(--mono); }

  .parts {
    list-style: none;
    padding: 0;
    margin: 12px 0 2px;
    display: grid;
    gap: 6px;
    max-width: 420px;
  }

  .parts li {
    display: grid;
    grid-template-columns: minmax(0, 9.5em) 1fr 34px;
    align-items: center;
    gap: 10px;
    font-size: 12.5px;
    color: var(--ink-2);
  }

  .pbar {
    height: 8px;
    border-radius: 999px;
    background: var(--paper-3);
    overflow: hidden;
  }

  .pfill { display: block; height: 100%; border-radius: 999px; background: var(--terra); }
  .ppct { text-align: right; color: var(--ink-3); font-size: 12px; }

  .swatches {
    list-style: none;
    padding: 0;
    margin: 10px 0 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 8px;
  }

  .swatches li {
    display: grid;
    grid-template-columns: 14px 1fr;
    column-gap: 7px;
    align-items: center;
    font-size: 13px;
    color: var(--ink);
  }

  .swatches .sw { width: 14px; height: 14px; border-radius: 4px; grid-row: span 2; }
  .swatches b { font-weight: 650; }
  .swatches .range { grid-column: 2; font-size: 11.5px; color: var(--ink-3); }

  .link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    margin-top: 4px;
    padding: 0;
    border: none;
    background: none;
    color: var(--terra-deep);
    font: inherit;
    font-size: 13.5px;
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }

  .link:hover { color: var(--ink); }

  .foot {
    margin-top: 4px;
    padding-top: 16px;
    border-top: 1px solid var(--line-soft);
  }

  .disclaim {
    font-size: 12px;
    color: var(--ink-3);
    line-height: 1.5;
    margin: 0 0 14px;
  }

  .cta {
    width: 100%;
    height: 44px;
    border: none;
    border-radius: 999px;
    background: var(--ink);
    color: var(--paper);
    font-family: var(--sans);
    font-size: 14.5px;
    font-weight: 600;
    transition: background 0.15s ease;
    cursor: pointer;
  }

  .cta:hover { background: var(--terra-deep); }

  @media (max-width: 620px) {
    .scrim { padding: 0; }
    .card {
      min-height: 100%;
      border-radius: 0;
      border-left: none;
      border-right: none;
      padding: 22px 16px 20px;
    }
    .swatches { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  }
</style>
