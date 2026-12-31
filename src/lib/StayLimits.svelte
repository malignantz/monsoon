<script>
  // The short panel behind each stay-limit pill in My year: the rule in plain
  // words, this plan's numbers, and "This doesn't apply to me", which turns
  // that warning off (it can be turned back on in Settings).
  //
  // Props: kind 'schengen' | 'residency', sch (schengenCheck), cty
  // (countryCheck), onclose(), onsettings() (optional: opens Settings).
  import { prefs, saveSettings } from './data.svelte.js';
  import { RESIDENCY_DAYS } from './dayCount.js';
  import { focusTrap } from './focusTrap.js';
  import { backClose } from './backStack.js';
  import { track } from './analytics.js';
  import { MONTHS, MONTH_NAMES } from './months.js';
  import { syncStayLimitFilters } from './filters.svelte.js';

  let { kind = 'schengen', sch = null, cty = null, onclose, onsettings = null } = $props();

  const uid = $props.id();
  // "Mar–Aug" → "from March to August"; "Mar" → "in March".
  const full = (m) => MONTH_NAMES[MONTHS.indexOf(m.trim())] ?? m.trim();
  function span(w) {
    const [a, b] = String(w ?? '').split('–');
    return b ? `from ${full(a)} to ${full(b)}` : `in ${full(a)}`;
  }
  const RULE = 'The limit is 90 in any 180 days.';
  const dayWord = (n) => (n === 1 ? 'day' : 'days');

  function notForMe() {
    if (kind === 'schengen') prefs.schengenWarn = false;
    else prefs.residencyWarn = false;
    saveSettings();
    syncStayLimitFilters();
    track('stay_limit_off', { kind, from: 'my_year' });
    onclose();
  }
</script>

