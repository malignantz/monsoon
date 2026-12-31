<script>
  import ScoreInfo from './ScoreInfo.svelte';
  import { tick } from 'svelte';
  import MonthStrip from './MonthStrip.svelte';
  import FilterBar from './FilterBar.svelte';
  import WaterChip from './WaterChip.svelte';
  import GoodValueTag from './GoodValueTag.svelte';
  import PlanSwitcher from './PlanSwitcher.svelte';
  import StayLimits from './StayLimits.svelte';
  import {
    cities,
    cityByKey,
    stripCells,
    qolFor,
    band,
    cityCost,
    fmtMoney,
    MONTHS,
    MONTH_LETTERS,
    monthOccupancy,
    routeStats,
    planYear,
    favorites,
    stayMonths,
    schengenCheckAdd,
    countryCheck,
    countryCheckAdd,
    encodeRouteCompact,
    shareUrl,
    shareOrCopy,
    copyText,
    moneyNote,
    prefs,
    saveSettings,
    stayLimits,
    goodValueAt
  } from './data.svelte.js';
  import { MONTH_NAMES } from './months.js';
  import { itineraryText, schengenLine, countryLine } from './exportText.js';
  import { screen } from './mobile.svelte.js';
  import { focusTrap } from './focusTrap.js';
  import { backClose } from './backStack.js';
  import {
    route,
    nextOpenMonth,
    freeRun as openRun,
    addCity,
    clearPlan,
    removeStay,
    replaceStays,
    fillRoute,
    savePlan,
    findSamePlan,
    switchPlan,
    planList,
    MAX_PLANS,
    undoInfo,
    undo
  } from './route.svelte.js';
  import { ANCHOR_PLACES, resolveAnchors, STYLES, styleBlurb, legWhy, pickWhy, shortName } from './yearPlan.js';
  import {
    yearFilters,
    filterCtx,
    stayPassesFilters,
    activeFilters,
    placementOf,
    chipText,
    clearFilter,
    clearAllFilters,
    showSwim
  } from './filters.svelte.js';
  import { waterC, formatWater, waterBand } from './water.js';
  import { WOMENS_SAFETY_TAG } from './scoreWords.js';
  import { track } from './analytics.js';

  // sharedRoute: the stays of a shared link (?i=), shown read-only until the
  // visitor saves it to their plans or closes it (onsharedresolved strips the
  // share keys from the URL). onmovestay(stay, index) opens App's Add to my
  // year panel on a stay (Edit). onundoable({ text? }) asks App to show the
  // Undo toast for the change just made. onsettings opens Settings.
  let { sharedRoute = null, sharedName = '', onsharedresolved, onopen, onmovestay, onundoable, onsettings = null, toastShown = false } = $props();

  // Undo lasts until the next change, not as long as the toast: once the
  // toast has gone, a quiet link under the heading keeps it reachable.
  const undoNow = $derived(undoInfo());
  let undoSaid = $state('');
  function undoFromLink() {
    if (undo()) undoSaid = 'Undone';
    focusAfter(() => headingEl);
  }

  const DEFAULT_NAME = 'My year';

  // The stay-limit switches from Settings. Everything about Schengen or the
  // 183-day mark below is gated on these, so the screen follows the switches.
  const limits = $derived(stayLimits());

  const previewing = $derived(sharedRoute != null);
  const boardStays = $derived(previewing ? sharedRoute : route.stays);

  let headingEl = $state(null);
  let switcher = $state(null);
  const focusAfter = (getEl) => tick().then(() => getEl()?.focus({ preventScroll: true }));
  const reducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── Words ──
  const rangeLabel = (start, len) => (len <= 1 ? MONTHS[start] : `${MONTHS[start]} to ${MONTHS[(start + len - 1) % 12]}`);
  const rangeWords = (start, len) =>
    len <= 1 ? MONTH_NAMES[start] : `${MONTH_NAMES[start]} to ${MONTH_NAMES[(start + len - 1) % 12]}`;
  const monthsWord = (n) => `${n} ${n === 1 ? 'month' : 'months'}`;
  const staysWord = (n) => `${n} ${n === 1 ? 'stay' : 'stays'}`;
  const CURRENCY_WORDS = {
    USD: 'US dollars',
    EUR: 'euros',
    GBP: 'British pounds',
    CAD: 'Canadian dollars',
    AUD: 'Australian dollars'
  };
  const pricesFor = $derived(
    `Prices show for ${prefs.party === 'couple' ? 'two people' : 'one person'} in ${CURRENCY_WORDS[prefs.currency] ?? prefs.currency}.`
  );

  // ── The plan on the board ──
  const boardOcc = $derived(monthOccupancy(boardStays));
  // The phone list explains ★ once, under the first stay whose strip shows one.
  const festKeyAt = $derived(
    boardOcc.findIndex((o, m) => o && o.start === m && stripCells(cityByKey.get(o.key)).some((x) => x.fest))
  );
  const stats = $derived(routeStats(boardStays));
  const sch = $derived(stats.schengen);
  const cty = $derived(countryCheck(boardStays));
  const showSch = $derived(limits.schengen && sch.anySchengen);
  const showCty = $derived(limits.residency && !!cty.top);
  const ctyOver = $derived(limits.residency ? (cty.over[0] ?? null) : null);
  const schTight = $derived(sch.caution || sch.atLimit);
  const schState = $derived(
    sch.breach ? 'Over the limit' : sch.caution ? 'Tight' : sch.atLimit ? 'At the limit' : 'Within the limit'
  );
  const isSch = (c) => limits.schengen && !!c?.schengen;

  // The visitor's own plan (the picker and every edit work on it).
  const occ = $derived(monthOccupancy(route.stays));
  const emptyMonths = $derived(occ.map((x, i) => (x === null ? i : -1)).filter((i) => i >= 0));
  const monthsPlanned = $derived(12 - emptyMonths.length);
  const yearComplete = $derived(monthsPlanned === 12);

  function stayAvg(stay) {
    const c = cityByKey.get(stay.key);
    const ms = stayMonths(stay);
    return ms.reduce((a, m) => a + qolFor(c, m), 0) / ms.length;
  }

  function stayCostAvg(stay) {
    const c = cityByKey.get(stay.key);
    const ms = stayMonths(stay);
    return ms.reduce((a, m) => a + cityCost(c.months[m]), 0) / ms.length;
  }

  // Good value (goodValue.js) in every month of the stay: one quiet tag.
  function stayValue(stay) {
    const c = cityByKey.get(stay.key);
    return !!c && stayMonths(stay).every((m) => goodValueAt(c, m));
  }

  function stayHazard(stay) {
    const c = cityByKey.get(stay.key);
    return stayMonths(stay).some((m) => c.months[m].risk >= 1);
  }

  // Sea temperature over a stay's months, for the Swimming switch: "Sea 17 to
  // 19°C, cool", or null (then a lake, river or cenote city shows the chip).
  const swimOn = $derived(showSwim(yearFilters));
  function seaRange(stay) {
    const c = cityByKey.get(stay.key);
    const vals = stayMonths(stay)
      .map((m) => waterC(c, m))
      .filter((v) => v != null);
    if (!vals.length) return null;
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const a = formatWater(lo, prefs.units);
    const b = formatWater(hi, prefs.units);
    // The word for each end, from the whole degrees shown (water.js bands).
    const wa = waterBand(lo).label.toLowerCase();
    const wb = waterBand(hi).label.toLowerCase();
    const word = wa === wb ? wa : `${wa} to ${wb}`;
    if (a === b) return `Sea ${a}, ${word}`;
    // "Sea 17 to 19°C" when both ends are plain numbers in the same unit.
    const unit = a.slice(-2);
    const range = /^\d/.test(a) && b.endsWith(unit) ? `${a.slice(0, -2)} to ${b}` : `${a} to ${b}`;
    return `Sea ${range}, ${word}`;
  }

  // Split a stay into render segments (handles the Dec→Jan wrap).
  function segments(stay) {
    const first = Math.min(stay.len, 12 - stay.start);
    const segs = [{ from: stay.start, len: first, head: true }];
    if (stay.len > first) segs.push({ from: 0, len: stay.len - first, head: false });
    return segs;
  }

  const calendarOrder = (s) => (s.start + s.len > 12 ? s.start - 12 : s.start);

  // ── Stay limits panel (behind each pill) ──
  let limitsPanel = $state(null); // 'schengen' | 'residency' | null
  $effect(() => {
    if ((limitsPanel === 'schengen' && !limits.schengen) || (limitsPanel === 'residency' && !limits.residency)) limitsPanel = null;
  });

  // ── Shared plan preview ──
  const sameId = $derived(previewing ? findSamePlan(sharedRoute) : null);
  const plans = $derived(planList());
  const plansFull = $derived(plans.length >= MAX_PLANS);
  const hasAnyStays = $derived(plans.some((p) => p.months > 0));

  function saveShared() {
    // A visitor whose only plan is still empty gets the shared plan in it,
    // rather than a second plan beside an empty one. Either way Undo takes it back.
    const onlyEmpty = plans.length === 1 && plans[0].months === 0;
    const r = onlyEmpty ? replaceStays(sharedRoute ?? [], { name: sharedName }) : savePlan(sharedRoute ?? [], sharedName);
    if (!r.ok) return;
    track('shared_route_save', { stays: sharedRoute?.length ?? 0, plans: plans.length });
    onsharedresolved?.();
    onundoable?.({ text: onlyEmpty ? 'Saved to your plans.' : 'Saved to your plans. Your other plans are unchanged.' });
    focusAfter(() => headingEl);
  }

  function openSame() {
    if (sameId) switchPlan(sameId);
    onsharedresolved?.();
    focusAfter(() => headingEl);
  }

  function closeShared() {
    onsharedresolved?.();
    focusAfter(() => headingEl);
  }

  // At the plan limit the preview stays open: the plan menu opens inside it,
  // and once a plan is deleted "Save to my plans" comes back.
  function openPlanList() {
    switcher?.openMenu();
  }

  // ── Share and Copy as text ──
  let copied = $state(false);
  let copyTimer;
  function routeLink() {
    const name = route.name.trim();
    const params = { i: encodeRouteCompact(route.stays) };
    if (name) params.n = name;
    return shareUrl(params);
  }

  async function shareRoute() {
    if (!route.stays.length) return;
    const name = route.name.trim();
    const result = await shareOrCopy({ url: routeLink(), title: name || DEFAULT_NAME, text: name || 'My Monsoon year' });
    if (result !== 'copied') return;
    copied = true;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copied = false), 1800);
  }

  function planText() {
    const ordered = [...route.stays].sort((a, b) => calendarOrder(a) - calendarOrder(b));
    const ownStats = routeStats(route.stays);
    const rows = ordered.map((stay) => {
      const c = cityByKey.get(stay.key);
      return {
        range: rangeLabel(stay.start, stay.len),
        len: stay.len,
        city: c.name,
        country: c.country,
        schengen: isSch(c),
        score: Math.round(stayAvg(stay)),
        cost: fmtMoney(stayCostAvg(stay))
      };
    });
    const party = prefs.party === 'couple' ? 'for two people' : 'for one person';
    const totals = [
      `Average Score ${Math.round(ownStats.avgQol)}`,
      `${fmtMoney(ownStats.avgCost)} a month ${party} on average`,
      `${ownStats.months}-month total ${fmtMoney(ownStats.totalCost)}`,
      ownStats.festivals ? `${ownStats.festivals} major ${ownStats.festivals === 1 ? 'festival' : 'festivals'}` : ''
    ]
      .filter(Boolean)
      .join(' · ');
    return itineraryText({
      title: route.name.trim() || DEFAULT_NAME,
      subtitle: `Planned on Monsoon (monsoon.fyi) · prices ${party}`,
      rows,
      open: emptyMonths.map((m) => MONTHS[m]),
      lines: [totals, schengenLine(ownStats.schengen, limits.schengen), countryLine(countryCheck(route.stays), limits.residency), moneyNote()],
      url: routeLink()
    });
  }

  let textCopied = $state(false);
  let textTimer;
  async function copyPlanText() {
    if (!route.stays.length) return;
    if (!(await copyText(planText()))) return;
    track('itinerary_copy_text', { stays: route.stays.length });
    textCopied = true;
    clearTimeout(textTimer);
    textTimer = setTimeout(() => (textCopied = false), 1800);
  }

  // ── Editing (each change can be undone from the toast) ──
  function clearAll() {
    if (clearPlan().ok) {
      selStart = -1;
      onundoable?.();
      focusAfter(() => headingEl);
    }
  }

  function removeOne(stay) {
    if (removeStay(stay).ok) onundoable?.();
  }

  function editOne(stay) {
    onmovestay?.(stay, route.stays.indexOf(stay));
  }

  // ── The example year and "Change this plan" ──
  // An empty plan shows an example year from planYear, drawn faintly on the
  // board, with "Use this example" and "Start empty". A plan with stays keeps
  // the same planner behind one button, "Change this plan": fill the open
  // months, or replace the plan with an example.
  let exampleDismissed = $state(false);
  let changeOpen = $state(false);
  let planAction = $state('fill'); // 'fill' | 'replace'
  let seedStyle = $state('quality');
  const ghostMode = $derived(!previewing && route.stays.length === 0 && !exampleDismissed);

  const styles = $derived(
    STYLES.filter((s) => (s.id !== 'nonschengen' || limits.schengen) && (s.id !== 'favorites' || favorites.size > 0))
  );
  const style = $derived(styles.some((s) => s.id === seedStyle) ? seedStyle : 'quality');

  const MAX_ANCHORS = 3;
  let anchors = $state([]);
  let whyOpen = $state(false);
  let planEl = $state(null);
  let planHeadEl = $state(null);
  let changeBtnEl = $state(null);

  const planMode = $derived(
    ghostMode
      ? 'ghost'
      : changeOpen && !previewing && route.stays.length > 0
        ? planAction === 'fill' && emptyMonths.length > 0
          ? 'fill'
          : 'replace'
        : null
  );
  const plan = $derived(
    planMode
      ? planYear(style, undefined, undefined, {
          locked: planMode === 'fill' ? route.stays : [],
          anchors: resolveAnchors(anchors)
        })
      : null
  );
  // What the board draws faintly: the whole example, or just the suggestions.
  const ghostLegs = $derived(plan ? (planMode === 'fill' ? plan.added : plan.stays) : []);
  const ghostOcc = $derived(monthOccupancy(ghostLegs));
  // In ghost and replace modes the example stands in for the plan on the board.
  const exampleOnly = $derived(planMode === 'ghost' || planMode === 'replace');
  const planStats = $derived(plan ? routeStats(plan.stays) : null);
  const shownStats = $derived(planStats ?? stats);
  const planWhy = $derived(new Map((plan?.legs ?? []).map((l) => [l.key, legWhy(l, { style })])));

  // Nothing to fill any more (or the plan was emptied): the panel closes.
  $effect(() => {
    if (changeOpen && (previewing || route.stays.length === 0)) changeOpen = false;
  });

  function openChange() {
    planAction = emptyMonths.length ? 'fill' : 'replace';
    changeOpen = true;
    tick().then(() => {
      planHeadEl?.focus({ preventScroll: true });
      planEl?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
    });
  }

  function closeChange() {
    changeOpen = false;
    focusAfter(() => changeBtnEl);
  }

  function useExample() {
    if (!plan?.stays.length) return;
    const wasEmpty = route.stays.length === 0;
    track('year_example_use', { style, stays: plan.stays.length, replaced: !wasEmpty });
    replaceStays(plan.stays);
    changeOpen = false;
    selStart = -1;
    onundoable?.(wasEmpty ? { text: 'Example year added to your plan' } : {});
    focusAfter(() => headingEl);
  }

  function fillOpenMonths() {
    const added = plan?.added ?? [];
    if (!added.length) return;
    track('year_fill', { style, added: added.length, anchors: anchors.length });
    fillRoute(added);
    changeOpen = false;
    selStart = -1;
    onundoable?.();
    focusAfter(() => changeBtnEl);
  }

  function startEmpty() {
    exampleDismissed = true;
  }

  function addAnchor() {
    if (anchors.length >= MAX_ANCHORS) return;
    const held = new Set(anchors.map((a) => a.month));
    const open = planMode === 'fill' ? emptyMonths : MONTHS.map((_, m) => m);
    const month = open.find((m) => !held.has(m)) ?? open[0] ?? 0;
    const place = ANCHOR_PLACES.some((p) => p.id === 'europe') ? 'europe' : ANCHOR_PLACES[0]?.id;
    anchors = [...anchors, { place, month }];
  }

  function removeAnchor(a) {
    anchors = anchors.filter((x) => x !== a);
  }

  const anchorLabel = (id) => ANCHOR_PLACES.find((p) => p.id === id)?.label ?? id;
  const areaPlaces = ANCHOR_PLACES.filter((p) => !p.id.startsWith('r:'));
  const regionPlaces = ANCHOR_PLACES.filter((p) => p.id.startsWith('r:'));
  const limitWords = $derived(
    [limits.schengen ? 'the Schengen limit' : '', limits.residency ? 'the 183-day limit' : ''].filter(Boolean).join(' and ')
  );

  // ── The city picker (adds to the visitor's own plan) ──
  let selStart = $state(-1);
  let dur = $state(1);
  let query = $state('');

  const freeRun = (from) => openRun(from, occ);

  // Where the next stay would go: the picked month (or the next open one).
  const prospect = $derived.by(() => {
    const start = selStart >= 0 && occ[selStart] === null ? selStart : nextOpenMonth(selStart, occ);
    if (start < 0) return null;
    return { start, len: Math.max(1, Math.min(dur, freeRun(start))) };
  });
  const prospectMonths = $derived(new Set(prospect ? stayMonths(prospect) : []));
  const windowWords = $derived(prospect ? rangeWords(prospect.start, prospect.len) : '');

  const ctx = $derived(filterCtx(prospect?.start ?? 0));
  // A stay passes when every month of it passes every set filter. With the
  // year full there is no window, so only the filters that ignore the month apply.
  const filteredCities = $derived(
    cities.filter((c) => stayPassesFilters(c, prospect?.start ?? 0, prospect?.len ?? 0, ctx, yearFilters))
  );
  const setFilters = $derived(activeFilters(ctx, yearFilters));
  // Tags only for filters inside More filters (a set main filter shows on its pill).
  const taggedFilters = $derived(setFilters.filter((f) => placementOf(f, ctx, yearFilters) !== 'primary'));

  const targetMonths = $derived(prospect ? stayMonths(prospect) : emptyMonths.length ? emptyMonths : [...Array(12).keys()]);

  const pickerList = $derived.by(() => {
    const q = query.trim().toLowerCase();
    let list = filteredCities;
    if (q) list = list.filter((c) => (c.name + ' ' + c.country + ' ' + c.region).toLowerCase().includes(q));
    const target = targetMonths;
    const score = (c) => target.reduce((a, m) => a + qolFor(c, m), 0) / target.length;
    const cost = (c) => target.reduce((a, m) => a + cityCost(c.months[m]), 0) / target.length;
    return list
      .map((c) => ({ c, s: score(c), cost: cost(c) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 30)
      .map(({ c, s, cost }) => {
        // Warn (never block) when this pick would break a stay limit that is on.
        const v = limits.schengen && c.schengen && prospect ? schengenCheckAdd(route.stays, { key: c.key, ...prospect }) : null;
        const r = limits.residency && prospect ? countryCheckAdd(route.stays, { key: c.key, ...prospect }) : null;
        return {
          c,
          s,
          cost,
          why: prospect ? pickWhy(c, prospect, route.stays, limits) : '',
          breach: !!v?.breach,
          tight: !!v?.caution,
          resOver: r?.state === 'over',
          resDays: r?.days ?? 0
        };
      });
  });

  function addStay(key) {
    if (!prospect) return;
    const r = addCity(key, { start: prospect.start, len: prospect.len });
    if (!r.ok) return;
    onundoable?.();
    const next = (r.start + r.len) % 12;
    selStart = occ[next] === null && freeRun(next) > 0 ? next : -1;
  }

  // ── Board scroll fade (narrow desktop widths) ──
  let scrollEl = $state(null);
  let canScrollRight = $state(false);
  function updateScroll() {
    if (!scrollEl) return;
    canScrollRight = scrollEl.scrollWidth - scrollEl.clientWidth - scrollEl.scrollLeft > 4;
  }
  $effect(() => {
    boardOcc;
    requestAnimationFrame(updateScroll);
  });
  $effect(() => {
    window.addEventListener('resize', updateScroll);
    return () => window.removeEventListener('resize', updateScroll);
  });

  // ── Phones: a month list and a bottom-sheet picker ──
  let pickerOpen = $state(false);
  function openPicker(month) {
    selStart = month;
    pickerOpen = true;
  }
  function closePicker() {
    pickerOpen = false;
  }
  $effect(() => {
    if (!screen.mobile) pickerOpen = false;
  });
  function addFromPicker(key) {
    addStay(key);
    if (selStart < 0) closePicker();
  }
  function pickMonth(m) {
    if (occ[m] !== null) return;
    selStart = m;
  }
  function stepMonth(dir) {
    const cur = prospect ? prospect.start : selStart >= 0 ? selStart : 0;
    for (let i = 1; i <= 12; i++) {
      const m = (cur + dir * i + 144) % 12;
      if (occ[m] === null) {
        selStart = m;
        return;
      }
    }
  }

  const overview = $derived(
    (exampleOnly ? monthOccupancy(plan.stays) : planMode === 'fill' ? monthOccupancy([...route.stays, ...ghostLegs]) : boardOcc).map((o, m) => {
      if (!o) return { m, filled: false, band: 'none' };
      const c = cityByKey.get(o.key);
      return { m, filled: true, band: band(qolFor(c, m)) };
    })
  );

  function scrollToMonth(m) {
    const el = typeof document !== 'undefined' && document.getElementById(`myr-m-${m}`);
    el?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'center' });
  }

  function dropWomensSafety() {
    prefs.womensSafety = false;
    saveSettings();
  }
