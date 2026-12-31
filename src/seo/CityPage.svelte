<script>
  // /city/<slug>/: one city across twelve months. Every value comes from the
  // public view (publicData.js) or from derive.js over the app's own scoring.
  import Shell from './Shell.svelte';
  import MonthStrip from '../lib/MonthStrip.svelte';
  import { MONTHS, fmtMoney, fmtTemp } from '../lib/data.svelte.js';
  import { GOOD_VALUE_RULE } from '../lib/goodValue.js';
  import { MONTHS_LONG, monthPath, cityPath, appCityUrl, appYearUrl, monthsText, drawText } from './derive.js';

  let { c, year, rows, related, sources, sea = null, safety, cost, hubs = [], regionLabel, comparisons = [], site, crumbs } = $props();

  const r = (n) => Math.round(n);
  const range = ([a, b]) => (a === b ? fmtMoney(a) : `${fmtMoney(a)}–${fmtMoney(b)}`);
  const firstMonth = (e) => Math.min(...(e.months ?? [13]));
  const events = [...c.events].sort((a, b) => firstMonth(a) - firstMonth(b) || b.tier - a.tier);
</script>

<Shell {crumbs} {site}>
  <p class="kicker">{c.region} · {c.country}</p>
  <h1>{c.name}<span class="dot">,</span> month by month</h1>
  {#if c.vibe}<p class="dek">{c.vibe}</p>{/if}

  <div class="strip-wrap">
    <MonthStrip cells={year.cells} size="lg" labels selected={year.best} />
    <!-- Month-page links sit over the strip's own labelled cells, so there is one set of labels. -->
    <div class="strip-links" aria-label="Month pages">
      {#each MONTHS as _, i}<a href={monthPath(i)} title="Where to be in {MONTHS_LONG[i]}"><span class="sr-only">Where to be in {MONTHS_LONG[i]}</span></a>{/each}
    </div>
  </div>

  <p class="lede">
    {#if year.standout}<strong>{year.summary}</strong>{:else}<strong>No month scores as good (75 or more).</strong>{/if}
    Its highest Score is {MONTHS_LONG[year.best]} ({r(year.q[year.best])}); its lowest is {MONTHS_LONG[year.worst]} ({r(year.q[year.worst])}).
    {#if year.avoid}Months scoring under 65: {year.avoid}.{/if}
    {#if year.hazards.length}Hazard flags: {#each year.hazards as h, i}{h.note} ({h.when}){i < year.hazards.length - 1 ? '; ' : '.'}{/each}{/if}
    {#if year.peakSeason}Peak season: {year.peakSeason}.{/if}
  </p>

  <div class="ctas">
    <a class="btn primary" href={appCityUrl(c.key, year.best, 'city')}>Open {c.name} in {MONTHS_LONG[year.best]} →</a>
    <a class="btn ghost" href={appYearUrl('city')}>Plan a year around it</a>
  </div>

  <section aria-labelledby="glance">
    <h2 id="glance">At a glance</h2>
    <dl class="glance">
      <div>
        <dt>Monthly cost</dt>
        <dd><span class="num">{range(cost.solo)}</span> solo<br /><span class="num">{range(cost.couple)}</span> couple</dd>
      </div>
      <div>
        <dt>Safety</dt>
        <dd><span class="big">{safety.label}</span> <span class="num">{safety.score}</span> of 100</dd>
      </div>
      <div>
        <dt>Schengen Area</dt>
        <dd>{#if c.schengen}<span class="schengen">◆ Yes</span>: days here count toward 90 in any 180{:else}No: days here don't count toward the Schengen 90/180 limit{/if}</dd>
      </div>
      {#if c.english?.note}
        <div><dt>English</dt><dd>{c.english.note}</dd></div>
      {/if}
      {#if c.swim?.months?.length}
        <div><dt>Swimming</dt><dd>{c.swim.name}: {monthsText(c.swim.months)}</dd></div>
      {/if}
      {#if c.timezone}
        <div><dt>Time zone</dt><dd class="num">{c.timezone}</dd></div>
      {/if}
    </dl>
  </section>

  <section aria-labelledby="months">
    <h2 id="months">Month by month</h2>
    <div class="tablewrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Month</th>
            <th scope="col">Score</th>
            <th scope="col">Day / night</th>
            <th scope="col">Rain days</th>
            <th scope="col">PM2.5</th>
            <th scope="col">Season</th>
            <th scope="col">For one</th>
            <th scope="col">For two</th>
            <th scope="col">Notes</th>
          </tr>
        </thead>
        <tbody>
          {#each rows as row, i}
            <tr>
              <th scope="row"><a href={monthPath(i)}>{MONTHS_LONG[i]}</a></th>
              <td><span class="pill band-{year.cells[i].band}">{r(year.q[i])}</span></td>
              <td class="num">{fmtTemp(row.m.high)} / {fmtTemp(row.m.low)}</td>
              <td class="num">{row.m.rain ?? 'n/a'}</td>
              <td class="num">{row.m.pm25 ?? 'n/a'} <span class="muted small">{row.m.airCat}</span></td>
              <td>{row.m.season}</td>
              <td class="num">{fmtMoney(row.m.cost1)}</td>
              <td class="num">{fmtMoney(row.m.cost2)}</td>
              <td class="note">
                {#if row.value}<span class="gv" title={GOOD_VALUE_RULE}>Good value</span>{#if row.hazard || row.events.length}<br />{/if}{/if}
                {#if row.hazard}<span class="flag">⚠ {row.hazard}</span>{#if row.events.length}<br />{/if}{/if}
                {#each row.events as e, j}{e.tier >= 3 ? '★ ' : ''}{e.name}{j < row.events.length - 1 ? ', ' : ''}{/each}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    <p class="small muted">PM2.5 is the monthly mean in µg/m³. Costs are per month, in US dollars. {#if rows.some((x) => x.value)}{GOOD_VALUE_RULE} It never changes a Score.{/if}</p>
  </section>

  {#if sea}
    <section aria-labelledby="sea">
      <h2 id="sea">Sea temperature</h2>
      <p>Average sea temperature {sea.spot ? `at ${sea.spot} for each month` : 'for each month'}{#if c.swim?.months?.length}, with the usual swim season ({monthsText(c.swim.months)}) marked{/if}, from NOAA OISST (1991 to 2020 monthly averages). It is for planning only and never part of the Score.</p>
      <div class="tablewrap">
        <table class="sea">
          <thead><tr><th scope="col">Month</th><th scope="col">°C</th><th scope="col">°F</th><th scope="col">Feels</th><th scope="col">Swim season</th></tr></thead>
          <tbody>
            {#each sea.rows as w, i}
              <tr>
                <th scope="row">{MONTHS_LONG[i]}</th>
                <td class="num">{w.c}</td>
                <td class="num">{w.f}</td>
                <td>{w.word}</td>
                <td>{w.swim ? 'Yes' : ''}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      <p class="small muted">Source: {#each sea.sources as s, j}{j ? '; ' : ''}{#if s.url}<a href={s.url}>{s.name}</a>{:else}{s.name}{/if}{/each}. The 1991–2020 average for each month, read at the sea cell nearest the beach{sea.distanceKm != null ? ` (${sea.distanceKm} km away)` : ''}.{#if sea.licence}{' '}Licence: {sea.licence}.{/if}{#each sea.citations as ct}{' '}{ct}{/each}</p>
    </section>
  {/if}

  {#if c.narrative || events.length}
    <section aria-labelledby="draw">
      <h2 id="draw">The draw{c.draw ? `: ${drawText(c.draw)}` : ''}</h2>
      {#if c.narrative}<p>{c.narrative}</p>{/if}
      {#if events.length}
        <h3 class="kicker">Event calendar</h3>
        <ul class="plain events">
          {#each events as e}
            <li>
              <span class="when">{monthsText(e.months)}</span>
              <span><b>{e.name}</b>{#if e.tier >= 3}<span class="tier">Major</span>{/if}{#if e.blurb}<span class="muted">: {e.blurb}</span>{/if}</span>
            </li>
          {/each}
        </ul>
      {/if}
    </section>
  {/if}

  <section aria-labelledby="safety">
    <h2 id="safety">Safety</h2>
    <p>Safety is <b>{safety.label}</b>, <b class="num">{safety.score}</b> of 100{safety.asOf ? `, reviewed ${safety.asOf}` : ''}. It is 45% violent crime, 40% everyday crime and 15% road deaths, then a small visitor adjustment.</p>
    <ul class="plain sources">
      {#if safety.violent}
        <li>
          <b>Violent crime</b>{safety.violent.sub != null ? ` ${r(safety.violent.sub)}` : ''}:
          {#if safety.violent.homicideRate != null}intentional homicides {safety.violent.homicideRate} per 100,000 ({safety.violent.scope ?? 'country'} figure{safety.violent.scope && safety.violent.scope !== 'country' && safety.violent.geography ? `: ${safety.violent.geography}` : ''}{safety.violent.year ? `, ${safety.violent.year}` : ''}).{/if}
          {#if safety.violent.source}Source: {#if safety.violent.url}<a href={safety.violent.url}>{safety.violent.source}</a>{:else}{safety.violent.source}{/if}.{/if}
        </li>
      {/if}
      {#if safety.crime}
        <li>
          <b>Everyday crime</b> {r(safety.crime.sub)}: in {c.country}, {safety.crime.harmed}% say they or someone they know was seriously harmed by violent crime in the past two years, and {safety.crime.veryWorried}% are very worried about it (country figures, 2025). The survey asks about violent crime, not theft.
          City adjustment {safety.crime.adj > 0 ? `+${safety.crime.adj}` : safety.crime.adj < 0 ? `\u2212${Math.abs(safety.crime.adj)}` : '0'}<span class="chip editorial">Editorial estimate</span>
          {#if safety.crime.url}Source: <a href={safety.crime.url}>{safety.crime.dataSource}</a>.{/if}
        </li>
      {/if}
      {#if safety.road}
        <li>
          <b>Road deaths</b> {r(safety.road.sub)}: {safety.road.deathsPer100k} per 100,000 people (country figure{safety.road.year ? `, ${safety.road.year}` : ''}).
          {#if safety.road.source}Source: {#if safety.road.url}<a href={safety.road.url}>{safety.road.source}</a>{:else}{safety.road.source}{/if}.{/if}
        </li>
      {/if}
      {#if safety.visitor}
        <li><b>Visitor adjustment</b> <span class="num">{safety.visitor.applied > 0 ? `+${safety.visitor.applied}` : safety.visitor.applied < 0 ? `\u2212${Math.abs(safety.visitor.applied)}` : '0'}</span><span class="chip editorial">Editorial estimate</span></li>
      {/if}
      {#if safety.womens}
        <li>
          <b>Women's street-safety</b> {safety.womens.sub}{#if safety.womens.cs != null}: {safety.womens.cs}% of women in {c.country} say they feel safe walking alone at night{/if}.
          Shown beside safety, not part of the Score.
          {#if safety.womens.url}Source: <a href={safety.womens.url}>{safety.womens.source}</a>.{/if}
        </li>
      {/if}
      {#if safety.advisory}
        <li>
          <b>U.S. travel advisory</b>: {safety.advisory}{safety.advisoryLevel ? ` (Level ${safety.advisoryLevel})` : ''}{safety.advisoryDate ? `, dated ${safety.advisoryDate}` : ''}.
          Shown for reference; advisories never change the score.
          {#if safety.advisoryUrl}<a href={safety.advisoryUrl}>State Department page</a>.{/if}
        </li>
      {/if}
    </ul>
  </section>

  {#if cost.items.length}
    <section aria-labelledby="cost">
      <h2 id="cost">What a month costs</h2>
      <p>
        One person, base month{cost.asOf ? `, as of ${cost.asOf}` : ''}.
        {#if cost.sumsToBase}These items add up to the <span class="num">{fmtMoney(c.solo)}</span> base for one person; for two people it is <span class="num">{fmtMoney(c.couple)}</span>. Rent is the part adjusted by season, which gives the month-by-month figures above.{/if}
      </p>
      <div class="tablewrap">
        <table>
          <thead><tr><th scope="col">Item</th><th scope="col">USD / mo</th><th scope="col">Source</th><th scope="col">Confidence</th></tr></thead>
          <tbody>
            {#each cost.items as it}
              <tr>
                <th scope="row">{it.label}</th>
                <td class="num">{fmtMoney(it.usd)}</td>
                <td class="note">{#if it.url}<a href={it.url}>{it.source ?? 'source'}</a>{:else}{it.sourceText}{/if}{it.asOf ? ` · ${it.asOf}` : ''}</td>
                <td>{it.confidence ?? 'Not given'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  {/if}

  <section aria-labelledby="sources">
    <h2 id="sources">Where the numbers come from</h2>
    <ul class="plain sources">
      {#each sources as s}
        <li>
          <b>{s.label}</b>{#if s.chip}<span class="chip {s.chip === 'Editorial estimate' ? 'editorial' : s.chip === 'Low' ? 'low' : ''}">{s.chip}</span>{/if}
          {s.text}{#each s.links as l, j}{j === 0 ? ' ' : ', '}<a href={l.url}>{l.name}</a>{/each}
        </li>
      {/each}
    </ul>
    <p class="small"><a href={site.reportUrl(c.name)}>Spot a wrong number? Report it</a> (opens a public GitHub issue).</p>
  </section>

  <section aria-labelledby="related">
    <h2 id="related">Cities with a similar year</h2>
    <div class="cards">
      {#each related as o}
        <a class="card" href={cityPath(o.c.key)}>
          <div class="row"><span class="name">{o.c.name}</span><span class="muted small">{o.c.country}</span></div>
          <MonthStrip cells={o.cells} />
          <div class="sub">{o.summary} {o.sameRegion ? `Same region (${o.c.region}).` : `${o.c.region}.`} From <span class="num">{fmtMoney(o.minSolo)}</span>/mo solo.</div>
        </a>
      {/each}
    </div>
    {#if comparisons.length}
      <p class="small muted">Compared with: {#each comparisons as o, i}<a href={o.path} title="{o.label}, month by month">{o.other}</a>{i < comparisons.length - 1 ? ' · ' : ''}{/each}</p>
    {/if}
    {#if hubs.length}
      <p class="small muted">More in {regionLabel}: {#each hubs as h, i}<a href={h.path}>{h.label}</a>{i < hubs.length - 1 ? ' · ' : ''}{/each}</p>
    {/if}
  </section>

  <div class="ctas">
    <a class="btn primary" href={appCityUrl(c.key, year.best, 'city')}>Open {c.name} in Monsoon →</a>
    <a class="btn ghost" href="/cities/">Browse all {site.cityCount} cities</a>
  </div>
</Shell>
