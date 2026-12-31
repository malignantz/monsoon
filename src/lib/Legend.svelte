<script>
  // The colour key, optionally followed by the marks. The swatches are small
  // strip bars drawn at the same relative heights the strips use (great and
  // good full, okay a step down, poor two steps down), so the shape cue is
  // taught with the colours.
  //   bands  show the four colours with their words (great / good / okay / poor)
  //   intro  words before the swatches ("Each strip is one city's year:")
  //   icons  show the marks that apply: the swim mark only while swim marks
  //          show (showSwim), the Schengen mark only while that warning is on
  import { stayLimits } from './data.svelte.js';
  import { showSwim } from './filters.svelte.js';
  import { SCORE_COLOURS } from './scoreWords.js';

  let { bands = false, intro = '', icons = true, ranges = false } = $props();

  const swim = $derived(showSwim());
  const schengen = $derived(stayLimits().schengen);
</script>

<p class="legend">
  {#if bands}
    <span class="bandkey">
      {#if intro}<span class="intro">{intro}</span>{/if}
      {#each SCORE_COLOURS as b (b.band)}
        <span class="bk"><span class="sw sw-{b.band}" aria-hidden="true"></span>{b.word}{#if ranges}<span class="num rng">&nbsp;{b.range}</span>{/if}</span>
      {/each}
    </span>
  {/if}
  {#if icons}
    {#if schengen}<span class="it"><span aria-hidden="true">◆</span> Schengen</span>{/if}
    {#if swim}<span class="it"><span aria-hidden="true">≋</span> swimming</span>{/if}
    <span class="it"><span aria-hidden="true">★</span> festival</span>
  {/if}
</p>

<style>
  /* Each entry is one nowrap unit, so a wrap never splits a swatch from its
     word; even gaps stand in for separators. */
  .legend {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 16px;
    margin: 0;
    font-size: 13px;
    color: var(--ink-2);
  }

  .legend span { white-space: nowrap; }

  .bandkey {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 14px;
  }

  .bk {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }

  .rng {
    font-size: 12px;
    color: var(--ink-3);
  }

  .it { color: var(--ink-3); }

  /* Small bars, bottom-aligned like a strip. */
  .sw {
    display: inline-block;
    width: 13px;
    border-radius: 3px;
    align-self: center;
  }

  .sw-great { height: 13px; background: var(--band-great); }
  .sw-good  { height: 13px; background: var(--band-good); box-shadow: inset 0 0 0 1px var(--band-good-edge); }
  .sw-ok    { height: 10px; background: var(--band-ok); box-shadow: inset 0 0 0 1px var(--band-ok-edge); }
  .sw-bad   { height: 7px; background: var(--band-bad); }
</style>