</script>

<section class="wrap">
  <header class="view-head">
    <div class="head-left">
      {#if previewing}
        <p class="kicker">Read only</p>
        <h1 tabindex="-1" bind:this={headingEl}>Shared plan<span class="dot">.</span></h1>
        {#if sharedName}<p class="shared-name">{sharedName}</p>{/if}
      {:else}
        <h1 tabindex="-1" bind:this={headingEl}>My year<span class="dot">.</span></h1>
        <PlanSwitcher bind:this={switcher} onundoable={() => onundoable?.()} onswitch={() => (selStart = -1)} />
      {/if}
      {#if undoNow && !toastShown}
        <button type="button" class="linkbtn undolink" onclick={undoFromLink}>Undo: {undoNow.label}</button>
      {/if}
      <span class="sr-only" role="status">{undoNow ? '' : undoSaid}</span>
    </div>
    {#if !previewing && route.stays.length > 0}
      <div class="head-right">
        <button type="button" class="chip share" class:on={copied} onclick={shareRoute}>
          {#if copied}
            <svg class="shareicon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
            Link copied
          {:else}
            <svg class="shareicon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" y1="2" x2="12" y2="15" /></svg>
            Share this plan
          {/if}
        </button>
        <button type="button" class="chip share" class:on={textCopied} onclick={copyPlanText} title="Copy the plan as plain text, with its link">
          {textCopied ? 'Text copied' : 'Copy as text'}
        </button>
        <button type="button" class="chip clear" onclick={clearAll}>Clear plan</button>
      </div>
    {/if}
  </header>

  {#if previewing}
    <div class="previewbar">
      <div class="preview-msg">
        <span class="preview-sub">Someone shared this plan with you. Nothing changes in your own plans unless you save it.</span>
        <span class="preview-sub quiet">
          {pricesFor} Change in {#if onsettings}<button type="button" class="linkbtn" onclick={onsettings}>Settings</button>{:else}Settings{/if}.
        </span>
        {#if !sameId && plansFull}
          <span class="preview-sub warn">You have {MAX_PLANS} plans, the most this device keeps. Delete one to save this plan.</span>
          <PlanSwitcher bind:this={switcher} onundoable={() => onundoable?.()} onswitch={() => (selStart = -1)} />
        {/if}
      </div>
      <div class="preview-act">
        {#if sameId}
          <span class="preview-have">You already have this plan.</span>
          <button type="button" class="chip adopt" onclick={openSame}>Open it</button>
        {:else if plansFull}
          <button type="button" class="chip adopt" onclick={openPlanList}>Open the plan list</button>
        {:else}
          <button type="button" class="chip adopt" onclick={saveShared}>Save to my plans</button>
        {/if}
        <button type="button" class="chip" onclick={closeShared}>{hasAnyStays ? 'Close' : 'Start my own year'}</button>
      </div>
    </div>
  {/if}

  {#if planMode}
    <div class="seedstrip" bind:this={planEl}>
      <div class="seed-copy">
        {#if planMode === 'ghost'}
          <p class="seed-head">Plan where to be, month by month.</p>
          <p class="seed-sub">My year holds one city for each stretch of the year. Here is an example year. Use it as your plan, or start empty.</p>
        {:else}
          <p class="seed-head" tabindex="-1" bind:this={planHeadEl}>Change this plan</p>
          {#if emptyMonths.length}
            <div class="seg actseg" role="group" aria-label="What to change">
              <button type="button" class="segbtn" class:on={planMode === 'fill'} aria-pressed={planMode === 'fill'} onclick={() => (planAction = 'fill')}>Fill the open months</button>
              <button type="button" class="segbtn" class:on={planMode === 'replace'} aria-pressed={planMode === 'replace'} onclick={() => (planAction = 'replace')}>Replace with an example</button>
            </div>
          {/if}
          <p class="seed-sub">
            {planMode === 'fill'
              ? `Your stays stay where they are. The faint stays fill the ${monthsWord(emptyMonths.length)} left open.`
              : 'The faint stays are an example year. Using it replaces this plan. You can undo it.'}
          </p>
        {/if}
      </div>

      <div class="seed-right">
        <p class="seed-lbl">Planning style</p>
        <div class="seed-styles" role="group" aria-label="Planning style">
          {#each styles as st (st.id)}
            <button type="button" class="seedchip" class:on={style === st.id} aria-pressed={style === st.id} onclick={() => (seedStyle = st.id)}>{st.label}</button>
          {/each}
        </div>
        <p class="why-blurb">{styleBlurb(style, limits)}</p>

        <div class="anchor-row">
          {#if anchors.length}
            <span class="anchor-lbl">Must be in</span>
            {#each anchors as a (a)}
              <span class="anchor">
                <select class="anchor-sel" bind:value={a.place} aria-label="Place">
                  <optgroup label="Areas">
                    {#each areaPlaces as p (p.id)}<option value={p.id}>{p.label}</option>{/each}
                  </optgroup>
                  <optgroup label="Regions">
                    {#each regionPlaces as p (p.id)}<option value={p.id}>{p.label}</option>{/each}
                  </optgroup>
                </select>
                <span class="anchor-in">in</span>
                <select class="anchor-sel" bind:value={a.month} aria-label="Month">
                  {#each MONTHS as mon, m}
                    <option value={m} disabled={planMode === 'fill' && occ[m] !== null}>{mon}</option>
                  {/each}
                </select>
                <button type="button" class="anchor-x" aria-label="Remove {anchorLabel(a.place)} in {MONTHS[a.month]}" onclick={() => removeAnchor(a)}><span aria-hidden="true">×</span></button>
              </span>
            {/each}
          {/if}
          {#if anchors.length < MAX_ANCHORS}
            <button type="button" class="anchor-add" onclick={addAnchor}>+ I must be in…</button>
          {/if}
        </div>

        {#each plan.unmet as u (u.month)}
          <p class="anchor-miss" role="note">No city in {u.label} fits {MONTH_NAMES[u.month]} with this style{limitWords ? ` and ${limitWords}` : ''}.</p>
        {/each}
        {#if planMode === 'fill' && plan.open.length > 0}
          <p class="anchor-miss">{monthsWord(plan.open.length)} stay open: nothing else fits.</p>
        {/if}

        <button type="button" class="why-toggle" aria-expanded={whyOpen} aria-controls="myr-why" onclick={() => (whyOpen = !whyOpen)}>
          Why these cities<span aria-hidden="true">{whyOpen ? ' ▴' : ' ▾'}</span>
        </button>
        <div class="why-panel" id="myr-why" hidden={!whyOpen}>
          {#if plan.legs.length}
            <ol class="why-list">
              {#each plan.legs as leg (leg.key)}
                <li>
                  <span class="num">{rangeLabel(leg.start, leg.len)}</span>
                  <strong>{shortName(cityByKey.get(leg.key)?.name ?? leg.key)}</strong>: {planWhy.get(leg.key)}
                </li>
              {/each}
            </ol>
          {:else}
            <p class="why-blurb">Nothing fits the open months with this style.</p>
          {/if}
        </div>

        <div class="seed-act">
          {#if planMode === 'fill'}
            <button type="button" class="chip use-example" onclick={fillOpenMonths} disabled={!plan.added.length}>Add {staysWord(plan.added.length)}</button>
            <button type="button" class="chip start-blank" onclick={closeChange}>Cancel</button>
          {:else if planMode === 'replace'}
            <button type="button" class="chip use-example" onclick={useExample} disabled={!plan.stays.length}>Use this example</button>
            <button type="button" class="chip start-blank" onclick={closeChange}>Cancel</button>
          {:else}
            <button type="button" class="chip use-example" onclick={useExample} disabled={!plan.stays.length}>Use this example</button>
            <button type="button" class="chip start-blank" onclick={startEmpty}>Start empty</button>
          {/if}
        </div>
      </div>
    </div>
  {/if}

  <!-- The two stay-limit pills (each opens its short panel) and the 183-day
       caution, shared by the board and the phone list. -->
  {#snippet limitPills()}
    {#if showSch || showCty}
      <div class="limits" role="group" aria-label="Stay limits">
        {#if showSch}
          <button type="button" class="lpill sch" class:bad={sch.breach} class:tight={schTight && !sch.breach} onclick={() => (limitsPanel = 'schengen')}>
            <span class="lp-k">◆ Schengen</span>
            <strong class="num">{sch.breach ? `${sch.worst} days · limit 90` : sch.caution ? `${sch.worst} of 90, tight` : `${sch.worst} of 90 days`}</strong>
            <span class="lp-state">{schState}</span>
          </button>
        {/if}
        {#if showCty}
          <button type="button" class="lpill cty" class:near={cty.state === 'near'} class:over={cty.state === 'over'} onclick={() => (limitsPanel = 'residency')}>
            <span class="lp-k">Longest in one country</span>
            <strong class="num">{cty.top.country}, {cty.top.days} days</strong>
            {#if cty.state !== 'ok'}<span class="lp-state">{cty.state === 'over' ? 'Over 183' : 'Close to 183'}</span>{/if}
          </button>
        {/if}
      </div>
      {#if ctyOver}
        <p class="cty-caution" role="note">
          <strong>{ctyOver.country} has <span class="num">{ctyOver.days}</span> days.</strong>
          Many countries treat about 183 days in a year as the mark for tax residency. A planning signal, not tax advice.
        </p>
      {/if}
    {/if}
  {/snippet}

  {#snippet scoreLine(s, compact = false)}
    <div class={compact ? 'mstats' : 'totals'} class:ghost={planMode}>
      {#if planMode}<span class="ghost-tag">{planMode === 'fill' ? 'With the faint stays' : 'Example year'}</span>{/if}
      {#if compact}
        <span class="mstat"><strong class="num">{Math.round(s.avgQol) || '0'}</strong> average Score <ScoreInfo /></span>
        <span class="mstat"><strong class="num">{s.months ? fmtMoney(s.avgCost) : '0'}</strong> a month {prefs.party === 'couple' ? 'for two' : 'for one'}</span>
      {:else}
        <div class="tot"><span class="num tv">{s.months ? Math.round(s.avgQol) : '0'}</span><span class="tk">average Score <ScoreInfo /></span></div>
        <div class="tot"><span class="num tv">{s.months ? fmtMoney(s.avgCost) : '0'}</span><span class="tk">a month {prefs.party === 'couple' ? 'for two' : 'for one'}</span></div>
        <div class="tot"><span class="num tv">{s.months ? fmtMoney(s.totalCost) : '0'}</span><span class="tk">{s.months ? `${s.months}-month total` : 'total'}</span></div>
        <div class="tot"><span class="num tv">{s.festivals}</span><span class="tk">major festivals</span></div>
      {/if}
      {#if prefs.womensSafety}
        <span class="wstag">{WOMENS_SAFETY_TAG}<button type="button" class="wstag-x" aria-label="Remove: {WOMENS_SAFETY_TAG}" onclick={dropWomensSafety}>×</button></span>
      {/if}
    </div>
  {/snippet}

  {#snippet staySea(stay)}
    {@const c = cityByKey.get(stay.key)}
    {@const r = seaRange(stay)}
    {#if r}<span class="sea num">≋ {r}</span>{:else}<WaterChip city={c} month={stay.start} />{/if}
  {/snippet}

  <!-- A faint, inert row for a stay the planner would add (phone list). -->
  {#snippet ghostRow(stay)}
    {@const c = cityByKey.get(stay.key)}
    {@const why = planWhy.get(stay.key)}
    <li class="mrow filled ghost" class:schengen={isSch(c)} id="myr-m-{stay.start}" aria-hidden="true">
      <div class="mrow-head">
        <span class="mname">{c.name}{#if isSch(c)}<span class="dia">&nbsp;◆</span>{/if}</span>
        <span class="mscore num">{Math.round(stayAvg(stay))}</span>
      </div>
      <p class="mmeta num">{rangeLabel(stay.start, stay.len)} · {monthsWord(stay.len)} · about {fmtMoney(stayCostAvg(stay))} a month</p>
      {#if why}<p class="mwhy">{why}</p>{/if}
      <div class="mstrip"><MonthStrip cells={stripCells(c)} frameFrom={stay.start} frameLen={stay.len} /></div>
    </li>
  {/snippet}

  {#if !screen.mobile}
    <div class="board" class:fill={planMode === 'fill'}>
      <div class="boardscroll-wrap" class:more={canScrollRight}>
        <div class="boardscroll" bind:this={scrollEl} onscroll={updateScroll}>
          <div class="months num">
            {#each MONTH_LETTERS as l, i}
              <span class:sel={!previewing && !exampleOnly && i === prospect?.start && selStart >= 0}>{l}</span>
            {/each}
          </div>

          <div class="timeline">
            {#if !exampleOnly}
              {#each boardOcc as o, i}
                {#if o === null && !previewing && !ghostOcc[i]}
                  <button
                    type="button"
                    class="gap"
                    class:sel={i === selStart}
                    style="grid-column: {i + 1} / span 1"
                    onclick={() => (selStart = selStart === i ? -1 : i)}
                    aria-label="Plan {MONTH_NAMES[i]}"
                    aria-pressed={i === selStart}
                  >+</button>
                {:else if o === null && !ghostOcc[i]}
                  <div class="gap empty" style="grid-column: {i + 1} / span 1" aria-hidden="true"></div>
                {/if}
              {/each}
            {/if}
            {#each ghostLegs as stay (stay.key)}
              {@const c = cityByKey.get(stay.key)}
              {#each segments(stay) as seg}
                <div class="stay ghost" class:schengen={isSch(c)} style="grid-column: {seg.from + 1} / span {seg.len}" aria-hidden="true">
                  {#if seg.head}
                    <span class="stayname">{c.name}</span>
                    <span class="stayfoot"><span class="stayq num">{Math.round(stayAvg(stay))}</span></span>
                  {:else}
                    <span class="cont">↪ {c.name}</span>
                  {/if}
                </div>
              {/each}
            {/each}
            {#if !exampleOnly}
              {#each boardStays as stay (stay)}
                {@const c = cityByKey.get(stay.key)}
                {#each segments(stay) as seg}
                  <div class="stay" class:schengen={isSch(c)} class:hazard={stayHazard(stay)} style="grid-column: {seg.from + 1} / span {seg.len}">
                    {#if seg.head}
                      <button type="button" class="stayname" onclick={() => onopen(c.key, { month: stay.start })}>{c.name}</button>
                      {#if swimOn}<span class="staysea">{@render staySea(stay)}</span>{/if}
                      {#if stayValue(stay)}<span class="stayval"><GoodValueTag /></span>{/if}
                      {#if !previewing}
                        <button type="button" class="x" aria-label="Remove {c.name}" onclick={() => removeOne(stay)}>×</button>
                      {/if}
                      <span class="stayfoot">
                        <span class="stayq num">{Math.round(stayAvg(stay))}</span>
                        {#if previewing}
                          <span class="dur-val num">{stay.len} mo</span>
                        {:else}
                          <button type="button" class="edit" aria-label="Edit the {c.name} stay" onclick={() => editOne(stay)}>Edit</button>
                        {/if}
                      </span>
                    {:else}
                      <span class="cont">↪ {c.name}</span>
                    {/if}
                  </div>
                {/each}
              {/each}
            {/if}
          </div>
        </div>
      </div>

      {#if !previewing && route.stays.length === 0 && !ghostMode}
        <p class="board-hint">Pick a month above, then choose a city from the list below.</p>
      {/if}

      {#if !exampleOnly}{@render limitPills()}{/if}

      {#if !previewing && route.stays.length > 0}
        <div class="progress" class:done={yearComplete}>
          {#if yearComplete}
            <span class="progress-done">✓ Your year is complete{#if stats.festivals}, with {stats.festivals} major {stats.festivals === 1 ? 'festival' : 'festivals'}{/if}</span>
          {:else}
            <div class="progress-track"><span class="progress-fill" style="width: {(monthsPlanned / 12) * 100}%"></span></div>
            <span class="progress-label num">{monthsPlanned} of 12 months planned</span>
          {/if}
          {#if !changeOpen}
            <button type="button" class="chip fill-btn" bind:this={changeBtnEl} onclick={openChange}>Change this plan</button>
          {/if}
        </div>
      {/if}

      {@render scoreLine(shownStats)}
    </div>
  {:else}
    <div class="myr-m">
      <div class="ov" role="group" aria-label="Year overview. Tap a month to jump to it">
        {#each overview as cell}
          <button
            type="button"
            class="ovcell band-{cell.band}"
            class:filled={cell.filled}
            class:sel={!previewing && cell.m === selStart}
            aria-label="{MONTH_NAMES[cell.m]}{cell.filled ? '' : ', open'}"
            onclick={() => scrollToMonth(cell.m)}
          ><span class="ovl">{MONTHS[cell.m]}</span></button>
        {/each}
      </div>

      {@render scoreLine(shownStats, true)}
      {#if !exampleOnly}{@render limitPills()}{/if}

      {#if !previewing && route.stays.length > 0}
        <div class="progress mprogress" class:done={yearComplete}>
          {#if yearComplete}
            <span class="progress-done">✓ Your year is complete</span>
          {:else}
            <div class="progress-track"><span class="progress-fill" style="width: {(monthsPlanned / 12) * 100}%"></span></div>
            <span class="progress-label num">{monthsPlanned} of 12 months planned</span>
          {/if}
          {#if !changeOpen}
            <button type="button" class="chip fill-btn" bind:this={changeBtnEl} onclick={openChange}>Change this plan</button>
          {/if}
        </div>
      {/if}

      <ul class="mlist">
        {#if exampleOnly}
          {#each plan.stays as stay (stay.key)}
            {@render ghostRow(stay)}
          {/each}
        {:else}
          {#each boardOcc as o, m}
            {#if o === null}
              {@const g = planMode ? ghostOcc[m] : null}
              {#if g}
                {#if g.start === m}{@render ghostRow(g)}{/if}
              {:else}
                <li class="mrow empty" id="myr-m-{m}">
                  <div class="mrow-head"><span class="mmonth">{MONTH_NAMES[m]}</span><span class="mopen">open</span></div>
                  {#if !previewing}
                    <button type="button" class="madd" onclick={() => openPicker(m)}><span class="plus" aria-hidden="true">+</span> Add a city</button>
                  {/if}
                </li>
              {/if}
            {:else if o.start === m}
              {@const c = cityByKey.get(o.key)}
              <li class="mrow filled" class:schengen={isSch(c)} class:hazard={stayHazard(o)} id="myr-m-{m}">
                <div class="mrow-head">
                  <button type="button" class="mname" onclick={() => onopen(c.key, { month: o.start })}>{c.name}{#if isSch(c)}<span class="dia">&nbsp;◆</span>{/if}</button>
                  <span class="mscore num">{Math.round(stayAvg(o))}</span>
                </div>
                <p class="mmeta num">{rangeLabel(o.start, o.len)} · {monthsWord(o.len)} · about {fmtMoney(stayCostAvg(o))} a month{#if stayValue(o)}{' '}<span class="mval"><GoodValueTag /></span>{/if}</p>
                {#if swimOn}<p class="msea">{@render staySea(o)}</p>{/if}
                <div class="mstrip" class:keyed={festKeyAt === m}><MonthStrip cells={stripCells(c)} frameFrom={o.start} frameLen={o.len} /></div>
                {#if festKeyAt === m}<p class="mkey"><span aria-hidden="true">★</span> marks a month with a major festival.</p>{/if}
                {#if !previewing}
                  <div class="mrow-act">
                    <button type="button" class="medit" aria-label="Edit the {c.name} stay" onclick={() => editOne(o)}>Edit</button>
                    <button type="button" class="mremove" aria-label="Remove {c.name}" onclick={() => removeOne(o)}>Remove</button>
                  </div>
                {/if}
              </li>
            {/if}
          {/each}
        {/if}
      </ul>

      {#if !previewing && route.stays.length === 0 && !ghostMode}
        <p class="board-hint">Tap “Add a city” on any month to start.</p>
      {/if}
    </div>
  {/if}

  <!-- Print only: the stay list under the board, so a printed plan reads on
       its own (the board's names truncate and its controls don't print). -->
  {#if boardStays.length}
    <table class="printlist">
      <thead><tr><th>Months</th><th>City</th><th>Score</th><th>A month {prefs.party === 'couple' ? 'for two' : 'for one'}</th></tr></thead>
      <tbody>
        {#each [...boardStays].sort((a, b) => calendarOrder(a) - calendarOrder(b)) as stay (stay)}
          {@const c = cityByKey.get(stay.key)}
          <tr>
            <td>{rangeLabel(stay.start, stay.len)} · {stay.len} mo</td>
            <td>{c.name}, {c.country}{isSch(c) ? ' ◆' : ''}</td>
            <td class="num">{Math.round(stayAvg(stay))}</td>
            <td class="num">{fmtMoney(stayCostAvg(stay))}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}

  {#if !previewing}
    {#snippet pickerBody()}
      {#if !prospect}
        <!-- A full year: one line instead of a list of Add buttons that cannot add. -->
        <div class="picker">
          <p class="picker-full">Your year is full. Remove or edit a stay to add another.</p>
        </div>
      {:else}
      <div class="controls">
        <FilterBar view="year" values={yearFilters} {ctx} {cities} month={prospect?.start ?? 0} />
        <p class="fnote">Filters only limit which cities this list offers. They never change a Score.</p>
        <div class="fstatus">
          <span class="fcount num">{filteredCities.length === cities.length ? `All ${cities.length} cities` : `${filteredCities.length} of ${cities.length} cities match`}</span>
          {#each taggedFilters as f (f.id)}
            <span class="ftag">{chipText(f, ctx, yearFilters)}<button type="button" class="ftag-x" aria-label="Remove filter: {chipText(f, ctx, yearFilters)}" onclick={() => clearFilter(f.id, yearFilters)}>×</button></span>
          {/each}
          {#if setFilters.length}
            <button type="button" class="linkbtn" onclick={() => clearAllFilters(yearFilters)}>Clear filters</button>
          {/if}
        </div>
      </div>

      <div class="picker">
        <div class="pickhead">
          <h2>
            {#if prospect && selStart >= 0}Add a city for {windowWords}{:else if prospect}Best for your open months{:else}Your year is full{/if}
          </h2>
          <div class="pickctl">
            <div class="stayctl" role="group" aria-label="Stay length in months">
              <span class="stayctl-lbl">Stay</span>
              <div class="seg">
                {#each [1, 2, 3, 4, 5, 6] as n}
                  <button type="button" class="segbtn num" class:on={dur === n} aria-pressed={dur === n} onclick={() => (dur = n)}>{n}</button>
                {/each}
              </div>
              <span class="stayctl-unit">{dur === 1 ? 'month' : 'months'}</span>
            </div>
            <input type="search" placeholder={`Search ${cities.length} cities`} aria-label="Search cities" bind:value={query} />
          </div>
        </div>
        <p class="legend">
          <span class="lg-it"><span class="sw sw-great" aria-hidden="true"></span>great</span>
          <span class="lg-it"><span class="sw sw-good" aria-hidden="true"></span>good</span>
          <span class="lg-it"><span class="sw sw-ok" aria-hidden="true"></span>okay</span>
          <span class="lg-it"><span class="sw sw-bad" aria-hidden="true"></span>poor</span>
          {#if limits.schengen}<span class="lg-it">◆ Schengen</span>{/if}
          <span class="lg-it">★ major festival</span>
        </p>
        {#if pickerList.length === 0 && prospect}
          <p class="picker-empty">
            {query.trim() ? 'No cities match your search and filters.' : 'No city passes these filters for those months. Loosen one to see more.'}
            {#if setFilters.length}<button type="button" class="chip clear" onclick={() => clearAllFilters(yearFilters)}>Clear filters</button>{/if}
          </p>
        {/if}
        <ul class="rows">
          {#each pickerList as { c, s, cost, why, breach, tight, resOver, resDays } (c.key)}
            <li>
              <div class="rail">
                <span class="num rowq" title="Average Score over the months you would stay">{Math.round(s)}</span>
                <span class="railcost num" title="Average a month {prefs.party === 'couple' ? 'for two' : 'for one'}, over the months you would stay">{fmtMoney(cost)}<em>/mo</em></span>
              </div>
              <div class="rowbody">
                <div class="rowhead">
                  <button type="button" class="rowname" onclick={() => onopen(c.key, { month: prospect?.start })}>{c.name}</button>
                  <span class="rowsub">
                    {c.country}{isSch(c) ? ' ◆' : ''}
                    {#if breach || tight}
                      <span class="breachnote" class:tight={!breach}>· {breach ? 'would put you over 90 Schengen days' : 'tight on Schengen days'}</span>
                    {/if}
                    {#if resOver}
                      <span class="resnote">· {resDays} days in {c.country} this year</span>
                    {/if}
                  </span>
                </div>
                <div class="rowstrip">
                  <MonthStrip cells={stripCells(c)} selected={selStart} frameFrom={prospect ? prospect.start : -1} frameLen={prospect ? prospect.len : 0} muted={!prospect} />
                </div>
                {#if why}<p class="rowwhy">{why}</p>{/if}
              </div>
              <button type="button" class="add" class:warn={breach} onclick={() => addFromPicker(c.key)} disabled={!prospect} aria-label="Add {c.name}, {windowWords}">
                <span class="plus" aria-hidden="true">+</span>Add
              </button>
            </li>
          {/each}
        </ul>
      </div>
      {/if}
    {/snippet}

    {#if screen.mobile}
      {#if pickerOpen}
        <div class="picker-scrim">
          <button type="button" class="picker-scrim-back" aria-label="Close" tabindex="-1" onclick={closePicker}></button>
          <div class="picker-sheet" role="dialog" aria-modal="true" aria-label="Add a city to your plan" tabindex="-1" use:focusTrap={{ onescape: closePicker }} use:backClose={closePicker}>
            <div class="picker-grab" aria-hidden="true"></div>
            <div class="picker-top">
              <strong class="picker-title">{#if prospect}Add a city for {windowWords}{:else}Your year is full{/if}</strong>
              <button type="button" class="picker-done" onclick={closePicker}>Done</button>
            </div>
            {#if emptyMonths.length}
              <div class="pickcal" role="group" aria-label="Choose which month to fill">
                <button type="button" class="pickcal-nav" aria-label="Previous open month" onclick={() => stepMonth(-1)}>‹</button>
                <div class="pickcal-months">
                  {#each occ as o, m}
                    <button
                      type="button"
                      class="pcell"
                      class:filled={o !== null}
                      class:inwin={prospectMonths.has(m)}
                      class:start={prospect && prospect.start === m}
                      disabled={o !== null}
                      aria-label="{MONTH_NAMES[m]}{o !== null ? ', taken' : ''}"
                      aria-pressed={!!prospect && prospect.start === m}
                      onclick={() => pickMonth(m)}
                    >{MONTH_LETTERS[m]}</button>
                  {/each}
                </div>
                <button type="button" class="pickcal-nav" aria-label="Next open month" onclick={() => stepMonth(1)}>›</button>
              </div>
            {/if}
            <div class="picker-body">
              {@render pickerBody()}
            </div>
          </div>
        </div>
      {/if}
    {:else}
      {@render pickerBody()}
    {/if}
  {/if}

  {#if limitsPanel}
    <StayLimits
      kind={limitsPanel}
      {sch}
      {cty}
      onclose={() => {
        limitsPanel = null;
        // "This doesn't apply to me" removes the pill focus would go back to.
        focusAfter(() => (document.activeElement && document.activeElement !== document.body ? null : headingEl));
      }}
      onsettings={onsettings
        ? () => {
            limitsPanel = null;
            onsettings();
          }
        : null}
    />
  {/if}
</section>

<style>
  .wrap { padding-bottom: 70px; }

  .printlist { display: none; }

  /* ── Print: the board, its Schengen/country lines, totals and the stay
     list on one page; every control, the picker and the banners drop out. */
  @media print {
    .wrap { padding-bottom: 0; }

    .head-right, .previewbar, .seedstrip, .board-hint, .progress, .gap, .x, .controls, .picker, .mlist, .boardscroll-wrap::after {
      display: none !important;
    }

    .board {
      border-color: #bbb;
      break-inside: avoid;
      padding: 12px 14px;
    }

    .boardscroll { overflow: visible !important; }

    .boardscroll .months, .boardscroll .timeline { min-width: 0 !important; }

    /* Suggestions that are still being weighed are not part of the year. */
    .board.fill .stay.ghost { display: none !important; }

    /* ...and neither are the totals that count them (they would disagree with
       the printed stay list). */
    .totals.ghost, .mstats.ghost { display: none !important; }

    .stay, .ovcell {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .stayname { padding-right: 0; }

    .printlist {
      display: table;
      width: 100%;
      margin-top: 14px;
      border-collapse: collapse;
      font-size: 11pt;
      break-inside: avoid;
    }

    .printlist th {
      text-align: left;
      font-size: 9pt;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--ink-2);
      border-bottom: 1px solid #999;
      padding: 4px 8px 4px 0;
    }

    .printlist td {
      padding: 5px 8px 5px 0;
      border-bottom: 1px solid #ddd;
    }

    .printlist .num { text-align: right; }

    .printlist th:nth-child(n + 3) { text-align: right; }
  }

  /* Focus lands on the heading after a banner closes; no ring on a heading. */
  h1:focus { outline: none; }

  .head-right {
    display: flex;
    flex-wrap: wrap;
    align-items: flex-end;
    gap: 8px 12px;
  }

  .chip.clear { color: var(--terra-deep); }

  /* ── Seed strip + ghost example ──
     The empty planner opens to a faint, curated sample year instead of a wall of
     blank months. The strip explains the tool in one breath and offers the two
     paths: adopt the example, or start from scratch. A warm tint keeps it
     inviting and native to the paper palette. */
  .seedstrip {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
    column-gap: 28px;
    row-gap: 12px;
    align-items: start;
    margin: 16px 0 14px;
    padding: 18px 20px;
    background: rgb(var(--terra-rgb) / 0.06);
    border: 1px solid var(--line);
    border-radius: 14px;
  }

  /* Left: the pitch. Right: starting points, must-be-in, then the actions. */
  .seed-copy { min-width: 0; }

  .seed-right {
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 10px;
  }

  .seed-lbl {
    margin: 0;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--ink-3);
  }

  .actseg { margin: 10px 0 8px; flex-wrap: wrap; }

  .seed-head {
    margin: 0 0 4px;
    font-family: var(--display);
    font-size: 19px;
    font-weight: 580;
    line-height: 1.2;
    color: var(--ink);
  }

  .seed-sub { margin: 0; font-size: 13px; line-height: 1.5; color: var(--ink-2); max-width: 44ch; }

  .seed-act { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }

  /* Starter-style chooser: each chip re-seeds the ghost preview live. */
  .seed-styles {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .seedchip {
    border: 1px solid var(--line);
    background: var(--card);
    color: var(--ink-2);
    border-radius: 999px;
    padding: 5px 13px;
    font-size: 12.5px;
    font-weight: 500;
    white-space: nowrap;
    transition: all 0.13s ease;
  }

  .seedchip:hover:not(.on) { border-color: var(--ink-3); color: var(--ink); }

  .seedchip.on {
    background: var(--terra);
    border-color: var(--terra);
    color: var(--paper);
    font-weight: 600;
  }

  .chip.use-example {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
    font-weight: 600;
  }

  .chip.use-example:hover:not(:disabled) { background: var(--terra); border-color: var(--terra); }

  .chip.use-example:disabled { opacity: 0.5; cursor: not-allowed; }

  .chip.start-blank { color: var(--ink-2); }

  .anchor-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
    max-width: 100%;
  }

  .anchor-lbl { font-size: 12px; font-weight: 600; color: var(--ink-2); }

  .anchor {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    max-width: 100%;
  }

  .anchor-sel { min-width: 0; max-width: 100%; }

  .anchor-in { font-size: 12px; color: var(--ink-2); }

  .anchor-x {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    padding: 0;
    border: none;
    border-radius: 999px;
    background: none;
    font-size: 18px;
    line-height: 1;
    color: var(--ink-3);
    cursor: pointer;
  }

  .anchor-x:hover { color: var(--terra-deep); background: rgba(193, 79, 43, 0.1); }

  .anchor-add {
    padding: 4px 12px;
    border: 1px dashed var(--ink-3);
    border-radius: 999px;
    background: transparent;
    font: inherit;
    font-size: 12.5px;
    font-weight: 500;
    color: var(--ink-2);
    white-space: nowrap;
    cursor: pointer;
  }

  .anchor-add:hover { border-color: var(--ink); color: var(--ink); }

  .anchor-miss {
    margin: 0;
    padding: 6px 12px;
    border-left: 2px solid var(--terra);
    background: var(--terra-soft);
    border-radius: 0 6px 6px 0;
    font-size: 12.5px;
    line-height: 1.45;
    color: var(--ink-2);
  }

  .why-toggle {
    padding: 2px 0;
    border: none;
    background: none;
    font: inherit;
    font-size: 12px;
    color: var(--ink-2);
    text-decoration: underline dotted;
    text-underline-offset: 2px;
    cursor: pointer;
  }

  .why-toggle:hover { color: var(--ink); text-decoration-style: solid; }

  .why-panel {
    align-self: stretch;
    padding: 10px 12px;
    border: 1px solid var(--line-soft);
    border-radius: 8px;
    background: var(--card);
  }

  .why-blurb { margin: 0; font-size: 12px; line-height: 1.45; color: var(--ink-2); }

  .why-list {
    margin: 8px 0 0;
    padding: 0;
    list-style: none;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 12px;
    line-height: 1.45;
    color: var(--ink-2);
  }

  .why-list .num { margin-right: 4px; color: var(--ink-3); }

  .why-list strong { color: var(--ink); font-weight: 600; }

  /* Phones: one tight column, copy, starting points (two even columns),
     must-be-in, then the actions side by side. */
  @media (max-width: 700px) {
    .seedstrip {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 12px;
      padding: 16px;
    }

    .seed-sub { max-width: none; }

    .seed-styles {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px;
    }

    .seedchip { min-height: var(--tap); padding: 0 10px; }

    .seed-act .chip { flex: 1 1 0; justify-content: center; text-align: center; }
  }

  /* On touch these meet the 44px floor, as the shared .chip and select do. */
  @media (max-width: 700px) {
    .anchor-x { min-width: var(--tap); min-height: var(--tap); }

    .anchor-add, .why-toggle {
      min-height: var(--tap);
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
  }

  /* The ghost timeline/cards read as a preview, not live data: dimmed, slightly
     desaturated, and inert. */
  .stay.ghost {
    border-style: dashed;
    filter: saturate(0.6);
    pointer-events: none;
  }

  /* Totals/stats show the example's payoff while the ghost is up; a small tag
     marks them as illustrative so the numbers aren't mistaken for a saved year. */
  .ghost-tag {
    align-self: center;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    font-weight: 600;
    color: var(--terra-deep);
    background: rgb(var(--terra-rgb) / 0.1);
    border-radius: 999px;
    padding: 3px 9px;
  }

  .mrow.filled.ghost { border-style: dashed; filter: saturate(0.6); pointer-events: none; }

  /* The generator's one-line reason under a suggested stay (mobile). */
  .mwhy { margin: -5px 0 10px; font-size: 12px; line-height: 1.35; color: var(--ink-2); }

  /* ── Progress + milestone ──
     A filling bar (goal-gradient) while the year is partial; a quiet celebratory
     line once all 12 months are placed. */
  .progress {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    margin-top: 14px;
  }

  .fill-btn { flex-shrink: 0; white-space: nowrap; }

  .progress-track {
    flex: 1 1 60px;
    height: 6px;
    border-radius: 999px;
    background: var(--line-soft);
    overflow: hidden;
  }

  .progress-fill {
    display: block;
    height: 100%;
    border-radius: 999px;
    background: var(--teal);
    transition: width 0.3s ease;
  }

  .progress-label {
    flex-shrink: 0;
    font-size: 11.5px;
    color: var(--ink-3);
    white-space: nowrap;
  }

  .progress-done {
    font-family: var(--display);
    font-size: 14px;
    font-weight: 580;
    color: var(--teal);
  }

  .mprogress { margin: 12px 0 16px; }

  /* Standard share glyph (tray + up arrow) sits inline with the label, swapping
     to a check on copy. */
  .chip.share {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .shareicon { flex: none; }

  .chip.share.on {
    background: var(--teal);
    border-color: var(--teal);
    color: var(--paper);
  }

  /* Shared-itinerary banner: a calm, distinct strip above the board so a visitor
     immediately reads "this isn't mine yet" and sees how to make it theirs. */
  .previewbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-top: 16px;
    padding: 12px 16px;
    background: var(--schengen-soft);
    border: 1px solid var(--line);
    border-radius: 12px;
  }

  .preview-msg { display: flex; flex-direction: column; gap: 2px; }

  .preview-sub { font-size: 12.5px; color: var(--ink-2); }

  .preview-act { display: flex; gap: 8px; flex-shrink: 0; }

  .chip.adopt {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
    font-weight: 600;
  }

  .chip.adopt:hover { background: var(--terra); border-color: var(--terra); }

  /* Empty months render as quiet placeholders (no + affordance) in preview. */
  .gap.empty {
    border-style: dashed;
    opacity: 0.5;
    pointer-events: none;
  }

  .board {
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 16px;
    padding: 18px 20px 16px;
  }

  .boardscroll-wrap {
    position: relative;
  }

  /* Right-edge fade: appears only while more months sit off-screen. */
  .boardscroll-wrap::after {
    content: '';
    position: absolute;
    inset: 0 0 0 auto;
    width: 44px;
    pointer-events: none;
    background: linear-gradient(to right, transparent, var(--card));
    opacity: 0;
    transition: opacity 0.2s ease;
  }

  .boardscroll-wrap.more::after {
    opacity: 1;
  }

  @media (max-width: 600px) {
    .boardscroll {
      overflow-x: auto;
      -webkit-overflow-scrolling: touch;
    }

    .boardscroll .months, .boardscroll .timeline {
      min-width: 560px;
    }
  }

  .months {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 4px;
    font-size: 11px;
    color: var(--ink-3);
    text-align: center;
    margin-bottom: 6px;
  }

  .months .sel { color: var(--terra); font-weight: 600; }

  .timeline {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    grid-auto-flow: dense;
    gap: 4px;
    min-height: 58px;
  }

  .gap {
    border: 1.5px dashed var(--line);
    background: transparent;
    border-radius: 9px;
    color: var(--ink-3);
    font-size: 16px;
    min-height: 54px;
    transition: all 0.13s ease;
  }

  .gap:hover, .gap.sel { border-color: var(--terra); color: var(--terra); background: rgb(var(--terra-rgb) / 0.06); }

  .stay {
    position: relative;
    background: var(--teal-soft);
    border: 1px solid var(--teal);
    border-radius: 9px;
    min-height: 54px;
    padding: 7px 9px;
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 3px;
    overflow: hidden;
  }

  /* Score, then Edit (or the length in a shared plan); wraps in a one-month stay. */
  .stayfoot {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    gap: 0 4px;
    margin-top: auto;
  }

  .stay.schengen { background: var(--schengen-soft); border-color: var(--schengen); }

  .stay.hazard { box-shadow: inset 0 0 0 2px rgb(var(--terra-rgb) / 0.5); }

  .stayname {
    background: none;
    border: none;
    padding: 0 14px 0 0;
    overflow-wrap: anywhere;
    font-family: var(--sans);
    font-weight: 650;
    font-size: 12px;
    color: var(--ink);
    text-align: left;
    line-height: 1.2;
    text-decoration: underline transparent;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .stayname:hover { text-decoration-color: var(--ink-2); }

  .stayq {
    font-size: 11px;
    color: var(--ink-2);
  }

  .x {
    position: absolute;
    top: 3px;
    right: 5px;
    background: none;
    border: none;
    color: var(--ink-3);
    font-size: 15px;
    line-height: 1;
    padding: 2px;
  }

  .x:hover { color: var(--terra-deep); }

  .dur-val {
    font-size: 11px;
    color: var(--ink-2);
    padding: 0 1px;
  }

  /* Roomier tap targets on touch, where there's no hover to enlarge intent.
     These are dense, overlapping the compact stay card, so they land at 36px —
     comfortably past the WCAG 2.5.8 floor — rather than the full 44px tap target,
     which would steal taps from the stay name behind them. */
  @media (hover: none) {
    .x { min-width: 36px; min-height: 36px; }
  }

  @media (max-width: 700px) {
    .x { min-width: 36px; min-height: 36px; }
  }

  .cont { font-size: 11px; color: var(--ink-2); white-space: nowrap; }

  .cty-caution {
    margin: 8px 0 0;
    padding: 8px 12px;
    border-left: 2px solid var(--terra);
    background: var(--terra-soft);
    border-radius: 0 6px 6px 0;
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--ink-2);
  }

  .cty-caution strong { color: var(--terra-deep); font-weight: 600; }

  .board-hint {
    margin: 4px 0 10px;
    text-align: center;
    font-family: var(--display);
    font-style: italic;
    font-size: 13px;
    color: var(--ink-3);
  }

  .totals {
    display: flex;
    flex-wrap: wrap;
    gap: 26px;
    margin-top: 14px;
    padding-top: 14px;
    border-top: 1px solid var(--line-soft);
  }

  .tot { display: flex; flex-direction: column; }

  .tv { font-size: 19px; font-weight: 600; }

  .tk { font-size: 11px; letter-spacing: 0.07em; text-transform: uppercase; color: var(--ink-3); }

  /* Compact control bar: sort, then the same Regions and Refine pills as This
     month, with the count at the right. */
  .controls {
    display: flex;
    flex-direction: column;
    gap: 12px;
    margin-top: 22px;
  }

  .add {
    border: 1px solid var(--ink);
    background: var(--ink);
    color: var(--paper);
    border-radius: 999px;
    font-size: 12px;
    font-weight: 600;
  }

  .add {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 6px 15px 6px 12px;
    min-height: 32px;
  }

  /* The + glyph anchors the action visually; the word keeps it unambiguous. */
  .add .plus {
    font-size: 16px;
    font-weight: 500;
    line-height: 1;
    margin-top: -1px;
  }

  .add:hover:not(:disabled) { background: var(--terra); border-color: var(--terra); }

  .add:disabled { opacity: 0.35; cursor: default; }

  /* Breach-aware Add: warn (terracotta outline) but stay clickable. */
  .add.warn {
    background: transparent;
    color: var(--terra-deep);
    border-color: var(--terra);
  }

  .add.warn:hover:not(:disabled) {
    background: var(--terra);
    color: var(--paper);
  }

  .picker { margin-top: 26px; }

  .pickhead {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: center;
    gap: 12px;
    margin-bottom: 10px;
  }

  h2 { font-size: var(--h2); font-weight: 580; }

  .pickctl { display: flex; align-items: center; gap: 14px; font-size: 12.5px; color: var(--ink-2); }

  .pickctl input { width: 200px; }

  /* Stay length as a segmented control: each months a tappable cell so the
     choice reads as a row of widths, echoing the window drawn on every strip. */
  .stayctl {
    display: flex;
    align-items: center;
    gap: 7px;
    white-space: nowrap;
  }

  .stayctl-lbl, .stayctl-unit { color: var(--ink-3); }

  .seg {
    display: inline-flex;
    border: 1px solid var(--line);
    border-radius: 8px;
    overflow: hidden;
    background: var(--paper-2);
  }

  .segbtn {
    border: none;
    background: transparent;
    color: var(--ink-2);
    padding: 4px 9px;
    font-size: 12.5px;
    line-height: 1;
    border-left: 1px solid var(--line);
  }

  .segbtn:first-child { border-left: none; }

  .segbtn:hover:not(.on) { background: rgb(var(--ink-rgb) / 0.06); color: var(--ink); }

  .segbtn.on {
    background: var(--ink);
    color: var(--paper);
    font-weight: 600;
  }

  @media (hover: none) {
    .segbtn { min-width: 32px; min-height: 30px; }
  }

  /* Sort + stay-length segments meet the tap floor on phone-width viewports. */
  @media (max-width: 700px) {
    .segbtn { min-width: 40px; min-height: var(--tap); }
  }

  .picker-full {
    margin: 0;
    padding: 14px 16px;
    border: 1px dashed var(--line);
    border-radius: 12px;
    font-size: 14px;
    color: var(--ink-2);
  }

  .picker-empty {
    margin: 14px 0;
    padding: 22px 0;
    text-align: center;
    border-top: 1px solid var(--line-soft);
    font-family: var(--display);
    font-style: italic;
    font-size: 13.5px;
    color: var(--ink-2);
  }

  .rows { list-style: none; margin: 0; padding: 0; }

  .rows li {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 16px;
    padding: 11px 0;
    border-top: 1px solid var(--line-soft);
  }

  /* Leading decision rail: the quality number over its $/mo, both framing the
     same booking window. Fixed width so every month strip aligns down the list. */
  .rail {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    min-width: 66px;
  }

  .railcost {
    font-size: 11.5px;
    font-weight: 500;
    color: var(--ink-2);
    line-height: 1;
  }

  .railcost em {
    font-style: normal;
    font-size: 11px;
    color: var(--ink-3);
  }

  /* Name over its country line; the strip runs full width beneath so the months
     get the most room and still align column-to-column down the list. */
  .rowbody {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 7px;
  }

  .rowhead {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    min-height: 18px;
  }

  .rowsub {
    font-size: 11px;
    color: var(--ink-3);
  }

  /* Stay-limit cues ride the country line so the city name keeps its width;
     the warn-styled Add button carries the louder signal. */
  .breachnote { margin-left: 2px; color: var(--terra-deep); font-weight: 600; }

  .breachnote.tight { color: var(--ink-2); }

  /* 183-day note: informational, so plain text in the tight-note ink (no link). */
  .resnote { margin-left: 2px; color: var(--ink-2); font-weight: 600; }


  .rowname {
    background: none;
    border: none;
    padding: 0;
    text-align: left;
    font-family: var(--sans);
    font-size: 13.5px;
    font-weight: 600;
    color: var(--ink);
  }

  .rowname:hover { color: var(--terra-deep); }

  .rowstrip { min-width: 0; }

  /* Why this city for the window: at most two lines so rows stay even. */
  .rowwhy {
    margin: 0;
    font-size: 12px;
    line-height: 1.35;
    color: var(--ink-2);
    display: -webkit-box;
    -webkit-box-orient: vertical;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    overflow: hidden;
  }

  /* Underlined in the same accent as the in-window month marker, so the line
     itself reads as "this number measures those months." */
  .rowq {
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
    border-bottom: 2px solid var(--terra);
    padding-bottom: 2px;
    line-height: 1;
  }

  /* ───────────────────── Mobile My year ─────────────────────
     A vertical month list + a bottom-sheet picker. These elements only render
     when screen.mobile is true, so the rules never touch the desktop board. */
  .myr-m { margin-top: 16px; }

  /* Year overview: 12 read-only cells for orientation; tap scrolls to a month.
     Two rows of six, so each cell is a 44px target even at 320 wide. */
  .ov {
    display: grid;
    grid-template-columns: repeat(6, minmax(44px, 1fr));
    gap: 4px;
    margin-bottom: 14px;
  }

  .ovcell {
    height: 44px;
    border: 1px dashed var(--line);
    border-radius: 6px;
    background: transparent;
    color: var(--ink-3);
    font-size: 11px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 0;
  }

  .ovcell.filled { border-style: solid; border-color: transparent; }

  .ovcell.filled.band-great { background: var(--band-great); color: var(--band-great-ink); }

  .ovcell.filled.band-good { background: var(--band-good); color: var(--band-good-ink); }

  .ovcell.filled.band-ok { background: var(--band-ok); color: var(--band-ok-ink); }

  .ovcell.filled.band-bad { background: var(--band-bad); color: var(--band-bad-ink); }

  .ovcell.sel { outline: 2px solid var(--terra); outline-offset: 1px; }

  /* Route stats as a compact pill row (replaces the desktop .totals on mobile). */
  .mstats {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    margin-bottom: 16px;
  }

  .mstat {
    display: inline-flex;
    align-items: baseline;
    gap: 5px;
    padding: 6px 12px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font-size: 11px;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--ink-3);
  }

  .mstat strong { font-size: 14px; font-weight: 600; color: var(--ink); text-transform: none; letter-spacing: 0; }

  /* The month list. */
  .mlist { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }

  .mrow {
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 13px 15px;
    background: var(--card);
    scroll-margin-top: 80px;
  }

  .mrow.empty {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    border-style: dashed;
    background: transparent;
    flex-wrap: wrap;
  }

  .mrow.filled { background: var(--teal-soft); border-color: var(--teal); }

  .mrow.filled.schengen { background: var(--schengen-soft); border-color: var(--schengen); }

  .mrow.filled.hazard { box-shadow: inset 0 0 0 2px rgb(var(--terra-rgb) / 0.4); }

  .mrow-head { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }

  .mmonth { font-family: var(--display); font-size: 18px; font-weight: 580; color: var(--ink); }

  .mopen { font-size: 11px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-3); }

  .mname {
    position: relative;
    background: none;
    border: none;
    padding: 0;
    text-align: left;
    font-family: var(--display);
    font-size: 18px;
    font-weight: 580;
    color: var(--ink);
    line-height: 1.15;
  }

  /* The 18px title is the open-city target; an invisible overlay extends its tap
     area to ~42px tall without shifting the row's baseline layout. */
  .mname::after {
    content: '';
    position: absolute;
    inset: -12px 0;
  }

  .mname .dia { color: var(--schengen); }

  .mscore { font-size: 15px; font-weight: 600; color: var(--ink); flex-shrink: 0; }

  .mmeta { margin: 5px 0 10px; font-size: 12px; color: var(--ink-2); }

  .mstrip { margin-bottom: 12px; }
  .mstrip.keyed { margin-bottom: 4px; }
  .mkey { margin: 0 0 10px; font-size: 11.5px; color: var(--ink-3); }

  .mrow-act { display: flex; align-items: center; justify-content: space-between; gap: 10px; }

  .mremove {
    min-height: 40px;
    padding: 0 16px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font-size: 13px;
    font-weight: 500;
    color: var(--terra-deep);
  }

  /* Empty-month primary action: full-width, comfortable. */
  .madd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    min-height: 44px;
    padding: 0 18px;
    border: 1px solid var(--ink);
    border-radius: 999px;
    background: var(--ink);
    color: var(--paper);
    font-size: 13.5px;
    font-weight: 600;
  }

  .madd .plus { font-size: 18px; line-height: 1; margin-top: -1px; }

  .mrow.empty .madd { flex: 0 0 auto; }

  /* ── City picker as a bottom sheet ── */
  .picker-scrim {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    align-items: flex-end;
    background: var(--scrim);
  }

  .picker-scrim-back {
    position: fixed;
    inset: 0;
    background: none;
    border: none;
    padding: 0;
    cursor: default;
  }

  .picker-sheet {
    position: relative;
    z-index: 1;
    display: flex;
    flex-direction: column;
    width: 100%;
    max-height: var(--sheet-max-h);
    background: var(--paper);
    border-radius: 18px 18px 0 0;
    border-top: 1px solid var(--line);
    box-shadow: 0 -10px 30px -16px rgb(var(--shade-rgb) / 0.5);
    outline: none;
  }

  .picker-grab {
    width: 40px;
    height: 4px;
    margin: 8px auto 0;
    border-radius: 999px;
    background: var(--line);
    flex-shrink: 0;
  }

  .picker-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px var(--pad-x);
    border-bottom: 1px solid var(--line-soft);
    flex-shrink: 0;
  }

  .picker-title { font-family: var(--display); font-size: 18px; font-weight: 580; color: var(--ink); }

  .picker-done {
    min-height: var(--tap);
    padding: 0 16px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font-size: 13.5px;
    font-weight: 600;
    color: var(--ink);
    flex-shrink: 0;
  }

  /* Pinned month bar: reinforces which month the picker is aimed at and lets you
     jump around or step ahead without closing the sheet. Sits below the title. */
  .pickcal {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 8px var(--pad-x) 10px;
    border-bottom: 1px solid var(--line-soft);
    flex-shrink: 0;
  }

  .pickcal-months {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    gap: 3px;
  }

  .pcell {
    height: 38px;
    border: 1px dashed var(--line);
    border-radius: 6px;
    background: transparent;
    color: var(--ink-3);
    font-size: 11px;
    font-weight: 600;
    padding: 0;
    transition: background 0.12s ease, border-color 0.12s ease, color 0.12s ease;
  }

  /* Occupied months read as quiet, taken slots — not selectable. */
  .pcell.filled {
    border-style: solid;
    background: var(--paper-2);
    opacity: 0.55;
  }

  /* The window the next stay will fill, with its first month as the anchor. */
  .pcell.inwin {
    border-style: solid;
    border-color: var(--terra);
    background: rgb(var(--terra-rgb) / 0.12);
    color: var(--terra-deep);
  }

  .pcell.start {
    background: var(--terra);
    border-color: var(--terra);
    color: var(--paper);
  }

  .pickcal-nav {
    flex-shrink: 0;
    min-width: 34px;
    height: 38px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    color: var(--ink-2);
    font-size: 18px;
    line-height: 1;
  }

  .pickcal-nav:active { background: var(--paper-2); }

  .picker-body {
    flex: 1 1 auto;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    padding: 0 var(--pad-x) calc(18px + var(--safe-b));
  }

  /* Tighten the reused desktop control markup for the sheet, and finally kill
     the fixed-width search that caused the original horizontal overflow. */
  .picker-body :global(.controls) { margin-top: 12px; }

  .picker-body :global(.picker) { margin-top: 16px; }

  /* The pinned sheet header already shows the "Fill …" title — drop the dupe. */
  .picker-body :global(.pickhead h2) { display: none; }

  .picker-body :global(.pickhead) { flex-direction: column; align-items: stretch; gap: 10px; }

  .picker-body :global(.pickctl) { flex-wrap: wrap; gap: 12px; }

  .picker-body :global(.pickctl input) { width: 100%; flex: 1 1 100%; min-height: 40px; }

  .picker-body :global(.add) { min-height: 40px; }
  .picker-body .stayctl { width: 100%; }
  .picker-body .stayctl .seg { flex: 1 1 auto; }
  .picker-body .stayctl .segbtn { flex: 1 1 0; min-width: 0; }

  .picker-body :global(.rows li) { padding: 13px 0; }
  /* ── 2026-12-31: plans, shared preview, stay limits, filters ── */
  .head-left { min-width: 0; }

  .shared-name {
    margin: 6px 0 0;
    font-size: 16px;
    font-weight: 600;
    color: var(--ink);
    overflow-wrap: anywhere;
  }

  .preview-sub.quiet { color: var(--ink-3); }
  .preview-sub.warn { color: var(--terra-deep); font-weight: 600; }
  .preview-act { flex-wrap: wrap; align-items: center; }
  .preview-have { font-size: 13px; font-weight: 600; color: var(--ink); }

  .linkbtn {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: var(--terra-deep);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }

  .linkbtn:hover { color: var(--terra); }

  /* Undo after the toast has gone: quiet, under the plan menu. */
  .undolink {
    display: flex;
    align-items: center;
    min-height: var(--tap);
    font-size: 13.5px;
    color: var(--ink-2);
    text-decoration-color: var(--line);
  }

  /* Stay limits: one pill per switched-on rule; each opens its panel. */
  .limits {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 14px;
  }

  .lpill {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 8px;
    min-height: 36px;
    padding: 6px 14px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font-size: 12.5px;
    color: var(--ink-2);
    text-align: left;
    --lp-accent: var(--ink-2);
  }

  .lpill:hover { border-color: var(--ink-3); }
  .lpill strong { font-size: 13.5px; font-weight: 600; color: var(--lp-accent); }
  .lp-k { font-weight: 600; color: var(--lp-accent); }

  .lp-state {
    font-size: 10.5px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--lp-accent);
  }

  .lpill.sch { --lp-accent: var(--schengen); border-color: var(--schengen); }
  .lpill.sch.tight { --lp-accent: var(--band-ok-text); border-color: var(--band-ok-text); }
  .lpill.sch.bad { --lp-accent: var(--band-bad-text); border-color: var(--band-bad); }
  .lpill.cty.near { border-color: var(--band-ok); }
  .lpill.cty.over { --lp-accent: var(--terra-deep); border-color: var(--terra); }

  .cty-caution {
    margin: 8px 0 0;
    padding: 8px 12px;
    border-left: 2px solid var(--terra);
    background: var(--terra-soft);
    border-radius: 0 6px 6px 0;
    font-size: 12.5px;
    line-height: 1.5;
    color: var(--ink-2);
  }

  .cty-caution strong { color: var(--terra-deep); font-weight: 600; }

  /* Women's safety: the one setting that changes scores, shown as a tag. */
  .wstag {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    align-self: center;
    padding: 2px 4px 2px 12px;
    border: 1px solid var(--terra);
    border-radius: 999px;
    background: var(--terra-soft);
    font-size: 12px;
    font-weight: 500;
    color: var(--terra-deep);
  }

  .wstag-x {
    width: 28px;
    height: 28px;
    border: none;
    background: none;
    border-radius: 999px;
    font-size: 16px;
    line-height: 1;
    color: var(--terra-deep);
  }

  .wstag-x:hover { background: rgb(var(--terra-rgb) / 0.12); }

  /* Sea temperature on a stay, when Swimming is on. */
  .sea {
    font: 500 11px/1.2 var(--mono);
    color: var(--schengen);
    white-space: nowrap;
  }

  .staysea { max-width: 100%; overflow: hidden; }

  /* Good value on a stay: the shared quiet tag, smaller on the board. */
  .stayval { display: flex; max-width: 100%; overflow: hidden; }
  .stayval :global(.gv) { font-size: 10.5px; padding: 0 5px; overflow: hidden; text-overflow: ellipsis; }
  .mval { margin-left: 4px; font-family: var(--sans); }

  .msea { margin: -4px 0 10px; }

  /* Edit on a board stay sits where the length control used to. */
  .edit {
    margin-right: -5px;
    padding: 2px 5px;
    border: none;
    border-radius: 5px;
    background: none;
    font-size: 11px;
    font-weight: 600;
    color: var(--ink-2);
    text-decoration: underline dotted;
    text-underline-offset: 2px;
  }

  .edit:hover { color: var(--ink); background: rgb(var(--ink-rgb) / 0.08); }

  @media (hover: none), (max-width: 700px) {
    .edit { min-width: 36px; min-height: 30px; }
  }

  .medit {
    min-height: 40px;
    padding: 0 18px;
    border: 1px solid var(--ink);
    border-radius: 999px;
    background: var(--card);
    font-size: 13px;
    font-weight: 600;
    color: var(--ink);
  }

  .mrow-act { justify-content: flex-start; }
  .mrow-act .mremove { margin-left: auto; }

  /* Filters: the shared bar, one plain line on what they do, and the tags. */
  .fnote { margin: 8px 0 0; font-size: 12.5px; color: var(--ink-3); }

  .fstatus {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
    margin-top: 8px;
    font-size: 12.5px;
  }

  .fcount { font-size: 12px; color: var(--ink-2); }

  .ftag {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 1px 2px 1px 10px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--paper-2);
    font-size: 12px;
    color: var(--ink);
  }

  .ftag-x {
    width: 26px;
    height: 26px;
    border: none;
    background: none;
    border-radius: 999px;
    font-size: 15px;
    line-height: 1;
    color: var(--ink-3);
  }

  .ftag-x:hover { color: var(--ink); background: rgb(var(--ink-rgb) / 0.08); }

  @media (max-width: 700px) {
    .ftag-x { width: 36px; height: 36px; }
    .fstatus .linkbtn { min-height: var(--tap); }
    .wstag-x { width: 36px; height: 36px; }
  }

  /* The picker's colour key, in the shared words. */
  .legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 14px;
    margin: 0 0 8px;
    font-size: 11px;
    color: var(--ink-3);
  }

  .lg-it { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
  .sw { width: 10px; height: 10px; border-radius: 3px; }
  .sw-great { background: var(--band-great); }
  .sw-good { background: var(--band-good); }
  .sw-ok { background: var(--band-ok); }
  .sw-bad { background: var(--band-bad); }
</style>
