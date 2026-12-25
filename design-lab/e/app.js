(() => {
const C = window.CITIES, $ = (id) => document.getElementById(id);
const M = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const A = M.map((m) => m.slice(0, 3)), L = 'JFMAMJJASOND';
const BAND = { great: 'great', good: 'good', ok: 'okay', bad: 'poor' };
const ORDER = ['great', 'good', 'ok', 'bad'];
const HEAD = { great: 'Great in ', good: 'Good in ', ok: 'Just okay in ', bad: 'Poor in ' };
const CAPS = { 1: [1500, 2000, 2500, 3000, 4000], 2: [2000, 2500, 3000, 4000, 5000] };
const EU = ['S Europe', 'E Europe', 'W Europe', 'N Europe'];
const PLACES = [
  ['', 'Anywhere', null],
  ['europe', 'Europe', EU],
  ['south-europe', 'Southern Europe', ['S Europe'], 1],
  ['east-europe', 'Central and Eastern Europe', ['E Europe'], 1],
  ['north-europe', 'Western and Northern Europe', ['W Europe', 'N Europe'], 1],
  ['southeast-asia', 'Southeast Asia', ['SE Asia']],
  ['east-asia', 'East Asia', ['E Asia']],
  ['west-asia', 'Turkey and Central Asia', ['W Asia', 'Central Asia']],
  ['latin-america', 'Latin America', ['LATAM', 'S America']],
  ['africa', 'Africa', ['Africa']],
  ['oceania', 'Australia and New Zealand', ['Oceania']],
  ['canada', 'Canada', ['N America']]
];
const usd = (n) => '$' + n.toLocaleString('en-US');
const temp = (f) => `${f}°F (${Math.round((f - 32) * 5 / 9)}°C)`;
const plural = (n, w, ws = w + 's') => `${n} ${n === 1 ? w : ws}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
const join = (a) => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const forN = () => S.party === 2 ? 'for two' : 'for one';

/* state */
const S = { m: new Date().getMonth(), cap: 0, party: 1, place: '', swim: false, q: '', view: 'cities', city: null, open: {} };
let year = {};
try { year = JSON.parse(localStorage.getItem('monsoon-year')) || {}; } catch {}
for (const k in year) if (!C.some((c) => c.key === year[k])) delete year[k];
const saveYear = () => { try { localStorage.setItem('monsoon-year', JSON.stringify(year)); } catch {} };

function readUrl() {
  const p = new URLSearchParams(location.hash.slice(1));
  const mi = A.findIndex((a) => a.toLowerCase() === p.get('m')); S.m = mi < 0 ? new Date().getMonth() : mi;
  S.party = p.get('for') === '2' ? 2 : 1;
  S.cap = CAPS[S.party].includes(+p.get('max')) ? +p.get('max') : 0;
  S.place = PLACES.some((x) => x[0] === p.get('in')) ? p.get('in') : '';
  S.swim = p.get('swim') === '1';
  S.view = p.get('view') === 'year' ? 'year' : 'cities';
  S.city = C.find((c) => c.key === p.get('city')) || null;
}
function writeUrl(push) {
  const p = new URLSearchParams(); p.set('m', A[S.m].toLowerCase());
  if (S.cap) p.set('max', S.cap); if (S.party === 2) p.set('for', '2');
  if (S.place) p.set('in', S.place); if (S.swim) p.set('swim', '1');
  if (S.view === 'year') p.set('view', 'year'); if (S.city) p.set('city', S.city.key);
  history[push ? 'pushState' : 'replaceState']({ inApp: !!push || !!history.state?.inApp }, '', '#' + p);
}

/* reading the data */
const cost = (c, m = S.m) => S.party === 2 ? c.months[m].costCouple : c.months[m].costSolo;
function fits(c, o = {}) {
  const f = { ...S, ...o }, mo = c.months[f.m], r = PLACES.find((x) => x[0] === f.place)[2];
  return (!f.cap || (f.party === 2 ? mo.costCouple : mo.costSolo) <= f.cap) && (!r || r.includes(c.region)) && (!f.swim || mo.swim);
}
const count = (o) => C.filter((c) => fits(c, o)).length;
const inMonth = (c, m) => c.events.filter((e) => e.months.includes(m + 1)).sort((a, b) => b.tier - a.tier);
const hazardText = (h) => h.replace(/(\d+)°?F/g, '$1°F').replace(/\s*\+\s*(?=[a-z])/g, ' and ');
const badAir = (a) => ({ Mediocre: 'Poor air quality', Unhealthy: 'Unhealthy air', 'Very Unhealthy': 'Very unhealthy air' }[a]);
const heat = (f) => f < 45 ? 'Cold' : f < 60 ? 'Cool' : f < 72 ? 'Mild' : f < 86 ? 'Warm' : f < 93 ? 'Hot' : 'Very hot';
const wet = (d) => d <= 4 ? 'dry' : d <= 8 ? 'mostly dry' : d <= 14 ? 'sometimes rainy' : 'rainy';
function finding(c, m) {
  const x = c.months[m], highs = `ighs near ${temp(x.highF)}`;
  const lead = x.hazard ? hazardText(x.hazard) : badAir(x.air) || (c.safety.score < 55 ? 'Low safety score all year' : '');
  return lead ? `${lead}. H${highs}.` : `${heat(x.highF)} and ${wet(x.rainDays)}, h${highs}.`;
}
function reasons(c, m) {
  const x = c.months[m], out = [], ev = inMonth(c, m), f = x.highF, d = x.rainDays;
  if (x.hazard) out.push(['Watch for', esc(hazardText(x.hazard)), 'poor', 'the seasonal risk']);
  out.push(['Warmth', `${heat(f)}, highs near ${temp(f)}`, f >= 60 && f < 86 ? 'good' : f >= 50 && f < 93 ? 'okay' : 'poor', f < 60 ? 'the cold' : 'the heat', 'comfortable temperatures']);
  out.push(['Rain', plural(d, 'rainy day'), d <= 8 ? 'good' : d <= 14 ? 'okay' : 'poor', 'the rain', 'little rain']);
  out.push(['Air', { Good: 'Clean air', Moderate: 'Moderate air quality' }[x.air] || badAir(x.air), x.air === 'Good' ? 'good' : x.air === 'Moderate' ? 'okay' : 'poor', 'the air', 'clean air']);
  out.push(['Safety', `${c.safety.label}, ${c.safety.score} out of 100<small>Same all year</small>`, c.safety.score >= 80 ? 'good' : c.safety.score >= 68 ? 'okay' : 'poor', 'safety concerns', 'safety']);
  out.push(['Season', { Peak: 'High season, when most visitors come', In: 'In season for visitors', Shoulder: 'Between busy and quiet', Off: 'Off season, when fewest visitors come' }[x.season], { Peak: 'good', In: 'good', Shoulder: 'okay', Off: 'poor' }[x.season], 'the off season', 'being in season']);
  out.push(['Festivals', ev.length ? ev.map((e) => `${esc(e.name)}${e.blurb ? `<small>${esc(e.blurb)}</small>` : '<br>'}`).join('') : 'No big festival this month', '']);
  const sw = c.months.map((y, i) => y.swim ? i : -1).filter((i) => i >= 0);
  out.push(['Swimming', x.swim ? 'Yes, warm enough to swim' : sw.length ? `Not this month. Best in ${ranges(sw)}` : 'Not a swimming city', '']);
  return out;
}
function ranges(a) {
  if (a.length === 12) return 'every month';
  const has = new Set(a), r = [];
  for (const i of a) if (!has.has((i + 11) % 12)) { let e = i; while (has.has((e + 1) % 12)) e = (e + 1) % 12; r.push(i === e ? M[i] : `${M[i]} ${e === (i + 1) % 12 ? 'and' : 'to'} ${M[e]}`); }
  return r.length > 1 ? r.join(', ').replace(/, ([^,]*)$/, r.some((x) => x.includes(' and ')) ? ', and $1' : ' and $1') : r[0];
}
const inBand = (c, b) => c.months.map((x, i) => x.band === b ? i : -1).filter((i) => i >= 0);
const yearText = (c) => ORDER.filter((b) => inBand(c, b).length).map((b) => `${BAND[b]} ${inBand(c, b).length === 12 ? '' : 'in '}${ranges(inBand(c, b))}`).join('; ');
const badge = (x) => `<div class="badge band-${x.band}"><b>${x.score}</b><span>${BAND[x.band]}</span></div>`;

/* the list */
function card(c) {
  const x = c.months[S.m];
  return `<article class="card"><div class="ctop"><div><h3><button type="button" data-city="${c.key}">${esc(c.name)}</button></h3><div class="country">${esc(c.country)}</div></div>${badge(x)}</div>
  <div class="strip" aria-hidden="true">${c.months.map((y, i) => `<span${i === S.m ? ' class="sel"' : ''}><i class="band-${y.band}"></i>${L[i]}</span>`).join('')}</div>
  <span class="sr-only">The year: ${yearText(c)}.</span>
  <p class="find">${esc(finding(c, S.m))}</p>
  <p class="cost"><b>${usd(cost(c))}</b> a month ${forN()}</p></article>`;
}
const place = () => PLACES.find((x) => x[0] === S.place);
const filtered = () => S.cap || S.place || S.swim;
const clearBtn = '<button type="button" class="link" data-do="clear">Clear filters</button>';

function renderList() {
  const q = norm(S.q), list = $('list'), byCost = (a, b) => cost(a) - cost(b);
  $('key').hidden = false;
  if (q) {
    const hit = C.filter((c) => norm(c.name).includes(q) || norm(c.country).includes(q))
      .sort((a, b) => norm(b.name).startsWith(q) - norm(a.name).startsWith(q) || a.name.localeCompare(b.name));
    $('status').innerHTML = hit.length ? `${plural(hit.length, 'city matches', 'cities match')} “${esc(S.q.trim())}”.${filtered() ? ' Your filters are off while you search.' : ''} <button type="button" class="link" data-do="unsearch">Show all cities</button>` : '';
    list.innerHTML = hit.length ? `<div class="grid" style="margin-top:10px">${hit.map(card).join('')}</div>`
      : `<div class="empty"><h2>We don’t have “${esc(S.q.trim())}”</h2><p>Monsoon covers ${C.length} cities so far. Try a country instead.</p><div class="acts"><button type="button" class="more" data-do="unsearch">Show all cities</button></div></div>`;
    $('key').hidden = !hit.length; return;
  }
  const all = C.filter((c) => fits(c));
  const parts = [S.place && 'in ' + place()[1], S.cap && `up to ${usd(S.cap)} a month ${forN()}`, S.swim && 'warm enough to swim'].filter(Boolean);
  $('status').innerHTML = parts.length && all.length ? `<strong>${plural(all.length, 'city fits', 'cities fit')}</strong>: ${parts.join(', ')}.${clearBtn}` : '';
  if (!all.length) {
    const other = M.map((_, i) => [i, count({ m: i })]).filter((x) => x[1]);
    $('key').hidden = true;
    const drop = [['cap', 'Any budget', { cap: 0 }], ['place', 'Anywhere', { place: '' }], ['swim', 'Without swimming', { swim: false }]].filter((x) => S[x[0]]).map((x) => [x[0], x[1], count(x[2])]).filter((x) => x[2]);
    list.innerHTML = `<div class="empty"><h2>No city fits in ${M[S.m]}</h2><p>Nothing matches all of this: ${parts.join(', ')}. ${other.length ? 'Try another month, or drop one filter.' : 'No other month matches either, so try dropping one filter.'}</p><div class="acts">${other.map(([i, n]) => `<button type="button" class="more" data-month="${i}">${M[i]}, ${plural(n, 'city', 'cities')}</button>`).join('')}${drop.map(([k, t, n]) => `<button type="button" class="more" data-less="${k}">${t}, ${plural(n, 'city', 'cities')}</button>`).join('')}<button type="button" class="more" data-do="clear">Clear filters</button></div></div>`;
    return;
  }
  list.innerHTML = ORDER.map((b) => {
    const g = all.filter((c) => c.months[S.m].band === b).sort(byCost); if (!g.length) return '';
    const lim = b === 'great' || b === 'good' ? 6 : 3, show = S.open[b] || g.length <= lim + 1 ? g : g.slice(0, lim);
    return `<section class="group" data-band="${b}"><div class="ghead"><h2>${HEAD[b]}${M[S.m]}</h2><span>${plural(g.length, 'city', 'cities')}${g.length > 1 ? ', cheapest first' : ''}</span></div>
    <div class="grid">${show.map(card).join('')}</div>${show.length < g.length ? `<button type="button" class="more" data-more="${b}">Show all ${g.length} ${b === 'ok' ? 'okay' : BAND[b]} cities</button>` : ''}</section>`;
  }).join('');
}

function renderControls() {
  $('h1Month').textContent = M[S.m];
  $('months').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === S.m));
  const bb = $('budgetBtn'), pb = $('placeBtn'), sb = $('swimBtn');
  bb.firstElementChild.textContent = S.cap ? (S.party === 2 ? `${usd(S.cap)}, two` : `Up to ${usd(S.cap)}`) : S.party === 2 ? 'For two' : 'Any budget';
  bb.classList.toggle('on', !!S.cap || S.party === 2);
  pb.firstElementChild.textContent = place()[1]; pb.classList.toggle('on', !!S.place);
  sb.classList.toggle('on', S.swim); sb.setAttribute('aria-pressed', S.swim);
  const n = Object.keys(year).length; $('yearCount').textContent = n || '';
  document.querySelectorAll('.tab').forEach((t) => t.dataset.view === S.view ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'));
}
function fillMenus() {
  const cities = (n) => plural(n, 'city', 'cities');
  $('budgetMenu').innerHTML = `<p>Rent and daily life for a month, in US dollars.</p>
    <div class="party">${[1, 2].map((p) => `<button type="button" data-party="${p}" aria-pressed="${S.party === p}">${p === 1 ? 'One person' : 'Two people'}</button>`).join('')}</div>` +
    [0, ...CAPS[S.party]].map((v) => { const n = count({ cap: v }); return `<button type="button" class="opt" data-cap="${v}" aria-pressed="${S.cap === v}"${n || S.cap === v ? '' : ' disabled'}>${v ? 'Up to ' + usd(v) : 'Any budget'}<span>${cities(n)}</span></button>`; }).join('');
  $('placeMenu').innerHTML = PLACES.map(([k, t, , sub]) => { const n = count({ place: k }); return `<button type="button" class="opt${sub ? ' sub' : ''}" data-place="${k}" aria-pressed="${S.place === k}"${n || S.place === k ? '' : ' disabled'}>${t}<span>${cities(n)}</span></button>`; }).join('');
}
function menu(which) {
  for (const k of ['budget', 'place']) {
    const on = k === which; $(k + 'Menu').hidden = !on; $(k + 'Btn').setAttribute('aria-expanded', on);
    if (on && innerWidth <= 700) $(k + 'Menu').style.top = $(k + 'Btn').offsetTop + 50 + 'px'; else $(k + 'Menu').style.top = '';
  }
}

/* city sheet */
function renderSheet(keep) {
  const c = S.city, d = $('sheet');
  if (!c) { if (d.open) d.close(); document.documentElement.classList.remove('locked'); return; }
  const x = c.months[S.m], rs = reasons(c, S.m), poor = rs.filter((r) => r[2] === 'poor').map((r) => r[3]), good = rs.filter((r) => r[2] === 'good').map((r) => r[4]);
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const line = [good.length ? `What helps: ${join(good)}.` : '', poor.length ? `What hurts: ${join(poor)}.` : ''].join(' ');
  const best = ORDER.find((b) => inBand(c, b).length), worst = [...ORDER].reverse().find((b) => inBand(c, b).length);
  const cs = c.months.map((_, i) => cost(c, i)), lo = Math.min(...cs), hi = Math.max(...cs), at = (v) => ranges(cs.map((y, i) => y === v ? i : -1).filter((i) => i >= 0));
  const there = C.find((y) => y.key === year[S.m]), mine = there === c;
  const top = keep ? d.querySelector('.sbody')?.scrollTop : 0, more = keep && d.querySelector('details')?.open, foc = keep && document.activeElement?.dataset?.f;
  d.innerHTML = `<div class="sin"><div class="sbody">
    <div class="shead"><div><h2 id="sheetName" tabindex="-1">${esc(c.name)}</h2><div class="country">${esc(c.country)}</div></div><button type="button" class="x" data-do="close" aria-label="Close">×</button></div>
    <p class="vibe">${esc(c.vibe)}</p>
    <div class="mnav"><button type="button" class="x" data-f="prev" data-step="-1" aria-label="Previous month">‹</button><strong aria-live="polite">${M[S.m]}</strong><button type="button" class="x" data-f="next" data-step="1" aria-label="Next month">›</button></div>
    <div class="big" role="group" aria-label="Score for each month">${c.months.map((y, i) => `<button type="button" class="band-${y.band}" data-f="m${i}" data-month="${i}" aria-pressed="${i === S.m}" aria-label="${M[i]}: ${y.score}, ${BAND[y.band]}"><small>${L[i]}</small><b>${y.score}</b></button>`).join('')}</div>
    <p class="best">${[...new Set([best, worst])].map((b) => { const r = ranges(inBand(c, b)); return `${cap(BAND[b])} ${r === 'every month' ? '' : 'in '}${r}.`; }).join(' ')} Tap a month to see why.</p>
    <div class="verdict">${badge(x)}<div><h3>${M[S.m]} is ${{ great: 'a great', good: 'a good', ok: 'an okay', bad: 'a poor' }[x.band]} month here</h3><p>${line}</p></div></div>
    <dl class="why">${rs.map((r) => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd><dd class="r ${r[2]}">${cap(r[2])}</dd></div>`).join('')}</dl>
    <h3 class="sec">What ${M[S.m]} costs</h3>
    <div class="costs"><div><b>${usd(x.costSolo)}</b>for one person</div><div><b>${usd(x.costCouple)}</b>for two people</div></div>
    <p class="note">Rent and daily life for the month, in US dollars. ${lo === hi ? 'The same all year.' : `${cap(forN())}, it is lowest in ${at(lo)} (${usd(lo)}) and highest in ${at(hi)} (${usd(hi)}).`}</p>
    <details${more ? ' open' : ''}><summary data-f="sum">All twelve months in numbers</summary><table><thead><tr><th scope="col">Month</th><th scope="col">Score</th><th scope="col">High °F</th><th scope="col">Rainy days</th><th scope="col">Cost ${forN()}</th></tr></thead><tbody>${c.months.map((y, i) => `<tr${i === S.m ? ' class="now"' : ''}><th scope="row">${A[i]}</th><td>${y.score}</td><td>${y.highF}</td><td>${y.rainDays}</td><td>${usd(cs[i])}</td></tr>`).join('')}</tbody></table></details>
    ${c.schengen ? '<div class="sch"><strong>This city is in the Schengen area</strong>A group of European countries that share one border. Many visitors, including US citizens, can spend at most 90 days in any 180 there, counted across all of them together.</div>' : ''}
  </div><div class="sfoot"><button type="button" class="act${mine ? ' off' : ''}" data-f="act" data-do="${mine ? 'unyear' : 'year'}">${mine ? `In my year for ${M[S.m]}. Remove` : there ? `Swap ${esc(there.name)} for ${esc(c.name)} in ${M[S.m]}` : `Add to my year for ${M[S.m]}`}</button></div></div>`;
  if (!d.open) { d.showModal(); document.documentElement.classList.add('locked'); $('sheetName').focus(); }
  if (top) d.querySelector('.sbody').scrollTop = top;
  if (foc) d.querySelector(`[data-f="${foc}"]`)?.focus({ preventScroll: true });
}

/* my year */
function renderYear() {
  const ks = Object.keys(year).map(Number).sort((a, b) => a - b), cityOf = (i) => C.find((c) => c.key === year[i]);
  const sum = ks.reduce((t, i) => t + cost(cityOf(i), i), 0);
  let tooLong = false;
  for (let i = 0; i < 12; i++) if ([0, 1, 2, 3, 4, 5].filter((j) => cityOf((i + j) % 12)?.schengen).length > 3) tooLong = true;
  $('year').innerHTML = `<h1 tabindex="-1" id="yearH">My year<span class="dot">.</span></h1>
  <p class="lede ysum">${ks.length ? `${plural(ks.length, 'month')} planned, ${usd(sum)} in all ${forN()}.` : 'Pick a good place for each month, and move when it stops being good.'}</p>
  ${tooLong ? '<div class="sch ysch" style="margin:0 0 18px"><strong>Check your days in the Schengen area</strong>That is a group of European countries that share one border. This plan has more than three months there within six months, and many visitors, including US citizens, can spend at most 90 days in any 180.</div>' : ''}
  <ul class="yr">${M.map((m, i) => { const c = cityOf(i); return `<li><span class="mo">${A[i]}<span>${m.slice(3)}</span></span>${c ? `<div class="c"><button type="button" data-city="${c.key}" data-at="${i}">${esc(c.name)}</button><small>${esc(c.country)}, <b>${usd(cost(c, i))}</b></small></div>${badge(c.months[i])}<button type="button" class="x" data-drop="${i}" aria-label="Remove ${esc(c.name)} from ${m}">×</button>` : `<button type="button" class="more" data-pick="${i}" aria-label="Choose a city for ${m}">Choose a city</button>`}</li>`; }).join('')}</ul>`;
}

function render(push) {
  $('cities').hidden = S.view !== 'cities'; $('year').hidden = S.view !== 'year';
  if (S.view !== 'cities') openSearch(false);
  renderControls(); fillMenus(); S.view === 'year' ? renderYear() : renderList(); writeUrl(push);
}
function openSearch(on) { $('searchBox').classList.toggle('open', on); $('searchBtn').setAttribute('aria-expanded', on); }
function setMonth(i) { S.m = i; S.open = {}; render(); if (S.city) renderSheet(true); }
let cameFrom = null;
function openCity(key, m) { cameFrom = key; S.city = C.find((c) => c.key === key); if (m != null) S.m = m; render(true); renderSheet(); }
function closeCity() {
  if (!S.city) return;
  S.city = null; renderSheet();
  render(); document.querySelector(`main:not([hidden]) [data-city="${cameFrom}"]`)?.focus({ preventScroll: true });
}

/* events */
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a'), d = t?.dataset || {};
  if (!e.target.closest('.menuwrap')) menu(null);
  if (e.target === $('sheet')) return closeCity();
  if (!t) return;
  if (t.id === 'brand') { e.preventDefault(); S.view = 'cities'; S.q = $('q').value = ''; render(true); return scrollTo(0, 0); }
  if (t.id === 'budgetBtn' || t.id === 'placeBtn') { const k = t.id.slice(0, -3); fillMenus(); return menu($(k + 'Menu').hidden ? k : null); }
  if (t.id === 'swimBtn') { S.swim = !S.swim; return changed(); }
  if (t.id === 'searchBtn') {
    if (S.view !== 'cities') { S.view = 'cities'; render(); }
    const on = !$('searchBox').classList.contains('open'); openSearch(on);
    if (on) { scrollTo(0, 0); $('q').focus(); } else if (S.q) { S.q = $('q').value = ''; render(); } return;
  }
  if (d.view) { S.view = d.view; S.q = $('q').value = ''; render(true); return scrollTo(0, 0); }
  if (d.cap != null) { S.cap = +d.cap; changed(); menu(null); return $('budgetBtn').focus(); }
  if (d.place != null) { S.place = d.place; changed(); menu(null); return $('placeBtn').focus(); }
  if (d.party) {
    const i = CAPS[S.party].indexOf(S.cap); S.party = +d.party; S.cap = i < 0 ? 0 : CAPS[S.party][i];
    changed(); return document.querySelector(`[data-party="${S.party}"]`).focus();
  }
  if (d.step) return setMonth((S.m + +d.step + 12) % 12);
  if (d.month) { setMonth(+d.month); if (!S.city && !t.closest('#months')) $('list').focus({ preventScroll: true }); return; }
  if (d.city) return openCity(d.city, d.at == null ? null : +d.at);
  if (d.more) { S.open[d.more] = true; const n = document.querySelectorAll(`[data-band=${d.more}] .card`).length; renderList(); return document.querySelectorAll(`[data-band=${d.more}] h3 button`)[n].focus({ preventScroll: true }); }
  if (d.pick) { S.m = +d.pick; S.view = 'cities'; S.open = {}; render(true); return scrollTo(0, 0); }
  if (d.drop) { delete year[d.drop]; saveYear(); render(); return document.querySelector(`[data-pick="${d.drop}"]`).focus({ preventScroll: true }); }
  if (d.less) { S[d.less] = { cap: 0, place: '', swim: false }[d.less]; changed(); return $('list').focus({ preventScroll: true }); }
  if (d.do === 'how') { $('how').scrollIntoView(); return $('how').focus({ preventScroll: true }); }
  if (d.do === 'clear') { S.cap = 0; S.place = ''; S.swim = false; changed(); $('budgetBtn').focus({ preventScroll: true }); }
  if (d.do === 'unsearch') { S.q = $('q').value = ''; openSearch(false); render(); $('list').focus({ preventScroll: true }); }
  if (d.do === 'close') closeCity();
  if (d.do === 'year') { year[S.m] = S.city.key; saveYear(); render(); renderSheet(true); $('say').textContent = `${S.city.name} added to your year for ${M[S.m]}`; }
  if (d.do === 'unyear') { delete year[S.m]; saveYear(); render(); renderSheet(true); $('say').textContent = `${S.city.name} removed from ${M[S.m]}`; }
});
function changed() { S.q = $('q').value = ''; S.open = {}; render(); }
$('q').addEventListener('input', (e) => { S.q = e.target.value; renderList(); });
$('q').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const k of ['budget', 'place']) if (!$(k + 'Menu').hidden) { menu(null); $(k + 'Btn').focus(); }
});
$('sheet').addEventListener('cancel', (e) => { e.preventDefault(); closeCity(); });
addEventListener('popstate', () => { readUrl(); render(); renderSheet(); });

$('total').textContent = C.length;
$('mark').innerHTML = ['ok','ok','good','good','good','great','great','good','good','good','ok','ok'].map((b) => `<i class="band-${b}"></i>`).join('');
$('months').innerHTML = A.map((a, i) => `<button type="button" data-month="${i}" aria-label="${M[i]}">${a}</button>`).join('');
readUrl(); cameFrom = S.city?.key; render(); if (S.city) renderSheet();
})();
