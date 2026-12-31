<script>
  // The filter row for Cities and My year: the main filters as menus (Budget,
  // Where, and Can swim while Swimming is on), then "More filters" with the
  // rest under the registry's GROUPS. Every choice shows how many cities it
  // would leave. On phones every menu opens as a bottom sheet.
  //
  // It emits nothing: it changes the values object it is given through the
  // registry (setFilter / clearFilter / setPlace).
  //
  // Props (a contract; restyle freely, keep these):
  //   view    'cities' | 'year'   which filters are offered (registry `views`)
  //   values  filterState (Cities) or yearFilters (My year)
  //   ctx     filterCtx(month); built from `month` when left out
  //   cities  the list the counts are computed over
  //   month   the month in view (0-11), used when ctx is left out
  import Dropdown from './Dropdown.svelte';
  import { prefs, saveSettings } from './data.svelte.js';
  import { track } from './analytics.js';
  import { GOOD_VALUE_RULE } from './goodValue.js';
  import {
    GROUPS,
    PLACES,
    filtersFor,
    filterCtx,
    countFor,
    applyFilters,
    setFilter,
    clearFilter,
    chipText,
    normalizeFilters,
    placeLabel,
    currentPlace,
    placeRegions,
    setPlace
  } from './filters.svelte.js';

  let { view = 'cities', values, ctx = null, cities = [], month = 0 } = $props();

  const uid = $props.id();
  const c = $derived(ctx ?? filterCtx(month));
  const offered = $derived(filtersFor(view, c, values));
  // Main row in GROUPS order: Budget, Where, then Can swim when Swimming is on.
  const groupAt = (f) => GROUPS.findIndex((g) => g.id === f.group);
  const primary = $derived(
    offered
      .filter((x) => x.placement === 'primary')
      .map((x) => x.filter)
      .sort((a, b) => groupAt(a) - groupAt(b))
  );
  const more = $derived(offered.filter((x) => x.placement === 'more').map((x) => x.filter));
  const moreSet = $derived(more.filter((f) => f.isActive(values[f.id])).length);
  const sections = $derived(
    GROUPS.map((g) => ({ ...g, items: more.filter((f) => f.group === g.id) })).filter((g) => g.items.length)
  );
  // What the More filters button promises, from what is inside it.
  const moreHint = $derived.by(() => {
    const words = { weather: 'weather', airsafety: 'safety, air', swim: 'swimming', score: 'score' };
    const ids = sections.map((g) => g.id);
    const parts = ['weather', 'airsafety', 'swim'].filter((g) => ids.includes(g)).map((g) => words[g]);
    return parts.length ? parts.join(', ') : '';
  });
  const matching = $derived(applyFilters(cities, c, values).length);

  const count = (f, v) => countFor(f.id, v, cities, c, values);
  const isOn = (f, v) => (f.same ? values[f.id] != null && f.same(values[f.id], v) : values[f.id] === v);
  // What a main-row button says: the set value, or what pressing it does.
  const EMPTY = { maxBudget: 'Set a budget' };
  const buttonLabel = (f) => (f.isActive(values[f.id]) ? chipText(f, c, values) : (EMPTY[f.id] ?? f.short ?? f.label));
  // One plain line under a toggle in More filters.
  const NOTES = {
    swimOnly: 'Cities in their swim season this month.',
    nonSchengen: 'Schengen is a group of European countries that share one 90-day limit.',
    favOnly: 'Only the cities you marked with a heart.',
    englishOk: 'Easy to get by in English.',
    goodValue: 'A great or good month at a price in the cheapest third of all cities.'
  };
  // The rule behind a main-row toggle, as its tooltip.
  const TITLES = { goodValue: GOOD_VALUE_RULE, swimOnly: 'Cities in their swim season this month.' };
  const cityWord = (n) => `${n} ${n === 1 ? 'city' : 'cities'}`;

  function setParty(p) {
    if (prefs.party === p) return;
    prefs.party = p;
    saveSettings();
    normalizeFilters(filterCtx(c.month), values);
  }

  // A pointer pick in a short menu closes it (the keyboard keeps it open so
  // arrow keys can move through the choices; Escape closes).
  const menus = $state({});
  function pickedBy(id) {
    return () => requestAnimationFrame(() => menus[id]?.close(true));
  }

  function moreToggled(open) {
    if (open) track('more_filters_open', { from: view === 'year' ? 'my_year' : 'cities' });
  }
