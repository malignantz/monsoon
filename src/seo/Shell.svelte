<script>
  // Shared frame for every static page: brand bar, breadcrumbs, the twelve
  // month hubs, and a footer. Server-rendered only — no hydration, no JS.
  import { MONTHS } from '../lib/data.svelte.js';
  import { monthPath, MONTHS_LONG, BEST_INDEX } from './derive.js';

  let { crumbs = [], currentMonth = -1, site, children } = $props();

  // The app's logo strip (Bali's year), same twelve bands, as markup.
  const BRAND_BANDS = ['ok', 'ok', 'good', 'good', 'good', 'great', 'great', 'good', 'good', 'good', 'ok', 'ok'];
</script>

<div class="wrap">
  <header class="top">
    <a class="brand" href="/" aria-label="Monsoon.fyi home"><span class="lockup"><span class="name">Monsoon<span class="tld">.fyi</span></span><span class="brandstrip" aria-hidden="true">{#each BRAND_BANDS as b}<i class="band-{b}"></i>{/each}</span></span></a>
    <nav class="nav" aria-label="Site">
      <a href="/cities/">All cities</a>
      <a class="opt" href={BEST_INDEX}>Where to be</a>
      <a class="opt" href={monthPath(site.thisMonth)}>Where to be in {MONTHS_LONG[site.thisMonth]}</a>
      <a href="/">Open the app</a>
    </nav>
  </header>

  {#if crumbs.length > 1}
    <nav aria-label="Breadcrumb">
      <ol class="crumbs">
        {#each crumbs as c, i}
          <li>{#if i < crumbs.length - 1}<a href={c.href}>{c.name}</a>{:else}<span aria-current="page">{c.name}</span>{/if}</li>
        {/each}
      </ol>
    </nav>
  {/if}

  <main>
    {@render children()}
  </main>

  <footer class="foot">
    <nav aria-label="Months">
      <p>Where to be in…</p>
      <ul class="monthnav">
        {#each MONTHS as m, i}
          <li><a href={monthPath(i)} aria-current={i === currentMonth ? 'page' : undefined} title={MONTHS_LONG[i]}>{m}</a></li>
        {/each}
      </ul>
    </nav>
    <p><a href="/cities/">All {site.cityCount} cities</a> · <a href={BEST_INDEX}>Where to be, by month and region</a>{#if site.compareCount > 0} · <a href="/compare/">Comparisons</a>{/if} · <a href="/">Plan your year in Monsoon</a> · <a href={site.feedback}>Report a number</a></p>
    <p>Scores use methodology {site.methodVersion}{site.lastUpdated ? `, last updated ${site.lastUpdated}` : ''}. Cost data as of {site.costAsOf}; safety data as of {site.safetyAsOf}.</p>
    <p>Anonymous page views and a few in-app actions are counted. No cookies, no IDs.</p>
    <p>Made with <span role="img" aria-label="love">❤️</span> by <a href="https://garrettholmes.com/?utm_source=monsoon.fyi&amp;utm_medium=referral&amp;utm_campaign=footer">Garrett</a> · <a href="https://buymeacoffee.com/garrettholmes" target="_blank" rel="noopener">Buy me a coffee</a></p>
  </footer>
</div>
