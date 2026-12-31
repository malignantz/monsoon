<script>
  // "Add to my year": the one panel every surface uses to put a city in the
  // current plan (cards, rows, the city page, the comparison), and, in move
  // mode, to change an existing stay's start or length (Edit in My year).
  //
  // The visitor picks the start month (taken months are shown with whose stay
  // they hold and cannot be picked) and a length of 1 to 6 months, limited to
  // the open run from that start, so addCity and moveStay never have to bump,
  // trim or refuse anything.
  //
  // Props:
  //   key         the city
  //   month       the month the visitor was viewing (the default start)
  //   stayIndex   move mode: the index of the stay in route.stays (else -1)
  //   previewing  a shared plan is on show (the add still goes to their own plan)
  //   onclose()   close without changes
  //   ondone({ kind: 'add' | 'move', key })   after a change (App shows the toast)
  //   onopenyear()  the year is full: go to My year
  import { untrack } from 'svelte';
  import { cityByKey, qolFor, band, monthOccupancy, stayMonths } from './data.svelte.js';
  import { MONTHS, MONTH_NAMES } from './months.js';
  import { BAND_WORD } from './monthText.js';
  import { route, addCity, moveStay, planList, switchPlan, freeRun, nextOpenMonth } from './route.svelte.js';
  import { shortName } from './yearPlan.js';
  import { focusTrap } from './focusTrap.js';

  let { key, month = 0, stayIndex = -1, previewing = false, onclose, ondone, onopenyear } = $props();

  const uid = $props.id();
  const city = $derived(cityByKey.get(key));
  const name = $derived(shortName(city?.name ?? 'This city'));

  // Move mode holds the stay by index; if it is no longer there (another plan
  // was picked here), the panel falls back to adding.
  let moveIdx = $state(untrack(() => stayIndex));
  const moving = $derived(moveIdx >= 0 && route.stays[moveIdx]?.key === key ? route.stays[moveIdx] : null);
  const others = $derived(moving ? route.stays.filter((_, i) => i !== moveIdx) : route.stays);
  const occ = $derived(monthOccupancy(others));
  const full = $derived(occ.every((o) => o !== null));
  // The first stay of this city already in the plan (add mode only).
  const existingIdx = $derived(moving ? -1 : route.stays.findIndex((s) => s.key === key));
  const existing = $derived(existingIdx >= 0 ? route.stays[existingIdx] : null);

  const plans = $derived(planList());
  const currentPlan = $derived(plans.find((p) => p.current));
  const planName = (p) => (p?.name?.trim() ? p.name : 'My year');

  function firstStart() {
    if (moving) return moving.start;
    const o = monthOccupancy(route.stays);
    return o[month] === null ? month : nextOpenMonth(month, o);
  }

  let start = $state(-1);
  let len = $state(1);
  // Set once on open; then again whenever the plan under the panel changes.
  let seededFor = null; // plain: only the effect below reads it
  $effect(() => {
    const sig = `${currentPlan?.id}|${moving ? moveIdx : 'add'}`;
    if (sig === seededFor) return;
    seededFor = sig;
    start = firstStart();
    len = moving ? moving.len : 1;
  });

  const run = $derived(start >= 0 && occ[start] === null ? freeRun(start, occ) : 0);
  const maxLen = $derived(Math.max(6, moving?.len ?? 0));
  const lengths = $derived(Array.from({ length: maxLen }, (_, i) => i + 1));
  // Keep the length inside the open run from the start month.
  $effect(() => {
    if (run > 0 && len > run) len = run;
  });

  const picked = $derived(start >= 0 && run > 0 ? stayMonths({ start, len }) : []);
  const pickedSet = $derived(new Set(picked));
  const avgScore = $derived(
    picked.length && city ? Math.round(picked.reduce((a, m) => a + qolFor(city, m), 0) / picked.length) : 0
  );
  const rangeWords = (s, n) => (n > 1 ? `${MONTH_NAMES[s]} to ${MONTH_NAMES[(s + n - 1) % 12]}` : MONTH_NAMES[s]);
  const summary = $derived(picked.length ? `${name}, ${rangeWords(start, len)}` : '');
  const unchanged = $derived(!!moving && moving.start === start && moving.len === len);

  const cells = $derived(
    MONTHS.map((mon, m) => {
      const s = city ? qolFor(city, m) : 0;
      const o = occ[m];
      return {
        m,
        mon,
        score: Math.round(s),
        band: band(s),
        takenBy: o ? shortName(cityByKey.get(o.key)?.name ?? o.key) : null
      };
    })
  );

  function pickStart(m) {
    if (occ[m] !== null) return;
    start = m;
  }

  function confirm() {
    if (!picked.length) return;
    if (moving) {
      if (unchanged) return onclose();
      const r = moveStay(moveIdx, { start, len });
      if (r.ok) ondone?.({ kind: 'move', key });
      return;
    }
    const r = addCity(key, { start, len });
    if (r.ok) ondone?.({ kind: 'add', key });
  }

  function moveExisting() {
    moveIdx = existingIdx;
  }

  function choosePlan(e) {
    switchPlan(e.currentTarget.value);
    moveIdx = -1;
  }
