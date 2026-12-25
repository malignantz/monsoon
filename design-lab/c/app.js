const CITIES = window.CITIES;
const MON = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const M3 = MON.map((m) => m.slice(0, 3));
const ALL = [...Array(12).keys()];
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const usd = (n) => '$' + Math.round(n).toLocaleString('en-US');
const country = (c) => (c.country === 'Sicily' ? 'Italy' : c.country);
const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const list = (a, w = 'and') => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ` ${w} ` + a.at(-1));
const cities = (n) => (n === 1 ? '1 city' : `${n} cities`);
const BAND = { great: 'great', good: 'good', ok: 'ok', bad: 'avoid' };
const isGood = (m) => m.band === 'great' || m.band === 'good';

const REGIONS = {
  'SE Asia': 'Southeast Asia', 'E Asia': 'East Asia', 'S Europe': 'Southern Europe', 'E Europe': 'Eastern Europe & the Caucasus',
  'W Europe': 'Western Europe', 'N Europe': 'Northern Europe', LATAM: 'Mexico, Central America & Colombia', 'S America': 'South America',
  Africa: 'Morocco & South Africa', 'W Asia': 'Turkey', Oceania: 'Australia & New Zealand', 'N America': 'Canada', 'Central Asia': 'Kazakhstan'
};

let unit = 'F';
try { unit = localStorage.getItem('monsoon-unit') === 'C' ? 'C' : 'F'; } catch {}
const deg = (f) => (unit === 'C' ? Math.round((f - 32) * 5 / 9) : f);
const temp = (f) => `${deg(f)}°${unit}`;
const span = (a, b) => `${deg(a)} to ${deg(b)}°${unit}`;

/* ── Wishes: each is one phrase in the sentence and one test on the data ── */
const TEMP = { mild: [59, 77, 'mild days'], warm: [68, 86, 'warm days'], hot: [80, 200, 'hot days'] };
const AIR = ['Good', 'Moderate', 'Mediocre', 'Unhealthy', 'Very Unhealthy'];
const cost = (c, i) => (S.people === 2 ? c.months[i].costCouple : c.months[i].costSolo);
const eventsIn = (c, i, tier = 1) => c.events.filter((e) => e.months.includes(i + 1) && e.tier >= tier).sort((a, b) => b.tier - a.tier);
const WISH = {
  swim: { name: 'Water I can swim in', start: true, say: () => 'swimmable water', test: (c, m) => m.swim,
    q: 'Swimming', note: 'Cities with open water that is swimmable that month.' },
  cost: { name: 'A limit on monthly cost', start: () => (S.people === 2 ? 3300 : 2500), say: (v) => `costs up to ${usd(v)} a month`, test: (c, m, i, v) => cost(c, i) <= v,
    q: 'How much a month?', drop: 'No limit' },
  temp: { name: 'The right temperature', start: 'warm', say: (v) => (v === 'hot' ? `hot days, ${temp(80)} and up` : `${TEMP[v][2]} of ${span(TEMP[v][0], TEMP[v][1])}`), tell: (v) => `highs of ${span(TEMP[v][0], TEMP[v][1])}`, test: (c, m, i, v) => m.highF >= TEMP[v][0] && m.highF <= TEMP[v][1],
    q: 'How warm should the days be?', opts: () => [['mild', 'Mild', `Highs of ${span(59, 77)}`], ['warm', 'Warm', `Highs of ${span(68, 86)}`], ['hot', 'Hot', `Highs of ${temp(80)} and up`]] },
  dry: { name: 'Not much rain', start: 10, say: (v) => (v === 5 ? 'hardly any rain' : v === 10 ? 'not much rain' : 'rain on under half the days'), tell: (v) => `up to ${v} rainy days`, test: (c, m, i, v) => m.rainDays <= v,
    q: 'How much rain is fine?', opts: () => [[5, 'Hardly any', 'Up to 5 rainy days in the month'], [10, 'Not much', 'Up to 10 rainy days'], [14, 'Under half the days', 'Up to 14 rainy days']] },
  air: { name: 'Clean air', start: 'Good', say: (v) => (v === 'Good' ? 'clean air' : 'fairly clean air'), tell: () => 'air rated good', test: (c, m, i, v) => AIR.indexOf(m.air) <= AIR.indexOf(v),
    q: 'How clean should the air be?', opts: () => [['Good', 'Clean', 'Air rated good that month'], ['Moderate', 'Fairly clean', 'Air rated good or moderate']] },
  safe: { name: 'Safe streets', start: 80, say: (v) => ({ 68: 'fairly safe streets', 80: 'safe streets', 88: 'very safe streets' }[v]), tell: (v) => `safety score ${v}+`, test: (c, m, i, v) => c.safety.score >= v,
    q: 'How safe should it feel?', opts: () => [[68, 'Fairly safe or better', 'Safety score 68 and up'], [80, 'Safe or better', '80 and up'], [88, 'Very safe', '88 and up']] },
  fest: { name: 'A festival', start: 2, say: (v) => (v === 3 ? 'a big festival' : v === 2 ? 'a sizeable festival' : 'something on'), test: (c, m, i, v) => eventsIn(c, i, v).length > 0,
    q: 'How big a festival?', opts: () => [[3, 'Big', 'One the city is known for'], [2, 'Sizeable or bigger', 'Worth timing a stay around'], [1, 'Anything on', 'Smaller events count too']] },
  calm: { name: 'No storm, flood or heat warnings', start: true, say: () => 'no storm, flood or heat warnings', test: (c, m) => !m.hazard,
    q: 'Seasonal warnings', note: 'Leaves out cities with a warning for that month, such as typhoon season, flooding, winter smog or serious heat.' },
  quiet: { name: 'Outside high season', start: true, say: () => 'no high season', test: (c, m) => m.season !== 'Peak',
    q: 'High season', note: 'Leaves out cities that are in their high season that month.' },
  visa: { name: 'Outside Europe’s shared visa zone', start: true, say: () => 'no shared Europe visa limit', test: (c) => !c.schengen,
    q: 'Europe’s shared visa zone', note: 'Most of Europe shares one visitor limit, called Schengen: many passports get 90 days in any 180 across all of those countries together. This leaves those cities out.' }
};
const ORDER = Object.keys(WISH);

