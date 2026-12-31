<script>
  // The plan switcher at the top of My year: the current plan's name ("Plan 1", "Plan 2"…
  // when unnamed) opens a menu with every saved plan and how full it is, and
  // New plan, Rename, Duplicate and Delete. Delete records an undo point; the
  // caller shows the Undo toast (onundoable).
  import { tick } from 'svelte';
  import {
    MAX_PLANS,
    planList,
    currentPlanId,
    switchPlan,
    newPlan,
    renamePlan,
    duplicatePlan,
    deletePlan
  } from './route.svelte.js';
  import { track } from './analytics.js';
  import { openLayer, closeLayer } from './backStack.js';

  let { onundoable, onswitch } = $props();

  const uid = $props.id();
  let open = $state(false);
  let renaming = $state(false);
  let draft = $state('');
  let root = $state(null);
  let btn = $state(null);
  let input = $state(null);

  const plans = $derived(planList());
  const current = $derived(plans.find((p) => p.current));
  const atLimit = $derived(plans.length >= MAX_PLANS);
  const label = (p) => p?.label ?? 'Plan 1';
  const monthsText = (n) => `${n} of 12 months`;

  // Lets My year open the list (e.g. from a shared plan at the plan limit).
  export function openMenu() {
    if (!open) toggle();
  }

  function close(refocus = false) {
    open = false;
    renaming = false;
    if (refocus) btn?.focus();
  }

  async function toggle() {
    if (open) return close();
    open = true;
    await tick();
    root?.querySelector('.ps-plan[aria-current="true"]')?.focus();
  }

  // The open menu has a history entry, so Back closes it.
  $effect(() => {
    if (!open) return;
    const layer = openLayer(() => close(!!root?.contains(document.activeElement)));
    return () => closeLayer(layer);
  });

  $effect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (root && !root.contains(e.target)) close();
    };
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      // Swallow it so a layer behind does not close too.
      e.preventDefault();
      e.stopPropagation();
      if (renaming) {
        renaming = false;
        tick().then(() => root?.querySelector('.ps-rename')?.focus());
      } else close(true);
    };
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      document.removeEventListener('keydown', onKey, true);
    };
  });

  function pick(id) {
    if (switchPlan(id)) {
      track('plan_switch', { plans: plans.length });
      onswitch?.();
    }
    close(true);
  }

  function makeNew() {
    const r = newPlan();
    if (r.ok) {
      track('plan_new', { plans: plans.length });
      onswitch?.();
    }
    close(true);
  }

  function duplicate() {
    const r = duplicatePlan(currentPlanId());
    if (r.ok) onswitch?.();
    close(true);
  }

  function remove() {
    const r = deletePlan(currentPlanId());
    if (r.ok) {
      onundoable?.();
      onswitch?.();
    }
    close(true);
  }

  async function startRename() {
    draft = current?.name ?? '';
    renaming = true;
    await tick();
    input?.focus();
    input?.select();
  }

  function saveRename(e) {
    e?.preventDefault();
    renamePlan(currentPlanId(), draft);
    close(true);
  }
</script>

