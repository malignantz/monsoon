<script>
  // The city page's Swimming block. Shown only when swim marks show
  // (showSwim(): the Swimming setting, or a swim filter). With swimming off, a
  // swim city gets one quiet link that turns the setting on; nothing else.
  import Sources from './Sources.svelte';
  import { prefs, saveSettings, sources, fmtTemp } from './data.svelte.js';
  import { showSwim } from './filters.svelte.js';
  import { MONTHS, MONTH_NAMES, monthRanges, swimLine } from './monthText.js';
  import { waterYear, waterBand, formatWater } from './water.js';
  import { waterRow } from './provenance.js';

  let { city, month } = $props();

  const KIND = { sea: 'Sea', lake: 'Lake', river: 'River', cenotes: 'Cenotes' };
  const NO_NUMBER = { lake: 'lakes', river: 'rivers', cenotes: 'cenotes' };

  const sw = $derived(city.swim ?? null);
  const on = $derived(showSwim());
  const fmtWater = (c) => formatWater(c, prefs.units);

  const seasonMonths = $derived((sw?.months ?? []).map((m) => m - 1));
  const season = $derived(monthRanges(seasonMonths));
  const inSeason = $derived(seasonMonths.includes(month));
  const year = $derived(waterYear(city));
  const sea = $derived(year ? year[month] : null);
  const line = $derived(sw ? swimLine(city, month, { fmtWater }) : '');
  // swimLine already carries the city's note outside the season when the sea
  // is warm; show it on its own line every other time.
  const note = $derived.by(() => {
    const t = typeof sw?.note === 'string' ? sw.note.trim().replace(/\s*—\s*/g, ', ').replace(/[.\s]*$/, '') : '';
    if (!t) return '';
    const inLine = !inSeason && !(sea != null && Math.round(sea) < 20);
    return inLine ? '' : `${t.charAt(0).toUpperCase()}${t.slice(1)}.`;
  });

  const srText = $derived(
    year
      ? `Sea temperature by month: ${year.map((c, i) => `${MONTH_NAMES[i]} ${fmtWater(c)}`).join(', ')}.${season ? ` Usual swim season: ${season}.` : ''}`
      : ''
  );

  let srcOpen = $state(false);
  const srcRows = $derived.by(() => {
    if (!year) return [];
    const r = waterRow(city, month, { sources, fmtTemp });
    return r ? [r] : [];
  });

  function turnOn() {
    prefs.swim = true;
    saveSettings();
  }
</script>

{#if sw && on}
  <section class="swim" aria-labelledby="swim-h">
    <h2 id="swim-h">Swimming</h2>
    <p class="spot">
      <span class="kind">{KIND[sw.body] ?? 'Swimming'}</span>
      {#if sw.name}<span class="sname">{sw.name}</span>{/if}
    </p>
    {#if season}<p class="season">Usual swim season: {season}.</p>{/if}
    <p class="line" class:good={inSeason}>{line}</p>
    {#if note}<p class="note">{note}</p>{/if}

    {#if year}
      <div class="sea" aria-hidden="true">
        {#each year as c, i}
          {@const b = waterBand(c)}
          <div class="cell w-{b?.id}" class:in={seasonMonths.includes(i)} class:now={i === month}>
            <span class="cm">{MONTHS[i]}</span>
            <span class="cv num">{fmtWater(c).replace(/[CF]$/, '')}</span>
          </div>
        {/each}
      </div>
      <p class="key" aria-hidden="true"><span class="keybar"></span> Usual swim season. Sea temperature in {prefs.units === 'F' ? '°F' : '°C'}, monthly average.</p>
      <p class="sr-only">{srText}</p>
      <Sources id="src-water" label="Where the sea temperature comes from" bind:open={srcOpen} rows={srcRows} />
    {:else if NO_NUMBER[sw.body]}
      <p class="note">No temperature for {NO_NUMBER[sw.body]} yet.</p>
    {/if}
  </section>
{:else if sw}
  <p class="turnon">
    <button type="button" class="link" onclick={turnOn}>Show swimming and sea temperature</button>
  </p>
{:else if on}
  <p class="none">No swimming spot listed for this city.</p>
{/if}

<style>
  .swim { margin-top: 28px; }

  h2 { font-size: 21px; font-weight: 580; margin: 0 0 8px; }

  .spot { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
  .kind {
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--schengen);
    font-weight: 600;
  }
  .sname { font-weight: 600; }

  .season { margin: 4px 0 0; font-size: 14px; color: var(--ink-2); }
  .line { margin: 10px 0 0; font-size: 15px; line-height: 1.45; }
  .line.good { color: var(--ink); font-weight: 600; }
  .note { margin: 6px 0 0; font-size: 13.5px; color: var(--ink-2); }

  .sea {
    display: grid;
    grid-template-columns: repeat(12, minmax(0, 1fr));
    gap: 3px;
    margin-top: 14px;
  }

  .cell {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 8px 0 6px;
    border-radius: 6px;
    background: var(--paper-2);
    color: var(--ink);
    line-height: 1;
    min-width: 0;
  }

  /* Swim-season months carry a bar on top (the key under the row says so). */
  .cell.in::before {
    content: '';
    position: absolute;
    left: 3px;
    right: 3px;
    top: -6px;
    height: 3px;
    border-radius: 2px;
    background: var(--schengen);
  }

  .cell.now { outline: 2px solid var(--ink); outline-offset: 1px; }

  .cm { font-size: 11px; color: var(--ink-2); font-weight: 600; }
  .cv { font: 600 13px var(--mono); }

  /* Water colour: cool water leans blue-green, warm water leans terracotta.
     Mixed into the card colour so both themes stay readable. */
  .w-cold { background: color-mix(in srgb, var(--schengen) 30%, var(--card)); }
  .w-bracing { background: color-mix(in srgb, var(--schengen) 22%, var(--card)); }
  .w-cool { background: color-mix(in srgb, var(--schengen) 13%, var(--card)); }
  .w-comfortable { background: color-mix(in srgb, var(--teal) 14%, var(--card)); }
  .w-warm { background: color-mix(in srgb, var(--terra) 16%, var(--card)); }
  .w-bath { background: color-mix(in srgb, var(--terra) 28%, var(--card)); }

  .key { margin: 8px 0 0; font-size: 12px; color: var(--ink-3); display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .keybar { display: inline-block; width: 16px; height: 3px; border-radius: 2px; background: var(--schengen); }

  .turnon, .none { margin: 24px 0 0; font-size: 13.5px; color: var(--ink-3); }

  .link {
    padding: 0;
    border: 0;
    background: none;
    font: inherit;
    color: var(--ink-2);
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
  }
  .link:hover { color: var(--ink); }

  @media (max-width: 600px) {
    .link { min-height: var(--tap); }
    .sea { grid-template-columns: repeat(6, minmax(0, 1fr)); row-gap: 10px; }
    .cv { font-size: 14px; }
  }
</style>