const MOODS = [
  { id: 'swim', name: 'Swim and spend little', w: { swim: true, cost: [2000, 2700] } },
  { id: 'cool', name: 'Escape the heat', w: { temp: 'mild', dry: 10 } },
  { id: 'sun', name: 'Warm days, hardly any rain', w: { temp: 'warm', dry: 5 } },
  { id: 'clean', name: 'Clean air, safe streets', w: { air: 'Good', safe: 80 } },
  { id: 'fest', name: 'Catch a big festival', w: { fest: 3, safe: 68 } },
  { id: 'cheap', name: 'Make my money last', w: { cost: [1600, 2200], safe: 68 } }
];

/* ── State, kept in the address so Back and sharing work ── */
const NOW = new Date().getMonth();
let S;
function parse() {
  const p = new URLSearchParams(location.hash.slice(1));
  const mo = +p.get('month');
  const s = { month: mo >= 1 && mo <= 12 ? mo - 1 : NOW, people: p.get('for') === '2' ? 2 : 1, regions: (p.get('in') || '').split('~').filter((r) => REGIONS[r]), mood: null, w: {}, own: +p.get('own') || 0, sort: p.get('sort') === 'cost' ? 'cost' : 'best', city: null, cm: null };
  const mood = p.get('mood');
  if (mood === 'any' || MOODS.some((m) => m.id === mood)) s.mood = mood;
  for (const k of ORDER) {
    if (!p.has(k)) continue;
    const raw = p.get(k); const d = WISH[k];
    if (k === 'cost') { if (+raw > 0) s.w.cost = +raw; }
    else if (d.opts) { const all = { temp: ['mild', 'warm', 'hot'], dry: [5, 10, 14], air: ['Good', 'Moderate'], safe: [68, 80, 88], fest: [1, 2, 3] }[k]; const v = all.find((x) => String(x) === raw); if (v !== undefined) s.w[k] = v; }
    else s.w[k] = true;
  }
  const c = CITIES.find((x) => x.key === p.get('city'));
  if (c) { s.city = c.key; const cm = +p.get('at'); s.cm = cm >= 1 && cm <= 12 ? cm - 1 : s.month; }
  return s;
}
function save(push) {
  const p = new URLSearchParams();
  p.set('month', S.month + 1);
  if (S.people === 2) p.set('for', 2);
  if (S.regions.length) p.set('in', S.regions.join('~'));
  if (S.mood) { p.set('mood', S.mood); for (const k of ORDER) if (k in S.w) p.set(k, S.w[k]); }
  if (S.own) p.set('own', S.own);
  if (S.sort === 'cost') p.set('sort', 'cost');
  if (S.city) { p.set('city', S.city); p.set('at', S.cm + 1); }
  history[push ? 'pushState' : 'replaceState'](null, '', '#' + p);
}
const presetOf = (mood) => {
  const o = {};
  if (mood) for (const k in mood.w) o[k] = k === 'cost' ? S.own || mood.w.cost[S.people - 1] : mood.w[k];
  return o;
};
const curMood = () => MOODS.find((m) => m.id === S.mood);
const same = (a, b) => ORDER.every((k) => a[k] === b[k]);

/* ── Matching ── */
function match(i, w = S.w, regions = S.regions) {
  return CITIES.filter((c) => (!regions.length || regions.includes(c.region)) && ORDER.every((k) => !(k in w) || WISH[k].test(c, c.months[i], i, w[k])))
    .sort((a, b) => (S.sort === 'cost' && S.mood ? cost(a, i) - cost(b, i) : 0) || b.months[i].score - a.months[i].score || cost(a, i) - cost(b, i));
}
const fits = (i, w, r) => match(i, w, r).filter((c) => isGood(c.months[i]));