<div class="ps" bind:this={root}>
  <button
    type="button"
    class="ps-btn"
    bind:this={btn}
    aria-expanded={open}
    aria-controls="{uid}-menu"
    aria-label="Choose a plan. Plan: {label(current)}, {monthsText(current?.months ?? 0)}"
    onclick={toggle}
  >
    <span class="ps-name"><span class="ps-k">Plan:</span> {label(current)}</span>
    <span class="ps-meta num">{monthsText(current?.months ?? 0)}{plans.length > 1 ? ` · ${plans.length} plans` : ''}</span>
    <svg class="ps-chev" class:open viewBox="0 0 10 10" width="10" height="10" aria-hidden="true">
      <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  </button>

  {#if open}
    <div class="ps-menu" id="{uid}-menu" role="group" aria-label="Your plans">
      <p class="ps-head">Your plans</p>
      <ul class="ps-list">
        {#each plans as p (p.id)}
          <li>
            <button type="button" class="ps-plan" aria-current={p.current ? 'true' : undefined} onclick={() => pick(p.id)}>
              <span class="ps-check" aria-hidden="true">{p.current ? '✓' : ''}</span>
              <span class="ps-pname">{label(p)}</span>
              <span class="ps-pmonths num">{monthsText(p.months)}</span>
            </button>
          </li>
        {/each}
      </ul>

      {#if renaming}
        <form class="ps-form" onsubmit={saveRename}>
          <label for="{uid}-name" class="ps-formlbl">Name this plan</label>
          <input id="{uid}-name" type="text" bind:this={input} bind:value={draft} maxlength="60" placeholder={label(current)} autocomplete="off" />
          <div class="ps-formact">
            <button type="submit" class="chip primary">Save</button>
            <button type="button" class="chip" onclick={() => (renaming = false)}>Cancel</button>
          </div>
        </form>
      {:else}
        <div class="ps-acts">
          <button type="button" class="ps-act" disabled={atLimit} onclick={makeNew}>New plan</button>
          <button type="button" class="ps-act ps-rename" onclick={startRename}>Rename</button>
          <button type="button" class="ps-act" disabled={atLimit} onclick={duplicate}>Duplicate</button>
          <button type="button" class="ps-act del" onclick={remove}>Delete this plan</button>
        </div>
        {#if atLimit}
          <p class="ps-limit">You have {MAX_PLANS} plans, the most this device keeps. Delete one to make room.</p>
        {/if}
      {/if}
    </div>
  {/if}
</div>

<style>
  .ps {
    position: relative;
    display: inline-block;
    max-width: 100%;
    margin-top: 6px;
  }

  .ps-btn {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 10px;
    max-width: 100%;
    min-height: 40px;
    padding: 6px 14px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    text-align: left;
    color: var(--ink);
  }

  .ps-btn:hover { border-color: var(--ink-3); }
  .ps-btn:focus-visible { outline: 2px solid var(--terra); outline-offset: 2px; }

  .ps-name {
    font-size: 16px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .ps-k { font-weight: 500; color: var(--ink-2); }

  .ps-meta { font-size: 12px; color: var(--ink-3); }

  .ps-chev { align-self: center; color: var(--ink-2); transition: transform 0.15s ease; }
  .ps-chev.open { transform: rotate(180deg); }

  .ps-menu {
    position: absolute;
    z-index: 30;
    top: calc(100% + 6px);
    left: 0;
    width: min(340px, calc(100vw - 2 * var(--pad-x)));
    padding: 8px;
    background: var(--paper);
    border: 1px solid var(--line);
    border-radius: 12px;
    box-shadow: 0 16px 36px -16px rgb(var(--shade-rgb) / 0.5);
  }

  .ps-head {
    margin: 4px 8px 6px;
    font-size: 11px;
    font-weight: 600;
    letter-spacing: 0.07em;
    text-transform: uppercase;
    color: var(--ink-3);
  }

  .ps-list {
    list-style: none;
    margin: 0;
    padding: 0;
    max-height: 260px;
    overflow-y: auto;
  }

  .ps-plan {
    display: grid;
    grid-template-columns: 16px 1fr auto;
    align-items: center;
    gap: 8px;
    width: 100%;
    min-height: 40px;
    padding: 6px 8px;
    border: none;
    border-radius: 8px;
    background: none;
    text-align: left;
    font-size: 13.5px;
    color: var(--ink);
  }

  .ps-plan:hover { background: var(--paper-2); }
  .ps-plan[aria-current='true'] { font-weight: 600; }
  .ps-check { color: var(--teal); font-weight: 700; }
  .ps-pname { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ps-pmonths { font-size: 11.5px; color: var(--ink-3); white-space: nowrap; }

  .ps-acts {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 4px;
    margin-top: 6px;
    padding-top: 8px;
    border-top: 1px solid var(--line-soft);
  }

  .ps-act {
    min-height: 40px;
    padding: 0 10px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--card);
    font-size: 13px;
    font-weight: 500;
    color: var(--ink);
  }

  .ps-act:hover:not(:disabled) { border-color: var(--ink-3); }
  .ps-act:disabled { opacity: 0.4; cursor: not-allowed; }
  .ps-act.del { color: var(--terra-deep); }

  .ps-limit { margin: 8px 6px 2px; font-size: 12.5px; line-height: 1.4; color: var(--ink-2); }

  .ps-form {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 6px;
    padding: 8px 4px 2px;
    border-top: 1px solid var(--line-soft);
  }

  .ps-formlbl { font-size: 12px; font-weight: 600; color: var(--ink-2); }
  .ps-form input { width: 100%; }
  .ps-formact { display: flex; gap: 6px; }
  .ps-formact .chip { min-height: 36px; padding: 0 16px; }

  .chip.primary { background: var(--ink); border-color: var(--ink); color: var(--paper); font-weight: 600; }
  .chip.primary:hover { background: var(--terra); border-color: var(--terra); }

  @media (max-width: 700px) {
    .ps-btn { min-height: var(--tap); }
    .ps-plan,
    .ps-act { min-height: var(--tap); }
  }
</style>