</script>

<div class="atyscrim">
  <button type="button" class="atyback" aria-label="Close" tabindex="-1" onclick={onclose}></button>
  <div class="aty" role="dialog" aria-modal="true" aria-labelledby="{uid}-t" tabindex="-1" use:focusTrap={{ onescape: onclose }}>
    <div class="aty-grab" aria-hidden="true"></div>
    <div class="aty-head">
      <h2 id="{uid}-t">{moving ? `Change your ${name} stay` : `Add ${name} to my year`}</h2>
      <button type="button" class="aty-x" aria-label="Close" onclick={onclose}>×</button>
    </div>

    <div class="aty-plan">
      {#if plans.length > 1}
        <label class="aty-planpick">
          <span>{moving ? 'In' : 'Goes to'}</span>
          <select value={currentPlan?.id} onchange={choosePlan} aria-label="Plan">
            {#each plans as p (p.id)}
              <option value={p.id}>{planName(p)} ({p.months} of 12 months)</option>
            {/each}
          </select>
        </label>
      {:else}
        <p class="aty-to">{moving ? 'In' : 'Goes to'} <strong>{planName(currentPlan)}</strong></p>
      {/if}
      {#if previewing && !moving}
        <p class="aty-note">This goes to your own plan. The shared plan stays as it is.</p>
      {/if}
    </div>

    {#if existing}
      <div class="aty-have">
        <p>{name} is already in this plan, {rangeWords(existing.start, existing.len)}.</p>
        <button type="button" class="chip" onclick={moveExisting}>Move this stay</button>
      </div>
    {/if}

    {#if full}
      <div class="aty-full">
        <p>{moving ? 'There is no open month to move this stay to.' : 'Your year is full. Remove or shorten a stay to make room.'}</p>
        {#if !moving}<button type="button" class="chip" onclick={onopenyear}>Open My year</button>{/if}
      </div>
    {/if}

    <fieldset class="aty-set" disabled={full && !moving}>
      <legend>Start month</legend>
      <div class="aty-months">
        {#each cells as c (c.m)}
          <button
            type="button"
            class="mcell band-{c.band}"
            class:taken={!!c.takenBy}
            class:inrun={pickedSet.has(c.m)}
            class:first={c.m === start && picked.length > 0}
            disabled={!!c.takenBy}
            aria-pressed={c.m === start}
            aria-label="{MONTH_NAMES[c.m]}: {c.takenBy ? `taken by your ${c.takenBy} stay` : `${BAND_WORD[c.band]}, Score ${c.score}`}"
            onclick={() => pickStart(c.m)}
          >
            <span class="mc-mon">{c.mon}</span>
            {#if c.takenBy}
              <span class="mc-who">{c.takenBy}</span>
            {:else}
              <span class="mc-score num">{c.score}</span>
            {/if}
          </button>
        {/each}
      </div>
    </fieldset>

    <fieldset class="aty-set" disabled={!picked.length}>
      <legend>How long</legend>
      <div class="aty-len" role="group">
        {#each lengths as n (n)}
          <button
            type="button"
            class="lenbtn num"
            class:on={len === n}
            aria-pressed={len === n}
            disabled={n > run}
            aria-label="{n} {n === 1 ? 'month' : 'months'}"
            onclick={() => (len = n)}
          >{n}</button>
        {/each}
        <span class="len-unit">{len === 1 ? 'month' : 'months'}</span>
      </div>
      {#if picked.length && run < maxLen}
        <p class="aty-hint">{run === 1 ? 'Only this month is open here.' : `Up to ${run} months are open from ${MONTH_NAMES[start]}.`}</p>
      {/if}
    </fieldset>

    {#if summary}
      <p class="aty-sum" aria-live="polite"><strong>{summary}</strong> <span class="num">· Score {avgScore}</span></p>
    {/if}

    <div class="aty-act">
      <button type="button" class="chip primary" disabled={!picked.length} onclick={confirm}>
        {moving ? 'Save this stay' : 'Add to my year'}
      </button>
      <button type="button" class="chip" onclick={onclose}>Cancel</button>
    </div>
  </div>
</div>

<style>
  .atyscrim {
    position: fixed;
    inset: 0;
    z-index: 85; /* over the city sheet (70) and the comparison it can open from */
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background: var(--scrim);
  }

  .atyback {
    position: fixed;
    inset: 0;
    border: none;
    background: none;
    padding: 0;
    cursor: default;
  }

  .aty {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 520px;
    max-height: calc(100dvh - 32px);
    overflow-y: auto;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 18px;
    padding: 18px 22px 20px;
    box-shadow: 0 18px 44px -18px rgb(var(--shade-rgb) / 0.55);
    outline: none;
  }

  .aty-grab { display: none; }

  .aty-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
  }

  h2 {
    margin: 0;
    font-family: var(--display);
    font-size: 21px;
    font-weight: 580;
    line-height: 1.2;
    color: var(--ink);
  }

  .aty-x {
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    margin: -6px -8px 0 0;
    border: none;
    background: none;
    border-radius: 999px;
    font-size: 22px;
    line-height: 1;
    color: var(--ink-3);
  }

  .aty-x:hover { color: var(--ink); background: var(--paper-2); }

  .aty-plan { margin-top: 8px; }

  .aty-to,
  .aty-note,
  .aty-hint {
    margin: 0;
    font-size: 13px;
    color: var(--ink-2);
  }

  .aty-note,
  .aty-hint { margin-top: 4px; font-size: 12.5px; color: var(--ink-3); }

  .aty-to strong { color: var(--ink); font-weight: 600; }

  .aty-planpick {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13px;
    color: var(--ink-2);
  }

  .aty-planpick select { min-width: 0; flex: 1 1 auto; max-width: 100%; }

  .aty-have,
  .aty-full {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 8px 12px;
    margin-top: 12px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--paper-2);
    font-size: 13px;
    color: var(--ink-2);
  }

  .aty-full { background: var(--terra-soft); }
  .aty-have p,
  .aty-full p { margin: 0; flex: 1 1 200px; }

  .aty-set {
    margin: 16px 0 0;
    padding: 0;
    border: none;
    min-width: 0;
  }

  .aty-set:disabled { opacity: 0.5; }

  legend {
    padding: 0;
    margin-bottom: 8px;
    font-size: 12px;
    font-weight: 600;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--ink-3);
  }

  .aty-months {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 5px;
  }

  .mcell {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    min-height: 52px;
    padding: 4px 2px;
    border: 2px solid transparent;
    border-radius: 9px;
    font-size: 12px;
    line-height: 1.1;
    cursor: pointer;
  }

  .mcell.band-great { background: var(--band-great); color: var(--band-great-ink); }
  .mcell.band-good { background: var(--band-good); color: var(--band-good-ink); }
  .mcell.band-ok { background: var(--band-ok); color: var(--band-ok-ink); }
  .mcell.band-bad { background: var(--band-bad); color: var(--band-bad-ink); }

  .mc-mon { font-weight: 650; }
  .mc-score { font-size: 11.5px; opacity: 0.9; }

  .mcell.taken {
    background: var(--paper-2);
    color: var(--ink-3);
    border: 1px dashed var(--line);
    cursor: not-allowed;
  }

  .mc-who {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 10.5px;
  }

  .mcell.inrun { border-color: var(--ink); }
  .mcell.first { box-shadow: 0 0 0 2px var(--paper), 0 0 0 4px var(--ink); }
  .mcell:focus-visible { outline: 2px solid var(--terra); outline-offset: 2px; }

  .aty-len {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 5px;
  }

  .lenbtn {
    min-width: 40px;
    min-height: 36px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--card);
    color: var(--ink-2);
    font-size: 14px;
  }

  .lenbtn:hover:not(:disabled):not(.on) { border-color: var(--ink-3); color: var(--ink); }
  .lenbtn.on { background: var(--ink); border-color: var(--ink); color: var(--paper); font-weight: 600; }
  .lenbtn:disabled { opacity: 0.35; cursor: not-allowed; }

  .len-unit { margin-left: 4px; font-size: 13px; color: var(--ink-3); }

  .aty-sum {
    margin: 16px 0 0;
    font-size: 15px;
    color: var(--ink-2);
  }

  .aty-sum strong { color: var(--ink); font-weight: 600; }

  .aty-act {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 16px;
  }

  .aty-act .chip { min-height: 40px; padding: 0 18px; font-size: 13.5px; }

  .chip.primary {
    background: var(--ink);
    border-color: var(--ink);
    color: var(--paper);
    font-weight: 600;
  }

  .chip.primary:hover:not(:disabled) { background: var(--terra); border-color: var(--terra); }
  .chip.primary:disabled { opacity: 0.45; cursor: not-allowed; }

  /* Phones: a bottom sheet. */
  @media (max-width: 700px) {
    .atyscrim { align-items: flex-end; padding: 0; }

    .aty {
      max-width: none;
      max-height: var(--sheet-max-h);
      border-radius: 18px 18px 0 0;
      border-bottom: none;
      padding: 8px var(--pad-x) calc(18px + var(--safe-b));
    }

    .aty-grab {
      display: block;
      width: 40px;
      height: 4px;
      margin: 0 auto 10px;
      border-radius: 999px;
      background: var(--line);
    }

    .aty-x { width: var(--tap); height: var(--tap); }
    .mcell { min-height: 54px; }
    .lenbtn { min-width: var(--tap); min-height: var(--tap); }
    .aty-act .chip { flex: 1 1 0; min-height: var(--tap); }
  }
</style>