/* ── Pieces ── */
const strip = (c, sel) => `<span class="strip" aria-hidden="true">${c.months.map((m, i) => `<i class="${m.band}${i === sel ? ' sel' : ''}"></i>`).join('')}</span>`;
const badge = (m, big) => `<span class="badge ${m.band}${big ? ' big' : ''}"><b>${m.score}</b><small>${BAND[m.band]}</small></span>`;
const chip = (m) => `<span class="chipn ${m.band}">${m.score}</span>`;
const tok = (k, text, cls = '') => `<button type="button" class="tok ${cls}" data-act="edit" data-k="${k}" aria-haspopup="dialog">${esc(text)}</button>`;
const forWho = () => (S.people === 2 ? 'two people' : 'one person');
const where = () => (S.regions.length === 0 ? 'anywhere' : S.regions.length > 2 ? `in ${S.regions.length} parts of the world` : 'in ' + list(S.regions.map((r) => REGIONS[r]), 'or'));

function goodRuns(c) {
  const g = c.months.map(isGood);
  if (g.every(Boolean)) return 'all year';
  if (!g.some(Boolean)) return '';
  const out = [];
  for (const i of ALL) if (g[i] && !g[(i + 11) % 12]) { let n = i; while (g[(n + 1) % 12]) n = (n + 1) % 12; out.push(n === i ? M3[i] : `${M3[i]} to ${M3[n]}`); }
  return list(out);
}
const rain = (n) => (n === 0 ? 'no rainy days' : n === 1 ? '1 rainy day' : `${n} rainy days`);
function finding(c, i) {
  const m = c.months[i];
  if (S.mood && S.w.fest) return eventsIn(c, i)[0].name;
  if (m.hazard) return m.hazard;
  if (AIR.indexOf(m.air) >= 3) return `${m.air.toLowerCase().replace(/^./, (x) => x.toUpperCase())} air this month`;
  if (S.mood && S.w.swim) return `Swimmable, with highs of ${temp(m.highF)}`;
  const e = eventsIn(c, i, 3)[0];
  if (e && !(S.mood && (S.w.temp || S.w.dry))) return e.name;
  return `Highs of ${temp(m.highF)}, ${rain(m.rainDays)}`;
}

function card(c, i) {
  const m = c.months[i];
  return `<li class="card"><div class="ct"><div><h3><button type="button" data-act="city" data-c="${c.key}" data-k="c-${c.key}">${esc(c.name)}</button></h3><p>${esc(country(c))}</p></div>${badge(m)}</div>
  ${strip(c, i)}<span class="sr-only">Good months: ${goodRuns(c) || 'none'}.</span>
  <p class="finding">${esc(finding(c, i))}</p>
  <p class="cost"><b>${usd(cost(c, i))}</b> a month for ${S.people === 2 ? 'two' : 'one'}</p></li>`;
}

/* ── First screen ── */
function home() {
  const i = S.month;
  const tiles = MOODS.map((mood) => {
    const r = fits(i, presetOf(mood));
    const rows = r.slice(0, 3).map((c) => `<span class="row"><span class="nm">${esc(c.name)}</span>${strip(c, i)}<span class="num">${c.months[i].score}</span></span>`).join('');
    const p = presetOf(mood);
    return `<li><button type="button" class="mood" data-act="mood" data-m="${mood.id}" data-k="m-${mood.id}">
      <span class="mt">${mood.name}<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h12m-5-5 5 5-5 5"/></svg></span>
      <span class="ms">${esc(cap(list(ORDER.filter((k) => k in p).map((k) => (WISH[k].tell || WISH[k].say)(p[k])))))}</span>
      ${rows || `<span class="none">No good match in ${MON[i]}. See the months that work.</span>`}
      ${r.length > 3 ? `<span class="more more3">and ${r.length - 3} more</span>` : ''}${r.length > 1 ? `<span class="more more1">and ${r.length - 1} more</span>` : ''}
    </button></li>`;
  }).join('');
  const ex = ['da-lat', 'sarajevo'].map((k) => CITIES.find((c) => c.key === k));
  return `<section class="hero">
    <h1>What do you want from ${tok('month', MON[i], 'mtok')}<span class="dot">?</span></h1>
    <p class="lede">Every city has good months and bad ones. Pick a mood and see where ${MON[i]} is good.</p>
  </section>
  <ul class="moods">${tiles}</ul>
  <div class="under"><p class="who">Showing cities ${tok('region', where())}, costs for ${tok('people', forWho())}</p>
  <button type="button" class="btn" data-act="mood" data-m="any" data-k="m-any">See all ${CITIES.length} cities</button></div>
  <section class="idea" aria-labelledby="idea-h">
    <div><h2 id="idea-h">Be there for the good part, then move on.</h2>
    <p>Da Lat is great in December and one to avoid in July. Sarajevo is the other way round. The strip under every city is its year, January to December, so you can see when to come and when to leave.</p>${legend()}</div>
    <div class="exs">${ex.map((c) => `<button type="button" class="ex" data-act="city" data-c="${c.key}" data-k="x-${c.key}"><span class="exn">${esc(c.name)} <small>${esc(country(c))}</small></span><span class="lstrip" aria-hidden="true">${c.months.map((m, n) => `<span><i class="${m.band}">${m.score}</i><em>${M3[n][0]}</em></span>`).join('')}</span><span class="sr-only">Good months: ${goodRuns(c)}.</span></button>`).join('')}</div>
  </section>`;
}
const cap = (s) => s.replace(/^./, (x) => x.toUpperCase());
const legend = () => `<p class="legend"><span><i class="great"></i>great</span><span><i class="good"></i>good</span><span><i class="ok"></i>ok</span><span><i class="bad"></i>avoid</span></p>`;

