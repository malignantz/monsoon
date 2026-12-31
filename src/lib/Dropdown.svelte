<script module>
  // Only one dropdown is open at a time across the page.
  const ui = $state({ open: null });
</script>

<script>
  // A button that opens a small panel beneath it (the filter menus). Escape
  // closes it and returns focus to the button; a click outside or Tab out of it
  // closes it; opening another closes this one.
  //
  // On phones, `sheet` turns the panel into a bottom sheet with a heading, a
  // Close button and an optional footer (focus stays inside until it closes).
  import { tick } from 'svelte';
  import { screen } from './mobile.svelte.js';
  import { focusTrap } from './focusTrap.js';
  import { openLayer, closeLayer } from './backStack.js';

  // onclear + clearLabel: an active dropdown gets a separate "×" button beside
  // its main part, so the set value clears without opening the panel.
  // fitHeight: cap the panel to the space below the button (it scrolls inside).
  // size: 'sm' (30px pill, the default) or 'lg' (44px pill, the Cities row).
  // sheet: a bottom sheet on phones, titled `panelLabel`.
  // footer: snippet pinned under the panel's content (sheet and popover).
  // ontoggle(open): told when the panel opens or closes.
  let {
    id,
    active = false,
    label,
    badge = 0,
    panelLabel,
    width = 260,
    onclear = null,
    clearLabel = '',
    fitHeight = false,
    size = 'sm',
    sheet = false,
    ontoggle = null,
    button,
    footer,
    children
  } = $props();
  let maxH = $state(null);

  let wrap = $state();
  let btn = $state();
  let panel = $state();
  let alignRight = $state(false);
  const open = $derived(ui.open === id);
  const asSheet = $derived(sheet && screen.mobile);

  export function close(refocus = false) {
    if (ui.open === id) {
      ui.open = null;
      ontoggle?.(false);
    }
    if (refocus) btn?.focus();
  }

  async function toggle() {
    if (open) return close();
    ui.open = id;
    ontoggle?.(true);
    await tick();
    if (!panel || !btn) return;
    if (!asSheet) {
      const r = btn.getBoundingClientRect();
      alignRight = r.left + panel.offsetWidth > document.documentElement.clientWidth - 12;
      if (fitHeight) maxH = Math.max(220, Math.min(window.innerHeight - r.bottom - 18, window.innerHeight * 0.7));
    }
    (panel.querySelector('input:checked') ?? panel.querySelector('input, button, select'))?.focus();
  }

  $effect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (!wrap?.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      close(true);
    };
    // Page scroll (not the panel's own: element scrolls don't reach window)
    // closes a popover once its button leaves view or slides under a sticky
    // month bar, so it never floats detached from its trigger.
    const onScroll = () => {
      if (!btn || asSheet) return;
      const r = btn.getBoundingClientRect();
      let topEdge = 0;
      for (const bar of document.querySelectorAll('[data-stickbar]')) {
        const b = bar.getBoundingClientRect();
        if (b.height && b.top <= 1 && getComputedStyle(bar).visibility !== 'hidden') topEdge = Math.max(topEdge, b.bottom);
      }
      if (r.top < topEdge || r.bottom > window.innerHeight) close();
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  });

  // An open menu has a history entry, so Back closes it (and only it).
  $effect(() => {
    if (!open) return;
    const layer = openLayer(() => close(!!wrap?.contains(document.activeElement)));
    return () => closeLayer(layer);
  });

  // Leaving the panel by Tab closes a popover. A sheet keeps focus inside.
  function onFocusOut(e) {
    if (asSheet) return;
    if (e.relatedTarget && !wrap?.contains(e.relatedTarget)) close();
  }
</script>

