<script>
  // A small "?" that opens a short explanation. With no children it shows the
  // standard Score help (SCORE_HELP_TITLE and the three SCORE_HELP lines), so
  // any screen can write <ScoreInfo /> next to a score. Opens by tap, click or
  // keyboard; closes on Escape, an outside tap or a second press. The panel is
  // clamped to the screen so it never overflows a 320px phone.
  import { SCORE_HELP_TITLE, SCORE_HELP } from './scoreWords.js';

  let { title = SCORE_HELP_TITLE, align = 'left', children } = $props();
  let open = $state(false);
  let root = $state(null);
  let btn = $state(null);
  let pop = $state(null);
  let shift = $state(0);

  const uid = `si-${Math.random().toString(36).slice(2, 9)}`;

  $effect(() => {
    if (!open) return;
    const onDocClick = (e) => { if (root && !root.contains(e.target)) open = false; };
    // Escape closes just this popover. Swallow it so a dialog behind us (city
    // sheet, picker, settings, all listening on window, which this document
    // listener fires before) doesn't close too.
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      open = false;
      btn?.focus();
    };
    document.addEventListener('click', onDocClick, true);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDocClick, true);
      document.removeEventListener('keydown', onKey);
    };
  });

  // Keep the panel inside the viewport: measure after it opens and nudge it
  // sideways by however much it sticks out (8px margin each side).
  $effect(() => {
    if (!open || !pop) return;
    shift = 0;
    requestAnimationFrame(() => {
      if (!pop) return;
      const r = pop.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      let dx = 0;
      if (r.right > vw - 8) dx = vw - 8 - r.right;
      if (r.left + dx < 8) dx = 8 - r.left;
      shift = dx;
    });
  });
</script>

<span class="wrap" bind:this={root}>
  <button
    type="button"
    class="dot"
    class:active={open}
    bind:this={btn}
    aria-expanded={open}
    aria-controls={uid}
    aria-label="What is this? {title}"
    onclick={(e) => { e.stopPropagation(); open = !open; }}>?</button>
  {#if open}
    <span class="pop" class:right={align === 'right'} id={uid} role="note" bind:this={pop} style:translate="{shift}px 0">
      <span class="pop-title">{title}</span>
      {#if children}
        {@render children()}
      {:else}
        {#each SCORE_HELP as line}<p>{line}</p>{/each}
      {/if}
    </span>
  {/if}
</span>

<style>
  .wrap { position: relative; display: inline-block; vertical-align: 1px; }

  .dot {
    position: relative;
    width: 17px;
    height: 17px;
    border-radius: 50%;
    border: 1px solid var(--ink-3);
    background: none;
    color: var(--ink-2);
    font-family: var(--sans);
    font-size: 10.5px;
    font-weight: 700;
    line-height: 1;
    padding: 0;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
  }

  /* The dot stays a small glyph, but an invisible overlay extends its hit area
     to about 44px so it is easy to tap without bloating the row it sits in. */
  .dot::after {
    content: '';
    position: absolute;
    inset: -14px;
  }

  .dot:hover,
  .dot.active { border-color: var(--ink); color: var(--ink); background: var(--paper-2); }

  .dot:focus-visible { outline: 2px solid var(--terra); outline-offset: 2px; }

  .pop {
    position: absolute;
    left: -8px;
    top: calc(100% + 9px);
    width: min(300px, calc(100vw - 16px));
    box-sizing: border-box;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 12px 15px 13px;
    z-index: 30;
    display: block;
    box-shadow: 0 10px 28px rgb(var(--shade-rgb) / 0.12);
    font-size: 12.5px;
    font-style: normal;
    font-weight: 400;
    font-family: var(--sans);
    line-height: 1.55;
    color: var(--ink-2);
    text-transform: none;
    letter-spacing: normal;
    text-align: left;
    white-space: normal;
    cursor: auto;
  }

  .pop.right { left: auto; right: -8px; }

  .pop-title {
    display: block;
    font-size: 11px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--ink-3);
    margin-bottom: 6px;
  }

  .pop p,
  .pop :global(p) { margin: 0 0 7px; }
  .pop p:last-child,
  .pop :global(p:last-child) { margin-bottom: 0; }
  .pop :global(a) { color: inherit; text-decoration: underline; text-underline-offset: 2px; }
  .pop :global(a:hover) { color: var(--ink); }
  .pop :global(.src) { color: var(--ink-3); font-size: 12px; }
</style>