/* ── Answers ── */
let showAll = false;
function sentence() {
  const ws = ORDER.filter((k) => k in S.w).map((k) => tok(k, WISH[k].say(S.w[k])));
  const add = ORDER.some((k) => !(k in S.w)) ? `<button type="button" class="tok add" data-act="edit" data-k="add" aria-haspopup="dialog">${ws.length ? 'add a wish' : 'something you care about'}</button>` : '';
  return `<p class="say">In ${tok('month', MON[S.month])}, for ${tok('people', forWho())}, show me cities ${tok('region', where())} with ${ws.length ? list(ws) + '.' : ''} ${add}</p>`;
}
function looser() {
  const i = S.month, base = fits(i).length, out = [];
  if ('cost' in S.w) for (let v = S.w.cost + 500; v <= S.w.cost + 3000; v += 500) { const n = fits(i, { ...S.w, cost: v }).length; if (n > base) { out.push({ n, t: `Spend up to ${usd(v)}`, a: `data-act="set" data-w="cost" data-v="${v}"` }); break; } }
  for (const k of ORDER) if (k in S.w && k !== 'cost') { const w = { ...S.w }; delete w[k]; const n = fits(i, w).length; if (n > base) out.push({ n, t: `Leave out “${WISH[k].say(S.w[k])}”`, a: `data-act="drop" data-w="${k}"` }); }
  if (S.regions.length) { const n = fits(i, S.w, []).length; if (n > base) out.push({ n, t: 'Look anywhere', a: 'data-act="anywhere"' }); }
  const best = ALL.map((x) => [x, fits(x).length]).sort((a, b) => b[1] - a[1])[0];
  if (best[1] > base) out.push({ n: best[1], t: `Go in ${MON[best[0]]}`, a: `data-act="month" data-i="${best[0]}"` });
  return out;
}
function results() {
  const i = S.month, r = match(i), good = r.filter((c) => isGood(c.months[i])), rest = r.filter((c) => !isGood(c.months[i]));
  const mood = curMood(), changed = mood ? !same(S.w, presetOf(mood)) : false;
  const lim = showAll ? 999 : innerWidth < 760 ? 6 : 10;
  const loose = good.length < 4 ? looser() : [];
  const title = mood && Object.keys(mood.w).every((k) => k in S.w) ? mood.name : mood ? 'Your own mix' : Object.keys(S.w).length || S.regions.length ? 'Your own mix' : `All ${CITIES.length} cities`;
  const loosen = loose.length ? `<div class="loose"><p>${good.length ? `Only ${good.length} ${good.length === 1 ? 'fits' : 'fit'}. Want more to choose from?` : `Nothing fits all of that in a good month. Change one thing:`}</p><div>${loose.map((o, n) => `<button type="button" class="btn" ${o.a} data-k="l${n}">${esc(o.t)}<span class="num">${cities(o.n)}</span></button>`).join('')}</div></div>` : '';
  const year = ALL.map((x) => { const f = fits(x); const c = f[0]; return `<li><button type="button" class="yr${x === i ? ' on' : ''}" ${x === i ? 'aria-current="true"' : ''} data-act="month" data-i="${x}" data-k="y${x}"><span class="ym">${M3[x]}</span>${c ? `<span class="yn">${esc(c.name)}${f.length > 1 ? `<small>and ${f.length - 1} more</small>` : ''}</span>${chip(c.months[x])}` : '<span class="yn none">Nowhere good fits</span>'}</button></li>`; }).join('');
  return `<nav class="moodnav" aria-label="Moods"><button type="button" class="back" data-act="home" data-k="back"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M16 10H4m5 5-5-5 5-5"/></svg>All moods</button>${MOODS.map((m) => `<button type="button" class="mn${m.id === S.mood ? ' on' : ''}" ${m.id === S.mood ? 'aria-current="true"' : ''} data-act="mood" data-m="${m.id}" data-k="n-${m.id}">${m.name}</button>`).join('')}</nav>
  <section class="ask"><h1>${title}<span class="dot">.</span></h1>${sentence()}
  ${changed ? `<button type="button" class="link" data-act="mood" data-m="${mood.id}" data-reset="1" data-k="reset">Go back to “${mood.name}”</button>` : ''}</section>
  <div class="cols"><section class="hits" aria-label="Cities">
    <div class="bar"><h2>${good.length ? `${cities(good.length)} ${good.length === 1 ? 'fits' : 'fit'}, and ${MON[i]} is a good time to go` : `No city fits in ${MON[i]}`}</h2>
    ${r.length > 1 ? `<label class="sort"><span>Order</span><select id="sort" data-k="sort"><option value="best"${S.sort === 'best' ? ' selected' : ''}>Best month first</option><option value="cost"${S.sort === 'cost' ? ' selected' : ''}>Cheapest first</option></select></label>` : ''}</div>
    ${good.length ? legend() : loosen}
    <ul class="cards">${good.slice(0, lim).map((c) => card(c, i)).join('')}</ul>
    ${good.length > lim ? `<button type="button" class="btn full" data-act="all" data-k="all">Show all ${good.length}</button>` : ''}
    ${good.length ? loosen : ''}
    ${rest.length ? `<details class="rest" ${good.length ? '' : 'open'}><summary><span>${good.length ? `${rest.length} more ${rest.length === 1 ? 'has' : 'have'} what you asked for` : `${cities(rest.length)} ${rest.length === 1 ? 'has' : 'have'} what you asked for`}, but ${MON[i]} is not a good month there</span></summary><ul class="cards">${rest.map((c) => card(c, i)).join('')}</ul></details>` : ''}
  </section>
  ${ALL.some((x) => fits(x).length) ? `<aside class="year" aria-labelledby="yr-h"><h2 id="yr-h">Same wishes, all year</h2><p>${S.sort === 'cost' ? 'The cheapest good fit' : 'The best fit'} for each month. Move when the good months do.</p><ol>${year}</ol></aside>` : ''}</div>
  <section class="again" aria-labelledby="ag-h"><h2 id="ag-h">In the mood for something else?</h2><div>${MOODS.filter((m) => m.id !== S.mood).map((m) => `<button type="button" class="btn" data-act="mood" data-m="${m.id}" data-k="a-${m.id}">${m.name}</button>`).join('')}</div></section>`;
}

