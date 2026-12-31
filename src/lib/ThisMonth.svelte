<script>
  // Cities: the home screen. "Where to be in December." A month picker, the
  // filters, a status line with one removable tag per set filter, then the
  // cities grouped by colour (great, good, okay; poor behind "Show all"),
  // cheapest first. Ways out when few cities are good, a two-city example, and
  // a small "More ways to look" line (the table and Compare cities).
  //
  // Filters only hide cities. The Score on every card is the same for everyone.
  import CityCard from './CityCard.svelte';
  import CityTable from './CityTable.svelte';
  import CityPair, { pickPair } from './CityPair.svelte';
  import MonthPicker from './MonthPicker.svelte';
  import FilterBar from './FilterBar.svelte';
  import Intro from './Intro.svelte';
  import Legend from './Legend.svelte';
  import ScoreInfo from './ScoreInfo.svelte';
  import { untrack, tick } from 'svelte';
  import { cities, qolFor, cityCost, prefs, saveSettings, stayLimits, MONTHS, favorites } from './data.svelte.js';
  import {
    FILTERS,
    filterState,
    filterCtx,
    normalizeFilters,
    applyFilters,
    monthPassesFilters,
    activeFilters,
    placementOf,
    chipText,
    clearFilter,
    clearAllFilters,
    setFilter,
    budgetOptions,
    defaultFilterValues,
    placeLabel,
    currentPlace
  } from './filters.svelte.js';
  import { groupCities, shownInGroup, statusText, isGood, MONTH_NAMES, citiesText } from './monthText.js';
  import { WOMENS_SAFETY_TAG } from './scoreWords.js';
  import { route } from './route.svelte.js';
  import { MAX_COMPARE } from './compare.js';
  import { track } from './analytics.js';
  import { screen } from './mobile.svelte.js';

  let {
    month = $bindable(0),
    density = $bindable('cards'),
    // The cities as shown, in order (including any revealed by "Show all"), so
    // the city page's ←/→ steps through the same list.
    visibleKeys = $bindable([]),
    currentMonth = -1,
    heroKey = null,
    openKey = null,
    onopen,
    comparing = false,
    compareKeys = [],
    oncompare,
    oncomparemode,
    onaddtoyear = null,
    onresume = null,
    onhowto = null
  } = $props();

  const ctx = $derived(filterCtx(month));
  // Budget and temperature steps follow party, currency and units; re-snap so a
  // Settings change never leaves a value no option represents.
  $effect(() => {
    const c = ctx;
    untrack(() => normalizeFilters(c));
  });

  // The Score as the badge shows it (rounded), so colour, word and number agree.
  const scoreOf = (c, m) => Math.round(qolFor(c, m));
  const costOf = (c, m) => cityCost(c.months[m]);
  const monthName = $derived(MONTH_NAMES[month]);
  const forWho = $derived(prefs.party === 'couple' ? 'for two' : 'for one');
  const compareFull = $derived(compareKeys.length >= MAX_COMPARE);
  const compareFor = (key) => (comparing ? { on: compareKeys.includes(key), full: compareFull } : null);

  // ── Month ──
  function setMonth(i, from) {
    if (i === month) return;
    month = i;
    track('month_pick', { month: MONTHS[i], from });
  }

  // ── Find a city ──
  // Diacritics-insensitive: NFD strips combining accents (Málaga → malaga), and
  // the letters NFD can't split (ł, ø, ß…) are folded by hand.
  const FOLD = { ł: 'l', ø: 'o', đ: 'd', ð: 'd', ß: 'ss', æ: 'ae', œ: 'oe', ı: 'i', þ: 'th' };
  const fold = (s) =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[łøđðßæœıþ]/g, (ch) => FOLD[ch]);
  const haystack = new Map(cities.map((c) => [c.key, fold(`${c.name} ${c.country}`)]));
  const nameOf = new Map(cities.map((c) => [c.key, fold(c.name)]));

  let query = $state('');
  let searchOpen = $state(false);
  let searchInput = $state();
  const terms = $derived(fold(query).trim().split(/\s+/).filter(Boolean));
  const searching = $derived(terms.length > 0);
  // While searching, filters pause: a search always finds the city.
  const hits = $derived.by(() => {
    if (!searching) return [];
    const first = terms[0];
    return cities
      .filter((c) => terms.every((t) => haystack.get(c.key).includes(t)))
      .sort((a, b) => Number(nameOf.get(b.key).startsWith(first)) - Number(nameOf.get(a.key).startsWith(first)) || a.name.localeCompare(b.name));
  });

  async function openSearch() {
    searchOpen = true;
    await tick();
    searchInput?.focus();
  }

  function endSearch(focusList = true) {
    query = '';
    searchOpen = false;
    if (focusList) listEl?.focus({ preventScroll: true });
  }

  // ── Filters ──
  const active = $derived(activeFilters(ctx));
  const filtersOn = $derived(active.length > 0);
  // Tags only for filters inside More filters: a set main filter (Budget,
  // Where, Can swim) already shows on its filled pill, with its own ×.
  const tagged = $derived(active.filter((f) => placementOf(f, ctx) !== 'primary'));
  const matched = $derived(applyFilters(cities, ctx));
  const goodN = $derived(matched.filter((c) => isGood(scoreOf(c, month))).length);
  const status = $derived(
    statusText({ matched: matched.length, total: cities.length, good: goodN, month, filtered: filtersOn })
  );

  function clearFilters() {
    clearAllFilters();
    track('filter_use', { style: 'clear_all', from: 'cities' });
  }

  function removeWomensSafety() {
    prefs.womensSafety = false;
    saveSettings();
  }

  // One analytics event per filter changed (menus, tags, ways out, Clear).
  const snapshot = () => Object.fromEntries(FILTERS.filter((f) => f.key || f.id === 'favOnly').map((f) => [f.id, JSON.stringify(filterState[f.id])]));
  let lastFilters = untrack(snapshot);
  $effect(() => {
    const now = snapshot();
    untrack(() => {
      for (const id in now) if (now[id] !== lastFilters[id]) track('filter_use', { style: id, from: 'cities' });
      lastFilters = now;
    });
  });

  // ── Groups ──
  const groups = $derived(groupCities(matched, month, { score: scoreOf, cost: costOf }));
  const hasBetter = $derived(groups.some((g) => !g.rest));
  // Groups opened with "Show all" (reset when the month changes).
  let opened = $state({});
  $effect(() => {
    month;
    untrack(() => (opened = {}));
  });
  // Poor cities wait behind "Show all" while anything better is on show.
  const shownOf = (g) => (g.rest && hasBetter && !opened[g.band] ? 0 : shownInGroup(g, !!opened[g.band]));

  let listEl = $state();
  async function showAll(g) {
    const before = shownOf(g);
    opened = { ...opened, [g.band]: true };
    track('show_all', { style: g.band, from: 'cities' });
    await tick();
    const cards = listEl?.querySelectorAll(`[data-band="${g.band}"] .cardwrap .open`);
    cards?.[before]?.focus({ preventScroll: false });
  }

  // ── Ways out: one change that leads to more great or good cities ──
  function goodWith(patch, m = month) {
    const values = { ...filterState, ...patch };
    return applyFilters(cities, filterCtx(m), values).filter((c) => isGood(scoreOf(c, m))).length;
  }
  const MAIN = new Set(['maxBudget', 'regions', 'goodValue', 'swimOnly', 'minWater']);
  const fixes = $derived.by(() => {
    if (searching || density === 'table') return [];
    const n = goodN;
    if (n >= 4) return [];
    const out = [];
    const add = (label, patch, m = null) => {
      const g = goodWith(patch, m ?? month);
      if (g > n) out.push({ label, patch, month: m, good: g });
    };
    if (filterState.maxBudget != null) {
      const up = budgetOptions(ctx).filter((o) => o.v > filterState.maxBudget + 0.01);
      const hit = up.find((o) => goodWith({ maxBudget: o.v }) > n);
      if (hit) add(hit.label, { maxBudget: hit.v });
      else add('Any budget', { maxBudget: null });
    }
    if (filterState.regions.length) add('Anywhere', { regions: [] });
    if (filterState.goodValue) add('Without Good value', { goodValue: false });
    if (filterState.swimOnly) add('Without swimming', { swimOnly: false });
    if (filterState.minWater != null) add('Any sea temperature', { minWater: null });
    const extra = active.filter((f) => !MAIN.has(f.id));
    if (extra.length) {
      const fresh = defaultFilterValues();
      add(extra.length === 1 ? `Without “${chipText(extra[0], ctx)}”` : 'Without the other filters', Object.fromEntries(extra.map((f) => [f.id, fresh[f.id]])));
    }
    const byMonth = MONTHS.map((_, i) => i)
      .filter((i) => i !== month)
      .map((i) => [i, goodWith({}, i)])
      .filter((x) => x[1] > n)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 2)
      .sort((a, b) => a[0] - b[0]);
    for (const [i] of byMonth) add(MONTH_NAMES[i], {}, i);
    return out;
  });

  function applyFix(fx) {
    for (const [id, v] of Object.entries(fx.patch)) setFilter(id, v);
    if (fx.month != null) setMonth(fx.month, 'ways_out');
    tick().then(() => {
      const y = listEl.getBoundingClientRect().top + scrollY - 120;
      if (scrollY > y) scrollTo(0, y);
      listEl.focus({ preventScroll: true });
    });
  }

  // ── The two-city example ──
  const pair = $derived.by(() => {
    if (searching || density === 'table' || !goodN) return null;
    const top = groups.find((g) => !g.rest)?.cities.slice(0, 6) ?? [];
    // When no pair passes every filter, the example keeps the budget and the
    // Where choice, so it never suggests a city outside the places picked.
    const loose = { ...defaultFilterValues(), maxBudget: filterState.maxBudget, regions: [...filterState.regions] };
    const kept = [
      FILTERS.find((f) => f.id === 'maxBudget').isActive(loose.maxBudget) ? 'your budget' : null,
      loose.regions.length ? (currentPlace() || loose.regions.length === 1 ? placeLabel(filterState) : 'your places') : null
    ].filter(Boolean);
    const p = pickPair(cities, {
      month,
      score: scoreOf,
      cost: costOf,
      passes: (c, m) => monthPassesFilters(c, m, ctx),
      passesLoose: filtersOn ? (c, m) => monthPassesFilters(c, m, ctx, loose) : null,
      schengen: stayLimits().schengen,
      top
    });
    return p && { ...p, kept: kept.join(' and ') };
  });

  // The results in the order drawn: the first good group, the ways out, the
  // example, the other good groups, then okay and poor.
  const parts = $derived.by(() => {
    const good = groups.filter((g) => g.band === 'great' || g.band === 'good');
    const rest = groups.filter((g) => !good.includes(g));
    const few = fixes.length && matched.length ? [{ kind: 'few' }] : [];
    const ex = pair ? [{ kind: 'pair' }] : [];
    const wrap = (g) => ({ kind: 'group', g });
    const head = good.length ? [wrap(good[0]), ...few, ...ex, ...good.slice(1).map(wrap)] : few;
    return [...head, ...rest.map(wrap)];
  });

  let tableOrder = $state([]);
  $effect(() => {
    visibleKeys =
      density === 'table'
        ? tableOrder
        : searching
          ? hits.map((c) => c.key)
          : parts.flatMap((p) => (p.kind === 'group' ? p.g.cities.slice(0, shownOf(p.g)).map((c) => c.key) : []));
  });

  // ── Returning visitors: the way back to My year ──
  const yourYear = $derived(route.stays.length ? route.stays.length : 0);

  // ── The board (cards from 1200px): the month bar becomes its header and
  // sits under the status line, in the page order as well as on screen.
  let wide = $state(false);
  $effect(() => {
    const mq = window.matchMedia('(min-width: 1200px)');
    wide = mq.matches;
    const on = (e) => (wide = e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });
  const boardOn = $derived(wide && density === 'cards');

  // ── Phones: a compact month bar once the picker scrolls away ──
  let pickerEl = $state();
  let stuck = $state(false);
  $effect(() => {
    if (!pickerEl) return;
    const io = new IntersectionObserver(([e]) => (stuck = !e.isIntersecting && e.boundingClientRect.top < 0), {
      rootMargin: '0px 0px 0px 0px'
    });
    io.observe(pickerEl);
    return () => io.disconnect();
  });
  function backToPicker() {
    pickerEl?.scrollIntoView({ block: 'center' });
    pickerEl?.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
  }
</script>

{#snippet tag(text, label, onremove)}
  <button type="button" class="tag" aria-label="Remove filter: {label}" onclick={onremove}>{text}<span aria-hidden="true">×</span></button>
{/snippet}

{#snippet monthbar()}
  <div class="monthbar" data-stickbar>
    <span class="bh">City</span>
    <div class="picker" bind:this={pickerEl}>
      <MonthPicker {month} {currentMonth} onpick={(i) => setMonth(i, 'picker')} />
    </div>
    <span class="bh">What to expect</span>
    <span class="bh r">A month, {forWho}</span>
    <span class="bh r">Score</span>
    <span class="bh"></span>
  </div>
{/snippet}

{#snippet card(city)}
  <CityCard {city} {month} {heroKey} {openKey} {onopen} compare={compareFor(city.key)} {oncompare} {onaddtoyear} />
{/snippet}

<section class="cities" class:board={density === 'cards'} style:--m={month}>
  {#if yourYear && onresume}
    <button type="button" class="resume" data-prefetch="year" onclick={onresume}>
      My year: {yourYear} {yourYear === 1 ? 'stay' : 'stays'} planned. <span class="go">Open My year <span aria-hidden="true">→</span></span>
    </button>
  {/if}

  <header class="head">
    <h1>Where to be in {monthName}<span class="dot">.</span></h1>
    <p class="lede">Every city has good months and bad months. Move with them.</p>
  </header>

  <div class="introwrap"><Intro {onhowto} /></div>

  {#if !boardOn}{@render monthbar()}{/if}

  <div class="filterrow" class:searchopen={searchOpen || searching}>
    <FilterBar view="cities" values={filterState} {ctx} {cities} {month} />
    <div class="search" role="search">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
      <input
        bind:this={searchInput}
        type="search"
        placeholder="Find a city or country"
        aria-label="Find a city or country"
        autocomplete="off"
        spellcheck="false"
        bind:value={query}
        onkeydown={(e) => {
          if (e.key === 'Escape' && (query || searchOpen)) {
            e.stopPropagation();
            if (query) query = '';
            else searchOpen = false;
          } else if (e.key === 'Enter') e.currentTarget.blur();
        }}
      />
    </div>
    <button type="button" class="searchbtn" aria-label="Find a city" aria-expanded={searchOpen || searching} onclick={() => (searchOpen || searching ? endSearch(false) : openSearch())}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
    </button>
  </div>

  <div class="under">
    <div class="status">
      <p role="status">
        {#if searching}
          {hits.length ? `${citiesText(hits.length)} for “${query.trim()}”.` : ''}{#if filtersOn}{' '}Filters are paused while you search.{/if}
        {:else}
          {status}
        {/if}
      </p>
      {#if searching}
        <button type="button" class="link" onclick={() => endSearch()}>Show all cities</button>
      {:else}
        <div class="tags">
          {#each tagged as f (f.id)}
            {@const t = chipText(f, ctx)}
            {@render tag(t, t, () => clearFilter(f.id))}
          {/each}
          {#if prefs.womensSafety}
            <button type="button" class="tag ws" aria-label="Remove: {WOMENS_SAFETY_TAG}" onclick={removeWomensSafety}>{WOMENS_SAFETY_TAG}<span aria-hidden="true">×</span></button>
          {/if}
          {#if filtersOn}<button type="button" class="link" onclick={clearFilters}>Clear filters</button>{/if}
          {#if density === 'table'}<button type="button" class="link" onclick={() => (density = 'cards')}>Show as cards</button>{/if}
          {#if !comparing}<button type="button" class="link quiet" onclick={oncomparemode}>Compare cities</button>{/if}
        </div>
      {/if}
    </div>
    <div class="key">
      <Legend bands intro={screen.mobile ? 'One city’s year:' : 'Each strip is one city’s year:'} icons={false} />
      <span class="what">
        <span aria-hidden="true">What is the Score?</span>
        <ScoreInfo align="right" />
      </span>
    </div>
  </div>

  {#if boardOn}{@render monthbar()}{/if}

  {#if comparing}
    <p class="cmpnote">
      Tick two or three cities to compare them side by side.
      <button type="button" class="link" onclick={oncomparemode}>Stop comparing</button>
    </p>
  {/if}

  <div class="list" class:none={!searching && !matched.length} bind:this={listEl} tabindex="-1" id="cities-list">
    {#if searching}
      {#if !hits.length}
        <div class="empty">
          <h2>We don’t have “{query.trim()}”</h2>
          <p>Monsoon covers {cities.length} cities so far. Try a country instead.</p>
          <div class="acts"><button type="button" class="more" onclick={() => endSearch()}>Show all cities</button></div>
        </div>
      {:else if density === 'table'}
        <CityTable cities={hits} {month} {onopen} bind:order={tableOrder} compare={comparing ? { keys: compareKeys, full: compareFull } : null} {oncompare} {onaddtoyear} />
      {:else}
        <section class="group">
          <div class="grid">
            {#each hits as city (city.key)}{@render card(city)}{/each}
          </div>
        </section>
      {/if}
    {:else if !matched.length}
      <div class="empty">
        {#if filterState.favOnly && favorites.size === 0 && active.length === 1}
          <h2>No favorites yet</h2>
          <p>Tap the heart on any city to keep it here.</p>
        {:else}
          <h2>No city fits all of that in {monthName}</h2>
          <p>{fixes.length ? 'Change one thing and you would have:' : 'No single change helps. Clear the filters and add them back one at a time.'}</p>
        {/if}
        <div class="acts">
          {#each fixes as fx (fx.label)}
            <button type="button" class="more" onclick={() => applyFix(fx)}>{fx.label}: {fx.good} great or good</button>
          {/each}
          <button type="button" class="more" onclick={clearFilters}>Clear filters</button>
        </div>
      </div>
    {:else if density === 'table'}
      <CityTable cities={matched} {month} {onopen} bind:order={tableOrder} compare={comparing ? { keys: compareKeys, full: compareFull } : null} {oncompare} {onaddtoyear} />
    {:else}
      {#each parts as p (p.kind === 'group' ? p.g.band : p.kind)}
        {#if p.kind === 'group'}
          {@const g = p.g}
          {@const n = shownOf(g)}
          <section class="group" data-band={g.band} aria-labelledby="g-{g.band}">
            <div class="ghead">
              <h2 id="g-{g.band}">{g.heading}</h2>
              <span>{g.note}</span>
            </div>
            {#if n}
              <div class="grid">
                {#each g.cities.slice(0, n) as city (city.key)}{@render card(city)}{/each}
              </div>
            {/if}
            {#if n < g.cities.length}
              <button type="button" class="more all" onclick={() => showAll(g)}>
                {n ? `Show all ${g.cities.length} ${g.word} cities` : `Show the ${g.cities.length} ${g.word} ${g.cities.length === 1 ? 'city' : 'cities'}`}
              </button>
            {/if}
          </section>
        {:else if p.kind === 'few'}
          <div class="empty few">
            <h2>{goodN ? `Only ${goodN} great or good in ${monthName}` : `Nothing that fits is great or good in ${monthName}`}</h2>
            <p>Change one thing and you would have:</p>
            <div class="acts">
              {#each fixes as fx (fx.label)}
                <button type="button" class="more" onclick={() => applyFix(fx)}>{fx.label}: {fx.good} great or good</button>
              {/each}
              {#if filtersOn}<button type="button" class="more" onclick={clearFilters}>Clear filters</button>{/if}
            </div>
          </div>
        {:else if p.kind === 'pair' && pair}
          <CityPair {pair} {onopen} onplan={onresume} />
        {/if}
      {/each}
    {/if}
  </div>

  <div class="ways">
    <h2 class="sr-only">More ways to look</h2>
    <span class="ways-k" aria-hidden="true">More ways to look:</span>
    {#if density === 'table'}
      <button type="button" class="link" onclick={() => (density = 'cards')}>Cards, grouped by colour</button>
    {:else}
      <button type="button" class="link" onclick={() => (density = 'table')}>A table you can sort</button>
    {/if}
    <button type="button" class="link" aria-pressed={comparing} onclick={oncomparemode}>{comparing ? 'Stop comparing' : 'Compare cities side by side'}</button>
  </div>
</section>

<!-- Phones: the month stays one tap away once the picker has scrolled off. -->
<div class="minibar" class:show={stuck} inert={!stuck} data-stickbar>
  <button type="button" class="step" aria-label="Previous month, {MONTH_NAMES[(month + 11) % 12]}" onclick={() => setMonth((month + 11) % 12, 'compact_bar')}>‹</button>
  <button type="button" class="now" onclick={backToPicker}><span class="sr-only">Choose a month. Now showing{' '}</span>{monthName}</button>
  <button type="button" class="step" aria-label="Next month, {MONTH_NAMES[(month + 1) % 12]}" onclick={() => setMonth((month + 1) % 12, 'compact_bar')}>›</button>
</div>

<style>
  .cities {
    display: flex;
    flex-direction: column;
    padding-bottom: 24px;
  }


  /* ── Return to My year ── */
  .resume {
    align-self: flex-start;
    min-height: var(--tap);
    margin: 10px 0 -14px;
    padding: 0;
    border: 0;
    background: none;
    font-size: 14px;
    color: var(--ink-2);
    text-align: left;
  }

  .resume .go {
    font-weight: 600;
    color: var(--terra-deep);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  /* ── Heading ── */
  h1 {
    margin: 30px 0 0;
    font-size: clamp(27px, 7.3vw, 52px);
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: 1.08;
  }

  .dot { color: var(--terra); }

  .lede {
    margin: 6px 0 0;
    font: italic 400 18px/1.4 var(--display);
    color: var(--ink-2);
  }

  /* ── Month bar ── */
  .monthbar {
    position: sticky;
    top: 0;
    z-index: var(--z-sticky);
    margin-top: 16px;
    padding: 6px 0;
    background: var(--paper);
  }

  .bh { display: none; }

  /* ── Filters and search ── */
  .filterrow {
    position: relative;
    display: flex;
    align-items: center;
    gap: 8px 12px;
    margin-top: 10px;
  }

  .search {
    position: relative;
    flex: none;
    width: 270px;
    margin-left: auto;
  }

  .search svg {
    position: absolute;
    left: 15px;
    top: 14px;
    color: var(--ink-2);
    pointer-events: none;
  }

  .search input {
    width: 100%;
    height: var(--tap);
    border-radius: 999px;
    padding: 0 14px 0 39px;
    font-size: 14px;
  }

  .search input::placeholder { color: var(--ink-3); opacity: 1; }

  .searchbtn { display: none; }

  /* ── Status, tags and the key ── */
  .under {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 4px 24px;
    margin-top: 12px;
    min-height: var(--tap);
  }

  .status {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 12px;
    font-size: 14px;
  }

  .status p { margin: 0; }

  .tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
  }

  .tag {
    min-height: 34px;
    padding: 0 12px;
    border: 1px solid var(--terra);
    border-radius: 999px;
    background: var(--terra-soft);
    color: var(--terra-deep);
    font-size: 13px;
    font-weight: 600;
    position: relative;
  }

  /* The drawn tag is 34px; the target reaches 44px. */
  .tag::before {
    content: '';
    position: absolute;
    inset: -5px 0;
  }

  .tag span { margin-left: 7px; }

  .tag.ws {
    border-color: var(--schengen);
    background: var(--schengen-soft);
    color: var(--schengen);
  }

  .link {
    min-height: var(--tap);
    padding: 0 8px;
    border: 0;
    background: none;
    font-size: 14px;
    font-weight: 600;
    color: var(--terra-deep);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  /* Compare cities: findable from the top on every width, but quieter than
     the filters and Clear filters. */
  .link.quiet {
    font-weight: 500;
    color: var(--ink-2);
    text-decoration-color: var(--line);
  }

  .link.quiet:hover { color: var(--terra-deep); text-decoration-color: currentColor; }

  .key {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 2px 16px;
  }

  .what {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 13px;
    color: var(--ink-2);
    white-space: nowrap;
  }


  .cmpnote {
    margin: 8px 0 0;
    font-size: 14px;
    color: var(--ink-2);
  }

  /* ── Results ── */
  .list { outline: none; }

  .group { margin-top: 18px; }
  .group ~ .group { margin-top: 36px; }

  .ghead {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 0 12px;
    padding: 10px 0;
  }

  .ghead h2 {
    margin: 0;
    font-size: 25px;
  }

  .ghead span {
    font-size: 14px;
    color: var(--ink-2);
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 14px;
  }

  .more {
    min-height: var(--tap);
    padding: 0 20px;
    border: 1px solid var(--ink-3);
    border-radius: 999px;
    background: none;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
  }

  .more:hover { background: var(--paper-2); }

  .more.all {
    display: block;
    margin-top: 14px;
  }

  .empty {
    margin-top: 24px;
    padding: 20px 22px;
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 14px;
  }

  .empty h2 {
    margin: 0;
    font-size: 22px;
  }

  .empty p { margin: 6px 0; }

  .acts {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 12px;
  }

  /* ── More ways to look ── */
  .ways {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0 8px;
    margin-top: 36px;
    padding-top: 12px;
    border-top: 1px solid var(--line);
    font-size: 14px;
    color: var(--ink-2);
  }

  .ways .link { padding: 0 4px; }

  /* ── Phone compact month bar ── */
  .minibar {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    z-index: var(--z-sticky);
    display: none;
    align-items: center;
    justify-content: space-between;
    padding: calc(2px + var(--safe-t)) 8px 2px;
    background: var(--paper);
    border-bottom: 1px solid var(--line);
    box-shadow: 0 6px 16px -12px rgb(var(--shade-rgb) / 0.5);
    transform: translateY(-110%);
    transition: transform 0.18s ease;
  }

  .minibar.show { transform: none; }

  .minibar button {
    min-height: var(--tap);
    border: 0;
    background: none;
    color: var(--ink);
  }

  .step {
    width: var(--tap);
    font-size: 26px;
    line-height: 1;
  }

  .minibar .now {
    flex: 1;
    font: 600 19px var(--display);
  }

  /* ── Phones ── */
  @media (max-width: 767px) {
    .monthbar {
      position: static;
      padding: 0;
    }

    .minibar { display: flex; }
  }

  @media (max-width: 700px) {
    h1 { margin-top: 14px; }
    /* The intro and the heading say enough on a phone. */
    .lede { display: none; }
    .monthbar { margin-top: 10px; }
    .filterrow {
      flex-wrap: wrap;
      margin-top: 8px;
      padding-right: 48px;
    }
    .search {
      display: none;
      order: 9;
      width: 100%;
      margin: 4px 0 0;
    }
    .filterrow.searchopen .search { display: block; }
    .search input { font-size: 16px; }
    .searchbtn {
      position: absolute;
      right: -6px;
      top: 0;
      display: grid;
      place-items: center;
      width: var(--tap);
      height: var(--tap);
      border: 0;
      background: none;
      color: var(--ink);
    }
    .filterrow.searchopen .searchbtn { color: var(--terra-deep); }
    .under { display: block; margin-top: 8px; }
    .status .link { padding: 0 4px; }
    .key { margin-top: 2px; }
    .group { margin-top: 4px; }
    .group ~ .group { margin-top: 26px; }
    .ghead { padding: 8px 0; }
    .ghead h2 { font-size: 22px; }
    .grid {
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
    }
    .more.all { width: 100%; }
    .empty { padding: 16px; }
  }

  /* ── The board, from 1200px (cards only) ──
     One row per city under a sticky header whose months are the picker, so
     each strip's months line up under their names. */
  @media (min-width: 1200px) {
    .board {
      --board-who: 200px;
      --board-strip: 444px;
      --board-gap: 14px;
      --board-cols: var(--board-who) var(--board-strip) minmax(0, 1fr) 110px 62px 92px;
    }


    .board .monthbar {
      display: grid;
      grid-template-columns: var(--board-cols);
      column-gap: var(--board-gap);
      align-items: end;
      margin-top: 8px;
      padding: 0;
      border-bottom: 1px solid var(--ink);
    }

    .board .bh {
      display: block;
      padding-bottom: 12px;
      font-size: 13px;
      font-weight: 600;
      color: var(--ink-2);
    }

    .board .bh.r { text-align: right; }

    .board .picker :global(.mp) {
      border: 0;
      border-radius: 0;
      background: none;
    }

    .board .picker :global(.mp button) { min-height: 44px; }

    .board .picker :global(.mp button[aria-checked='true']) { border-radius: 8px 8px 0 0; }

    /* The chosen month's column, shaded down the list. */
    .board .list {
      background: linear-gradient(var(--terra-soft), var(--terra-soft)) no-repeat
        calc(var(--board-who) + var(--board-gap) + var(--m) * (var(--board-strip) / 12)) 0 / calc(var(--board-strip) / 12) 100%;
    }

    .board .list.none { background: none; }

    .board .group,
    .board .group ~ .group { margin: 0; }

    .board .ghead {
      display: block;
      padding: 24px 0 8px;
      width: var(--board-who);
    }

    .board .ghead h2 { font-size: 22px; }
    .board .ghead span { display: block; }

    .board .grid {
      display: block;
      border-top: 1px solid var(--line);
    }

    .board .more.all { margin: 12px 0 0; }
  }
</style>
