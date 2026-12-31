<script>
  // The city page's twelve large months: each in its colour with its Score,
  // the chosen one marked. One tab stop (the chosen month); arrow keys, Home
  // and End move the choice. Used only by CitySheet.
  import { tick } from 'svelte';
  import { MONTHS, MONTH_NAMES, BAND_WORD, bandOf, yearSummary } from './monthText.js';

  let { scores, selected, onselect, label = 'Choose a month' } = $props();

  let btns = $state([]);

  const rounded = $derived(scores.map((q) => Math.round(q)));
  const summary = $derived(yearSummary(scores));

  async function choose(i, focus = false) {
    if (i !== selected) onselect?.(i);
    if (focus) {
      await tick();
      btns[i]?.focus();
    }
  }

  function onkey(e, i) {
    if (e.altKey || e.metaKey || e.ctrlKey) return;
    let to = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') to = (i + 1) % 12;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') to = (i + 11) % 12;
    else if (e.key === 'Home') to = 0;
    else if (e.key === 'End') to = 11;
    if (to < 0) return;
    // Keeps the sheet's own arrow keys (step to the next city) out of it.
    e.preventDefault();
    e.stopPropagation();
    choose(to, true);
  }
</script>

<div class="months" role="radiogroup" aria-label={label}>
  {#each rounded as q, i}
    {@const b = bandOf(scores[i])}
    <button
      type="button"
      role="radio"
      class="mo band-{b}"
      class:on={i === selected}
      aria-checked={i === selected}
      aria-label="{MONTH_NAMES[i]}: Score {q}, {BAND_WORD[b]}"
      tabindex={i === selected ? 0 : -1}
      bind:this={btns[i]}
      onclick={() => choose(i)}
      onkeydown={(e) => onkey(e, i)}
    ><span class="mn">{MONTHS[i]}</span><span class="mq num">{q}</span></button>
  {/each}
</div>
<p class="sr-only">{summary}</p>

<style>
  .months {
    display: grid;
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 6px;
  }

  .mo {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    min-height: 52px;
    padding: 0;
    border: 0;
    border-radius: 7px;
    line-height: 1;
    cursor: pointer;
    transition: transform 0.12s ease;
  }

  .mo:hover { transform: translateY(-1px); }

  .mn { font-size: 13px; font-weight: 600; }
  .mq { font: 600 16px var(--mono); }

  .band-great { background: var(--band-great); color: var(--band-great-ink); }
  .band-good { background: var(--band-good); color: var(--band-good-ink); box-shadow: inset 0 0 0 1px var(--band-good-edge); }
  .band-ok { background: var(--band-ok); color: var(--band-ok-ink); box-shadow: inset 0 0 0 1px var(--band-ok-edge); }
  .band-bad { background: var(--band-bad); color: var(--band-bad-ink); }

  /* The chosen month: a ring in ink plus a heavier label, so it never relies
     on colour alone. */
  .mo.on {
    outline: 2.5px solid var(--ink);
    outline-offset: 2px;
  }
  .mo.on .mn { text-decoration: underline; text-underline-offset: 3px; text-decoration-thickness: 2px; }

  .mo:focus-visible {
    outline: 3px solid var(--terra);
    outline-offset: 2px;
  }

</style>