function render() {
  const k = document.activeElement?.dataset?.k;
  $('#main').innerHTML = S.mood ? results() : home();
  $('.unit').textContent = '°' + unit;
  $('.unit').setAttribute('aria-label', `Temperatures in ${unit === 'F' ? 'Fahrenheit' : 'Celsius'}. Switch.`);
  if (k && !document.activeElement?.dataset?.k) focusK(k);
}
const focusK = (k) => document.querySelector(`#main [data-k="${CSS.escape(k)}"], .top [data-k="${CSS.escape(k)}"], .foot [data-k="${CSS.escape(k)}"]`)?.focus({ preventScroll: true });
const say = () => { $('#live').textContent = S.mood ? `${cities(fits(S.month).length)} fit in ${MON[S.month]}` : `Showing ${MON[S.month]}`; };
function change(fn, push) { fn(); showAll = false; save(push); render(); say(); }

/* ── Sentence editor ── */
let editing = null;
const setCost = (v) => { S.w.cost = v; S.own = v; };
function setPeople(n) {
  if (n === S.people) return;
  const f = n === 2 ? 1.35 : 1 / 1.35, fix = (v) => Math.round((v * f) / 100) * 100;
  const old = S.people === 2 ? 1 : 0, mood = curMood();
  if (S.own) S.own = fix(S.own);
  if ('cost' in S.w) S.w.cost = !S.own && mood?.w.cost?.[old] === S.w.cost ? mood.w.cost[n - 1] : fix(S.w.cost);
  S.people = n;
}
const sub = (x, st) => ({ visa: 'Leaves out countries that share one 90-day limit', fest: 'Worth timing a stay around' }[x] || (WISH[x].tell ? cap(WISH[x].tell(st)) : ''));
const opt = (name, val, on, title, sub, n, type = 'radio') => `<label class="opt"><input type="${type}" name="${name}" value="${esc(val)}" ${on ? 'checked' : ''}><span class="ob"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>${n === null ? '' : `<span class="num on">${n || 'none'}</span>`}</label>`;
function editor() {
  const k = editing, i = S.month, w = WISH[k];
  let h = '', body = '', drop = '';
  const n = (o) => fits(i, { ...S.w, ...o }).length;
  if (k === 'month') { h = 'Which month?'; body = `<div class="mgrid">${ALL.map((x) => `<label><input type="radio" name="month" value="${x}" ${x === i ? 'checked' : ''}><span>${M3[x]}</span><span class="sr-only">${MON[x]}</span></label>`).join('')}</div>`; }
  else if (k === 'people') { h = 'Who is going?'; body = opt('people', 1, S.people === 1, 'One person', '', null) + opt('people', 2, S.people === 2, 'Two people', 'Costs for a couple sharing. Any limit you set moves with it.', null); }
  else if (k === 'region') { h = 'Where in the world?'; body = `<button type="button" class="btn full" data-act="anywhere" ${S.regions.length ? '' : 'disabled'}>Anywhere</button>` + Object.entries(REGIONS).map(([r, t]) => opt('region', r, S.regions.includes(r), t, '', S.mood ? fits(i, S.w, [r]).length : fits(i, {}, [r]).length, 'checkbox')).join(''); }
  else if (k === 'add') { h = 'What else matters?'; body = ORDER.filter((x) => !(x in S.w)).map((x) => { const st = typeof WISH[x].start === 'function' ? WISH[x].start() : WISH[x].start; return `<button type="button" class="opt" data-act="add" data-w="${x}"><span class="ob"><b>${WISH[x].name}</b>${sub(x, st) ? `<small>${esc(sub(x, st))}</small>` : ''}</span>${x === 'cost' ? '' : `<span class="num on">${n({ [x]: st }) || 'none'}</span>`}</button>`; }).join(''); }
  else if (k === 'cost') {
    const [lo, hi] = S.people === 2 ? [1400, 9000] : [1000, 7000];
    h = w.q; drop = w.drop;
    body = `<div class="money"><label for="cn">Up to, in US dollars for ${forWho()}</label><div class="cn"><span>$</span><input id="cn" type="number" inputmode="numeric" min="100" step="100" value="${S.w.cost}"></div>
    <input id="cr" type="range" min="${lo}" max="${hi}" step="100" value="${S.w.cost}" aria-label="Monthly limit"><p class="ends"><span>${usd(lo)}</span><span>${usd(hi)}</span></p></div>`;
  } else {
    h = w.q; drop = 'Leave this out';
    body = w.opts ? w.opts().map(([v, t, s]) => opt(k, v, S.w[k] === v, t, s, n({ [k]: v }))).join('') : `<p class="note">${w.note}</p>`;
  }
  const c = fits(i).length;
  return `<div class="dh"><h2 id="edit-h">${h}</h2><button type="button" class="x" data-act="close" aria-label="Close">×</button></div>
  <div class="db">${/class="num on"/.test(body) ? `<p class="hint">Numbers are cities where ${MON[i]} is good.</p>` : ''}${body}</div>
  <div class="df">${drop ? `<button type="button" class="btn" data-act="drop" data-w="${k}">${drop}</button>` : ''}<button type="button" class="go" data-act="close"><span id="gocount">${goText(c)}</span></button></div>`;
}
const goText = (c) => (S.mood ? (c ? `Show ${cities(c)}` : 'See what is close') : 'Done');
let lastK = null;
function openEdit(k, el) {
  editing = k; lastK = k;
  const d = $('#edit'); d.innerHTML = editor();
  if (!d.open) {
    const r = el?.getBoundingClientRect();
    d.style.cssText = '';
    d.showModal();
    if (r && innerWidth >= 760) { const h = d.offsetHeight, w = d.offsetWidth; d.style.left = Math.max(16, Math.min(r.left - 16, innerWidth - w - 24)) + 'px'; d.style.top = Math.max(16, Math.min(r.bottom + 6, innerHeight - h - 16)) + 'px'; }
  }
  const f = $('input:checked', d); if (f && f.type === 'radio') f.focus();
}
function refreshEdit() {
  const d = $('#edit'), a = document.activeElement, sel = a?.name ? `input[name="${a.name}"][value="${CSS.escape(a.value)}"]` : null, top = $('.db', d).scrollTop;
  d.innerHTML = editor(); $('.db', d).scrollTop = top; if (sel) $(sel, d)?.focus();
}