<div class="dd" bind:this={wrap} onfocusout={onFocusOut}>
  <button
    bind:this={btn}
    type="button"
    class="dd-btn {size}"
    class:on={active}
    class:has-x={active && onclear}
    class:open
    aria-expanded={open}
    aria-controls="{id}-panel"
    onclick={toggle}
  >
    {#if button}{@render button()}{:else}<span class="dd-label">{label}</span>{/if}
    {#if badge}<span class="dd-badge num">{badge}<span class="sr-only">{' '}set</span></span>{/if}
    <svg class="dd-chev" viewBox="0 0 10 10" width={size === 'lg' ? 10 : 9} height={size === 'lg' ? 10 : 9} aria-hidden="true">
      <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </button>
  {#if active && onclear}
    <button type="button" class="dd-x {size}" aria-label={clearLabel} title={clearLabel} onclick={() => { onclear(); close(); btn?.focus(); }}>
      <svg viewBox="0 0 10 10" width="9" height="9" aria-hidden="true">
        <path d="M2 2 8 8M8 2 2 8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
      </svg>
    </button>
  {/if}
  {#if open && asSheet}
    <div class="dd-scrim">
      <button type="button" class="dd-scrim-back" aria-label="Close {panelLabel ?? label}" tabindex="-1" onclick={() => close(true)}></button>
      <div
        bind:this={panel}
        id="{id}-panel"
        class="dd-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="{id}-title"
        tabindex="-1"
        use:focusTrap={{ autofocus: false }}
      >
        <div class="dd-sheet-head">
          <h2 id="{id}-title">{panelLabel ?? label}</h2>
          <button type="button" class="dd-close" onclick={() => close(true)}>Close</button>
        </div>
        <div class="dd-sheet-body">
          {@render children?.()}
        </div>
        {#if footer}<div class="dd-foot">{@render footer()}</div>{/if}
      </div>
    </div>
  {:else if open}
    <div
      bind:this={panel}
      id="{id}-panel"
      class="dd-panel {size}"
      class:right={alignRight}
      role="group"
      aria-label={panelLabel ?? label}
      class:fit={maxH != null}
      style:width="{width}px"
      style:max-height={maxH != null ? `${maxH}px` : null}
    >
      {@render children?.()}
      {#if footer}<div class="dd-foot">{@render footer()}</div>{/if}
    </div>
  {/if}
</div>

<style>
  .dd {
    position: relative;
    flex: none;
    display: flex;
    min-width: 0;
  }

  /* Main part + "×" read as one pill split by a hairline. */
  .dd-btn.has-x {
    padding-right: 9px;
    border-top-right-radius: 0;
    border-bottom-right-radius: 0;
    border-right-width: 0;
  }

  .dd-x {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 30px;
    padding: 0 2px 0 0;
    border: 1px solid var(--terra);
    border-left: 1px solid rgb(var(--terra-rgb) / 0.35);
    border-radius: 0 999px 999px 0;
    background: var(--terra-soft);
    color: var(--terra-deep);
    transition: background 0.15s ease;
  }

  .dd-x.lg {
    width: 40px;
    height: var(--tap);
    padding-right: 4px;
  }

  .dd-x:hover { background: rgb(var(--terra-rgb) / 0.22); }

  .dd-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-width: 0;
    height: 30px;
    padding: 0 11px 0 13px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font-size: 12.5px;
    font-weight: 500;
    color: var(--ink-2);
    white-space: nowrap;
    transition: border-color 0.15s ease, color 0.15s ease, background 0.15s ease;
  }

  .dd-btn.lg {
    height: var(--tap);
    gap: 9px;
    padding: 0 16px;
    font-size: 14px;
    font-weight: 600;
    color: var(--ink);
  }

  .dd-label {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .dd-btn:hover,
  .dd-btn.open {
    border-color: var(--ink-3);
    color: var(--ink);
  }

  /* Set filters wear the terracotta "filter applied" accent. */
  .dd-btn.on {
    background: var(--terra-soft);
    border-color: var(--terra);
    color: var(--terra-deep);
    font-weight: 600;
  }

  .dd-chev {
    flex: none;
    opacity: 0.75;
    transition: transform 0.15s ease;
  }

  .dd-btn.open .dd-chev { transform: rotate(180deg); }

  .dd-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 17px;
    height: 17px;
    padding: 0 5px;
    border-radius: 999px;
    background: var(--terra);
    color: var(--on-terra);
    font-size: 10.5px;
    font-weight: 600;
    line-height: 1;
  }

  .dd-panel {
    position: absolute;
    top: calc(100% + 6px);
    left: 0;
    z-index: calc(var(--z-sticky) + 1);
    max-width: calc(100vw - 24px);
    padding: 10px;
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: 0 14px 32px -14px rgb(var(--shade-rgb) / 0.4);
    animation: dd-in 0.14s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .dd-panel.lg {
    border-color: var(--ink-3);
    border-radius: 14px;
    padding: 8px;
    box-shadow: 0 18px 40px -18px rgb(var(--shade-rgb) / 0.5);
  }

  .dd-panel.fit {
    overflow-y: auto;
    overscroll-behavior: contain;
    padding-top: 0;
  }

  .dd-panel.lg.fit { padding-top: 8px; padding-bottom: 0; }

  .dd-panel.right {
    left: auto;
    right: 0;
  }

  .dd-foot {
    position: sticky;
    bottom: 0;
    padding: 8px 4px;
    background: var(--card);
    border-top: 1px solid var(--line-soft);
  }

  /* ── Phone bottom sheet ── */
  .dd-scrim {
    position: fixed;
    inset: 0;
    z-index: var(--z-overlay);
    display: flex;
    align-items: flex-end;
    background: var(--scrim);
    animation: dd-fade 0.16s ease;
  }

  .dd-scrim-back {
    position: absolute;
    inset: 0;
    border: 0;
    background: none;
    cursor: default;
  }

  .dd-sheet {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    max-height: min(var(--sheet-max-h), 86dvh);
    background: var(--card);
    border-radius: 18px 18px 0 0;
    box-shadow: 0 -12px 32px -16px rgb(var(--shade-rgb) / 0.5);
    outline: none;
    animation: dd-up 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  }

  .dd-sheet-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 8px 8px 4px 20px;
    border-bottom: 1px solid var(--line-soft);
  }

  .dd-sheet-head h2 {
    margin: 0;
    font-size: 20px;
  }

  .dd-close {
    min-height: var(--tap);
    padding: 0 12px;
    border: 0;
    background: none;
    font-size: 15px;
    font-weight: 600;
    color: var(--terra-deep);
  }

  .dd-sheet-body {
    flex: 1;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 8px 12px 12px;
  }

  .dd-sheet .dd-foot {
    padding: 10px 16px calc(10px + var(--safe-b));
  }

  @keyframes dd-in {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }

  @keyframes dd-fade {
    from { opacity: 0; }
  }

  @keyframes dd-up {
    from { transform: translateY(40px); opacity: 0.6; }
  }
</style>
