<script>
  import { untrack } from 'svelte';
  import CityMonthPicker from './CityMonthPicker.svelte';
  import SwimBlock from './SwimBlock.svelte';
  import ScoreInfo from './ScoreInfo.svelte';
  import Sources from './Sources.svelte';
  import { focusTrap, isTopLayer } from './focusTrap.js';
  import { cityShareUrl } from './urlState.js';
  import {
    qolFor,
    fmtMoney,
    fmtUsd,
    moneyNote,
    fmtTemp,
    MONTHS,
    SCORE_WEIGHTS,
    detailStatus,
    retryDetail,
    cityCost,
    partyWord,
    prefs,
    stayLimits,
    stayMonths,
    isFavorite,
    toggleFavorite,
    shareOrCopy,
    settings,
    sources,
    dataAsOf,
    rentPass,
    goodValueAt
  } from './data.svelte.js';
  import { goodValueLine, GOOD_VALUE_RULE } from './goodValue.js';
  import { filterState, showSwim, regionName } from './filters.svelte.js';
  import { route } from './route.svelte.js';
  import { MONTH_NAMES, BAND_WORD, bandOf, verdictText, reasons, outlook, bestText, monthRanges } from './monthText.js';
  import { waterYear, formatWater } from './water.js';
  import { safetyLabel } from './safetyBands.js';
  import { monthRows, safetyRows, scopeText, fmtAdj, costRows, cityDataDates, reportUrl, fmtDate, CHIP_LABEL, normConfidence, rentLine, fmtStayMonths } from './provenance.js';

  // The city page. The answer comes first: the verdict for the chosen month,
  // the twelve months, the price, then the reasons. Detail sits lower down.
  // oncompare is only passed where a comparison can be built (over Cities,
  // and not when this page was opened from the comparison itself).
  let { city, month, onclose, onmonth, onstep, onaddtoyear, onmethod, compared = false, compareFull = false, oncompare = null } = $props();

  let sheetEl = $state(null);
  let safetySumEl = $state(null);

  const faved = $derived(isFavorite(city.key));

  // Share a link straight to this city (?city=key). Native share sheet on
  // phones, a copy elsewhere with a short "Copied", reset when the city changes.
  let copied = $state(false);
  let copyTimer;
  async function shareCity() {
    const result = await shareOrCopy({
      url: cityShareUrl(city.key, month),
      title: `${city.name} on Monsoon`,
      text: `${city.name} on Monsoon`
    });
    if (result !== 'copied') return;
    copied = true;
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (copied = false), 1800);
  }
  $effect(() => {
    city.key;
    copied = false;
    return () => clearTimeout(copyTimer);
  });

  // Escape, focus in and out, the Tab cycle and the scroll lock come from
  // focusTrap. ←/→ step cities, only while this page is the top layer and not
  // from a form control or the month picker (which keeps its own arrows).
  $effect(() => {
    const onkey = (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || !isTopLayer(sheetEl)) return;
      if (e.target?.closest?.('input, select, textarea, [role="radiogroup"]')) return;
      onstep?.(e.key === 'ArrowLeft' ? -1 : 1);
    };
    window.addEventListener('keydown', onkey);
    return () => window.removeEventListener('keydown', onkey);
  });

  // The detail layer loads on first intent; a page opened straight from a link
  // asks for it here (and retries after an earlier failed prefetch).
  $effect(() => {
    untrack(retryDetail);
  });

  // Retry unmounts its own button as the block flips to "Loading", which would
  // drop focus to <body>. Park it on the section's summary first.
  function retrySafety() {
    safetySumEl?.focus({ preventScroll: true });
    retryDetail();
  }

  // Back to the top when stepping to another city.
  let bodyEl = $state(null);
  $effect(() => {
    city.key;
    untrack(() => bodyEl?.scrollTo?.({ top: 0 }));
  });

  const detailPending = $derived(detailStatus.failed ? '—' : '…');
  const pct = (x) => Math.round(x * 100);
  const monthName = $derived(MONTH_NAMES[month]);

  const m = $derived(city.months[month]);
  const scores = $derived(city.months.map((_, i) => qolFor(city, i)));
  const qol = $derived(scores[month]);
  const q = $derived(Math.round(qol));
  const qBand = $derived(bandOf(qol));
  const saf = $derived(city.safety ?? {});
  const swimOn = $derived(showSwim());

  // ---- The month in words ----
  const why = $derived(reasons(city, month, { fmtTemp, safetyLabel, swim: swimOn }));
  const next = $derived(outlook(city, month, scores));
  const best = $derived(bestText(scores));
  const festivals = $derived(
    Array.isArray(city.events)
      ? city.events.filter((e) => e.months?.includes(month + 1)).sort((a, b) => (b.tier ?? 0) - (a.tier ?? 0))
      : []
  );
  const yearEvents = $derived(
    Array.isArray(city.events) ? [...city.events].sort((a, b) => (a.months?.[0] ?? 0) - (b.months?.[0] ?? 0)) : []
  );

  // ---- Money ----
  const solo = $derived(prefs.party === 'solo');
  const costs = $derived([
    { id: 'solo', label: 'For one person', v: m.cost1, mine: solo },
    { id: 'couple', label: 'For two', v: m.cost2, mine: !solo }
  ].sort((a, b) => Number(b.mine) - Number(a.mine)));
  const yearCosts = $derived(city.months.map((x) => cityCost(x)));
  const costRange = $derived.by(() => {
    const lo = Math.min(...yearCosts);
    const hi = Math.max(...yearCosts);
    if (lo === hi) return 'The same all year.';
    const at = (v) => monthRanges(yearCosts.map((c, i) => (c === v ? i : -1)).filter((i) => i >= 0));
    return `From ${fmtMoney(lo)} in ${at(lo)} to ${fmtMoney(hi)} in ${at(hi)}.`;
  });
  // Good value (goodValue.js): a mark per month, never a number.
  const valueMonths = $derived(city.months.map((_, i) => goodValueAt(city, i)));
  const anyValue = $derived(valueMonths.some(Boolean));
  const valueLine = $derived(valueMonths[month] ? goodValueLine(month) : '');
  const budget = $derived(filterState.maxBudget);
  const overBy = $derived(budget != null && cityCost(m) > budget + 0.01 ? cityCost(m) - budget : 0);

  // ---- The visitor's current plan ----
  const planMonths = $derived(route.stays.filter((s) => s.key === city.key).flatMap(stayMonths));
  const planText = $derived(planMonths.length ? monthRanges(planMonths) : '');
  const inSchengenNote = $derived(stayLimits().schengen && !!city.schengen);

  // ---- The table of months ----
  const sea = $derived(swimOn ? waterYear(city) : null);
  const AIR_WORD = { Good: 'Clean', Moderate: 'Moderate', Mediocre: 'So-so', Unhealthy: 'Unhealthy', 'Very Unhealthy': 'Very unhealthy' };

  // Cost breakdown for the month and party, rebuilt from the same fields the
  // headline uses, so the three lines always add up to cityCost(m). Two people
  // scale rent by 1.15 (the note in the breakdown says so).
  const costBd = $derived.by(() => {
    const total = cityCost(m);
    const isSolo = partyWord() === 'solo';
    const SHARED = 1.15;
    const anchor = isSolo ? city.solo : city.couple;
    const rentBase = (city.rent ?? 0) * (isSolo ? 1 : SHARED);
    const rent = Math.round(total - anchor + rentBase);
    const util = Math.round((city.util ?? 0) * (isSolo ? 1 : SHARED));
    const living = total - rent - util;
    return { total, rent, util, living, isSolo };
  });

  // ---- Where the numbers come from ----
  let monthSrcOpen = $state(false);
  let safetySrcOpen = $state(false);
  let costSrcOpen = $state(false);

  const monthSrcRows = $derived(
    monthRows(city, month, { sources, settings, weights: SCORE_WEIGHTS, detailReady: detailStatus.ready, fmtTemp })
  );
  const safetySrcRows = $derived(detailStatus.ready ? safetyRows(city) : []);
  const costSrcRows = $derived(detailStatus.ready ? costRows(city, fmtMoney) : []);
  const costLowest = $derived(normConfidence(city.costProv?.lowest));
  const rentSrc = $derived(rentLine(city));

  const eventDriver = $derived(
    (m.evtTier ?? 0) === 0 ? 'No notable festival counts this month.' : m.evt ? `${m.evt}, tier ${m.evtTier} of 3.` : `Tier ${m.evtTier} of 3.`
  );

  const report = (metric, shown) => reportUrl({ city: city.name, month: monthName, metric, shown });
  const monthReport = $derived(
    report(
      'Weather, air, season or festivals',
      `Score ${q} · weather ${Math.round(m.weather)} · air ${Math.round(m.air)} · season ${m.seasonScore} (${m.season}) · festivals ${Math.round(m.eventScore)}${m.evt ? ` (${m.evt})` : ''}`
    )
  );
  const safetyReport = $derived(
    report(
      'Safety',
      `Safety ${saf.score ?? '—'} (${safetyLabel(saf.score)}) · violent ${Math.round(saf.violent?.sub ?? 0)} · everyday crime ${Math.round(saf.crime?.sub ?? 0)} · road ${Math.round(saf.road?.sub ?? 0)} · visitor ${fmtAdj(saf.visitor?.applied)} · women's ${Math.round(saf.womensSafety?.sub ?? 0)}`
    )
  );
  const costReport = $derived(report('Cost', `${fmtUsd(cityCost(m))} a month ${solo ? 'for one person' : 'for two'}`));

  const dataDates = $derived(cityDataDates(city, sources, dataAsOf));
  const dataAsOfText = $derived(
    !dataDates.to ? '' : dataDates.from === dataDates.to ? fmtDate(dataDates.to) : `${fmtDate(dataDates.from)} to ${fmtDate(dataDates.to)}`
  );

  const parts = $derived([
    { label: 'Weather', v: m.weather, w: SCORE_WEIGHTS.weather },
    { label: 'Safety', v: saf.score ?? 0, w: SCORE_WEIGHTS.safety },
    { label: 'Air', v: m.air, w: SCORE_WEIGHTS.air },
    { label: 'Season', v: m.seasonScore, w: SCORE_WEIGHTS.season },
    { label: 'Festivals', v: m.eventScore, w: SCORE_WEIGHTS.events }
  ]);

  const barColor = (v) => `var(--band-${bandOf(v)})`;