/* ── City sheet ── */
function facts(c, i) {
  const m = c.months[i], up = [], down = [];
  const best = ALL.reduce((a, x) => (c.months[x].score > c.months[a].score ? x : a), 0), b = c.months[best];
  const t = temp(m.highF);
  if (m.highF >= 64 && m.highF <= 86) up.push(`Comfortable days, highs of ${t}`);
  else if (m.highF >= 91) down.push(`Hot, with highs of ${t}`);
  else if (m.highF < 50) down.push(`Cold, with highs of ${t}`);
  else if (m.highF < 64) (isGood(m) ? up : down).push(`${isGood(m) ? 'Cool' : 'Chilly'} days, highs of ${t}`);
  else (isGood(m) ? up : down).push(`Hot days, highs of ${t}`);
  if (m.rainDays <= 6) up.push(`${cap(rain(m.rainDays))}`); else if (m.rainDays >= 11) down.push(`${m.rainDays} rainy days`); else if (!isGood(m)) down.push(`Some rain, ${m.rainDays} days of it`);
  if (m.air === 'Good') up.push('Clean air'); else if (m.air !== 'Moderate') down.push(`${cap(m.air.toLowerCase())} air`); 
  if (m.hazard) down.unshift(m.hazard);
  if (m.swim) up.push('Water you can swim in');
  eventsIn(c, i).forEach((e) => up.push(`${e.name}: ${e.blurb}`));
  if (c.safety.score >= 80) up.push(`${c.safety.label}, ${c.safety.score} out of 100`); else if (c.safety.score < 68) down.push(`Safety: ${c.safety.label.toLowerCase()}, ${c.safety.score} out of 100`);
  if (m.season === 'Off') down.push('Low season'); 
  const lo = Math.min(...ALL.map((x) => cost(c, x)));
  if (cost(c, i) > lo * 1.15) down.push(`${usd(cost(c, i) - lo)} a month more than its cheapest time`);
  if (!isGood(m) && best !== i && isGood(b)) down.push(`Scores ${b.score - m.score} points below ${MON[best]}, its best month`);
  return { up, down };
}
function next(c, i) {
  if (goodRuns(c) === 'all year') return `<p>${esc(c.name)} is good all year, so stay as long as you like.</p>`;
  let x = i, lead;
  if (isGood(c.months[i])) { while (isGood(c.months[x])) x = (x + 1) % 12; lead = `${esc(c.name)} stays good through ${MON[(x + 11) % 12]}. In ${MON[x]}, move on to:`; }
  else lead = `${MON[i]} is better spent here:`;
  const w = S.mood ? S.w : {}, rg = S.regions;
  let pool = fits(x, w, rg).filter((o) => o.key !== c.key), wished = S.mood && Object.keys(w).length;
  if (!pool.length) { pool = fits(x, {}, rg).filter((o) => o.key !== c.key); wished = false; }
  if (!pool.length) { pool = fits(x, {}, []); wished = false; }
  if (!wished) { const lim = cost(c, i) * 1.1, near = pool.filter((o) => cost(o, x) <= lim); if (near.length) pool = near; }
  return `<p>${lead}</p><ul>${pool.slice(0, 2).map((o) => `<li><button type="button" class="nx" data-act="city" data-c="${o.key}" data-at="${x}"><span><b>${esc(o.name)}</b><small>${esc(country(o))}, ${usd(cost(o, x))} a month</small></span>${chip(o.months[x])}</button></li>`).join('')}</ul>`;
}
function cityHTML() {
  const c = CITIES.find((x) => x.key === S.city), i = S.cm, m = c.months[i], f = facts(c, i), runs = goodRuns(c);
  const verdict = { great: `${MON[i]} is a great time to be here.`, good: `${MON[i]} is a good time to be here.`, ok: `${MON[i]} is ok, not the best time.`, bad: `Avoid ${MON[i]} if you can.` }[m.band];
  return `<div class="dh"><div><h2 id="city-h">${esc(c.name)}</h2><p>${esc(country(c))}${c.schengen ? ' <span class="sch">Schengen</span>' : ''}</p></div><button type="button" class="x" data-act="close" aria-label="Close">×</button></div>
  <div class="db"><p class="vibe">${esc(c.vibe)}</p>
  <div class="big" role="group" aria-label="Pick a month">${c.months.map((x, n) => `<button type="button" class="${n === i ? 'sel' : ''}" aria-pressed="${n === i}" data-act="cm" data-i="${n}" data-k="cm${n}" aria-label="${MON[n]}, ${x.score}, ${BAND[x.band]}"><em>${M3[n]}</em><i class="${x.band}">${x.score}</i></button>`).join('')}</div>
  <p class="runs">${runs ? `Good months: <b>${runs}</b>` : 'No month here reaches a good score'}</p>
  <div class="two"><section aria-live="polite"><div class="vd">${badge(m, 1)}<div><h3>${verdict}</h3><p><b class="num">${usd(m.costSolo)}</b> a month for one, <b class="num">${usd(m.costCouple)}</b> for two</p></div></div>
  <div class="pc"><div><h4>What is good</h4><ul class="up">${f.up.map((x) => `<li>${esc(x)}</li>`).join('') || '<li>Little stands out</li>'}</ul></div><div><h4>What is not</h4><ul class="down">${f.down.map((x) => `<li>${esc(x)}</li>`).join('') || '<li class="nil">Nothing stands out</li>'}</ul></div></div>
  <div class="next"><h4>${isGood(m) ? 'When to move on' : 'Go somewhere else'}</h4>${next(c, i)}</div>
  ${c.schengen ? '<p class="schn">Schengen is the group of European countries that share one visitor limit. Many passports get 90 days in any 180 across all of them together, so days spent here count toward it.</p>' : ''}</section>
  <section class="tb"><table><caption>All twelve months, costs for ${forWho()}</caption><thead><tr><th scope="col">Month</th><th scope="col">Score</th><th scope="col">High</th><th scope="col">Rainy days</th><th scope="col">Cost</th></tr></thead><tbody>${c.months.map((x, n) => `<tr class="${n === i ? 'on' : ''}"><th scope="row">${M3[n]}</th><td>${chip(x)}</td><td>${temp(x.highF)}</td><td>${x.rainDays}</td><td>${usd(cost(c, n))}</td></tr>`).join('')}</tbody></table></section></div></div>`;
}
function syncCity() {
  const d = $('#city');
  if (S.city) { const k = document.activeElement?.dataset?.k, was = d.dataset.c === S.city ? $('.db', d)?.scrollTop : 0; d.innerHTML = cityHTML(); d.dataset.c = S.city; if (!d.open) d.showModal(); $('.db', d).scrollTop = was || 0; if (k?.startsWith('cm')) $(`[data-k="${k}"]`, d)?.focus({ preventScroll: true }); else if (!was) $('.x', d).focus({ preventScroll: true }); }
  else if (d.open) d.close();
}

