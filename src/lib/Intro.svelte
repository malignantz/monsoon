<script>
  // First-visit intro above the city list: three short lines, "Got it" and a
  // "How it works" link. Once dismissed it never shows again on this device.
  import { INTRO_LINES, INTRO_SEEN_KEY } from './scoreWords.js';
  import { track } from './analytics.js';

  let { onhowto = null } = $props();

  function seen() {
    try {
      return localStorage.getItem(INTRO_SEEN_KEY) != null;
    } catch {
      return false;
    }
  }

  let open = $state(!seen());

  function dismiss() {
    open = false;
    try {
      localStorage.setItem(INTRO_SEEN_KEY, '1');
    } catch {}
    track('intro_dismiss', { from: 'cities' });
  }
</script>

{#if open}
  <section class="intro" aria-labelledby="intro-h">
    <h2 id="intro-h" class="sr-only">How to use Monsoon</h2>
    <ol>
      {#each INTRO_LINES as line, i (i)}
        <li><span class="n num" aria-hidden="true">{i + 1}</span><span>{line}</span></li>
      {/each}
    </ol>
    <div class="acts">
      <button type="button" class="got" onclick={dismiss}>Got it</button>
      {#if onhowto}
        <button type="button" class="how" data-prefetch="howto" onclick={onhowto}>How it works</button>
      {/if}
    </div>
  </section>
{/if}

<style>
  .intro {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 24px;
    margin: 14px 0 0;
    padding: 10px 14px 10px 16px;
    background: var(--card);
    border: 1px solid var(--line);
    border-left: 3px solid var(--terra);
    border-radius: 12px;
  }

  ol {
    flex: 1 1 420px;
    display: flex;
    flex-wrap: wrap;
    gap: 2px 22px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: 14px;
    line-height: 1.4;
  }

  li {
    display: flex;
    align-items: baseline;
    gap: 7px;
  }

  .n {
    flex: none;
    font-size: 12px;
    font-weight: 600;
    color: var(--terra-deep);
  }

  .acts {
    display: flex;
    align-items: center;
    gap: 4px;
  }

  .got {
    min-height: var(--tap);
    padding: 0 18px;
    border: 1px solid var(--ink);
    border-radius: 999px;
    background: var(--ink);
    color: var(--paper);
    font-size: 14px;
    font-weight: 600;
  }

  .how {
    min-height: var(--tap);
    padding: 0 10px;
    border: 0;
    background: none;
    font-size: 14px;
    font-weight: 600;
    color: var(--terra-deep);
    text-decoration: underline;
    text-underline-offset: 3px;
  }

  @media (max-width: 700px) {
    .intro {
      margin-top: 10px;
      padding: 8px 10px 4px 12px;
      gap: 2px 12px;
    }

    ol {
      flex-direction: column;
      font-size: 13.5px;
      gap: 1px;
    }
  }
</style>
