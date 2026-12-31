<script>
  // The one swim mark for cards, rows and stays. Draw it only when showSwim()
  // is true (the caller decides; this component does not read the setting).
  //   sea city with a number:   "≋ 24°C"  (strong in a swim month, muted outside)
  //   sea city without one, lake, river, cenotes: "≋ sea" / "≋ lake" … in swim months only
  //   anything else: nothing
  import { prefs, swimNow, MONTHS } from './data.svelte.js';
  import { waterC, waterBand, formatWater } from './water.js';

  let { city, month } = $props();

  const BODY = { sea: 'sea', lake: 'lake', river: 'river', cenotes: 'cenotes' };

  const inSeason = $derived(swimNow(city, month));
  const c = $derived(waterC(city, month));
  const text = $derived(c != null ? formatWater(c, prefs.units) : inSeason ? (BODY[city.swim?.body] ?? 'swim') : '');
  const title = $derived(
    c != null
      ? `Sea about ${formatWater(c, prefs.units)} in ${MONTHS[month]} (${waterBand(c).label.toLowerCase()}). ${inSeason ? 'In the swim season.' : 'Outside the usual swim season.'}`
      : `Swimming in ${MONTHS[month]}: ${city.swim?.name ?? BODY[city.swim?.body] ?? 'yes'}.`
  );
</script>

{#if text}
  <span class="water" class:off={!inSeason} {title}><span aria-hidden="true">≋</span> {text}<span class="sr">{' '}{c != null ? 'sea' : 'swimming'}{inSeason ? '' : ', outside the swim season'}</span></span>
{/if}

<style>
  .water {
    display: inline-flex;
    align-items: baseline;
    gap: 0.25em;
    font: 500 12px/1.2 var(--mono);
    color: var(--schengen);
    white-space: nowrap;
  }
  .water.off {
    color: var(--ink-3);
    font-weight: 400;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
</style>