/* ── Find, and the short guide ── */
function findRows(q) {
  const t = plain(q.trim());
  const r = CITIES.filter((c) => !t || plain(c.name).includes(t) || plain(country(c)).includes(t)).sort((a, b) => (t ? plain(b.name).startsWith(t) - plain(a.name).startsWith(t) : 0) || a.name.localeCompare(b.name));
  return r.length ? r.map((c) => `<li><button type="button" class="nx" data-act="city" data-c="${c.key}"><span><b>${esc(c.name)}</b><small>${esc(country(c))}</small></span>${strip(c, S.month)}${chip(c.months[S.month])}</button></li>`).join('') : `<li class="note">No city by that name yet. Monsoon scores ${CITIES.length} cities. Try a country instead.</li>`;
}
function openFind() {
  $('#find').innerHTML = `<div class="dh"><h2 id="find-h">Find a city</h2><button type="button" class="x" data-act="close" aria-label="Close">×</button></div><div class="fi"><label for="fq">City or country</label><input id="fq" type="search" autocomplete="off" placeholder="Lisbon, Japan…"></div><div class="db"><p class="hint">Scores are for ${MON[S.month]}.</p><ul id="fl">${findRows('')}</ul></div>`;
  lastK = 'find'; $('#find').showModal(); $('#fq').focus();
}
function openHow(k) {
  lastK = k;
  $('#how').innerHTML = `<div class="dh"><h2 id="how-h">How it works</h2><button type="button" class="x" data-act="close" aria-label="Close">×</button></div><div class="db"><p class="big-p">A city that is lovely in May can be hard work in August. So the question is where to be, and when.</p>
  <ol class="steps"><li><b>Pick a mood.</b> It fills in a sentence for you. Tap any underlined words to change them.</li><li><b>Read the strip.</b> Twelve cells, January to December. The outlined cell is the month you picked.</li><li><b>Move when it turns.</b> Open a city to see when its good months end and where to go next.</li></ol>
  <h3>The score</h3><p>Each month gets 0 to 100 for weather, air, safety, season and events. Cost is shown beside the score, in US dollars a month.</p>${legend()}</div><div class="df"><button type="button" class="go" data-act="close">Got it</button></div>`;
  $('#how').showModal();
}