</script>

{#snippet n(k)}
  <span class="fb-n num">{k}<span class="sr-only">{' '}{k === 1 ? 'city' : 'cities'}</span></span>
{/snippet}

{#snippet selectOptions(f, close = null)}
  <fieldset class="fb-set">
    <legend class="fb-legend">{f.legend ? f.legend(c) : f.label}</legend>
    <label class="fb-opt any" onpointerup={close}>
      <input type="radio" name="{uid}-{f.id}" checked={values[f.id] == null} onchange={() => clearFilter(f.id, values)} />
      <span class="fb-t">Any</span>
      {@render n(count(f, null))}
    </label>
    {#each f.options(c) as o (o.v)}
      {@const k = count(f, o.v)}
      <label class="fb-opt" class:none={k === 0} onpointerup={close}>
        <input type="radio" name="{uid}-{f.id}" checked={isOn(f, o.v)} onchange={() => setFilter(f.id, o.v, values)} />
        <span class="fb-t">{o.label}</span>
        {@render n(k)}
      </label>
    {/each}
  </fieldset>
{/snippet}

{#snippet toggleOption(f)}
  <label class="fb-opt tick">
    <input type="checkbox" checked={values[f.id] === true} onchange={(e) => setFilter(f.id, e.currentTarget.checked, values)} />
    <span class="fb-box" aria-hidden="true"></span>
    <span class="fb-t">{f.label}{#if NOTES[f.id]}<small>{NOTES[f.id]}</small>{/if}</span>
    {@render n(count(f, true))}
  </label>
{/snippet}

{#snippet placeOptions(f, close = null)}
  {@const here = currentPlace(values)}
  <fieldset class="fb-set">
    <legend class="fb-legend">Part of the world</legend>
    {#if !here}
      <p class="fb-note">Now: {placeLabel(values)}</p>
    {/if}
    {#each PLACES as p (p.id)}
      {@const k = count(f, placeRegions(p.id))}
      <label class="fb-opt" class:sub={p.sub} class:none={k === 0} onpointerup={close}>
        <input type="radio" name="{uid}-place" checked={here?.id === p.id} onchange={() => setPlace(p.id, values)} />
        <span class="fb-t">{p.label}</span>
        {@render n(k)}
      </label>
    {/each}
  </fieldset>
{/snippet}

<div class="fb" role="group" aria-label="Filters">
  {#each primary as f (f.id)}
    {#if f.kind === 'toggle'}
      <!-- A set toggle is filled and has the same small × as a set menu. -->
      <span class="fb-pill">
      <button
        type="button"
        class="fb-toggle"
        class:on={values[f.id] === true}
        aria-pressed={values[f.id] === true}
        title={TITLES[f.id]}
        onclick={() => setFilter(f.id, values[f.id] !== true, values)}
      >
        <span class="fb-box" aria-hidden="true"></span>
        {f.label}
      </button>
      {#if values[f.id] === true}
        {@const t = chipText(f, c, values)}
        <button type="button" class="fb-x" aria-label="Remove filter: {t}" title="Remove filter" onclick={() => clearFilter(f.id, values)}>
          <span aria-hidden="true">×</span>
        </button>
      {/if}
      </span>
    {:else}
      <!-- A set main filter shows its value on the filled pill, with a small ×
           beside it to remove it (no separate tag: one row less on phones). -->
      <span class="fb-pill">
      <Dropdown
        bind:this={menus[f.id]}
        id="{uid}-{f.id}"
        label={f.kind === 'multi' ? placeLabel(values) : buttonLabel(f)}
        panelLabel={f.id === 'regions' ? 'Where' : f.label}
        active={f.isActive(values[f.id])}
        width={f.kind === 'multi' ? 320 : 300}
        size="lg"
        sheet
        fitHeight
      >
        {#if f.id === 'maxBudget'}
          <div class="fb-party" role="group" aria-label="Who is traveling">
            <button type="button" aria-pressed={prefs.party !== 'couple'} onclick={() => setParty('solo')}>One person</button>
            <button type="button" aria-pressed={prefs.party === 'couple'} onclick={() => setParty('couple')}>Two people</button>
          </div>
          <p class="fb-note">Rent and daily life for a month. Numbers show how many cities each choice leaves.</p>
        {:else}
          <p class="fb-note">Numbers show how many cities each choice leaves.</p>
        {/if}
        {#if f.kind === 'multi'}
          {@render placeOptions(f, pickedBy(f.id))}
        {:else}
          {@render selectOptions(f, pickedBy(f.id))}
        {/if}
      </Dropdown>
      {#if f.isActive(values[f.id])}
        {@const t = chipText(f, c, values)}
        <button type="button" class="fb-x" aria-label="Remove filter: {t}" title="Remove filter" onclick={() => clearFilter(f.id, values)}>
          <span aria-hidden="true">×</span>
        </button>
      {/if}
      </span>
    {/if}
  {/each}

  {#if sections.length}
    <div class="fb-more">
      <Dropdown
        bind:this={menus.more}
        id="{uid}-more"
        label="More filters"
        panelLabel="More filters"
        active={moreSet > 0}
        badge={moreSet}
        width={380}
        size="lg"
        sheet
        fitHeight
        ontoggle={moreToggled}
      >
        {#snippet button()}<span class="fb-more-l">More filters{#if moreHint}<span class="fb-hint">: {moreHint}</span>{/if}</span>{/snippet}
        <p class="fb-lead">Filters only hide cities. They never change a Score.</p>
        {#each sections as g (g.id)}
          <section class="fb-group" aria-labelledby="{uid}-g-{g.id}">
            <h3 class="fb-head" id="{uid}-g-{g.id}">{g.label}</h3>
            {#each g.items as f (f.id)}
              {#if f.kind === 'toggle'}
                {@render toggleOption(f)}
              {:else if f.kind === 'multi'}
                {@render placeOptions(f)}
              {:else}
                {@render selectOptions(f)}
              {/if}
            {/each}
          </section>
        {/each}
        {#snippet footer()}
          <button type="button" class="fb-done" onclick={() => menus.more?.close(true)}>
            {view === 'cities' ? `Show ${cityWord(matching)}` : 'Done'}
          </button>
        {/snippet}
      </Dropdown>
    </div>
  {/if}
</div>

<style>
  .fb {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    min-width: 0;
  }

  .fb-pill {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    min-width: 0;
  }

  /* Remove a set main filter: a small round ×, a 40px target on touch. */
  .fb-x {
    position: relative;
    flex: none;
    width: 28px;
    height: 28px;
    margin-left: -4px;
    border: none;
    border-radius: 999px;
    background: none;
    color: var(--terra-deep);
    font-size: 18px;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
  }

  .fb-x::after {
    content: '';
    position: absolute;
    inset: -6px;
  }

  .fb-x:hover { background: var(--terra-soft); }
  .fb-x:focus-visible { outline: 2px solid var(--terra); outline-offset: 1px; }

  /* Can swim: a pill with a tick box. */
  .fb-toggle {
    display: inline-flex;
    align-items: center;
    gap: 9px;
    min-height: var(--tap);
    padding: 0 16px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
  }

  .fb-toggle:hover { border-color: var(--ink-3); }

  .fb-toggle.on {
    border-color: var(--terra);
    background: var(--terra-soft);
    color: var(--terra-deep);
  }

  .fb-box {
    flex: none;
    width: 16px;
    height: 16px;
    border: 1.5px solid var(--ink-3);
    border-radius: 4px;
    background: var(--card);
  }

  .fb-toggle.on .fb-box,
  .fb-opt.tick:has(input:checked) .fb-box {
    border-color: var(--terra);
    background: var(--terra) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='m3.5 8.5 3 3 6-7' fill='none' stroke='%23fff' stroke-width='2.2'/%3E%3C/svg%3E") center / 100%;
  }

  /* More filters reads as a link, so the pills stay the main choices. */
  .fb-more :global(.dd-btn.lg) {
    border-color: transparent;
    background: none;
    padding: 0 8px;
    color: var(--terra-deep);
  }

  .fb-more :global(.dd-btn.lg.on) {
    border-color: var(--terra);
    background: var(--terra-soft);
    padding: 0 14px;
  }

  .fb-more-l {
    text-decoration: underline;
    text-underline-offset: 4px;
    text-decoration-thickness: 1px;
  }

  .fb-more:hover .fb-more-l { text-decoration-thickness: 2px; }

  @media (max-width: 1100px) {
    .fb-hint { display: none; }
  }

  /* ── Menu content ── */
  .fb-set {
    margin: 0 0 6px;
    padding: 0;
    border: none;
    min-width: 0;
  }

  .fb-legend {
    margin: 4px 0 2px;
    padding: 0 12px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-2);
  }

  .fb-head {
    margin: 14px 12px 2px;
    font-size: 16px;
  }

  .fb-group .fb-legend {
    font-weight: 500;
  }

  .fb-group + .fb-group {
    border-top: 1px solid var(--line-soft);
    margin-top: 6px;
  }

  .fb-lead {
    margin: 4px 12px 4px;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
    line-height: 1.4;
  }

  .fb-note {
    margin: 4px 12px 8px;
    font-size: 13px;
    color: var(--ink-2);
    line-height: 1.4;
  }

  /* A choice: the whole row is the target; the native input stays for
     keyboard and screen readers but is drawn as the row's highlight. */
  .fb-opt {
    position: relative;
    display: flex;
    align-items: center;
    gap: 12px;
    min-height: var(--tap);
    padding: 4px 12px;
    border-radius: 8px;
    font-size: 15px;
    color: var(--ink);
    cursor: pointer;
  }

  .fb-opt:hover { background: var(--paper-2); }

  .fb-opt input {
    position: absolute;
    opacity: 0;
    width: 1px;
    height: 1px;
    pointer-events: none;
  }

  .fb-opt:has(input:checked):not(.tick) {
    background: var(--terra-soft);
    color: var(--terra-deep);
    font-weight: 700;
  }

  /* "Any" is the resting choice: marked, but quietly. */
  .fb-opt.any:has(input:checked) {
    background: none;
    color: var(--ink);
    font-weight: 600;
  }

  .fb-opt.any:has(input:checked)::before {
    content: '';
    position: absolute;
    left: 2px;
    top: 50%;
    width: 4px;
    height: 18px;
    margin-top: -9px;
    border-radius: 2px;
    background: var(--ink-3);
  }

  .fb-opt:has(input:focus-visible) {
    outline: 2px solid var(--terra);
    outline-offset: -2px;
  }

  .fb-opt.sub { padding-left: 28px; }

  .fb-opt.none { color: var(--ink-3); }

  .fb-t {
    flex: 1;
    min-width: 0;
  }

  .fb-t small {
    display: block;
    font-size: 12.5px;
    font-weight: 400;
    color: var(--ink-2);
    line-height: 1.35;
  }

  .fb-opt.tick { padding-top: 8px; padding-bottom: 8px; }

  .fb-n {
    font-size: 12.5px;
    color: var(--ink-2);
    white-space: nowrap;
  }

  .fb-opt:has(input:checked) .fb-n { color: inherit; }

  /* One person / Two people: the same switch as in Settings. */
  .fb-party {
    display: grid;
    grid-template-columns: 1fr 1fr;
    margin: 4px 4px 4px;
    border: 1px solid var(--line);
    border-radius: 999px;
    overflow: hidden;
  }

  .fb-party button {
    min-height: var(--tap);
    border: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
  }

  .fb-party button[aria-pressed='true'] {
    background: var(--ink);
    color: var(--paper);
  }

  .fb-party button:focus-visible { outline-offset: -4px; }

  .fb-done {
    width: 100%;
    min-height: var(--tap-lg);
    border: 1px solid var(--ink);
    border-radius: 999px;
    background: var(--ink);
    color: var(--paper);
    font: inherit;
    font-size: 15px;
    font-weight: 600;
    cursor: pointer;
  }

  @media (max-width: 700px) {
    .fb { gap: 6px; }
    .fb-toggle { padding: 0 12px; font-size: 13.5px; gap: 7px; }
    .fb :global(.dd-btn.lg) { padding: 0 12px; font-size: 13.5px; gap: 7px; }
    .fb-more { width: 100%; }
    .fb-more :global(.dd-btn.lg) { padding: 0 2px; }
  }

  @media (max-width: 360px) {
    .fb-toggle,
    .fb :global(.dd-btn.lg) { padding: 0 10px; font-size: 13px; gap: 5px; }
  }
</style>