<div class="slscrim">
  <button type="button" class="slback" aria-label="Close" tabindex="-1" onclick={onclose}></button>
  <div class="sl" role="dialog" aria-modal="true" aria-labelledby="{uid}-t" tabindex="-1" use:focusTrap={{ onescape: onclose }} use:backClose={onclose}>
    <div class="sl-head">
      <h2 id="{uid}-t">{kind === 'schengen' ? 'Schengen 90/180' : '183 days in one country'}</h2>
      <button type="button" class="sl-x" aria-label="Close" onclick={onclose}>×</button>
    </div>

    {#if kind === 'schengen'}
      <p>On a short-stay visa you can spend at most 90 days in the Schengen area in any 180 days. Cities marked ◆ are in it.</p>
      <p>Days are counted for real, so three whole months can come out a day or two over. Count your exact dates before you book.</p>
      <div class="sl-plan">
        <p class="sl-lbl">This plan</p>
        {#if !sch?.anySchengen}
          <p>No stays in the Schengen area.</p>
        {:else if sch.breach}
          <p class="bad"><strong class="num">{sch.worst}</strong> days in the Schengen area {span(sch.window)}. {RULE} That is {sch.over} {dayWord(sch.over)} over.</p>
        {:else if sch.caution}
          <p class="tight"><strong class="num">{sch.worst}</strong> days in the Schengen area {span(sch.window)}. {RULE} Leave {sch.over} {dayWord(sch.over)} early.</p>
        {:else if sch.atLimit}
          <p><strong class="num">90</strong> days in the Schengen area {span(sch.window)}. {RULE} No days to spare.</p>
        {:else}
          <p><strong class="num">{sch.worst}</strong> days in the Schengen area {span(sch.window)}, the busiest stretch. {RULE} {sch.remaining} {dayWord(sch.remaining)} to spare.</p>
        {/if}
      </div>
    {:else}
      <p>Many countries treat 183 days or more in a year as the usual mark for tax residency. Rules differ from country to country. This is a planning signal, not tax advice.</p>
      <div class="sl-plan">
        <p class="sl-lbl">This plan, days in each country</p>
        {#if cty?.top && cty.state !== 'ok'}
          <p class:bad={cty.state === 'over'} class:tight={cty.state === 'near'}><strong class="num">{cty.top.days}</strong> days in {cty.top.country} in one year. The usual mark is {RESIDENCY_DAYS} days.</p>
        {/if}
        {#if cty?.rows?.length}
          <ul class="sl-rows">
            {#each cty.rows as r (r.country)}
              <li class:near={r.state === 'near'} class:over={r.state === 'over'}>
                <span class="sl-c">{r.country}</span>
                <span class="sl-bar" aria-hidden="true"><span style="width: {Math.min(100, (r.days / RESIDENCY_DAYS) * 100)}%"></span></span>
                <span class="sl-d num">{r.days} {dayWord(r.days)}{r.state === 'over' ? ', 183 or more' : r.state === 'near' ? ', close to 183' : ''}</span>
              </li>
            {/each}
          </ul>
          <p class="sl-foot">Bars run to 183 days.</p>
        {:else}
          <p>No stays yet.</p>
        {/if}
      </div>
    {/if}

    <div class="sl-act">
      <button type="button" class="sl-off" onclick={notForMe}>This doesn't apply to me</button>
      <p class="sl-note">
        That turns this warning off.
        {#if onsettings}You can turn it back on in <button type="button" class="sl-link" onclick={onsettings}>Settings</button>.{:else}You can turn it back on in Settings.{/if}
      </p>
    </div>
  </div>
</div>

<style>
  .slscrim {
    position: fixed;
    inset: 0;
    z-index: var(--z-overlay);
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    background: var(--scrim);
  }

  .slback {
    position: fixed;
    inset: 0;
    border: none;
    background: none;
    padding: 0;
    cursor: default;
  }

  .sl {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 460px;
    max-height: calc(100dvh - 32px);
    overflow-y: auto;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 18px;
    padding: 18px 22px 20px;
    box-shadow: 0 18px 44px -18px rgb(var(--shade-rgb) / 0.55);
    outline: none;
    font-size: 14px;
    line-height: 1.5;
    color: var(--ink-2);
  }

  .sl p { margin: 8px 0 0; }

  .sl-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }

  h2 {
    margin: 0;
    font-family: var(--display);
    font-size: 21px;
    font-weight: 580;
    line-height: 1.2;
    color: var(--ink);
  }

  .sl-x {
    flex-shrink: 0;
    width: var(--tap);
    height: var(--tap);
    margin: -10px -12px 0 0;
    border: none;
    background: none;
    border-radius: 999px;
    font-size: 22px;
    line-height: 1;
    color: var(--ink-3);
  }

  .sl-x:hover { color: var(--ink); background: var(--paper-2); }

  .sl-plan {
    margin-top: 14px;
    padding: 10px 12px;
    border-radius: 10px;
    background: var(--paper-2);
  }

  .sl-plan p:first-child { margin-top: 0; }
  .sl .sl-lbl { font-size: 11px; font-weight: 600; letter-spacing: 0.07em; text-transform: uppercase; color: var(--ink-3); }
  .sl-plan strong { color: var(--ink); font-size: 16px; }
  .sl-plan .bad strong { color: var(--band-bad-text); }
  .sl-plan .tight strong { color: var(--band-ok-text); }

  .sl-rows { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }

  .sl-rows li {
    display: grid;
    grid-template-columns: minmax(0, 8em) 1fr auto;
    align-items: center;
    gap: 10px;
    font-size: 13px;
  }

  .sl-c { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink); }
  .sl-bar { height: 6px; border-radius: 999px; background: var(--line-soft); overflow: hidden; }
  .sl-bar span { display: block; height: 100%; border-radius: 999px; background: var(--ink-3); }
  .sl-rows li.near .sl-bar span { background: var(--band-ok); }
  .sl-rows li.over .sl-bar span { background: var(--terra); }
  .sl-d { font-size: 12px; white-space: nowrap; }
  .sl-rows li.over .sl-d { color: var(--terra-deep); font-weight: 600; }
  .sl .sl-foot { font-size: 12px; color: var(--ink-3); }

  .sl-act { margin-top: 16px; padding-top: 12px; border-top: 1px solid var(--line-soft); }

  .sl-off,
  .sl-link {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: var(--terra-deep);
    font-weight: 600;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }

  .sl-off { min-height: 40px; }
  .sl-link { font-weight: 500; }
  .sl .sl-note { margin-top: 2px; font-size: 12.5px; color: var(--ink-3); }

  @media (max-width: 700px) {
    .slscrim { align-items: flex-end; padding: 0; }
    .sl {
      max-width: none;
      max-height: var(--sheet-max-h);
      border-radius: 18px 18px 0 0;
      border-bottom: none;
      padding: 16px var(--pad-x) calc(18px + var(--safe-b));
    }
    .sl-off { min-height: var(--tap); }
  }
</style>
