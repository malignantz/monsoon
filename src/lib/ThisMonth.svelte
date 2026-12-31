<script>
  import CityCard from './CityCard.svelte';
  import CityTable from './CityTable.svelte';
  import MonthStrip from './MonthStrip.svelte';
  import Legend from './Legend.svelte';
  import CostWeight from './CostWeight.svelte';
  import RefineSheet from './RefineSheet.svelte';
  import Dropdown from './Dropdown.svelte';
  import FilterControl from './FilterControl.svelte';
  import { screen } from './mobile.svelte.js';
  import { cities, stripCells, qolFor, valueFor, cityCost, routeStats, monthOccupancy, prefs, PRESETS, normalizePresetKey, MONTHS, MONTH_LETTERS, favorites } from './data.svelte.js';
  import { untrack, tick } from 'svelte';
  import { FILTER_BY_ID, filterState, filterCtx, chipText, activeFilters, legacyFiltersIn, applyFilters, normalizeFilters, clearFilter, clearAllFilters, setFilter } from './filters.svelte.js';
  import { route } from './route.svelte.js';
  import { MAX_COMPARE } from './compare.js';
  import { valueWins } from './valueWin.js';

  let {
    month = $bindable(0),
    preset = $bindable('balanced'),
    mode = $bindable('quality'),
    currentMonth,
    costWeight,
    density = $bindable('cards'),
    keyHidden = $bindable(false),
    // The list as the user currently sees it (filtered + sorted), so the city
    // sheet's ←/→ steps through the same order.
    visibleKeys = $bindable([]),
    heroKey = null,
    openKey = null,
    onopen,
    oncostweight,
    onsettings,
    onresume,
    // Compare: picking mode on/off, the current picks, and the two actions.
    comparing = false,
    compareKeys = [],
    oncompare,
    oncomparemode,
    onaddtoyear = null
  } = $props();

  // Filters live in the registry (filters.svelte.js): one state object, read by
  // the filter pass, both control surfaces, the chips, the counts and the URL.
  // ctx is what their options and tests depend on.
  const ctx = $derived(filterCtx(month, preset));
  // Budget and temperature steps follow party, currency and units; re-snap so a
  // Settings change never leaves a cap that no option represents.
  $effect(() => {
    const c = ctx;
    untrack(() => normalizeFilters(c));
  });
  let query = $state('');
  let showAll = $state(false);
  let tableOrder = $state([]);

  // Once the hero scrolls away, a compact bar re-exposes month + rank — exactly
  // what the old sticky toolbar carried, nothing more.
  let stuck = $state(false);
  let sentinel = $state();

  // The hero's top-three list needs room; below this the one-line answer stays.
  let wide = $state(false);
  $effect(() => {
    const mq = window.matchMedia('(min-width: 960px)');
    wide = mq.matches;
    const on = (e) => (wide = e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });

  $effect(() => {
    if (!sentinel) return;
    // Only "stuck" once the sentinel has left through the TOP of the viewport.
    // A sentinel still below the fold (short phones, or on first paint) is also
    // "not intersecting" — without the top check the bar used to appear on top
    // of the static controls it duplicates.
    const io = new IntersectionObserver(([e]) => (stuck = !e.isIntersecting && e.boundingClientRect.top < 0), {
      rootMargin: '-4px 0px 0px 0px'
    });
    io.observe(sentinel);
    return () => io.disconnect();
  });

  const CAP = 48;
  const BANDS = [
    { k: 'great', label: 'great', range: '85+' },
    { k: 'good', label: 'good', range: '75+' },
    { k: 'ok', label: 'ok', range: '65+' },
    { k: 'bad', label: 'avoid', range: '' }
  ];

  const compareFull = $derived(compareKeys.length >= MAX_COMPARE);
  const monthLong = $derived(new Date(2026, month, 1).toLocaleString('en-US', { month: 'long' }));

  const active = $derived(activeFilters());
  const filtersActive = $derived(active.length > 0);
  // Desktop row: three filters get their own button, the rest sit in "More".
  const ROW = ['regions', 'maxBudget', 'minScore'].map((id) => FILTER_BY_ID[id]);
  const MORE_GROUPS = [
    { label: 'Weather', items: legacyFiltersIn('weather') },
    { label: 'Air and safety', items: legacyFiltersIn('airsafety') },
    { label: 'Stay', items: legacyFiltersIn('stay') }
  ];
  // Row C chips: only filters hidden inside "More" (the row buttons show their own value).
  const moreActive = $derived(active.filter((f) => ['weather', 'airsafety', 'stay'].includes(f.group)));
  const moreCount = $derived(moreActive.length);
  // "Budget: ≤ $2,000" once set, the plain name otherwise.
  const rowLabel = (f) => {
    const name = f.short ?? f.label;
    return f.isActive(filterState[f.id]) ? `${name}: ${f.chipLabel(filterState[f.id], ctx)}` : name;
  };

  // ── Phones: one control row + the Refine sheet ──
  let refineOpen = $state(false);
  let searchOpen = $state(false);
  let findWrap = $state();
  // What the Refine button counts: each active filter once (regions as one).
  // View and Compare are not filters and never count.
  const refineCount = $derived(active.length);
  // The table has no sort toggle, so there the row is [search][Refine].
  const findShown = $derived(searchOpen || query !== '' || density === 'table');
  async function openSearch() {
    searchOpen = true;
    await tick();
    findWrap?.querySelector('input')?.focus();
  }
  // A narrowing filter, a search or a non-default lens earns the status line.
  const statusShown = $derived(filtersActive || terms.length > 0 || lensLabel !== '');

  const resetFilters = clearAllFilters;

  // ── Find a city ──
  // Diacritics-insensitive: NFD strips combining accents (Málaga → malaga), and
  // the handful of letters NFD can't split (ł, ø, ß…) are folded by hand so
  // "wroclaw" finds Wrocław and "gdansk" finds Gdańsk.
  const FOLD = { ł: 'l', ø: 'o', đ: 'd', ð: 'd', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i', þ: 'th' };
  const fold = (s) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[łøđðßæœıþ]/g, (ch) => FOLD[ch]);

  const haystack = new Map(cities.map((c) => [c.key, fold(`${c.name} ${c.country}`)]));
  const terms = $derived(fold(query).trim().split(/\s+/).filter(Boolean));
  const matchesQuery = (c) => terms.every((t) => haystack.get(c.key).includes(t));

  function clearQuery(e) {
    query = '';
    e?.currentTarget?.closest('.find')?.querySelector('input')?.focus();
  }

  // One filter pass, shared by both densities. Cards re-rank it by the toolbar's
  // Highest Score/Best Value mode; the table column-sorts it itself.
  const filtered = $derived(applyFilters(terms.length ? cities.filter(matchesQuery) : cities, ctx));
  const countLine = $derived(
    filtered.length === cities.length ? `${cities.length} cities` : `${filtered.length} of ${cities.length} cities`
  );
  // "Budget ≤ $1,500, Good air only" — the empty state names what is set.
  const activeNames = $derived(active.map((f) => chipText(f, ctx)).join(', '));

  // How many cities the search alone matches — tells the empty state whether
  // the query or the filters are what's excluding everything.
  const queryHits = $derived(terms.length ? cities.filter(matchesQuery).length : 0);

  function rank(list, by) {
    return list
      .map((c) => ({
        c,
        s: by === 'value' ? valueFor(c, month, preset, costWeight) : qolFor(c, month, preset),
        cost: cityCost(c.months[month])
      }))
      .sort((a, b) => {
        const diff = b.s - a.s;
        // Best Value tiebreaker (within 1pt): no budget cap here, so cheaper first.
        if (by === 'value' && Math.abs(diff) < 1.0) return a.cost - b.cost;
        return diff;
      });
  }

  // Plain-words Best Value wins ("38% cheaper than …"), only while the cards are
  // sorted by Best Value.
  const wins = $derived(mode === 'value' && density === 'cards' ? valueWins(filtered, month, preset) : null);

  // "+ Year" shows only when a route already exists and still has an open month
  // (a full year would just answer with a "year is full" toast), and never in
  // compare mode, where cards and rows already carry a checkbox.
  const canAdd = $derived(route.stays.length > 0 && monthOccupancy(route.stays).some((x) => x === null));
  const addToYear = $derived(canAdd && !comparing ? onaddtoyear : null);

  const rankedScored = $derived(rank(filtered, mode));
  const ranked = $derived(rankedScored.map((x) => x.c));

  $effect(() => {
    visibleKeys = density === 'table' ? tableOrder : ranked.map((c) => c.key);
  });

  // ── The #1 answer ──
  // One plain finding under the dek: the top of the list exactly as ranked (the
  // table hides the sort toggle, so it answers by Score there).
  // On desktop the same ranking shows its top three beside the month.
  const answer = $derived.by(() => {
    const by = density === 'table' ? 'quality' : mode;
    const picks = (by === mode ? rankedScored : rank(filtered, by)).slice(0, 3);
    if (!picks.length) return null;
    const narrowed = filtersActive || terms.length > 0;
    const lead = by === 'value' ? 'Best Value' : 'Top';
    const [top] = picks;
    return {
      city: top.c,
      score: Math.round(top.s),
      label: `${lead}${narrowed ? ' match' : ''} for ${monthLong}`,
      picks: picks.map((x) => ({ city: x.c, score: Math.round(x.s), cells: stripCells(x.c, preset) }))
    };
  });
  const showTops = $derived(wide && !screen.mobile);

  // ── Active scoring lens ──
  // Only surfaced when it isn't the default, so the browse page stays quiet for
  // most people but never silently ranks by a lens someone forgot they set.
  const lensKey = $derived(normalizePresetKey(preset));
  const lensName = $derived(`${PRESETS[lensKey].label}${prefs.womensSafety ? ' · women’s safety' : ''}`);
  const lensLabel = $derived(
    lensKey === 'balanced' && !prefs.womensSafety
      ? ''
      : `${PRESETS[lensKey].label}${prefs.womensSafety ? ' · women’s safety' : ''}`
  );

  // ── Returning-user resume line ──
  const yourYear = $derived.by(() => {
    if (!route.stays.length) return null;
    const st = routeStats(route.stays, preset);
    return { stays: route.stays.length, avg: Math.round(st.avgQol) };
  });
</script>

<!-- Month labels hold the width of the widest month, so the picker beside the
     headline and the pills after the selected one never shift when the month
     changes. Every month name sits in one grid cell; only the current one shows. -->
{#snippet fixedWidth(label, dot = false)}
  <span class="fixw">
    {#each MONTHS as m}
      <span class="fixw-ghost" aria-hidden="true">{m}{#if dot}<span class="dot">.</span>{/if}</span>
    {/each}
    <span class="fixw-label">{label}{#if dot}<span class="dot">.</span>{/if}</span>
  </span>
{/snippet}

<!-- One applied filter: its value in words, and a real Remove button. -->
{#snippet chip(f)}
  {@const t = chipText(f, ctx)}
  <button type="button" class="fchip" aria-label="Remove {t}" onclick={() => clearFilter(f.id)}>
    <span>{t}</span>
    <svg class="fchip-x" viewBox="0 0 10 10" width="9" height="9" aria-hidden="true">
      <path d="M2 2 8 8M8 2 2 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
    </svg>
  </button>
{/snippet}

<section>
  <div class="stickbar" class:show={stuck} aria-hidden={!stuck}>
    <div class="stickbar-inner">
      <span class="stick-now">{@render fixedWidth(MONTHS[month])}</span>
      <div class="monthsel compact" role="group" aria-label="Choose month">
        {#each MONTH_LETTERS as l, i}
          <button
            type="button"
            class="mbtn"
            class:on={i === month}
            class:now={i === currentMonth}
            title={MONTHS[i]}
            aria-label={MONTHS[i]}
            aria-pressed={i === month}
            tabindex={stuck ? 0 : -1}
            onclick={() => (month = i)}
          >
            {#if i === month}{@render fixedWidth(MONTHS[i])}{:else}{l}{/if}
          </button>
        {/each}
      </div>
      {#if density !== 'table'}
        <div class="seg" role="group" aria-label="Sort by">
          <button type="button" class:on={mode === 'quality'} aria-pressed={mode === 'quality'} tabindex={stuck ? 0 : -1} onclick={() => (mode = 'quality')}>Highest Score</button>
          <button type="button" class:on={mode === 'value'} aria-pressed={mode === 'value'} tabindex={stuck ? 0 : -1} onclick={() => (mode = 'value')}>Best Value</button>
        </div>
      {/if}
      {#if screen.mobile}
        <button type="button" class="stick-refine" class:on={refineCount > 0} aria-label="Refine{refineCount ? `, ${refineCount} active` : ''}" aria-haspopup="dialog" tabindex={stuck ? 0 : -1} onclick={() => (refineOpen = true)}>
          <svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
            <line x1="2" y1="4.5" x2="14" y2="4.5" /><line x1="2" y1="11.5" x2="14" y2="11.5" /><circle cx="10" cy="4.5" r="1.8" fill="var(--paper)" /><circle cx="6" cy="11.5" r="1.8" fill="var(--paper)" />
          </svg>
        </button>
      {/if}
    </div>
  </div>

  {#if yourYear}
    <button type="button" class="resume" onclick={onresume}>
      <span class="resume-k">Your year:</span>
      <span class="num">{yourYear.stays} {yourYear.stays === 1 ? 'stay' : 'stays'}</span>
      <span class="resume-sep" aria-hidden="true">·</span>
      <span>avg score <span class="num">{yourYear.avg}</span></span>
      <span class="resume-sep" aria-hidden="true">·</span>
      <span class="resume-go">Resume <span aria-hidden="true">→</span></span>
    </button>
  {/if}

  <header class="view-head">
    <p class="kicker">Where should I be in</p>
    <div class="title-row">
      <h1>{@render fixedWidth(MONTHS[month], true)}</h1>
      <div class="monthsel" role="group" aria-label="Choose month">
        {#each MONTH_LETTERS as l, i}
          <button
            type="button"
            class="mbtn"
            class:on={i === month}
            class:now={i === currentMonth}
            title="{MONTHS[i]}{i === currentMonth ? ' (current month)' : ''}"
            aria-label={MONTHS[i]}
            aria-pressed={i === month}
            onclick={() => (month = i)}
          >
            {#if i === month}{@render fixedWidth(MONTHS[i])}{:else}{l}{/if}
          </button>
        {/each}
      </div>
    </div>
    <p class="dek">For slow travelers and nomads: {cities.length} cities scored month by month on weather, air, safety and season.</p>
    {#if answer && showTops}
      <div class="tops">
        <p class="tops-k" id="tops-k">{answer.label}</p>
        <ol aria-labelledby="tops-k">
          {#each answer.picks as p (p.city.key)}
            <li>
              <button type="button" class="top-row" onclick={() => onopen(p.city.key)}>
                <span class="top-name"><span class="top-city">{p.city.name}</span> <span class="top-country">{p.city.country}</span></span>
                <span class="top-strip"><MonthStrip cells={p.cells} selected={month} /></span>
                <span class="num top-score">{p.score}</span>
              </button>
            </li>
          {/each}
        </ol>
      </div>
    {:else if answer}
      <p class="answer">
        <button type="button" class="answer-btn" onclick={() => onopen(answer.city.key)}>
          <span class="answer-k">{answer.label}:</span>
          <span class="answer-city">{answer.city.name}, {answer.city.country}</span>
          <span class="answer-score">— <span class="num">{answer.score}</span>.</span>
        </button>
      </p>
    {/if}
  </header>

  <div class="controls">
    {#if screen.mobile}
      <div class="mbar">
        {#if findShown}
          <div class="find" role="search" bind:this={findWrap}>
            <svg class="find-icon" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
              <circle cx="7" cy="7" r="4.5" /><line x1="10.4" y1="10.4" x2="14" y2="14" />
            </svg>
            <input
              type="search"
              placeholder="Find a city"
              aria-label="Find a city or country"
              autocomplete="off"
              spellcheck="false"
              bind:value={query}
              onkeydown={(e) => {
                if (e.key === 'Escape') {
                  e.stopPropagation();
                  if (query) query = '';
                  else searchOpen = false;
                }
              }}
            />
            {#if query}
              <button type="button" class="find-clear" aria-label="Clear search" onclick={clearQuery}>×</button>
            {/if}
          </div>
          {#if density !== 'table'}
            <button type="button" class="mbar-done" onclick={() => { if (!query) searchOpen = false; else document.activeElement?.blur?.(); }}>Done</button>
          {/if}
        {:else}
          <div class="seg mseg" role="group" aria-label="Sort by">
            <button type="button" class:on={mode === 'quality'} aria-pressed={mode === 'quality'} onclick={() => (mode = 'quality')}>
              <span class="lbl-long">Highest Score</span><span class="lbl-short" aria-hidden="true">Score</span>
            </button>
            <button type="button" class:on={mode === 'value'} aria-pressed={mode === 'value'} onclick={() => (mode = 'value')}>Best Value</button>
          </div>
          <button type="button" class="mbar-icon" aria-label="Find a city" onclick={openSearch}>
            <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
              <circle cx="7" cy="7" r="4.5" /><line x1="10.4" y1="10.4" x2="14" y2="14" />
            </svg>
          </button>
        {/if}
        <button type="button" class="mbar-refine" class:on={refineCount > 0} aria-haspopup="dialog" aria-expanded={refineOpen} onclick={() => (refineOpen = true)}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
              <line x1="2" y1="4.5" x2="14" y2="4.5" /><line x1="2" y1="11.5" x2="14" y2="11.5" /><circle cx="10" cy="4.5" r="1.8" fill="var(--card)" /><circle cx="6" cy="11.5" r="1.8" fill="var(--card)" />
            </svg>
            Refine{refineCount ? ` · ${refineCount}` : ''}
          </button>
      </div>
      {#if filtersActive}
        <div class="mchips" role="group" aria-label="Applied filters">
          {#each active as f (f.id)}
            {@render chip(f)}
          {/each}
        </div>
      {/if}
      <p class="sr-only" aria-live="polite">{countLine}</p>
      {#if statusShown}
        <p class="mstatus">
          <span class="num">{countLine}</span>
          {#if lensLabel}
            <span class="dotsep" aria-hidden="true">·</span>
            <button type="button" class="mstatus-lens" onclick={onsettings}>Ranked for: <strong>{lensLabel}</strong></button>
          {/if}
          {#if filtersActive || terms.length}
            <span class="dotsep" aria-hidden="true">·</span>
            <button type="button" class="mstatus-clear" onclick={() => { resetFilters(); query = ''; searchOpen = false; }}>Clear all</button>
          {/if}
        </p>
      {/if}
    {:else}
    <div class="toolbar">
      <div class="tb-l">
        {#if density !== 'table'}
          <div class="seg" role="group" aria-label="Sort by">
            <button type="button" class:on={mode === 'quality'} aria-pressed={mode === 'quality'} onclick={() => (mode = 'quality')}>Highest Score</button>
            <button type="button" class:on={mode === 'value'} aria-pressed={mode === 'value'} onclick={() => (mode = 'value')}>Best Value</button>
          </div>
        {/if}
        <!-- The scoring lens, the same setting Settings → Optimize for edits. -->
        <Dropdown id="lens" label="Scored for: {lensName}" panelLabel="Scored for" width={300}>
          {#snippet button()}<span class="lens-k">Scored for:</span> <strong class="lens-v">{lensName}</strong>{/snippet}
          <fieldset class="lensset">
            <legend class="sr-only">Scored for</legend>
            {#each Object.entries(PRESETS) as [k, p] (k)}
              <label class="lensopt">
                <input type="radio" name="lens" checked={lensKey === k} onchange={() => (preset = k)} />
                <span><strong>{p.label}</strong><em>{p.blurb}</em></span>
              </label>
            {/each}
          </fieldset>
          <button type="button" class="lens-more" onclick={onsettings}>Women’s safety and more in Settings</button>
        </Dropdown>
        <p class="result-count num" aria-live="polite">{countLine}</p>
        {#if density === 'cards' && keyHidden}
          <button type="button" class="keylink" onclick={() => (keyHidden = false)}>What do the colours mean?</button>
        {/if}
      </div>
      <div class="tb-r">
        <div class="seg density" role="group" aria-label="View as">
          <button type="button" class:on={density === 'cards'} aria-pressed={density === 'cards'} onclick={() => (density = 'cards')}>
            <svg class="vicon" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
              <rect x="2" y="2" width="5" height="5" rx="1" /><rect x="9" y="2" width="5" height="5" rx="1" /><rect x="2" y="9" width="5" height="5" rx="1" /><rect x="9" y="9" width="5" height="5" rx="1" />
            </svg>
            <span class="seglbl">Cards</span>
          </button>
          <button type="button" class:on={density === 'table'} aria-pressed={density === 'table'} onclick={() => (density = 'table')}>
            <svg class="vicon" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
              <line x1="2.5" y1="4" x2="13.5" y2="4" /><line x1="2.5" y1="8" x2="13.5" y2="8" /><line x1="2.5" y1="12" x2="13.5" y2="12" />
            </svg>
            <span class="seglbl">Table</span>
          </button>
        </div>
        <!-- Compare is a mode, not a per-card fixture: switched on, each card
             (or table row) gains a labelled checkbox and the tray appears. Off,
             browse carries no extra chrome at all, on touch or desktop. -->
        <button
          type="button"
          class="cmpmode"
          class:on={comparing}
          aria-pressed={comparing}
          title={comparing ? 'Stop comparing (clears your picks)' : 'Pick two or three cities to compare side by side'}
          onclick={oncomparemode}
        >
          <svg class="vicon" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true">
            <rect x="2" y="2.5" width="5" height="11" rx="1" /><rect x="9" y="2.5" width="5" height="11" rx="1" />
          </svg>
          Compare
        </button>
      </div>
    </div>

    {#if density === 'cards' && mode === 'value'}
      <!-- Best Value only: the dial that sets how much cost counts in it. -->
      <div class="costrow">
        <CostWeight value={costWeight} onchange={oncostweight} context="this_month" />
      </div>
    {/if}

    <div class="filterbar">
      <div class="find" role="search">
        <svg class="find-icon" viewBox="0 0 16 16" width="13" height="13" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true">
          <circle cx="7" cy="7" r="4.5" /><line x1="10.4" y1="10.4" x2="14" y2="14" />
        </svg>
        <input
          type="search"
          placeholder="Find a city"
          aria-label="Find a city or country"
          autocomplete="off"
          spellcheck="false"
          bind:value={query}
          onkeydown={(e) => {
            if (e.key === 'Escape' && query) {
              e.stopPropagation();
              query = '';
            }
          }}
        />
        {#if query}
          <button type="button" class="find-clear" aria-label="Clear search" onclick={clearQuery}>×</button>
        {/if}
      </div>

      <div class="filters">
        {#each ROW as f (f.id)}
          <Dropdown
            id="f-{f.id}"
            label={rowLabel(f)}
            panelLabel={f.label}
            active={f.isActive(filterState[f.id])}
            width={f.kind === 'multi' ? 300 : 220}
            onclear={() => clearFilter(f.id)}
            clearLabel="Clear {(f.short ?? f.label).toLowerCase()}"
          >
            <div class="pop-head">
              <span class="pop-title">{f.legend ? f.legend(ctx) : f.label}</span>
              {#if f.isActive(filterState[f.id])}
                <button type="button" class="pop-clear" onclick={() => clearFilter(f.id)}>Clear</button>
              {/if}
            </div>
            <FilterControl filter={f} {ctx} variant="list" showLegend={false} />
          </Dropdown>
        {/each}
        <Dropdown id="f-more" label="More filters" panelLabel="More filters" active={moreCount > 0} badge={moreCount} width={440} fitHeight>
          {#each MORE_GROUPS as g (g.label)}
            <section class="more-group">
              <h3 class="pop-title">{g.label}</h3>
              <div class="more-items">
                {#each g.items as f (f.id)}
                  <FilterControl filter={f} {ctx} variant="pills" />
                {/each}
              </div>
            </section>
          {/each}
        </Dropdown>
        <button
          type="button"
          class="chip fav"
          class:on={filterState.favOnly}
          aria-pressed={filterState.favOnly}
          title="Show only saved cities"
          onclick={() => setFilter('favOnly', !filterState.favOnly)}
        >
          <span aria-hidden="true">{filterState.favOnly ? '♥' : '♡'}</span> Favorites{#if favorites.size}<span class="num fav-n"> · {favorites.size}</span>{/if}
        </button>
        {#if filtersActive && !moreCount}
          <button type="button" class="clearall" onclick={resetFilters}>Clear all</button>
        {/if}
      </div>
    </div>

    {#if moreCount}
      <div class="applied" role="group" aria-label="Applied filters">
        {#each moreActive as f (f.id)}
          {@render chip(f)}
        {/each}
        <button type="button" class="clearall" onclick={resetFilters}>Clear all</button>
      </div>
    {/if}
    {/if}
  </div>

  <div class="stick-sentinel" bind:this={sentinel} aria-hidden="true"></div>

  {#if density === 'cards' && !keyHidden}
    <!-- The whole key on one compact line: what a strip is, the four bands (with
         their height cue), the icons. Dismissed once, it stays dismissed. -->
    <div class="keyline" class:mkey={screen.mobile}>
      <span class="key-intro">Each strip is a city’s year:</span>
      {#if screen.mobile}
        <span class="mkey-bands">
          {#each BANDS as b}
            <span class="mk"><span class="msw msw-{b.k}" aria-hidden="true"></span>{b.label}{#if b.range}<span class="num rng">&nbsp;{b.range}</span>{/if}</span>
          {/each}
        </span>
      {:else}
        <Legend bands />
      {/if}
      <button type="button" class="key-x" aria-label="Hide the colour key" title="Hide" onclick={() => (keyHidden = true)}>×</button>
    </div>
  {/if}

  {#if refineOpen && screen.mobile}
    <RefineSheet
      {ctx}
      count={filtered.length}
      total={cities.length}
      favCount={favorites.size}
      bind:density
      bind:keyHidden
      {mode}
      {costWeight}
      {oncostweight}
      {comparing}
      {oncomparemode}
      anyActive={filtersActive || terms.length > 0}
      onclear={() => { resetFilters(); query = ''; }}
      onclose={() => (refineOpen = false)}
    />
  {/if}

  {#if filtered.length === 0}
    <div class="emptystate">
      {#if terms.length && queryHits === 0}
        <p>No city or country matches “{query.trim()}”.</p>
        <button type="button" class="chip clearchip" onclick={clearQuery}>Clear search</button>
      {:else if terms.length && filtersActive}
        <p>“{query.trim()}” matches {queryHits} {queryHits === 1 ? 'city' : 'cities'}, but none pass your filters: {activeNames}.</p>
        <button type="button" class="chip clearchip" onclick={resetFilters}>Clear all filters</button>
      {:else if filterState.favOnly && favorites.size === 0 && active.length === 1}
        <p>No saved cities yet. Tap the heart on any city to save it here.</p>
        <button type="button" class="chip clearchip" onclick={() => clearFilter('favOnly')}><span aria-hidden="true">←</span> Back to all cities</button>
      {:else}
        <p>No cities match all of: {activeNames}.</p>
        <button type="button" class="chip clearchip" onclick={resetFilters}>Clear all filters</button>
      {/if}
    </div>
  {:else if density === 'table'}
    <CityTable
      cities={filtered}
      {month}
      {preset}
      {costWeight}
      {oncostweight}
      {onopen}
      bind:order={tableOrder}
      compare={comparing ? { keys: compareKeys, full: compareFull } : null}
      {oncompare}
      onaddtoyear={addToYear}
    />
  {:else}
    <div class="grid">
      {#each ranked.slice(0, showAll ? ranked.length : CAP) as city (city.key)}
        <CityCard
          {city}
          {month}
          {preset}
          {mode}
          {costWeight}
          {heroKey}
          {openKey}
          {onopen}
          compare={comparing ? { on: compareKeys.includes(city.key), full: compareFull } : null}
          {oncompare}
          onaddtoyear={addToYear}
          finding={wins?.get(city.key) ?? null}
        />
      {/each}
    </div>

    <div class="gridfoot">
      <span class="count num">
        Showing {showAll ? ranked.length : Math.min(CAP, ranked.length)} of {ranked.length} for {MONTHS[month]}
      </span>
      {#if ranked.length > CAP}
        <button type="button" class="chip" onclick={() => (showAll = !showAll)}>
          {showAll ? `Show top ${CAP}` : `Show all ${ranked.length}`}
        </button>
      {/if}
    </div>
  {/if}
</section>

<style>
  .dek {
    margin: 8px 0 0;
    max-width: 110ch;
    font-family: var(--display);
    font-style: italic;
    font-size: 14px;
    color: var(--ink-2);
    line-height: 1.35;
  }

  /* Hero is a vertical lockup; override the shared row layout from app.css. */
  .view-head {
    display: block;
    margin: 26px 0 18px;
  }

  /* The #1 answer: one plain finding, set in the body face so it reads as the
     page answering its own question rather than as another control. */
  .answer {
    margin: 10px 0 0;
    font-size: 13.5px;
    line-height: 1.4;
  }

  .answer-btn {
    display: inline;
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: var(--ink-2);
    text-align: left;
  }

  .answer-city {
    font-weight: 600;
    color: var(--ink);
    text-decoration: underline;
    text-decoration-color: var(--line);
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
    transition: text-decoration-color 0.15s ease, color 0.15s ease;
  }

  .answer-btn:hover .answer-city {
    color: var(--terra-deep);
    text-decoration-color: var(--terra);
  }

  .answer-score .num {
    font-weight: 600;
    color: var(--ink);
  }

  /* Desktop hero: the month and its answer on the left, the top three for it on
     the right as a quiet ruled list (no cards, no shadow). */
  @media (min-width: 960px) {
    .view-head:has(.tops) {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(340px, 430px);
      grid-template-rows: 1fr auto auto;
      column-gap: 56px;
      align-items: end;
    }

    .view-head:has(.tops) > :not(.tops) { grid-column: 1; }
    .view-head:has(.tops) .kicker { margin: 0; }
    .view-head:has(.tops) .tops { grid-column: 2; grid-row: 1 / span 3; align-self: end; }
  }

  .tops-k {
    margin: 0 0 6px;
    font-size: 12.5px;
    color: var(--ink-3);
  }

  .tops ol {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .top-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 118px 28px;
    align-items: center;
    gap: 14px;
    width: 100%;
    padding: 6px 0;
    border: none;
    border-top: 1px solid var(--line);
    background: none;
    font: inherit;
    color: inherit;
    text-align: left;
  }

  .tops li:last-child .top-row { border-bottom: 1px solid var(--line); }

  .top-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  .top-city {
    font-family: var(--display);
    font-size: 17px;
    font-weight: 580;
    transition: color 0.15s ease;
  }

  .top-country { margin-left: 2px; font-size: 12.5px; color: var(--ink-2); }
  .top-row:hover .top-city { color: var(--terra-deep); }

  .top-score {
    font-size: 15px;
    font-weight: 600;
    text-align: right;
  }

  /* Returning-user resume line: a quiet slip above the hero, not a banner. */
  .resume {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 7px;
    margin: 18px 0 -8px;
    padding: 6px 14px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font-size: 12.5px;
    color: var(--ink-2);
    text-align: left;
    transition: border-color 0.15s ease;
  }

  .resume:hover { border-color: var(--ink-3); }

  .resume-k { color: var(--ink-3); }
  .resume-sep { color: var(--ink-3); }

  .resume-go {
    font-weight: 600;
    color: var(--terra-deep);
  }

  .resume:hover .resume-go { color: var(--terra); }

  @media (max-width: 700px) {
    .view-head { margin: 18px 0 16px; }
    .view-head .kicker { margin: 0; }
    .resume {
      min-height: var(--tap);
      margin: 14px 0 -4px;
    }
  }

  .title-row {
    display: flex;
    align-items: flex-end;
    flex-wrap: wrap;
    gap: 8px 18px;
    margin-top: 6px;
  }

  .fixw {
    display: inline-grid;
    justify-items: start;
  }

  .fixw > * { grid-area: 1 / 1; }
  .fixw-ghost { visibility: hidden; }
  .mbtn .fixw { justify-items: center; }

  /* The month picker sits flush under the headline word — title and control
     read as one object. The big word is the current selection. */
  .monthsel {
    display: flex;
    align-items: center;
    height: 34px;
    border: 1px solid var(--line);
    border-radius: 999px;
    overflow: hidden;
    background: var(--card);
    margin-bottom: 7px;
  }

  .mbtn {
    position: relative;
    border: none;
    background: none;
    width: 27px;
    height: 100%;
    padding: 0;
    font-size: 11px;
    font-weight: 600;
    color: var(--ink-3);
    transition: color 0.15s ease;
  }

  .mbtn:hover { color: var(--ink); }

  .mbtn.now::after {
    content: '';
    position: absolute;
    bottom: 3px;
    left: 50%;
    transform: translateX(-50%);
    width: 3px;
    height: 3px;
    border-radius: 50%;
    background: var(--terra);
  }

  .mbtn.on {
    width: auto;
    padding: 0 11px;
    background: var(--terra);
    color: var(--on-terra);
  }

  .mbtn.on.now::after { background: var(--on-terra); }

  .controls {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-bottom: 18px;
  }

  /* Content toolbar: one row on desktop. */
  .toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 16px;
  }

  /* Sort, lens and count lead on the left; the view switch and Compare sit on
     the right edge. */
  .tb-l,
  .tb-r {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 10px;
  }

  .tb-l .result-count { margin-left: 4px; }

  .result-count {
    margin: 0;
    font-size: 12.5px;
    color: var(--ink-3);
  }

  .keylink {
    border: none;
    background: none;
    padding: 0;
    font-size: 12px;
    color: var(--ink-3);
    text-decoration: underline;
    text-decoration-color: var(--line);
    text-underline-offset: 3px;
    white-space: nowrap;
    transition: color 0.15s ease, text-decoration-color 0.15s ease;
  }

  .keylink:hover {
    color: var(--terra-deep);
    text-decoration-color: var(--terra);
  }

  .seg,
  .seg.density {
    display: flex;
    align-items: center;
    height: 32px;
    border: 1px solid var(--line);
    border-radius: 999px;
    overflow: hidden;
    background: var(--card);
    flex-shrink: 0;
  }

  .seg button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    border: none;
    background: none;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink-3);
    padding: 0 14px;
    height: 100%;
    transition: color 0.15s ease;
  }

  .seg button:hover { color: var(--ink); }

  .seg button.on {
    background: var(--ink);
    color: var(--paper);
  }

  /* Grid / rows glyphs read as a view switcher at a glance; dimmed on the
     inactive segment so only the active mode's icon carries full weight. */
  .vicon {
    flex: none;
    opacity: 0.85;
  }

  .seg.density button.on .vicon { opacity: 1; }

  /* Compare mode toggle: a single pill in the segmented controls' vocabulary
     (same height, border and ink "on" fill), so it reads as a view switch. */
  .cmpmode {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 14px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink-3);
    flex-shrink: 0;
    transition: color 0.15s ease, border-color 0.15s ease;
  }

  .cmpmode:hover { color: var(--ink); border-color: var(--ink-3); }

  .cmpmode.on {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
  }

  .cmpmode .vicon { opacity: 0.7; }
  .cmpmode.on .vicon { opacity: 1; }
  .seg.density button:not(.on) .vicon { opacity: 0.6; }

  /* Cost-weight dial: sits under the toolbar, only while ranking by Best Value.
     Capped width so the slider reads as a control, not a full-bleed bar. */
  .costrow {
    max-width: 420px;
    margin-top: -2px;
  }

  /* Search leads the filter row on desktop; on phones it takes its own row. */
  .filterbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 10px;
  }

  .find {
    position: relative;
    flex: 0 1 220px;
    min-width: 0;
  }

  .find-icon {
    position: absolute;
    left: 11px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--ink-3);
    pointer-events: none;
  }

  .find input {
    width: 100%;
    height: 30px;
    padding: 0 30px 0 30px;
    border-radius: 999px;
    font-size: 12.5px;
    transition: border-color 0.15s ease;
  }

  .find input:hover { border-color: var(--ink-3); }
  .find input:focus { border-color: var(--terra); }

  .find input::placeholder {
    color: var(--ink-3);
    opacity: 1;
  }

  /* We draw our own clear button (consistent across browsers, tap-sized on phones). */
  .find input::-webkit-search-cancel-button,
  .find input::-webkit-search-decoration {
    -webkit-appearance: none;
    appearance: none;
  }

  .find-clear {
    position: absolute;
    right: 3px;
    top: 50%;
    transform: translateY(-50%);
    width: 24px;
    height: 24px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: none;
    border-radius: 999px;
    background: none;
    color: var(--ink-3);
    font-size: 16px;
    line-height: 1;
  }

  .find-clear:hover { color: var(--ink); background: var(--paper-2); }

  .filters {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    justify-content: flex-start;
  }

  .clearchip { color: var(--terra-deep); white-space: nowrap; }
  .chip.fav { white-space: nowrap; height: 30px; }
  .fav-n { font-size: 11.5px; }

  /* ── Lens dropdown: says what the ranking is for, and changes it ── */
  .lens-k { font-weight: 500; color: var(--ink-3); }
  .lens-v { font-weight: 600; color: var(--terra-deep); }

  .lensset {
    margin: 0;
    padding: 0;
    border: none;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .lensopt {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    padding: 7px 8px;
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.12s ease;
  }

  .lensopt:hover { background: var(--paper-2); }

  .lensopt input {
    margin: 3px 0 0;
    accent-color: var(--terra);
    flex: none;
  }

  .lensopt span { display: flex; flex-direction: column; gap: 1px; }
  .lensopt strong { font-size: 13px; font-weight: 600; color: var(--ink); }
  .lensopt em { font-style: normal; font-size: 12px; line-height: 1.35; color: var(--ink-3); }

  .lens-more {
    display: block;
    margin: 6px 0 0;
    padding: 8px 8px 2px;
    width: 100%;
    border: none;
    border-top: 1px solid var(--line-soft);
    background: none;
    text-align: left;
    font-size: 12px;
    font-weight: 600;
    color: var(--terra-deep);
  }

  .lens-more:hover { color: var(--terra); }

  /* ── Filter popovers ── */
  .pop-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 0 8px 8px;
    margin-bottom: 4px;
    border-bottom: 1px solid var(--line-soft);
  }

  .pop-title {
    margin: 0;
    font-family: var(--sans);
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--ink-3);
    line-height: 1.3;
  }

  .pop-clear {
    border: none;
    background: none;
    padding: 0;
    font-size: 12px;
    font-weight: 600;
    color: var(--terra-deep);
  }

  .more-group {
    display: flex;
    flex-direction: column;
    gap: 10px;
    padding: 4px 4px 12px;
  }

  /* Group headings stay in view while the capped panel scrolls. */
  .more-group > .pop-title {
    position: sticky;
    top: 0;
    z-index: 1;
    margin: 0 -14px;
    padding: 10px 14px 6px;
    background: var(--card);
  }

  .more-group + .more-group {
    border-top: 1px solid var(--line-soft);
  }

  .more-group:last-child { padding-bottom: 4px; }

  .more-items {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 12px;
  }

  /* ── Applied filters: one removable chip each, then Clear all ── */
  .applied {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .fchip {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 26px;
    padding: 0 9px 0 11px;
    border: 1px solid var(--terra);
    border-radius: 999px;
    background: var(--terra-soft);
    font-size: 12px;
    font-weight: 600;
    color: var(--terra-deep);
    white-space: nowrap;
    flex: none;
    transition: background 0.15s ease, border-color 0.15s ease;
  }

  .fchip:hover { border-color: var(--terra-deep); }
  .fchip-x { flex: none; opacity: 0.8; }

  .clearall {
    height: 26px;
    padding: 0 6px;
    border: none;
    background: none;
    font-size: 12px;
    font-weight: 600;
    color: var(--terra-deep);
    text-decoration: underline;
    text-decoration-color: rgb(var(--terra-rgb) / 0.4);
    text-underline-offset: 3px;
  }

  .clearall:hover { color: var(--terra); }

  /* Phones: the applied chips scroll sideways under the control row. */
  .mchips {
    display: flex;
    gap: 6px;
    margin: 8px calc(-1 * var(--pad-x)) 0;
    padding: 0 var(--pad-x) 2px;
    overflow-x: auto;
    scrollbar-width: none;
    -webkit-overflow-scrolling: touch;
  }

  .mchips::-webkit-scrollbar { display: none; }
  .mchips .fchip { height: 36px; font-size: 13px; padding: 0 12px 0 14px; }

  .chip.fav.on {
    color: var(--terra-deep);
    border-color: var(--terra);
    background: var(--terra-soft);
  }

  @media (max-width: 700px) {
    .title-row { gap: 10px 14px; }
    .monthsel { width: 100%; height: var(--tap); }
    .mbtn { width: auto; flex: 1; }

    /* Sort + Cards/Table segmented controls meet the tap floor on touch. The
       density toggle goes icon-only (labels stay for screen readers) so both
       controls share one row at 375px. */
    .seg,
    .seg.density,
    .cmpmode { height: var(--tap); }

    .seg button { padding: 0 13px; }

    .seg.density button { padding: 0 15px; }

    .seglbl {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip: rect(0 0 0 0);
      white-space: nowrap;
    }

    .find { flex: 1 1 100%; }

    .find input {
      height: var(--tap);
      font-size: 16px; /* ≥16px stops iOS zooming the page on focus */
      padding-left: 34px;
      padding-right: var(--tap);
    }

    .find-icon { left: 13px; }

    .find-clear {
      right: 0;
      width: var(--tap);
      height: var(--tap);
      font-size: 19px;
    }

    .find-clear:hover { background: none; }

    .filters {
      flex-wrap: nowrap;
      overflow-x: auto;
      max-width: 100%;
      width: 100%;
      -webkit-overflow-scrolling: touch;
      scrollbar-width: none;
      -webkit-mask-image: linear-gradient(90deg, #000 92%, transparent);
      mask-image: linear-gradient(90deg, #000 92%, transparent);
      padding-bottom: 2px;
    }

    .filters::-webkit-scrollbar { display: none; }
    .filters .chip { white-space: nowrap; flex-shrink: 0; }
  }

  .stick-sentinel {
    height: 0;
    margin: 0;
  }

  /* A solid paper slab, never translucent: it slides (transform only — no
     opacity fade, which left it half-transparent over cards mid-scroll on
     phones) and is fully hidden with visibility when parked off-screen. Its own
     layer + an opaque background-color keep card text from showing through. */
  .stickbar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: var(--z-sticky);
    isolation: isolate;
    background-color: var(--paper);
    border-bottom: 1px solid var(--line);
    box-shadow: 0 8px 18px -14px rgb(var(--shade-rgb) / 0.45);
    padding-top: var(--safe-t);
    transform: translateY(-100%);
    visibility: hidden;
    pointer-events: none;
    transition:
      transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
      visibility 0s linear 0.22s;
  }

  .stickbar.show {
    transform: translateY(0);
    visibility: visible;
    pointer-events: auto;
    transition:
      transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
      visibility 0s;
  }

  .stickbar-inner {
    max-width: 1240px;
    margin: 0 auto;
    padding: 9px var(--pad-x);
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .stick-now {
    font-family: var(--display);
    font-weight: 600;
    font-size: 16px;
    color: var(--ink);
    letter-spacing: -0.01em;
    min-width: 0;
  }

  .monthsel.compact {
    height: 30px;
  }

  .monthsel.compact .mbtn {
    width: 24px;
    font-size: 11px;
  }

  .monthsel.compact .mbtn.on {
    width: auto;
    padding: 0 9px;
  }

  .stickbar .seg {
    height: 30px;
    margin-left: auto;
  }

  @media (max-width: 700px) {
    .stickbar-inner { padding: 8px var(--pad-x); gap: 8px; }
    .stick-now { display: none; }
    .monthsel.compact { flex: 1; }
    .monthsel.compact .mbtn { flex: 1; width: auto; }
    .stickbar .seg { display: none; }
  }

  /* The colour key, compressed to one quiet line (wraps to two on phones),
     with a dismiss control at its end. */
  .keyline {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 4px 10px;
    margin: -4px 0 14px;
    padding: 0 0 0 1px;
  }

  /* The key wraps inside itself, so the × never drops to a line of its own. */
  .keyline:not(.mkey) { flex-wrap: nowrap; }

  .key-intro {
    font-size: 12px;
    color: var(--ink-2);
    white-space: nowrap;
  }

  .keyline :global(.legend) { flex: 0 1 auto; min-width: 0; }

  .key-x {
    width: 24px;
    height: 24px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    border: 1px solid transparent;
    border-radius: 999px;
    background: none;
    color: var(--ink-3);
    font-size: 15px;
    line-height: 1;
    transition: color 0.15s ease, border-color 0.15s ease;
  }

  .key-x:hover { color: var(--ink); border-color: var(--line); }

  @media (max-width: 700px) {
    /* Phones: the swatches sit right above the strips they explain, so the
       intro drops and the key packs into two short lines (bands, then icons).
       The dismiss button's 44px tap area overhangs into the page gutter. */
    .keyline { position: relative; padding-right: 26px; }
    .key-intro { display: none; }
    .keyline :global(.bandkey) { flex-wrap: wrap; }

    /* Tap-sized, pinned to the line's top-right so wrapping never strands it. */
    .key-x {
      position: absolute;
      top: -10px;
      right: -10px;
      width: var(--tap);
      height: var(--tap);
    }
  }

  .emptystate {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    padding: 44px 0 30px;
    font-family: var(--display);
    font-style: italic;
    font-size: 14.5px;
    color: var(--ink-2);
  }

  .emptystate p { margin: 0; }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
    gap: 14px;
  }

  .gridfoot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin: 12px 2px 0;
    padding-bottom: 60px;
  }

  .count {
    font-size: 12px;
    color: var(--ink-3);
  }

  /* ── Phone home: one control row, status line, one-line band key ── */
  .mbar { display: flex; align-items: center; gap: 6px; height: var(--tap); }
  .mseg { flex: 1 1 auto; min-width: 0; }
  .mseg button { flex: 1 1 auto; justify-content: center; padding: 0 6px; font-size: 12px; white-space: nowrap; }
  .lbl-short { display: none; }
  .mbar-icon,
  .stick-refine {
    flex: none;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    color: var(--ink-2);
  }
  .mbar-icon { width: var(--tap); height: var(--tap); }
  .mbar-refine {
    flex: none;
    height: var(--tap);
    padding: 0 12px;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--ink-2);
    white-space: nowrap;
  }
  .mbar-refine.on,
  .stick-refine.on { color: var(--terra-deep); border-color: var(--terra); background: var(--terra-soft); }
  .mbar .find { flex: 1 1 auto; }
  .mbar-done {
    flex: none;
    height: var(--tap);
    padding: 0 6px 0 10px;
    border: none;
    background: none;
    font-size: 14px;
    font-weight: 600;
    color: var(--terra-deep);
  }
  .stick-refine { width: var(--tap); height: 34px; }

  .mstatus {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 6px;
    margin: 8px 0 0;
    font-size: 12.5px;
    color: var(--ink-3);
  }
  .mstatus button {
    min-height: 24px;
    padding: 0;
    border: none;
    background: none;
    font-size: inherit;
    color: var(--terra-deep);
    font-weight: 600;
  }
  .mstatus-lens { color: var(--ink-3) !important; font-weight: 400 !important; text-align: left; }
  .mstatus-lens strong { font-weight: 600; color: var(--terra-deep); }

  .mkey-bands { display: inline-flex; flex-wrap: wrap; align-items: baseline; gap: 6px 12px; font-size: 11px; color: var(--ink-3); }
  .mk { display: inline-flex; align-items: baseline; gap: 4px; color: var(--ink-2); white-space: nowrap; }
  .mk .rng { font-size: 11px; color: var(--ink-3); }
  .msw { display: inline-block; width: 8px; border-radius: 2px; align-self: baseline; }
  .msw-great { height: 11px; background: var(--band-great); }
  .msw-good { height: 11px; background: var(--band-good); }
  .msw-ok { height: 8.5px; background: var(--band-ok); }
  .msw-bad { height: 6px; background: var(--band-bad); }

  @media (max-width: 700px) {
    .view-head { margin: 14px 0 0; }
    .view-head h1 { font-size: 40px; line-height: 1; }
    .title-row { gap: 0; margin-top: 4px; }
    .monthsel { margin: 10px 0 0; }
    .dek { margin-top: 10px; }
    .answer { margin-top: 8px; }
    .controls { margin: 14px 0 0; gap: 0; }
    .keyline.mkey { margin: 10px 0 12px; }
    .keyline.mkey .key-x { top: -13px; }
  }
  @media (max-width: 379px) {
    .lbl-long { display: none; }
    .lbl-short { display: inline; }
    .mbar-refine { padding: 0 10px; }
  }
</style>