/* ── Events ── */
const topScroll = () => scrollTo({ top: 0, behavior: 'instant' });
document.addEventListener('click', (e) => {
  if (e.target.matches('dialog')) { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); return; }
  const b = e.target.closest('[data-act]'); if (!b) return;
  const d = b.dataset, dlg = b.closest('dialog');
  switch (d.act) {
    case 'home': change(() => { S.mood = null; S.w = {}; S.sort = 'best'; }, true); topScroll(); $('#main').focus({ preventScroll: true }); break;
    case 'mood': change(() => { if (d.reset) S.own = 0; S.mood = d.m; S.w = presetOf(curMood()); }, !d.reset); if (!d.reset) { topScroll(); $('#main').focus({ preventScroll: true }); } break;
    case 'edit': openEdit(d.k, b); break;
    case 'month': change(() => { S.month = +d.i; }); if (innerWidth < 760) { $('.hits').scrollIntoView(); } break;
    case 'set': change(() => { if (d.w === 'cost') setCost(+d.v); }); break;
    case 'drop': change(() => { delete S.w[d.w]; if (d.w === 'cost') S.own = 0; }); if (dlg) dlg.close(); break;
    case 'anywhere': change(() => { S.regions = []; }); if (dlg) refreshEdit(); break;
    case 'add': { const w = WISH[d.w]; const v = typeof w.start === 'function' ? w.start() : w.start; change(() => { if (d.w === 'cost') setCost(v); else S.w[d.w] = v; }); if (d.w === 'cost' || w.opts) openEdit(d.w); else { lastK = d.w; dlg.close(); } break; }
    case 'all': showAll = true; { const n = document.querySelectorAll('.hits > .cards .card').length; render(); document.querySelectorAll('.hits > .cards .card button')[n]?.focus({ preventScroll: true }); } break;
    case 'city': { const inCity = dlg?.id === 'city'; if (!inCity) lastK = dlg?.id === 'find' ? 'find' : d.k; if (dlg && !inCity) { keep = true; dlg.close(); } S.city = d.c; S.cm = d.at ? +d.at : S.month; save(true); syncCity(); break; }
    case 'cm': S.cm = +d.i; save(); syncCity(); break;
    case 'find': openFind(); break;
    case 'how': openHow(d.k); break;
    case 'unit': unit = unit === 'F' ? 'C' : 'F'; try { localStorage.setItem('monsoon-unit', unit); } catch {} render(); break;
    case 'close': dlg.close(); break;
  }
});
let keep = false;
document.querySelectorAll('dialog').forEach((d) => d.addEventListener('close', () => {
  if (d.id === 'city' && S.city) { S.city = null; save(true); }
  if (keep) { keep = false; return; }
  if (lastK) focusK(lastK in WISH && !(lastK in S.w) ? 'add' : lastK);
}));
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'sort') return change(() => { S.sort = t.value; });
  if (t.id === 'cn') { t.value = S.w.cost; return; }
  if (!t.closest('#edit') || !t.name) return;
  change(() => {
    if (t.name === 'month') S.month = +t.value;
    else if (t.name === 'people') setPeople(+t.value);
    else if (t.name === 'region') S.regions = [...document.querySelectorAll('#edit input[name=region]:checked')].map((x) => x.value);
    else S.w[t.name] = WISH[t.name].opts().find(([v]) => String(v) === t.value)[0];
  });
  refreshEdit();
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'fq') { $('#fl').innerHTML = findRows(t.value); return; }
  if (t.id !== 'cr' && t.id !== 'cn') return;
  const v = Math.round(+t.value); if (!(v > 0)) return;
  change(() => setCost(v));
  if (t.id === 'cr') $('#cn').value = v; else $('#cr').value = v;
  $('#gocount').textContent = goText(fits(S.month).length);
});
addEventListener('popstate', () => { S = parse(); document.querySelectorAll('dialog[open]:not(#city)').forEach((d) => { keep = true; d.close(); }); render(); syncCity(); });

S = parse(); render(); syncCity();