</script>

<div class="scrim city-layer">
  <button type="button" class="scrim-back" aria-label="Close {city.name}" tabindex="-1" onclick={onclose}></button>
  <div
    class="sheet"
    role="dialog"
    aria-modal="true"
    aria-labelledby="city-title"
    tabindex="-1"
    bind:this={sheetEl}
    use:focusTrap={{ onescape: onclose }}
  >
    <div class="toolbar">
      <button
        type="button"
        class="chip"
        class:on={copied}
        aria-label={copied ? 'Link copied' : `Share ${city.name}`}
        onclick={shareCity}
        title="Share a link to {city.name}"
      >
        {#if copied}
          <svg class="shareicon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>
          <span class="lbl">Copied</span>
        {:else}
          <svg class="shareicon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" y1="2" x2="12" y2="15" /></svg>
          <span class="lbl">Share</span>
        {/if}
      </button>
      <span class="toolbar-end">
        {#if onstep}
          <button type="button" class="chip icon" onclick={() => onstep(-1)} aria-label="Previous city" title="Previous city (←)">‹</button>
          <button type="button" class="chip icon" onclick={() => onstep(1)} aria-label="Next city" title="Next city (→)">›</button>
        {/if}
        <button type="button" class="chip icon" onclick={onclose} aria-label="Close">×</button>
      </span>
    </div>

    <div class="body" bind:this={bodyEl}>
      <header class="hero">
        <p class="kicker">{city.country} · {regionName(city.region)}</p>
        <h1 class="hero-title" id="city-title">{city.name}</h1>
        {#if city.vibe}<p class="vibe">{city.vibe}</p>{/if}
        <div class="verdict">
          <span class="badge band-{qBand}" aria-hidden="true"><b class="num">{q}</b><small>{BAND_WORD[qBand]}</small></span>
          <p class="vtext">
            <span class="sr-only">Score {q}, {BAND_WORD[qBand]}.{' '}</span>{verdictText(month, qol)}
            <span class="help"><ScoreInfo /></span>
          </p>
        </div>
      </header>

      <section class="block months-block" aria-label="Score for each month">
        <CityMonthPicker {scores} selected={month} onselect={onmonth} label="Score for each month" />
        <p class="best">{best}</p>
      </section>

      <section class="block cost" aria-label="Cost in {monthName}">
        <div class="costs">
          {#each costs as c (c.id)}
            <div class="cc" class:mine={c.mine}>
              <span class="k">{c.label}</span>
              <b class="num">{fmtMoney(c.v)}</b>
            </div>
          {/each}
        </div>
        <p class="cnote">A month in {monthName}, for rent and daily life. {costRange}</p>
        {#if valueLine}
          {@const [head, tail] = valueLine.split(': ')}
          <p class="gvline" title={GOOD_VALUE_RULE}><span class="gvhead">{head}</span>: {tail}</p>
        {/if}
        {#if overBy}
          <p class="over">{fmtMoney(overBy)} over your budget of {fmtMoney(budget)}.</p>
        {/if}
      </section>

      <section class="block">
        <h2>{monthName} in {city.name}</h2>
        <p class="outlook">{next}</p>
        <div class="why">
          {#if why.pro.length}
            <div>
              <h3>Good</h3>
              <ul class="pro">{#each why.pro as t}<li>{t}</li>{/each}</ul>
            </div>
          {/if}
          {#if why.con.length}
            <div>
              <h3>Not so good</h3>
              <ul class="con">{#each why.con as t}<li>{t}</li>{/each}</ul>
            </div>
          {/if}
        </div>
      </section>

      {#if festivals.length}
        <section class="block">
          <h2>Festivals in {monthName}</h2>
          <ul class="events">
            {#each festivals as e}
              <li class:major={e.tier >= 3}>
                <span class="ename">{e.name}{#if e.tier >= 3}<span class="etier">major</span>{/if}</span>
                {#if e.blurb}<span class="eblurb">{e.blurb}</span>{/if}
              </li>
            {/each}
          </ul>
        </section>
      {/if}

      <SwimBlock {city} {month} />

      {#if inSchengenNote}
        <p class="sch">In the Schengen area: days here count toward 90 in any 180.</p>
      {/if}

      <section class="block">
        <h2>Month by month</h2>
        <div class="tablewrap">
          <table class="year">
            <caption class="sr-only">{city.name}, every month: Score, daytime high, rain days, air, price{sea ? ' and sea temperature' : ''}</caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Score</th>
                <th scope="col">High</th>
                <th scope="col">Rain days</th>
                <th scope="col">Air</th>
                <th scope="col">Price <span class="th-sub">{solo ? 'for one' : 'for two'}</span></th>
                {#if sea}<th scope="col">Sea</th>{/if}
              </tr>
            </thead>
            <tbody>
              {#each city.months as x, i}
                {@const b = bandOf(scores[i])}
                <tr class:now={i === month} aria-current={i === month ? 'true' : undefined}>
                  <th scope="row">{MONTHS[i]}</th>
                  <td><span class="sdot band-{b}" aria-hidden="true"></span><span class="num">{Math.round(scores[i])}</span><span class="sr-only">{' '}{BAND_WORD[b]}</span></td>
                  <td class="num">{fmtTemp(x.high)}</td>
                  <td class="num">{x.rain ?? '—'}</td>
                  <td class="air">{AIR_WORD[x.airCat] ?? x.airCat ?? '—'}</td>
                  <td class="num">{fmtMoney(cityCost(x))}{#if valueMonths[i]}<span class="gvm" title="Good value in {MONTH_NAMES[i]}" aria-hidden="true">✓</span><span class="sr-only">, good value</span>{:else if anyValue}<span class="gvm off" aria-hidden="true">✓</span>{/if}</td>
                  {#if sea}<td class="num">{formatWater(sea[i], prefs.units)}</td>{/if}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        {#if anyValue}
          <p class="gvkey"><span aria-hidden="true">✓</span> {GOOD_VALUE_RULE}</p>
        {/if}
      </section>

      <div class="quiet">
        <button
          type="button"
          class="qbtn"
          class:on={faved}
          aria-pressed={faved}
          onclick={() => toggleFavorite(city.key)}
        ><span class="glyph" aria-hidden="true">{faved ? '♥' : '♡'}</span> {faved ? 'Favorite' : 'Add to favorites'}</button>
        {#if oncompare}
          <button
            type="button"
            class="qbtn"
            class:on={compared}
            aria-pressed={compared}
            disabled={compareFull && !compared}
            onclick={() => oncompare(city.key)}
            title={compared ? `Remove ${city.name} from the comparison` : compareFull ? 'Three cities picked. Remove one to add another.' : `Compare ${city.name} with up to two other cities`}
          >{compared ? '✓ In the comparison' : compareFull ? 'Comparison full' : 'Compare'}</button>
        {/if}
      </div>

      <section class="block more">
        <h2>More about {city.name}</h2>
        <p class="narrative">{city.drawDetail?.narrative ?? city.draw}</p>

        <details>
          <summary>What goes into the Score for {monthName}</summary>
          <div class="dbody">
            <p class="dnote">Five parts, weighted the same way for everyone. Safety below 55 also pulls the whole Score down.</p>
            <div class="bars">
              {#each parts as c}
                <div class="bar-row">
                  <span class="bar-label">{c.label} <span class="wt">{pct(c.w)}%</span></span>
                  <div class="bar"><div class="fill" style="width:{c.v}%; background:{barColor(c.v)}"></div></div>
                  <span class="num bar-num">{Math.round(c.v)}</span>
                </div>
              {/each}
              <p class="evtdriver">{eventDriver}</p>
            </div>
            <table class="climate num">
              <tbody>
                <tr><td>Day / night</td><td>{detailStatus.ready ? `${fmtTemp(m.high)} / ${fmtTemp(m.low)}` : detailPending}</td></tr>
                <tr><td>Humidity</td><td>{detailStatus.ready ? `${m.hum}%` : detailPending}</td></tr>
                <tr><td>Rain days</td><td>{m.rain ?? '—'}</td></tr>
                <tr><td>PM2.5</td><td>{detailStatus.ready ? `${m.pm25} µg/m³ · ${m.airCat}` : m.airCat}</td></tr>
                <tr><td>Season</td><td>{m.season}</td></tr>
              </tbody>
            </table>
            <Sources id="src-month" bind:open={monthSrcOpen} rows={monthSrcRows} reportHref={monthReport} />
          </div>
        </details>

        <details>
          <summary bind:this={safetySumEl}>Safety: {saf.score ?? '—'} out of 100{safetyLabel(saf.score) ? `, ${safetyLabel(saf.score).toLowerCase()}` : ''}</summary>
          <div class="dbody">
            {#if detailStatus.failed}
              <p class="loading" role="alert">
                Couldn't load the safety details.
                <button type="button" class="retry" onclick={retrySafety}>Retry</button>
              </p>
            {:else if !detailStatus.ready}
              <p class="loading">Loading the safety details…</p>
            {:else}
              <p class="dnote">
                Violent crime counts 45%, everyday crime 40% and road deaths 15%, then a small adjustment for
                visitors. Violent crime is the murder rate: {saf.violent?.homicideRate ?? '—'} per 100,000
                ({scopeText(saf.violent)}{saf.violent?.year ? `, ${saf.violent.year}` : ''}). The U.S. advisory never changes it.
              </p>
              <div class="bars">
                {#each [['Violent crime', saf.violent?.sub], ['Everyday crime', saf.crime?.sub], ['Road deaths', saf.road?.sub]] as [label, v]}
                  <div class="bar-row">
                    <span class="bar-label">{label}</span>
                    <div class="bar"><div class="fill" style="width:{v ?? 0}%; background:{barColor(v ?? 0)}"></div></div>
                    <span class="num bar-num">{Math.round(v ?? 0)}</span>
                  </div>
                {/each}
              </div>
              <p class="chain">
                Together <strong class="num">{Math.round(saf.base ?? 0)}</strong>,
                adjusted for visitors by {fmtAdj(saf.visitor?.applied)},
                gives safety <strong class="num">{saf.score ?? '—'}</strong>.
              </p>
              <div class="bars womens">
                <div class="bar-row">
                  <span class="bar-label">Women's street safety</span>
                  <div class="bar"><div class="fill" style="width:{saf.womensSafety?.sub ?? 0}%; background:{barColor(saf.womensSafety?.sub ?? 0)}"></div></div>
                  <span class="num bar-num">{Math.round(saf.womensSafety?.sub ?? 0)}</span>
                </div>
              </div>
              <p class="dnote">
                An estimate from the {saf.womensSafety?.cs ?? '—'}% of women in {city.country} who say they feel safe walking
                alone at night{#if saf.womensSafety?.adj}, adjusted {saf.womensSafety.adj > 0 ? '+' : ''}{saf.womensSafety.adj} for this city{/if}.
                {prefs.womensSafety ? 'It is in the Score now, because the women’s safety setting is on.' : 'It counts in the Score only when the women’s safety setting is on.'}
              </p>
              {#if saf.visitor?.tags?.length}
                <p class="tags">{#each saf.visitor.tags as t}<span class="tag">{String(t).replace(/-/g, ' ')}</span>{/each}</p>
              {/if}
              <Sources id="src-safety" label="Where the safety numbers come from" bind:open={safetySrcOpen} rows={safetySrcRows} reportHref={safetyReport} />
            {/if}
          </div>
        </details>

        <details>
          <summary>Cost breakdown for {monthName}</summary>
          <div class="dbody">
            <table class="costbd">
              <tbody>
                <tr><td>Rent in {monthName}</td><td>{fmtMoney(costBd.rent)}</td></tr>
                <tr><td>Utilities</td><td>{costBd.util ? fmtMoney(costBd.util) : 'in the rent'}</td></tr>
                <tr><td>Food, transport and daily life</td><td>{fmtMoney(costBd.living)}</td></tr>
                <tr class="tot"><td>A month {costBd.isSolo ? 'for one person' : 'for two'}</td><td>{fmtMoney(costBd.total)}</td></tr>
              </tbody>
            </table>
            {#if rentSrc}
              <p class="srcp rentsrc">
                <strong>Rent:</strong>
                {#if rentSrc.badge}<span class="rentbadge">{rentSrc.badge}</span>{/if}
                {rentSrc.text}
              </p>
            {/if}
            <p class="srcp">
              {#if costBd.isSolo}
                For one person living mid-range: a furnished studio or one-bedroom, some cooking and
                eating out, a coworking desk.
              {:else}
                Two people start from the one-person budget: rent ×1.15 (utilities are inside it); food,
                transport and phone ×1.9; coworking and everything else ×1.6.
              {/if}
              {#if city.rentSrc?.seasons}
                Rent comes from month-long Airbnb searches in four parts of the year. The months between
                are estimates, and so are December and January. Other costs stay the same all year.
              {:else if rentSrc && rentSrc.badge !== 'older estimate' && rentPass?.months}
                Rent is the {fmtStayMonths(rentPass.months, ' to ')} price; other months follow a seasonal
                curve set by hand. Other costs stay the same all year.
              {:else}
                Rent follows the season in {monthName}. Other costs stay the same all year.
              {/if}
            </p>
            {#if moneyNote()}<p class="srcp">{moneyNote()}</p>{/if}
            {#if detailStatus.ready && city.costProv}
              <p class="srcp">
                The items below are for one person in an ordinary month{#if city.costProv.asOf}, as of {fmtDate(city.costProv.asOf)}{/if}{#if costLowest}. Lowest confidence of any item: {CHIP_LABEL[costLowest]}{/if}.
              </p>
            {:else if !detailStatus.ready}
              <p class="srcp">{detailStatus.failed ? "Couldn't load the items." : 'Loading the items…'}</p>
            {/if}
            <Sources id="src-cost" label="Where the costs come from" bind:open={costSrcOpen} rows={costSrcRows} reportHref={costReport} />
          </div>
        </details>

        {#if yearEvents.length}
          <details>
            <summary>Festivals through the year</summary>
            <div class="dbody">
              <ul class="events">
                {#each yearEvents as e}
                  <li class:major={e.tier >= 3}>
                    <span class="emo num">{monthRanges((e.months ?? []).map((x) => x - 1))}</span>
                    <span class="ename">{e.name}{#if e.tier >= 3}<span class="etier">major</span>{/if}</span>
                    {#if e.blurb}<span class="eblurb">{e.blurb}</span>{/if}
                  </li>
                {/each}
              </ul>
            </div>
          </details>
        {/if}
      </section>

      <footer class="foot">
        <span>Check visa rules and travel advisories before you go.</span>
        <span class="fresh">
          {dataAsOfText ? `Data as of ${dataAsOfText}. ` : ''}{#if onmethod}<button type="button" class="howlink" onclick={onmethod}>Where the numbers come from</button>{/if}
        </span>
      </footer>
    </div>

    {#if onaddtoyear}
      <div class="actionbar">
        {#if planText}<p class="inplan">In your plan: {planText}.</p>{/if}
        <button
          type="button"
          class="addyear"
          onclick={() => onaddtoyear(city.key, month)}
        >{planText ? 'Add another stay' : 'Add to my year'}</button>
      </div>
    {/if}
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    background: var(--scrim);
    /* Above the My year picker sheet (z 60) so a city opened from a picker row
       sits on top, and closing it returns to the still-open picker. */
    z-index: 70;
  }

  .scrim-back {
    position: fixed;
    inset: 0;
    background: none;
    border: none;
    padding: 0;
    margin: 0;
    cursor: default;
  }

  /* A drawer on the right on wider screens (as in the chosen design), a
     bottom sheet on phones. The body scrolls; the toolbar and the action bar
     stay put. */
  .sheet {
    position: absolute;
    z-index: 1;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(620px, 100%);
    display: flex;
    flex-direction: column;
    background: var(--paper);
    border-left: 1px solid var(--line);
    outline: none;
    animation: drawer-in 0.22s cubic-bezier(0.22, 1, 0.36, 1);
  }

  @keyframes drawer-in {
    from { transform: translateX(28px); opacity: 0; }
  }

  @media (prefers-reduced-motion: reduce) {
    .sheet { animation: none; }
  }

  .toolbar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 12px 28px;
    border-bottom: 1px solid var(--line-soft);
  }

  .toolbar-end {
    display: flex;
    align-items: center;
    gap: 6px;
    margin-left: auto;
  }

  .body {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior: contain;
    padding: 18px 28px 24px;
  }

  .chip {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 999px;
    padding: 5px 15px;
    min-height: 36px;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-2);
    white-space: nowrap;
    transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
  }

  .chip:hover { border-color: var(--terra); color: var(--terra-deep); }
  .chip.on { color: var(--terra-deep); border-color: var(--terra); background: var(--terra-soft); }
  .chip.icon { min-width: 40px; padding: 3px 12px; font-size: 18px; line-height: 1.2; }
  .shareicon { flex: none; }

  /* ── Top: city, verdict ── */
  .kicker { margin: 0; font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase; color: var(--ink-3); }

  h1 { font-size: clamp(30px, 6vw, 40px); font-weight: 600; margin: 2px 0 0; line-height: 1.1; }

  /* Shared element for the card → page view transition. The matching card
     title carries the same name only during the morph (see CityCard). */
  .hero-title { view-transition-name: city-hero; }

  .vibe {
    font-family: var(--display);
    font-style: italic;
    color: var(--ink-2);
    margin: 4px 0 0;
    font-size: 15.5px;
    line-height: 1.35;
  }

  .verdict { display: flex; align-items: center; gap: 14px; margin-top: 16px; }

  .badge {
    flex: none;
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 58px;
    padding: 6px 8px 5px;
    border-radius: 10px;
    line-height: 1;
  }
  .badge b { font: 600 22px var(--mono); }
  .badge small { font-size: 12px; font-weight: 600; margin-top: 3px; }

  .band-great { background: var(--band-great); color: var(--band-great-ink); }
  .band-good { background: var(--band-good); color: var(--band-good-ink); box-shadow: inset 0 0 0 1px var(--band-good-edge); }
  .band-ok { background: var(--band-ok); color: var(--band-ok-ink); box-shadow: inset 0 0 0 1px var(--band-ok-edge); }
  .band-bad { background: var(--band-bad); color: var(--band-bad-ink); }

  .vtext { margin: 0; font: 580 20px/1.25 var(--display); color: var(--ink); }
  .help { display: inline-block; margin-left: 4px; vertical-align: 2px; font-family: var(--sans); }

  .block { margin-top: 24px; }
  .months-block { margin-top: 18px; }

  h2 { font-size: 21px; font-weight: 580; margin: 0 0 8px; }
  h3 { font-size: 14px; font-weight: 600; margin: 0 0 4px; font-family: var(--sans); }

  .best { margin: 10px 0 0; font-size: 14px; color: var(--ink-2); }

  /* ── Cost ── */
  .cost { margin-top: 18px; }
  .costs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: var(--card);
  }
  .cc { padding: 10px 14px; display: flex; flex-direction: column; gap: 2px; min-width: 0; }
  .cc + .cc { border-left: 1px solid var(--line); }
  .cc .k { font-size: 12.5px; color: var(--ink-3); }
  .cc b { font: 500 17px var(--mono); color: var(--ink-2); }
  .cc.mine .k { color: var(--ink-2); font-weight: 600; }
  .cc.mine b { font-size: 22px; font-weight: 600; color: var(--ink); }
  .cnote { margin: 8px 0 0; font-size: 13.5px; color: var(--ink-2); }
  .over { margin: 4px 0 0; font-size: 13.5px; color: var(--band-bad-text); }
  .gvline { margin: 6px 0 0; font-size: 13.5px; color: var(--ink-2); }
  .gvhead {
    padding: 0 7px;
    border: 1px solid var(--line);
    border-radius: 999px;
    font-size: 12.5px;
    font-weight: 600;
    white-space: nowrap;
  }
  .gvm { margin-left: 3px; font-family: var(--sans); font-size: 11px; color: var(--ink-2); }
  .gvm.off { visibility: hidden; }
  .gvkey { margin: 8px 0 0; font-size: 12.5px; color: var(--ink-2); }

  /* ── The month in words ── */
  .outlook { margin: 0 0 12px; color: var(--ink-2); font-size: 15px; }
  .why { display: grid; grid-template-columns: 1fr 1fr; gap: 14px 22px; }
  .why > div:only-child { grid-column: 1 / -1; }
  .why ul { list-style: none; margin: 0; padding: 0; }
  .why li { border-top: 1px solid var(--line-soft); padding: 7px 0; line-height: 1.4; font-size: 14.5px; }
  .why ul.pro { border-top: 3px solid var(--band-great); }
  .why ul.con { border-top: 3px solid var(--band-bad); }
  .why ul li:first-child { border-top: 0; }

  .events { list-style: none; margin: 0; padding: 0; }
  .events li { display: flex; flex-direction: column; gap: 2px; padding: 8px 0; border-top: 1px solid var(--line-soft); font-size: 14px; }
  .ename { font-weight: 600; }
  .eblurb { color: var(--ink-2); font-size: 13.5px; }
  .emo { color: var(--ink-3); font-size: 12px; }
  .etier {
    margin-left: 8px;
    font-size: 10.5px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
    color: var(--terra-deep);
    border: 1px solid var(--terra);
    border-radius: 999px;
    padding: 0 7px;
    vertical-align: 1px;
    font-weight: 600;
  }

  .sch {
    margin: 24px 0 0;
    padding: 10px 14px;
    border-radius: 12px;
    background: var(--schengen-soft);
    color: var(--schengen);
    font-size: 14px;
    line-height: 1.45;
  }

  /* ── Month by month ── */
  .tablewrap { overflow-x: auto; }
  .year { width: 100%; border-collapse: collapse; font-size: 13px; }
  .year th, .year td { padding: 6px 4px; border-top: 1px solid var(--line-soft); text-align: right; white-space: nowrap; }
  .year thead th { font-size: 11.5px; font-weight: 600; color: var(--ink-3); border-top: 0; vertical-align: bottom; white-space: normal; }
  .year th:first-child { text-align: left; padding-left: 6px; }
  .year tbody th { font-weight: 600; }
  .year td.num, .year td .num { font-family: var(--mono); font-size: 12.5px; }
  .year td.air { font-size: 12px; color: var(--ink-2); white-space: normal; }
  .th-sub { display: block; font-weight: 400; }
  .year tr.now { background: var(--paper-3); }
  .year tr.now th { box-shadow: inset 3px 0 0 var(--ink); }
  .sdot { display: inline-block; width: 9px; height: 9px; border-radius: 50%; margin-right: 6px; vertical-align: 0; box-shadow: none; }

  /* ── Quiet row ── */
  .quiet { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 22px; }
  .qbtn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 36px;
    padding: 0 14px;
    border: 1px solid var(--line);
    border-radius: 999px;
    background: none;
    font-size: 13px;
    font-weight: 600;
    color: var(--ink-2);
  }
  .qbtn:hover { border-color: var(--ink-3); color: var(--ink); }
  .qbtn.on { color: var(--terra-deep); border-color: var(--terra); background: var(--terra-soft); }
  .qbtn:disabled { color: var(--ink-3); cursor: default; }
  .glyph { font-size: 15px; }

  /* ── More (secondary) ── */
  .more { margin-top: 30px; }
  .narrative { font-size: 14.5px; color: var(--ink-2); margin: 0 0 12px; line-height: 1.5; }

  details { border-top: 1px solid var(--line); }
  details:last-of-type { border-bottom: 1px solid var(--line); }
  summary {
    min-height: 48px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    font-weight: 600;
    font-size: 14.5px;
    cursor: pointer;
    list-style: none;
  }
  summary::-webkit-details-marker { display: none; }
  summary::after { content: '+'; font: 500 20px var(--mono); color: var(--ink-3); }
  details[open] > summary::after { content: '\2212'; }
  .dbody { padding: 0 0 16px; }
  .dnote { margin: 0 0 12px; font-size: 13.5px; color: var(--ink-2); line-height: 1.5; }

  .bars { display: flex; flex-direction: column; gap: 7px; }
  .bars.womens { margin-top: 16px; margin-bottom: 6px; }
  .bar-row { display: grid; grid-template-columns: 130px 1fr 34px; align-items: center; gap: 10px; }
  .bar-label { font-size: 12.5px; color: var(--ink-2); }
  .wt { color: var(--ink-3); font-family: var(--mono); font-size: 11.5px; }
  .bar { height: 9px; background: var(--paper-2); border-radius: 5px; overflow: hidden; }
  .fill { height: 100%; border-radius: 5px; }
  .bar-num { font-size: 12px; text-align: right; }
  .evtdriver { margin: -2px 0 0 140px; font-size: 12px; color: var(--ink-3); line-height: 1.35; }

  .chain { font-size: 13.5px; color: var(--ink-2); margin: 12px 0 0; }

  .tags { display: flex; flex-wrap: wrap; gap: 5px; margin: 10px 0 0; }
  .tag { font-size: 11px; background: var(--paper-2); border-radius: 999px; padding: 2px 9px; color: var(--ink-2); }

  .loading { font-size: 13px; font-style: italic; color: var(--ink-3); margin: 0; }
  .retry {
    margin-left: 6px;
    background: var(--card);
    border: 1px solid var(--line);
    border-radius: 999px;
    padding: 3px 12px;
    font-family: var(--sans);
    font-size: 12.5px;
    font-style: normal;
    font-weight: 600;
    color: var(--ink-2);
  }
  .retry:hover { border-color: var(--ink-2); color: var(--ink); }

  .climate { margin-top: 14px; width: 100%; border-collapse: collapse; font-size: 13.5px; }
  .climate td { padding: 6px 0; border-top: 1px solid var(--line-soft); }
  .climate td:first-child { color: var(--ink-3); font-family: var(--sans); }
  .climate td:last-child { text-align: right; }

  .costbd { width: 100%; border-collapse: collapse; margin: 0 0 10px; font-size: 13.5px; }
  .costbd td { padding: 5px 0; border-top: 1px solid var(--line-soft); }
  .costbd tr:first-child td { border-top: none; }
  .costbd td:first-child { color: var(--ink-2); }
  .costbd td:last-child { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; padding-left: 14px; }
  .costbd .tot td { border-top: 1px solid var(--line); font-weight: 600; color: var(--ink); }
  .srcp { margin: 0 0 8px; font-size: 12.5px; color: var(--ink-2); line-height: 1.5; }
  .rentsrc strong { font-weight: 600; color: var(--ink-2); }
  .rentbadge { display: inline-block; padding: 0 6px; border-radius: 4px; background: var(--line-soft); color: var(--ink-2); font-size: 11.5px; font-weight: 600; }

  .foot {
    margin-top: 26px;
    padding-top: 12px;
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 6px 20px;
    font-size: 12px;
    color: var(--ink-3);
  }
  .howlink {
    padding: 0;
    border: none;
    background: none;
    font: inherit;
    color: var(--ink-2);
    text-decoration: underline;
    text-underline-offset: 2px;
    cursor: pointer;
  }
  .howlink:hover { color: var(--ink); }

  /* ── The one action ── */
  .actionbar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px 14px;
    flex-wrap: wrap;
    padding: 12px 28px calc(12px + var(--safe-b));
    border-top: 1px solid var(--line);
    background: var(--paper);
  }
  .inplan { margin: 0; font-size: 13.5px; color: var(--ink-2); flex: 1 1 200px; }
  .addyear {
    flex: 1 1 220px;
    min-height: 48px;
    padding: 6px 18px;
    border: 1px solid var(--ink);
    border-radius: 999px;
    background: var(--ink);
    color: var(--paper);
    font-size: 15px;
    font-weight: 600;
  }
  .addyear:hover { background: var(--terra); border-color: var(--terra); }

  /* ── Phones: a bottom sheet ── */
  @media (max-width: 600px) {
    .sheet {
      top: auto;
      left: 0;
      width: 100%;
      max-height: var(--sheet-max-h);
      border-left: 0;
      border-top: 1px solid var(--line);
      border-radius: 18px 18px 0 0;
      animation-name: sheet-up;
    }

    @keyframes sheet-up {
      from { transform: translateY(24px); opacity: 0; }
    }

    .toolbar { padding: 6px var(--pad-x); gap: 4px; }
    .toolbar-end { gap: 4px; }
    .chip { min-height: var(--tap); min-width: var(--tap); padding: 0 10px; }
    .chip .lbl { display: none; }
    .chip.icon { padding: 0; }
    .shareicon { width: 18px; height: 18px; }

    .body { padding: 14px var(--pad-x) 20px; }
    .actionbar { padding: 10px var(--pad-x) calc(10px + var(--safe-b)); gap: 6px; }
    .inplan { flex-basis: 100%; }
    .addyear { flex-basis: 100%; min-height: var(--tap); }

    .vtext { font-size: 18px; }
    .qbtn, .retry { min-height: var(--tap); }
    .howlink { min-height: 32px; }
    .bar-row { grid-template-columns: 112px 1fr 30px; }
    .evtdriver { margin-left: 122px; }
  }

  @media (max-width: 380px) {
    .why { grid-template-columns: 1fr; }
    .year th, .year td { padding: 6px 2px; }
  }

  /* An open page prints on its own, without the page behind it. */
  @media print {
    :global(.shell:has(~ .city-layer)) { display: none; }
    .toolbar, .actionbar, .quiet { display: none; }
    .scrim { position: static; background: none; }
    .scrim-back { display: none; }
    .sheet { position: static; width: auto; border: none; animation: none; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .body { overflow: visible; padding: 0; }
  }
</style>
