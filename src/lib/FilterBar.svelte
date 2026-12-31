<script>
  // The filter row for Cities and My year: the main filters as menus, then
  // "More filters" with the rest under the registry's GROUPS. Every choice
  // shows how many cities it would leave. It emits nothing: it changes the
  // values object it is given through the registry (setFilter / clearFilter).
  //
  // Props (a contract; restyle freely, keep these):
  //   view    'cities' | 'year'   which filters are offered (registry `views`)
  //   values  filterState (Cities) or yearFilters (My year)
  //   ctx     filterCtx(month); built from `month` when left out
  //   cities  the list the counts are computed over
  //   month   the month in view (0-11), used when ctx is left out
  import Dropdown from './Dropdown.svelte';
  import { prefs, saveSettings } from './data.svelte.js';
  import {
    GROUPS,
    PLACES,
    filtersFor,
    filterCtx,
    countFor,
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

  const count = (f, v) => countFor(f.id, v, cities, c, values);
  const isOn = (f, v) => (f.same ? values[f.id] != null && f.same(values[f.id], v) : values[f.id] === v);
  const buttonLabel = (f) => (f.isActive(values[f.id]) ? chipText(f, c, values) : (f.short ?? f.label));

  function setParty(p) {
    if (prefs.party === p) return;
    prefs.party = p;
    saveSettings();
    normalizeFilters(filterCtx(c.month), values);
  }
</script>

{#snippet selectOptions(f)}
  <fieldset class="fb-set">
    <legend class="fb-legend">{f.legend ? f.legend(c) : f.label}</legend>
    <label class="fb-opt">
      <input type="radio" name="{uid}-{f.id}" checked={values[f.id] == null} onchange={() => clearFilter(f.id, values)} />
      <span>Any</span>
      <span class="fb-n num">{count(f, null)}</span>
    </label>
    {#each f.options(c) as o (o.v)}
      {@const n = count(f, o.v)}
      <label class="fb-opt" class:none={n === 0}>
        <input type="radio" name="{uid}-{f.id}" checked={isOn(f, o.v)} onchange={() => setFilter(f.id, o.v, values)} />
        <span>{o.label}</span>
        <span class="fb-n num">{n}</span>
      </label>
    {/each}
  </fieldset>
{/snippet}

{#snippet toggleOption(f)}
  <label class="fb-opt">
    <input type="checkbox" checked={values[f.id] === true} onchange={(e) => setFilter(f.id, e.currentTarget.checked, values)} />
    <span>{#if f.glyph}<span aria-hidden="true">{f.glyph} </span>{/if}{f.label}</span>
    <span class="fb-n num">{count(f, true)}</span>
  </label>
{/snippet}

{#snippet placeOptions(f)}
  {@const here = currentPlace(values)}
  <fieldset class="fb-set">
    <legend class="fb-legend">Where</legend>
    {#if !here}
      <p class="fb-note">Now: {placeLabel(values)}</p>
    {/if}
    {#each PLACES as p (p.id)}
      <label class="fb-opt" class:sub={p.sub}>
        <input type="radio" name="{uid}-place" checked={here?.id === p.id} onchange={() => setPlace(p.id, values)} />
        <span>{p.label}</span>
        <span class="fb-n num">{count(f, placeRegions(p.id))}</span>
      </label>
    {/each}
  </fieldset>
{/snippet}

<div class="fb" role="group" aria-label="Filters">
  {#each primary as f (f.id)}
    {#if f.kind === 'toggle'}
      <button
        type="button"
        class="fb-toggle"
        class:on={values[f.id] === true}
        aria-pressed={values[f.id] === true}
        onclick={() => setFilter(f.id, values[f.id] !== true, values)}
      >
        {#if f.glyph}<span aria-hidden="true">{f.glyph}</span>{/if}
        {f.label}
      </button>
    {:else}
      <Dropdown
        id="{uid}-{f.id}"
        label={f.kind === 'multi' ? placeLabel(values) : buttonLabel(f)}
        panelLabel={f.label}
        active={f.isActive(values[f.id])}
        width={f.kind === 'multi' ? 300 : 240}
        onclear={() => clearFilter(f.id, values)}
        clearLabel="Clear {(f.short ?? f.label).toLowerCase()}"
        fitHeight
      >
        {#if f.id === 'maxBudget'}
          <div class="fb-party" role="group" aria-label="Who is traveling">
            <button type="button" aria-pressed={prefs.party !== 'couple'} onclick={() => setParty('solo')}>One person</button>
            <button type="button" aria-pressed={prefs.party === 'couple'} onclick={() => setParty('couple')}>Two people</button>
          </div>
        {/if}
        {#if f.kind === 'multi'}
          {@render placeOptions(f)}
        {:else}
          {@render selectOptions(f)}
        {/if}
      </Dropdown>
    {/if}
  {/each}

  {#if sections.length}
    <Dropdown id="{uid}-more" label="More filters" panelLabel="More filters" active={moreSet > 0} badge={moreSet} width={340} fitHeight>
      <p class="fb-note">Numbers show how many cities each choice leaves. Filters only hide cities.</p>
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
    </Dropdown>
  {/if}
</div>

<style>
  .fb {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }

  .fb-toggle {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 30px;
    padding: 0 12px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    color: var(--ink);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }

  .fb-toggle.on {
    border-color: var(--terra);
    background: var(--terra-soft);
    color: var(--terra-deep);
  }

  .fb-set {
    margin: 0 0 10px;
    padding: 0;
    border: none;
    min-width: 0;
  }

  .fb-legend,
  .fb-head {
    margin: 0 0 6px;
    padding: 0;
    font-size: 12px;
    font-weight: 600;
    color: var(--ink-2);
  }

  .fb-group + .fb-group {
    margin-top: 6px;
    padding-top: 8px;
    border-top: 1px solid var(--line-soft);
  }

  .fb-opt {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 2px;
    font-size: 13px;
    color: var(--ink);
    cursor: pointer;
  }

  .fb-opt.sub {
    padding-left: 18px;
  }

  .fb-opt.none {
    color: var(--ink-3);
  }

  .fb-opt > span:not(.fb-n) {
    flex: 1;
  }

  .fb-n {
    font-size: 12px;
    color: var(--ink-3);
  }

  .fb-note {
    margin: 0 0 8px;
    font-size: 12px;
    color: var(--ink-3);
  }

  .fb-party {
    display: flex;
    gap: 6px;
    margin-bottom: 10px;
  }

  .fb-party button {
    flex: 1;
    padding: 5px 8px;
    border: 1px solid var(--line);
    border-radius: 6px;
    background: var(--card);
    color: var(--ink);
    font: inherit;
    font-size: 12px;
    cursor: pointer;
  }

  .fb-party button[aria-pressed='true'] {
    border-color: var(--terra);
    background: var(--terra-soft);
    color: var(--terra-deep);
  }
</style>
