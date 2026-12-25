(() => {
const C = window.CITIES, $ = (id) => document.getElementById(id);
const M = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const A = M.map((m) => m.slice(0, 3)), L = 'JFMAMJJASOND';
const BAND = { great: 'great', good: 'good', ok: 'okay', bad: 'poor' };
const ORDER = ['great', 'good', 'ok', 'bad'];
const HEAD = { great: 'Great in ', good: 'Good in ', ok: 'Okay in ', bad: 'Poor in ' };
const LIMIT = { great: 6, good: 6, ok: 3, bad: 3 };
const CAPS = { 1: [1500, 2000, 2500, 3000, 4000], 2: [2000, 2500, 3000, 4000, 5000] };
/* Each place is a set of the region names the live site already keeps in its links. */
const PLACES = [
  ['', 'Anywhere', null],
  ['e-europe,n-europe,s-europe,w-europe', 'Europe', ['S Europe', 'E Europe', 'W Europe', 'N Europe']],
  ['s-europe', 'Southern Europe', ['S Europe'], 1],
  ['e-europe', 'Central and Eastern Europe', ['E Europe'], 1],
  ['n-europe,w-europe', 'Western and Northern Europe', ['W Europe', 'N Europe'], 1],
  ['se-asia', 'Southeast Asia', ['SE Asia']],
  ['e-asia', 'East Asia', ['E Asia']],
  ['central-asia,w-asia', 'Turkey and Central Asia', ['W Asia', 'Central Asia']],
  ['latam,s-america', 'Latin America', ['LATAM', 'S America']],
  ['africa', 'Africa', ['Africa']],
  ['oceania', 'Australia and New Zealand', ['Oceania']],
  ['n-america', 'Canada', ['N America']]
];
const SAFE = [[0, 'Any'], [68, 'Fairly safe or better'], [80, 'Safe or better'], [88, 'Very safe only']];
const AIR = [['', 'Any'], ['moderate', 'Nothing unhealthy'], ['good', 'Clean air only']];
const NONE = { cap: 0, place: '', swim: false, safety: 0, air: '', rain: false, hi: false, ns: false };
const EXTRA = ['safety', 'air', 'rain', 'hi', 'ns'];

const usd = (n) => '$' + n.toLocaleString('en-US');
const temp = (f) => `${f}°F (${Math.round((f - 32) * 5 / 9)}°C)`;
const plural = (n, w, ws = w + 's') => `${n} ${n === 1 ? w : ws}`;
const cities = (n) => plural(n, 'city', 'cities');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
const up = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const short = (c) => c.name.replace(/\s*\([^)]*\)$/, '');
const forN = () => S.party === 2 ? 'for two' : 'for one';

/* state */
const S = { m: 0, party: 1, ...NONE, q: '', view: 'cities', city: null, open: {} };
let year = {};
try { year = JSON.parse(localStorage.getItem('monsoon-year')) || {}; } catch {}
for (const k in year) if (!C.some((c) => c.key === year[k])) delete year[k];
const saveYear = () => { try { localStorage.setItem('monsoon-year', JSON.stringify(year)); } catch {} };

function readUrl() {
  const p = new URLSearchParams(location.search), mi = A.findIndex((a) => a.toLowerCase() === p.get('m'));
  S.m = mi < 0 ? new Date().getMonth() : mi;
  S.party = p.get('for') === '2' ? 2 : 1;
  S.cap = p.get('b') ? CAPS[S.party].find((v) => v >= +p.get('b')) || 0 : 0;
  S.place = PLACES.some((x) => x[0] === p.get('region')) ? p.get('region') : '';
  S.swim = p.get('swim') === '1'; S.ns = p.get('ns') === '1';
  S.safety = SAFE.some((x) => x[0] === +p.get('safety')) ? +p.get('safety') : 0;
  S.air = AIR.some((x) => x[0] === p.get('air')) ? p.get('air') : '';
  S.rain = p.get('rain') === '8'; S.hi = p.get('hi') === '85';
  S.view = p.get('view') === 'year' ? 'year' : 'cities';
  S.city = C.find((c) => c.key === p.get('city')) || null;
}
function writeUrl(push) {
  const p = []; const add = (k, v) => v && p.push(`${k}=${v}`);
  add('m', A[S.m].toLowerCase()); add('b', S.cap); add('for', S.party === 2 && 2); add('region', S.place); add('swim', S.swim && 1);
  add('safety', S.safety); add('air', S.air); add('rain', S.rain && 8); add('hi', S.hi && 85); add('ns', S.ns && 1);
  add('view', S.view === 'year' && 'year'); add('city', S.city?.key);
  history[push ? 'pushState' : 'replaceState'](null, '', '?' + p.join('&'));
}

/* reading the data */
const isGood = (x) => x.band === 'great' || x.band === 'good';
const cost = (c, m = S.m) => S.party === 2 ? c.months[m].costCouple : c.months[m].costSolo;
function fits(c, o = {}) {
  const f = { ...S, ...o }, x = c.months[f.m], r = PLACES.find((y) => y[0] === f.place)[2];
  return (!f.cap || (f.party === 2 ? x.costCouple : x.costSolo) <= f.cap) && (!r || r.includes(c.region)) && (!f.swim || x.swim)
    && c.safety.score >= f.safety && (!f.air || x.air === 'Good' || (f.air === 'moderate' && x.air === 'Moderate'))
    && (!f.rain || x.rainDays <= 8) && (!f.hi || x.highF <= 85) && (!f.ns || !c.schengen);
}
const total = (o) => C.filter((c) => fits(c, o)).length;
const goods = (o = {}) => C.filter((c) => fits(c, o) && isGood(c.months[o.m ?? S.m])).length;
const km = (a, b) => { const r = Math.PI / 180, h = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };
const inMonth = (c, m) => c.events.filter((e) => e.months.includes(m + 1) && e.name !== 'Summer (peak)').sort((a, b) => b.tier - a.tier);
const months12 = (f) => M.map((_, i) => i).filter(f);
const inBand = (c, b) => months12((i) => c.months[i].band === b);
function ranges(a, sep = ' to ') {
  if (a.length === 12) return 'every month';
  const has = new Set(a), r = [];
  for (const i of a) if (!has.has((i + 11) % 12)) { let e = i; while (has.has((e + 1) % 12)) e = (e + 1) % 12; r.push(i === e ? M[i] : `${M[i]} ${e === (i + 1) % 12 ? 'and' : 'to'} ${M[e]}`); }
  return r.length > 1 ? r.slice(0, -1).join(', ') + (r.some((x) => x.includes(' and ')) ? ', and ' : ' and ') + r.at(-1) : r[0];
}
const yearText = (c) => ORDER.filter((b) => inBand(c, b).length).map((b) => `${BAND[b]} ${inBand(c, b).length === 12 ? '' : 'in '}${ranges(inBand(c, b))}`).join('; ');

/* plain wording for the data's terse warnings */
const PLAIN = {
  'Flooding risk': 'a risk of flooding', 'Typhoon season begins': 'the start of typhoon season', 'Typhoon & severe flooding': 'typhoons and severe flooding',
  'Typhoon & flooding': 'typhoons and flooding', 'Tail of wet season': 'the last of the wet season', 'Peak wet season': 'the height of the wet season',
  'Wettest stretch': 'the wettest weeks', 'Peak heat': 'the worst of the heat', 'Heat building': 'rising heat', 'Still hot': 'lingering heat', 'Hot & humid': 'hot, humid days',
  'Cold/fog inversions': 'cold and fog', 'Cold winter & inversions': 'winter cold', 'Hottest, dusty pre-monsoon': 'the hottest, dustiest weeks',
  'Onset of heat+humidity': 'rising heat and humidity', 'Regional haze season': 'smoke haze', 'Transboundary haze': 'smoke haze from across the border', 'Haze can linger': 'lingering smoke haze',
  'Onset of extreme heat': 'the start of extreme heat', 'Hot & busy': 'heat and crowds', 'Wettest month': 'the wettest month', 'Wettest months': 'the wettest months',
  'Plum rains / early typhoon': 'early summer rains and typhoons', 'Typhoon season, hot': 'heat and typhoon season', 'Typhoon season, hot & humid': 'heat and typhoon season',
  'Typhoon tail': 'the last of typhoon season', 'Wet, windy winter': 'wet, windy weather', 'Wettest, cold fronts': 'heavy rain and cold spells', 'Hot, dry': 'dry heat',
  'Hottest month': 'the hottest month', 'Central-coast rain season': 'the rainy season', 'Flood/typhoon-season rain risk': 'heavy rain, with a risk of floods',
  'Rain/typhoon season': 'rain and typhoon season', 'Summer rain season': 'summer rains', 'Heavy rainy season': 'heavy rains',
  'Monsoon rains & humidity, early typhoons': 'monsoon rain and early typhoons', 'Southwest monsoon peak (rough seas)': 'monsoon weather and rough seas'
};
const hazard = (h) => { if (PLAIN[h]) return PLAIN[h]; const t = h.replace(/\s*\(.*?\)/g, '').replace(/\s*&\s*/g, ' and '); return t.charAt(0).toLowerCase() + t.slice(1); };
function trouble(x) {
  return x.hazard ? hazard(x.hazard) : x.air === 'Very Unhealthy' ? 'very unhealthy air' : x.air === 'Unhealthy' ? 'unhealthy air' : x.highF > 90 ? 'very hot days'
    : x.rainDays >= 15 ? 'a lot of rain' : x.highF < 50 ? 'cold days' : x.rainDays >= 11 ? 'more rain' : x.highF < 60 ? 'cool days' : x.season === 'Off' ? 'the quiet season' : '';
}
const heat = (f) => f < 45 ? 'Cold' : f < 60 ? 'Cool' : f < 72 ? 'Mild' : f < 86 ? 'Warm' : f < 93 ? 'Hot' : 'Very hot';
const wet = (d) => d <= 4 ? 'dry' : d <= 8 ? 'mostly dry' : d <= 14 ? 'some rain' : 'rainy';
const sky = (x) => { const w = wet(x.rainDays); return `${heat(x.highF)}${w === 'some rain' ? ' with ' : ' and '}${w}`; };
/* first month after this one where the good run stops, or -1 */
const endOf = (c, i) => { for (let k = 1; k < 12; k++) if (!isGood(c.months[(i + k) % 12])) return (i + k) % 12; return -1; };
const nextGood = (c, i) => { for (let k = 1; k < 12; k++) if (isGood(c.months[(i + k) % 12])) return (i + k) % 12; return -1; };
function outlook(c, i) {
  if (isGood(c.months[i])) {
    const e = endOf(c, i); if (e < 0) return 'Good all year.';
    const last = (e + 11) % 12, t = trouble(c.months[e]);
    return `${last === i ? 'Its last good month' : `Good until ${M[last]}`}, then ${t || (c.months[e].band === 'bad' ? 'poor' : 'only okay')}.`;
  }
  const n = nextGood(c, i); return n < 0 ? 'No month here scores as good.' : `Better from ${M[n]}.`;
}
function finding(c, i) {
  const x = c.months[i], t = trouble(x);
  return isGood(x) || !t ? `${sky(x)}. ${outlook(c, i)}` : `${up(t)}. ${outlook(c, i)}`;
}
function reasons(c, i) {
  const x = c.months[i], pro = [], con = [], d = temp(x.highF), rd = plural(x.rainDays, 'rainy day');
  (x.highF >= 60 && x.highF <= 86 ? pro : con).push(`${heat(x.highF)}, with highs near ${d}`);
  (x.rainDays <= 10 ? pro : con).push(`${x.rainDays <= 4 ? 'Dry' : x.rainDays <= 8 ? 'Mostly dry' : x.rainDays <= 14 ? 'Some rain' : 'Rainy'}, ${rd}`);
  if (x.air === 'Good') pro.push('Clean air'); else if (x.air === 'Moderate') pro.push('Moderate air quality'); else con.push({ Mediocre: 'Air that is not very clean', Unhealthy: 'Unhealthy air' }[x.air] || 'Very unhealthy air');
  if (x.hazard) con.push(up(hazard(x.hazard)));
  if (x.swim) pro.push('Water warm enough to swim');
  if (x.season === 'Peak') pro.push('When most visitors choose to come'); else if (x.season === 'In') pro.push('A popular time to visit'); else if (x.season === 'Off') con.push('The quiet season, when fewest visitors come');
  const s = c.safety.score;
  (s >= 68 ? pro : con).push(`Safety score ${s} out of 100, all year`);
  return { pro, con };
}
const GLOSS = { 'Semana Santa': 'Holy Week, the week before Easter', 'Semana Santa (Mar/Apr)': 'Holy Week, the week before Easter' };

/* shared pieces */
const badge = (x) => `<div class="badge band-${x.band}"><b>${x.score}</b><span>${BAND[x.band]}</span></div>`;
const strip = (c, sel, off) => `<div class="strip" aria-hidden="true">${c.months.map((y, i) => `<span class="${i === sel ? 'sel' : ''}${off?.(i) ? ' off' : ''}"><i class="band-${y.band}"></i><em>${L[i]}</em></span>`).join('')}</div>`;
function row(c) {
  const x = c.months[S.m];
  return `<article class="row"><div class="who"><h3><button type="button" data-city="${c.key}">${esc(c.name)}</button></h3><div class="country">${esc(c.country)}</div></div>
  ${strip(c, S.m)}<span class="sr-only">The year: ${yearText(c)}.</span>
  <p class="find">${esc(finding(c, S.m))}</p>
  <p class="cost"><b>${usd(cost(c))}</b><span> a month ${forN()}</span></p>${badge(x)}</article>`;
}

const LOOSE = ' <span class="loose">No match for all your filters here, so this example ignores some of them.</span>';
/* two cities that cover for each other, from the current results */
let pairMemo = {};
function pair(top) {
  const id = JSON.stringify([S.m, S.party, ...Object.keys(NONE).map((k) => S[k])]);
  if (id in pairMemo) return pairMemo[id];
  const find = (o) => {
    const ok = C.map((c) => months12((i) => fits(c, { ...o, m: i })).reduce((s, i) => s.add(i), new Set())); let best = null, bs = -1e9;
    C.forEach((a, ai) => {
      if (!isGood(a.months[S.m])) return;
      const g = months12((i) => isGood(a.months[i])), bad = months12((i) => !isGood(a.months[i]));
      if (bad.length < 3 || bad.length > 9 || g.some((i) => !ok[ai].has(i))) return;
      if (g.filter((i) => !g.includes((i + 11) % 12)).length !== 1) return;
      C.forEach((b, bi) => {
        if (a === b || (a.schengen && g.length > 3) || (b.schengen && bad.length > 3)) return;
        if (bad.some((i) => !isGood(b.months[i]) || !ok[bi].has(i))) return;
        const s = (g.reduce((t, i) => t + a.months[i].score, 0) + bad.reduce((t, i) => t + b.months[i].score, 0)) / 12 - km(a, b) / 2000 - (cost(a) + cost(b)) / 1000 + (top.includes(a) ? 3 : 0) - Math.abs(g.length - 6);
        if (s > bs) { bs = s; best = { a, b, g, bad }; }
      });
    });
    return best;
  };
  let p = find({}); if (!p) { p = find({ ...NONE, cap: S.cap }); if (p) p.loose = true; }
  return pairMemo[id] = p;
}
const route = (inA) => {
  let d = `M0 ${inA(0) ? 3 : 25}`;
  for (let i = 0; i < 12; i++) { const y = inA(i) ? 3 : 25; if (i && inA(i) !== inA(i - 1)) d += `C${i} ${28 - y} ${i} ${y} ${i + .3} ${y}`; d += `H${i + (i < 11 && inA(i) !== inA(i + 1) ? .7 : 1)}`; }
  return `<svg class="route" viewBox="0 0 12 28" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke"/></svg>`;
};
function pairHtml(top) {
  const p = pair(top); if (!p) return '';
  const { a, b, g, bad } = p, an = esc(short(a)), bn = esc(short(b)), inA = (i) => g.includes(i);
  return `<section class="pair" aria-labelledby="pairH"><h2 id="pairH">When one city turns, another is good</h2>
  <div class="pn a"><button type="button" class="name" data-city="${a.key}">${an}</button><span>${ranges(g)}</span></div>
  <div class="pn b"><button type="button" class="name" data-city="${b.key}">${bn}</button><span>${ranges(bad)}</span></div>
  <div class="ps">${strip(a, -1, (i) => !inA(i))}${route(inA)}${strip(b, -1, inA)}</div>
  <div class="pt"><p>Stay in ${an} all year and only ${g.length} months are good. Spend ${ranges(bad)} in ${bn} and all twelve are.${p.loose ? LOOSE : ''}</p><button type="button" class="more" data-view="year">Plan my year</button></div></section>`;
}

/* single changes that lead to more good cities, each one counted */
let fixes = [];
function waysOut(n) {
  const out = [], add = (label, patch) => { const g = goods(patch); if (g > n) out.push([label, patch, g]); };
  if (S.cap) { const v = [...CAPS[S.party].filter((x) => x > S.cap), 0].find((x) => goods({ cap: x }) > n); if (v != null) add(v ? `Up to ${usd(v)}` : 'Any budget', { cap: v }); }
  if (S.place) add('Anywhere', { place: '' });
  if (S.swim) add('Without swimming', { swim: false });
  if (EXTRA.some((k) => S[k])) add('Without the extra filters', Object.fromEntries(EXTRA.map((k) => [k, NONE[k]])));
  const by = months12((i) => i !== S.m).map((i) => [i, goods({ m: i })]).filter((x) => x[1] > n).sort((x, y) => y[1] - x[1]).slice(0, 2).sort((x, y) => x[0] - y[0]);
  by.forEach(([i]) => add(M[i], { m: i }));
  return out;
}
function fixHtml(n) {
  fixes = waysOut(n);
  return `<div class="acts">${fixes.map(([l, , g], i) => `<button type="button" class="more" data-fix="${i}">${l}: ${g} good</button>`).join('')}${fixes.length ? '' : '<button type="button" class="more" data-do="clear">Clear all filters</button>'}</div>`;
}
const on = (k) => S[k] !== NONE[k];
const anyOn = () => Object.keys(NONE).some(on);

function renderList() {
  const q = norm(S.q), list = $('list'); $('costHead').textContent = `A month, ${forN()}`;
  list.style.setProperty('--m', S.m); $('cities').classList.toggle('searching', !!q); renderChips(!!q);
  if (q) {
    const hit = C.filter((c) => norm(c.name).includes(q) || norm(c.country).includes(q)).sort((a, b) => norm(b.name).startsWith(q) - norm(a.name).startsWith(q) || a.name.localeCompare(b.name));
    $('status').innerHTML = `${hit.length ? `${cities(hit.length)} for “${esc(S.q.trim())}”.${anyOn() ? ' Filters are off while you search.' : ''}` : ''} <button type="button" class="link" data-do="unsearch">Show all cities</button>`;
    list.innerHTML = hit.length ? `<section class="group"><div class="grid">${hit.map(row).join('')}</div></section>` : `<div class="empty"><h2>We don’t have “${esc(S.q.trim())}”</h2><p>Monsoon covers ${C.length} cities so far. Try a country instead.</p></div>`;
    list.classList.toggle('none', !hit.length); return;
  }
  const all = C.filter((c) => fits(c)), n = all.filter((c) => isGood(c.months[S.m])).length;
  $('status').innerHTML = !all.length ? '<strong>No cities fit.</strong>' : anyOn() ? `<strong>${cities(all.length)} ${all.length === 1 ? 'fits' : 'fit'}.</strong> ${n} ${n === 1 ? 'is' : 'are'} great or good in ${M[S.m]}.` : `${n} of ${C.length} cities are great or good in ${M[S.m]}.`;
  list.classList.toggle('none', !all.length);
  if (!all.length) { list.innerHTML = `<div class="empty"><h2>No city fits all of that in ${M[S.m]}</h2><p>${waysOut(0).length ? 'Change one thing and you would have:' : 'No single change helps, so start again and add filters one at a time.'}</p>${fixHtml(0)}</div>`; return; }
  const parts = ORDER.map((b) => {
    const g = all.filter((c) => c.months[S.m].band === b).sort((x, y) => cost(x) - cost(y) || y.months[S.m].score - x.months[S.m].score); if (!g.length) return null;
    const show = S.open[b] || g.length <= LIMIT[b] + 1 ? g : g.slice(0, LIMIT[b]);
    return { b, show, html: `<section class="group" data-band="${b}"><div class="ghead"><h2>${HEAD[b]}${M[S.m]}</h2><span>${cities(g.length)}${g.length > 1 ? ', cheapest first' : ''}</span></div>
    <div class="grid">${show.map(row).join('')}</div>${show.length < g.length ? `<button type="button" class="more all" data-more="${b}">Show all ${g.length} ${BAND[b]} cities</button>` : ''}</section>` };
  }).filter(Boolean);
  const few = n < 4 && waysOut(n).length ? `<div class="empty few"><h2>${n ? `Only ${n} good in ${M[S.m]}` : `Nothing that fits is good in ${M[S.m]}`}</h2><p>Change one thing and you would have:</p>${fixHtml(n)}</div>` : '';
  const goodParts = parts.filter((p) => p.b === 'great' || p.b === 'good'), rest = parts.filter((p) => !goodParts.includes(p));
  const teach = n ? pairHtml(goodParts[0].show) : '';
  list.innerHTML = (goodParts.length ? goodParts[0].html + few + teach + goodParts.slice(1).map((p) => p.html).join('') : few) + rest.map((p) => p.html).join('');
}
const CHIP = { safety: () => SAFE.find((x) => x[0] === S.safety)[1], air: () => AIR.find((x) => x[0] === S.air)[1].replace('Nothing unhealthy', 'No unhealthy air'), rain: () => 'Little rain', hi: () => 'Not too hot', ns: () => 'Outside Schengen' };
function renderChips(off) {
  $('chips').innerHTML = off || !anyOn() ? '' : EXTRA.filter(on).map((k) => `<button type="button" class="tag" data-less="${k}" aria-label="Remove filter: ${CHIP[k]()}">${CHIP[k]()}<span aria-hidden="true">×</span></button>`).join('') + '<button type="button" class="link" data-do="clear">Clear filters</button>';
}
const place = () => PLACES.find((x) => x[0] === S.place);
function renderControls() {
  $('h1Month').textContent = M[S.m];
  $('months').querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', i === S.m));
  const bb = $('budgetBtn'), pb = $('placeBtn'), sb = $('swimBtn');
  bb.firstElementChild.textContent = S.cap ? `Up to ${usd(S.cap)}${S.party === 2 ? ' for two' : ''}` : S.party === 2 ? 'Budget for two' : 'Set a budget';
  bb.classList.toggle('on', !!S.cap); pb.firstElementChild.textContent = place()[1]; pb.classList.toggle('on', !!S.place);
  sb.classList.toggle('on', S.swim); sb.setAttribute('aria-pressed', S.swim);
  $('yearCount').textContent = Object.keys(year).length || '';
  document.querySelectorAll('.tab').forEach((t) => t.dataset.view === S.view ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current'));
}
const opt = (attr, v, label, patch, cur, sub = '') => { const g = goods(patch); return `<button type="button" class="opt${sub}" ${attr}="${v}" aria-pressed="${cur}"${cur || total(patch) ? '' : ' disabled'}>${label}<span>${g} good</span></button>`; };
function fillMenus() {
  const num = `Numbers show how many cities are great or good in ${M[S.m]}.`;
  $('budgetMenu').innerHTML = `<div class="party">${[1, 2].map((p) => `<button type="button" data-party="${p}" aria-pressed="${S.party === p}">${p === 1 ? 'One person' : 'Two people'}</button>`).join('')}</div>`
    + `<p>A month of rent and daily life, in US dollars. ${num}</p>` + [0, ...CAPS[S.party]].map((v) => opt('data-cap', v, v ? 'Up to ' + usd(v) : 'Any budget', { cap: v }, S.cap === v)).join('');
  $('placeMenu').innerHTML = `<p>${num}</p>` + PLACES.map(([k, t, , sub]) => opt('data-place', k, t, { place: k }, S.place === k, sub ? ' sub' : '')).join('');
  const tick = (k, t, note) => `<button type="button" class="opt tick" data-flip="${k}" data-f="${k}" aria-pressed="${S[k]}"><b>${t}<small>${note}</small></b><span>${goods({ [k]: true })} good</span></button>`;
  $('moreMenu').innerHTML = `<p>${num}</p><h3>Safety</h3>` + SAFE.map(([v, t]) => opt('data-safety', v, t, { safety: v }, S.safety === v)).join('')
    + '<h3>Air</h3>' + AIR.map(([v, t]) => opt('data-air', v, t, { air: v }, S.air === v)).join('')
    + '<h3>Weather and visas</h3>' + tick('rain', 'Little rain', 'At most 8 rainy days in the month') + tick('hi', 'Not too hot', `Highs up to ${temp(85)}`) + tick('ns', 'Outside the Schengen area', 'Schengen is a group of European countries with one shared visitor limit, often 90 days in any 180')
    + `<div class="done"><button type="button" class="act" data-do="closemenu">Show ${cities(total())}</button></div>`;
}
const MENUS = ['budget', 'place', 'more'];
function menu(which) {
  for (const k of MENUS) {
    const o = k === which, b = $(k + 'Btn'), m = $(k + 'Menu'); m.hidden = !o; b.setAttribute('aria-expanded', o);
    m.style.top = o && innerWidth <= 700 ? b.offsetTop + b.offsetHeight + 6 + 'px' : '';
    m.style.maxHeight = o ? Math.max(300, innerHeight - m.getBoundingClientRect().top - 12) + 'px' : '';
  }
}

/* where to be when this city is not good */
function better(c, i) {
  const pick = (o) => C.filter((y) => y !== c && isGood(y.months[i]) && fits(y, { ...o, m: i })).sort((a, b) => (b.months[i].score - km(c, b) / 250) - (a.months[i].score - km(c, a) / 250)).slice(0, 3);
  const r = pick({}); if (r.length) return r;
  const l = pick({ ...NONE, cap: S.cap }); l.loose = true; return l;
}
function renderSheet(keep) {
  const c = S.city, d = $('sheet');
  if (!c) { if (d.open) d.close(); document.documentElement.classList.remove('locked'); return; }
  const x = c.months[S.m], { pro, con } = reasons(c, S.m), nm = esc(short(c)), ev = inMonth(c, S.m);
  const hiS = Math.max(...c.months.map((y) => y.score)), bestM = months12((i) => c.months[i].score === hiS), weak = months12((i) => !isGood(c.months[i]));
  const cs = c.months.map((_, i) => cost(c, i)), lo = Math.min(...cs), hi = Math.max(...cs), at = (v) => ranges(months12((i) => cs[i] === v));
  const sw = months12((i) => c.months[i].swim), there = C.find((y) => y.key === year[S.m]), mine = there === c;
  const nx = isGood(x) ? endOf(c, S.m) : S.m, alt = nx < 0 ? [] : better(c, nx);
  const over = S.cap && cost(c) > S.cap;
  const top = keep ? d.querySelector('.sbody')?.scrollTop : 0, more = keep && d.querySelector('details')?.open, foc = keep && document.activeElement?.dataset?.f;
  d.innerHTML = `<div class="sin"><div class="sbody">
    <div class="shead"><div><h2 id="sheetName" tabindex="-1">${esc(c.name)}</h2><div class="country">${esc(c.country)}</div></div><button type="button" class="x" data-do="close" aria-label="Close">×</button></div>
    <p class="best"><strong>Best in ${ranges(bestM)}, ${hiS}.</strong> ${weak.length ? `${weak.length === 12 ? 'No month scores as good.' : `Weaker months: ${ranges(weak)}.`}` : 'Good all year.'}</p>
    <div class="big" role="group" aria-label="Score for each month">${c.months.map((y, i) => `<button type="button" class="band-${y.band}" data-f="m${i}" data-month="${i}" aria-pressed="${i === S.m}" aria-label="${M[i]}: ${y.score}, ${BAND[y.band]}"><small>${A[i]}</small><b>${y.score}</b></button>`).join('')}</div>
    <div class="verdict">${badge(x)}<div><h3>${M[S.m]} is ${{ great: 'a great', good: 'a good', ok: 'an okay', bad: 'a poor' }[x.band]} month here</h3><p>${esc(outlook(c, S.m))}</p></div></div>
    <p class="price"><b>${usd(cost(c))}</b> a month ${forN()}, for rent and daily life. ${lo === hi ? 'The same all year.' : `From ${usd(lo)} in ${at(lo)} to ${usd(hi)} in ${at(hi)}.`} ${S.party === 2 ? `For one: ${usd(x.costSolo)}.` : `For two: ${usd(x.costCouple)}.`}${over ? `<strong class="over">${usd(cost(c) - S.cap)} over your ${usd(S.cap)} budget.</strong>` : ''}</p>
    <div class="why">${pro.length ? `<div><h4>For ${M[S.m]}</h4><ul class="pro">${pro.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}${con.length ? `<div><h4>Against ${M[S.m]}</h4><ul class="con">${con.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>` : ''}</div>
    ${!x.swim && sw.length ? `<p class="note">Warm enough to swim: ${ranges(sw)}.</p>` : ''}
    ${ev.length ? `<h3 class="sec">On in ${M[S.m]}</h3><ul class="fest">${ev.map((e) => { const g = GLOSS[e.name] || e.blurb; return `<li>${esc(e.name)}${g ? `<small>${esc(g)}</small>` : ''}</li>`; }).join('')}</ul>` : ''}
    ${alt.length ? `<h3 class="sec">${isGood(x) ? `Where to go next, in ${M[nx]}` : `Where to be instead in ${M[nx]}`}</h3>${alt.loose ? '<p class="note">No city matches all your filters then, so these ignore some of them.</p>' : ''}<div class="alts">${alt.map((y) => `<button type="button" data-city="${y.key}" data-at="${nx}"><span><b>${esc(y.name)}</b><small>${esc(y.country)}, ${usd(cost(y, nx))} a month</small></span>${badge(y.months[nx])}</button>`).join('')}</div>` : ''}
    ${c.schengen ? '<div class="sch"><strong>This city is in the Schengen area</strong>That is a group of European countries that share one border. Many visitors, including US citizens, can spend at most 90 days in any 180 there, counted across all of them together.</div>' : ''}
    <details${more ? ' open' : ''}><summary data-f="sum">All twelve months in numbers</summary><table><thead><tr><th scope="col">Month</th><th scope="col">Score</th><th scope="col">High °F</th><th scope="col">Rainy days</th><th scope="col">Cost ${forN()}</th></tr></thead><tbody>${c.months.map((y, i) => `<tr${i === S.m ? ' class="now"' : ''}><th scope="row">${A[i]}</th><td>${y.score}</td><td>${y.highF}</td><td>${y.rainDays}</td><td>${usd(cs[i])}</td></tr>`).join('')}</tbody></table></details>
  </div><div class="sfoot"><button type="button" class="act${mine ? ' off' : ''}" data-f="act" data-do="${mine ? 'unyear' : 'year'}">${mine ? `Remove from my year in ${M[S.m]}` : there ? `Replace ${esc(short(there))} with ${nm} in ${M[S.m]}` : `Add to my year in ${M[S.m]}`}</button></div></div>`;
  if (!d.open) { d.showModal(); document.documentElement.classList.add('locked'); }
  if (!keep) $('sheetName').focus({ preventScroll: true });
  if (top) d.querySelector('.sbody').scrollTop = top;
  if (foc) d.querySelector(`[data-f="${foc}"]`)?.focus({ preventScroll: true });
}

/* my year */
const cityOf = (i) => C.find((c) => c.key === year[i]);
/* an example: four stays of three months, good in every month, near each other, never two Schengen stays in a row */
function example() {
  const run = (o) => {
    let prev = [{ v: 0, path: [] }];
    for (let q = 0; q < 4; q++) {
      const ms = [0, 1, 2].map((k) => q * 3 + k);
      const now = C.filter((c) => ms.every((i) => isGood(c.months[i]) && fits(c, { ...o, m: i }))).map((c) => {
        const sc = ms.reduce((t, i) => t + c.months[i].score, 0) / 3 - cost(c, ms[1]) / 400; let b = null;
        for (const p of prev) { const l = p.path.at(-1); if (l && ((l.schengen && c.schengen) || p.path.includes(c))) continue; const v = p.v + sc - (l ? km(l, c) / 700 : 0); if (!b || v > b.v) b = { v, path: [...p.path, c] }; }
        return b;
      }).filter(Boolean);
      if (!now.length) return null; prev = now;
    }
    return prev.sort((a, b) => b.v - a.v)[0].path;
  };
  let r = run({}); if (r) return r;
  r = run({ ...NONE, cap: S.cap }); if (r) r.loose = true; return r;
}
let ex = null;
function renderYear() {
  const ks = Object.keys(year).map(Number), sum = ks.reduce((t, i) => t + cost(cityOf(i), i), 0);
  let tooLong = false;
  for (let i = 0; i < 12; i++) if ([0, 1, 2, 3, 4, 5].filter((j) => cityOf((i + j) % 12)?.schengen).length > 3) tooLong = true;
  ex = ks.length ? null : example();
  const exSum = ex ? ex.reduce((t, c, q) => t + [0, 1, 2].reduce((u, k) => u + cost(c, q * 3 + k), 0), 0) : 0;
  $('year').innerHTML = `<h1 tabindex="-1" id="yearH">My year<span class="dot">.</span></h1>
  <p class="lede ysum">${ks.length ? `${plural(ks.length, 'month')} planned, ${usd(sum)} in all ${forN()}.` : 'Be somewhere good every month, and move when it turns.'}</p>
  ${tooLong ? '<div class="sch ysch"><strong>Check your days in the Schengen area</strong>That is a group of European countries that share one border. This plan has more than three months there within six months, and many visitors, including US citizens, can spend at most 90 days in any 180.</div>' : ''}
  ${ex ? `<section class="ex"><h2>An example year</h2><p>Four stays${S.cap ? `, each up to ${usd(S.cap)} a month` : ''}, good in every month. ${usd(exSum)} in all ${forN()}.${ex.loose ? LOOSE : ''}</p><ol>${ex.map((c, q) => `<li><span class="mo">${A[q * 3]} to ${A[q * 3 + 2]}</span><span class="cells">${[0, 1, 2].map((k) => `<i class="band-${c.months[q * 3 + k].band}">${c.months[q * 3 + k].score}</i>`).join('')}</span><button type="button" class="name" data-city="${c.key}" data-at="${q * 3}">${esc(short(c))}</button><small>${esc(c.country)}</small></li>`).join('')}</ol><button type="button" class="act" data-do="useex">Use this as my year</button></section><h2 class="own">Or choose your own</h2>` : ''}
  <ul class="yr">${M.map((m, i) => { const c = cityOf(i); return `<li><span class="mo">${A[i]}<span>${m.slice(3)}</span></span>${c ? `<div class="c"><button type="button" data-city="${c.key}" data-at="${i}">${esc(c.name)}</button><small>${esc(c.country)}, <b>${usd(cost(c, i))}</b></small></div>${badge(c.months[i])}<button type="button" class="x" data-drop="${i}" aria-label="Remove ${esc(c.name)} from ${m}">×</button>` : `<button type="button" class="more" data-pick="${i}" aria-label="Choose a city for ${m}">Choose a city</button>`}</li>`; }).join('')}</ul>
  ${ks.length ? '<button type="button" class="link" data-do="emptyyear">Empty my year</button>' : ''}`;
}

function render(push) {
  $('cities').hidden = S.view !== 'cities'; $('year').hidden = S.view !== 'year';
  if (S.view !== 'cities') openSearch(false);
  renderControls(); fillMenus(); S.view === 'year' ? renderYear() : renderList(); writeUrl(push);
}
function openSearch(o) { $('searchBox').classList.toggle('open', o); $('searchBtn').setAttribute('aria-expanded', o); }
function setMonth(i) { S.m = i; S.open = {}; render(); if (S.city) renderSheet(true); }
let cameFrom = null;
function openCity(key, m) { if (!S.city) cameFrom = key; S.city = C.find((c) => c.key === key); if (m != null) { S.m = m; S.open = {}; } render(true); renderSheet(); }
function closeCity() {
  if (!S.city) return;
  S.city = null; renderSheet(); render();
  document.querySelector(`main:not([hidden]) [data-city="${cameFrom}"]`)?.focus({ preventScroll: true });
}
const changed = () => { S.q = $('q').value = ''; S.open = {}; render(); };
/* a longer list above can push a sticky header out of place, so start at the results */
function toList() { const y = $('list').getBoundingClientRect().top + scrollY - 110; if (scrollY > y) scrollTo(0, y); $('list').focus({ preventScroll: true }); }

/* events */
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a'), d = t?.dataset || {};
  if (!e.target.closest('.menuwrap')) menu(null);
  if (e.target === $('sheet')) return closeCity();
  if (!t) return;
  if (t.id === 'brand') { e.preventDefault(); S.view = 'cities'; S.q = $('q').value = ''; render(true); return scrollTo(0, 0); }
  if (/^(budget|place|more)Btn$/.test(t.id)) { const k = t.id.slice(0, -3); fillMenus(); return menu($(k + 'Menu').hidden ? k : null); }
  if (t.id === 'swimBtn') { S.swim = !S.swim; return changed(); }
  if (t.id === 'searchBtn') {
    if (S.view !== 'cities') { S.view = 'cities'; render(true); }
    const o = !$('searchBox').classList.contains('open'); openSearch(o);
    if (o) { scrollTo(0, 0); $('q').focus(); } else if (S.q) { S.q = $('q').value = ''; render(); } return;
  }
  if (d.view) { S.view = d.view; S.q = $('q').value = ''; render(true); return scrollTo(0, 0); }
  if (d.cap != null) { S.cap = +d.cap; changed(); menu(null); return $('budgetBtn').focus(); }
  if (d.place != null) { S.place = d.place; changed(); menu(null); return $('placeBtn').focus(); }
  if (d.safety != null) { S.safety = +d.safety; changed(); return $('moreMenu').querySelector(`[data-safety="${S.safety}"]`).focus(); }
  if (d.air != null) { S.air = d.air; changed(); return $('moreMenu').querySelector(`[data-air="${S.air}"]`).focus(); }
  if (d.flip) { S[d.flip] = !S[d.flip]; changed(); return $('moreMenu').querySelector(`[data-flip="${d.flip}"]`).focus(); }
  if (d.party) {
    const i = CAPS[S.party].indexOf(S.cap); S.party = +d.party; S.cap = i < 0 ? 0 : CAPS[S.party][i];
    changed(); return document.querySelector(`[data-party="${S.party}"]`).focus();
  }
  if (d.month) { setMonth(+d.month); return; }
  if (d.city) return openCity(d.city, d.at == null ? null : +d.at);
  if (d.more) { S.open[d.more] = true; const n = document.querySelectorAll(`[data-band=${d.more}] .row`).length; renderList(); return document.querySelectorAll(`[data-band=${d.more}] h3 button`)[n].focus({ preventScroll: true }); }
  if (d.pick) { S.m = +d.pick; S.view = 'cities'; S.open = {}; render(true); return scrollTo(0, 0); }
  if (d.drop) { delete year[d.drop]; saveYear(); render(); return document.querySelector(`[data-pick="${d.drop}"]`).focus({ preventScroll: true }); }
  if (d.less) { S[d.less] = NONE[d.less]; changed(); return $('moreBtn').focus({ preventScroll: true }); }
  if (d.fix) { Object.assign(S, fixes[d.fix][1]); changed(); return toList(); }
  if (d.do === 'closemenu') { menu(null); return $('moreBtn').focus({ preventScroll: true }); }
  if (d.do === 'clear') { Object.assign(S, NONE); changed(); $('budgetBtn').focus({ preventScroll: true }); }
  if (d.do === 'unsearch') { S.q = $('q').value = ''; openSearch(false); render(); $('list').focus({ preventScroll: true }); }
  if (d.do === 'close') closeCity();
  if (d.do === 'useex') { ex.forEach((c, q) => [0, 1, 2].forEach((k) => { year[q * 3 + k] = c.key; })); saveYear(); render(); scrollTo(0, 0); $('yearH').focus({ preventScroll: true }); }
  if (d.do === 'emptyyear') { year = {}; saveYear(); render(); scrollTo(0, 0); $('yearH').focus({ preventScroll: true }); }
  if (d.do === 'year') { year[S.m] = S.city.key; saveYear(); render(); renderSheet(true); $('say').textContent = `${S.city.name} added to your year in ${M[S.m]}`; }
  if (d.do === 'unyear') { delete year[S.m]; saveYear(); render(); renderSheet(true); $('say').textContent = `${S.city.name} removed from ${M[S.m]}`; }
});
$('q').addEventListener('input', (e) => { S.q = e.target.value; renderList(); });
$('q').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') for (const k of MENUS) if (!$(k + 'Menu').hidden) { menu(null); $(k + 'Btn').focus(); } });
$('sheet').addEventListener('cancel', (e) => { e.preventDefault(); closeCity(); });
addEventListener('popstate', () => { readUrl(); menu(null); render(); renderSheet(); });

$('total').textContent = C.length;
$('mark').innerHTML = ['ok','ok','good','good','good','great','great','good','good','good','ok','ok'].map((b) => `<i class="band-${b}"></i>`).join('');
$('months').innerHTML = A.map((a, i) => `<button type="button" data-month="${i}" aria-label="${M[i]}">${a}</button>`).join('');
readUrl(); cameFrom = S.city?.key; render(); if (S.city) renderSheet();
})();
