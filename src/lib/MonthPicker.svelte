<script>
  // Twelve named months, one of them chosen. Two rows of six on a phone, one
  // row from tablet width. It behaves like a set of radio buttons: one Tab stop,
  // arrow keys (and Home / End) move to the next month and choose it. The
  // current month carries a small mark.
  import { MONTHS } from './data.svelte.js';
  import { MONTH_NAMES } from './monthText.js';

  let { month = $bindable(0), currentMonth = -1, label = 'Choose a month', onpick = null } = $props();

  let root = $state();

  function pick(i) {
    if (i === month) return;
    month = i;
    onpick?.(i);
  }

  function onkeydown(e) {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    let next = null;
    if (step) next = (month + step + 12) % 12;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = 11;
    if (next == null) return;
    e.preventDefault();
    pick(next);
    root?.querySelectorAll('button')[next]?.focus();
  }
</script>

<div class="mp" role="radiogroup" aria-label={label} bind:this={root}>
  {#each MONTHS as m, i (i)}
    <button
      type="button"
      role="radio"
      aria-checked={i === month}
      aria-label="{MONTH_NAMES[i]}{i === currentMonth ? ', this month' : ''}"
      tabindex={i === month ? 0 : -1}
      class:now={i === currentMonth}
      onclick={() => pick(i)}
      {onkeydown}
    >
      {m}
    </button>
  {/each}
</div>

<style>
  .mp {
    display: grid;
    grid-template-columns: repeat(12, 1fr);
    border: 1px solid var(--line);
    border-radius: 14px;
    background: var(--card);
    overflow: hidden;
  }

  button {
    position: relative;
    min-height: 46px;
    padding: 0;
    border: 0;
    background: none;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink-2);
  }

  button:hover {
    background: var(--paper-2);
    color: var(--ink);
  }

  button[aria-checked='true'] {
    background: var(--terra);
    color: var(--on-terra);
  }

  button:focus-visible { outline-offset: -4px; }
  button[aria-checked='true']:focus-visible { outline-color: var(--on-terra); }

  /* This month: a small dot under the name. */
  .now::after {
    content: '';
    position: absolute;
    left: 50%;
    bottom: 7px;
    width: 4px;
    height: 4px;
    margin-left: -2px;
    border-radius: 50%;
    background: currentColor;
    opacity: 0.7;
  }

  @media (max-width: 700px) {
    .mp { grid-template-columns: repeat(6, 1fr); }
    button { min-height: var(--tap); }
  }
</style>
