'use strict';
const CITIES = window.CITIES;
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const ABBR = MONTHS.map((m) => m.slice(0, 3));
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get(k) { try { return localStorage.getItem('monsoon-a-' + k); } catch { return null; } }, set(k, v) { try { localStorage.setItem('monsoon-a-' + k, v); } catch {} } };
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width: 700px)');

/* ---------- what can be asked ---------- */
let celsius = store.get('unit') ? store.get('unit') === 'C' : !/^en-US/i.test(navigator.language || 'en-US');
const temp = (f) => celsius ? `${Math.round((f - 32) * 5 / 9)}°C` : `${f}°F`;
const span = (a, b) => celsius ? `${Math.round((a - 32) * 5 / 9)} to ${temp(b)}` : `${a} to ${temp(b)}`;

const WHAT = {
  warm: { say: 'somewhere warm', short: 'Warm', label: 'Somewhere warm', note: () => `Days of ${span(75, 90)}`, test: (m) => m.highF >= 75 && m.highF <= 90 },
  swim: { say: 'somewhere I can swim', short: 'Swim', label: 'Somewhere I can swim', note: () => 'The sea or a lake is warm enough that month', test: (m) => m.swim },
  mild: { say: 'somewhere mild', short: 'Mild', label: 'Somewhere mild', note: () => `Days of ${span(60, 74)}`, test: (m) => m.highF >= 60 && m.highF < 75 },
  cool: { say: 'somewhere cool', short: 'Cool', label: 'Somewhere cool or cold', note: () => `Days below ${temp(60)}`, test: (m) => m.highF < 60 },
  any: { say: 'somewhere good', short: 'Any weather', label: 'Any weather, just a good month', note: () => 'Hot, cold and everything between', test: () => true },
};
// The data files Medellín under Central America and the Caucasus under Eastern Europe; people look for them elsewhere.
const AREA = { 'medellin': 'S America', 'tbilisi': 'W Asia', 'yerevan': 'W Asia' };
const EU = ['S Europe', 'E Europe', 'W Europe', 'N Europe'];
const WHERE = {
  any: { say: 'anywhere in the world', short: 'Anywhere', label: 'Anywhere in the world', in: null },
  eu: { say: 'in Europe', short: 'Europe', label: 'Europe, all of it', in: EU },
  se: { say: 'in Southern Europe', short: 'S. Europe', label: 'Southern Europe', in: ['S Europe'] },
  ee: { say: 'in Eastern Europe', short: 'E. Europe', label: 'Eastern Europe', in: ['E Europe'] },
  we: { say: 'in Western or Northern Europe', short: 'W. Europe', label: 'Western and Northern Europe', in: ['W Europe', 'N Europe'] },
  sea: { say: 'in Southeast Asia', short: 'SE. Asia', label: 'Southeast Asia', in: ['SE Asia'] },
  ea: { say: 'in East Asia', short: 'East Asia', label: 'East Asia', in: ['E Asia'] },
  wa: { say: 'in Turkey, the Caucasus or Central Asia', short: 'Turkey+', label: 'Turkey, the Caucasus and Central Asia', in: ['W Asia', 'Central Asia'] },
  na: { say: 'in North or Central America', short: 'N. America', label: 'North and Central America', in: ['LATAM', 'N America'] },
  sa: { say: 'in South America', short: 'S. America', label: 'South America', in: ['S America'] },
  af: { say: 'in Africa', short: 'Africa', label: 'Africa', in: ['Africa'] },
  oc: { say: 'in Australia or New Zealand', short: 'Oceania', label: 'Australia and New Zealand', in: ['Oceania'] },
};
const SAFE = ['Use caution', 'Take care', 'Fairly safe', 'Safe', 'Very safe'];
const AIR = ['Very Unhealthy', 'Unhealthy', 'Mediocre', 'Moderate', 'Good'];

const now = new Date();
const DEF = { what: 'warm', when: (now.getMonth() + (now.getDate() > 15 ? 1 : 0)) % 12, cost: 2000, two: 0, where: 'any', safe: 0, air: 0, dry: 0, fest: 0, nosch: 0, cheap: 0 };
const EXTRAS = ['safe', 'air', 'dry', 'fest', 'nosch'];
let S = readUrl();
let shown = 12;
let saved = new Set((store.get('saved') || '').split(',').filter((k) => CITIES.some((c) => c.key === k)));

function readUrl() {
  const q = new URLSearchParams(location.search), s = { ...DEF };
  for (const k in DEF) {
    if (!q.has(k)) continue;
    const v = q.get(k);
    if (k === 'what') { if (Object.hasOwn(WHAT, v)) s.what = v; }
    else if (k === 'where') { if (Object.hasOwn(WHERE, v)) s.where = v; }
    else if (/^\d{1,5}$/.test(v)) s[k] = +v;
  }
  s.when = Math.min(11, s.when); s.safe = Math.min(4, s.safe); s.air = Math.min(4, s.air);
  return s;
}
function writeUrl() {
  const q = new URLSearchParams();
  for (const k in DEF) if (k === 'when' ? true : S[k] !== DEF[k]) q.set(k, S[k]);
  history.replaceState(history.state, '', `${location.pathname}?${q}${location.hash}`);
}

const price = (m, s = S) => s.two ? m.costCouple : m.costSolo;
const usd = (n) => '$' + n.toLocaleString('en-US');
const isGood = (m) => m.band === 'great' || m.band === 'good';
const festIn = (c, i) => c.events.filter((e) => e.months.includes(i + 1)).sort((a, b) => b.tier - a.tier);

function fits(c, s) {
  const m = c.months[s.when], reg = WHERE[s.where].in;
  return WHAT[s.what].test(m) && (!s.cost || price(m, s) <= s.cost) && (!reg || reg.includes(AREA[c.key] || c.region))
    && SAFE.indexOf(c.safety.label) >= s.safe && AIR.indexOf(m.air) >= s.air
    && (!s.dry || m.rainDays <= 8) && (!s.fest || festIn(c, s.when).length > 0) && (!s.nosch || !c.schengen);
}
const matches = (s) => CITIES.filter((c) => fits(c, s));
const goods = (s) => matches(s).filter((c) => isGood(c.months[s.when]));
const goodCount = (patch) => goods({ ...S, ...patch }).length;
const order = (s) => (a, b) => {
  const x = a.months[s.when], y = b.months[s.when];
  return (s.cheap ? price(x, s) - price(y, s) : 0) || y.score - x.score || price(x, s) - price(y, s);
};
const cities = (n) => n === 1 ? '1 city' : `${n} cities`;

/* ---------- plain findings, all read from the data ---------- */
const PLAIN = {
  'Flooding risk': 'a risk of flooding', 'Typhoon season begins': 'the start of typhoon season', 'Typhoon & severe flooding': 'typhoons and severe flooding',
  'Typhoon & flooding': 'typhoons and flooding', 'Tail of wet season': 'the last of the wet season', 'Peak wet season': 'the height of the wet season',
  'Wettest stretch': 'the wettest weeks', 'Peak heat': 'the worst of the heat', 'Heat building': 'rising heat', 'Still hot': 'lingering heat', 'Hot & humid': 'hot, humid days',
  'Cold/fog inversions': 'cold and fog', 'Cold winter & inversions': 'winter cold', 'Hottest, dusty pre-monsoon': 'the hottest, dustiest weeks',
  'Onset of heat+humidity': 'rising heat and humidity', 'Regional haze season': 'haze season', 'Transboundary haze': 'haze from across the border', 'Haze can linger': 'lingering haze',
  'Onset of extreme heat': 'the start of extreme heat', 'Hot & busy': 'heat and crowds', 'Wettest month': 'the wettest month', 'Wettest months': 'the wettest months',
  'Plum rains / early typhoon': 'early summer rains and typhoons', 'Typhoon season, hot': 'heat and typhoon season', 'Typhoon season, hot & humid': 'heat and typhoon season',
  'Typhoon tail': 'the last of typhoon season', 'Wet, windy winter': 'wet, windy weather', 'Wettest, cold fronts': 'heavy rain and cold spells', 'Hot, dry': 'dry heat',
  'Hottest month': 'the hottest month', 'Central-coast rain season': 'the rainy season', 'Flood/typhoon-season rain risk': 'heavy rain, with a risk of floods',
  'Rain/typhoon season': 'rain and typhoon season', 'Summer rain season': 'summer rains', 'Heavy rainy season': 'heavy rains',
  'Monsoon rains & humidity, early typhoons': 'monsoon rain and early typhoons', 'Southwest monsoon peak (rough seas)': 'monsoon weather and rough seas',
};
function hazard(h) {
  if (PLAIN[h]) return PLAIN[h];
  const t = h.replace(/\s*\(.*?\)/g, '').replace(/\s*&\s*/g, ' and ');
  return t.charAt(0).toLowerCase() + t.slice(1);
}
function trouble(m) {
  if (m.hazard) return hazard(m.hazard);
  if (m.air === 'Very Unhealthy') return 'very unhealthy air';
  if (m.air === 'Unhealthy') return 'unhealthy air';
  if (m.highF > 90) return 'very hot days';
  if (m.rainDays >= 15) return 'a lot of rain';
  if (m.highF < 50) return 'cold days';
  if (m.rainDays >= 11) return 'more rain';
  if (m.highF < 60) return 'cool days';
  if (m.season === 'Off') return 'off season';
  return '';
}
function nextGood(c, i) { for (let k = 1; k < 12; k++) if (isGood(c.months[(i + k) % 12])) return (i + k) % 12; return -1; }
function runEnd(c, i) { for (let k = 1; k < 12; k++) if (!isGood(c.months[(i + k) % 12])) return (i + k - 1) % 12; return -1; }
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function finding(c, i) {
  const m = c.months[i];
  if (isGood(m)) {
    const e = runEnd(c, i);
    if (e < 0) return 'Good in every month of the year.';
    const t = trouble(c.months[(e + 1) % 12]);
    return (e === i ? `${MONTHS[i]} is its last good month` : `Good until ${MONTHS[e]}`) + (t ? `, then ${t}.` : ', then only OK.');
  }
  const t = trouble(m), n = nextGood(c, i);
  const first = m.band === 'bad' ? (t ? `Avoid: ${t}.` : 'One to avoid this month.') : (t ? `${cap(t)}.` : 'Fine, not at its best.');
  return `${first} ${n < 0 ? 'No month here scores as good.' : `Better from ${MONTHS[n]}.`}`;
}
const rain = (n) => n === 1 ? '1 rainy day' : `${n} rainy days`;
function reasons(c, i) {
  const m = c.months[i], pro = [], con = [], d = temp(m.highF);
  if (m.highF > 90) con.push(`Very hot, ${d} by day`); else if (m.highF > 86) con.push(`Hot, ${d} by day`);
  else if (m.highF >= 68) pro.push(`Warm, ${d} by day`); else if (m.highF >= 60) pro.push(`Mild, ${d} by day`);
  else if (m.highF >= 50) con.push(`Cool, ${d} by day`); else con.push(`Cold, ${d} by day`);
  if (m.rainDays <= 5) pro.push(m.rainDays ? `Mostly dry, ${rain(m.rainDays)}` : 'Dry, no rainy days expected');
  else if (m.rainDays <= 10) pro.push(`Some rain, ${rain(m.rainDays)}`); else con.push(`${m.rainDays >= 15 ? 'Very wet' : 'Wet'}, ${rain(m.rainDays)}`);
  if (m.air === 'Good') pro.push('Clean air'); else if (m.air === 'Moderate') pro.push('Acceptable air'); else if (m.air === 'Mediocre') con.push('Air is not very clean'); else con.push(`${m.air === 'Unhealthy' ? 'Unhealthy' : 'Very unhealthy'} air`);
  if (m.hazard) con.push(`Watch for ${hazard(m.hazard)}`);
  if (m.swim) pro.push('Water warm enough to swim');
  if (m.season === 'Peak') pro.push('The main season to visit'); else if (m.season === 'In') pro.push('In season'); else if (m.season === 'Off') con.push('Off season');
  festIn(c, i).forEach((e) => pro.push(e.name));
  const sf = SAFE.indexOf(c.safety.label);
  (sf >= 2 ? pro : con).push({ 0: 'Safety calls for caution, all year', 1: 'Take care with safety, all year', 2: 'Fairly safe, all year', 3: 'Safe, all year', 4: 'Very safe, all year' }[sf]);
  return { pro, con };
}
const WORD = { great: 'Great', good: 'Good', ok: 'OK', bad: 'Avoid' };
function ranges(c, test) {
  const on = c.months.map(test), out = [];
  if (on.every(Boolean)) return ['all year'];
  for (let i = 0; i < 12; i++) if (on[i] && !on[(i + 11) % 12]) { let e = i; while (on[(e + 1) % 12]) e = (e + 1) % 12; out.push(e === i ? MONTHS[i] : `${MONTHS[i]} to ${MONTHS[e]}`); }
  return out;
}
const join = (a) => a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`;

/* ---------- pieces ---------- */
function strip(c, sel) {
  const g = ranges(c, isGood);
  return `<span class="strip" role="img" aria-label="${g.length ? `Good months: ${join(g)}` : 'No good months'}">${c.months.map((m, i) => `<span${i === sel ? ' class="on"' : ''}><span class="c"><i class="band-${m.band}"></i></span><span class="l">${MONTHS[i][0]}</span></span>`).join('')}</span>`;
}
const who = () => S.two ? 'for two' : 'for one';
function card(c, i, lead) {
  const m = c.months[i];
  return `<li${lead ? ' class="lead"' : ''}><a class="card" href="#${c.key}">
    <span class="top"><span><span class="cn">${esc(c.name)}</span><span class="cc">${esc(c.country)}</span></span>
    <span class="score band-${m.band}"><b>${m.score}</b><span>${WORD[m.band]}</span></span></span>
    ${strip(c, i)}
    <span class="finding">${esc(finding(c, i))}</span>
    <span class="meta"><span><span class="m">${usd(price(m))}</span> a month ${who()}</span><span>${temp(m.highF)}, ${rain(m.rainDays)}</span></span></a></li>`;
}
function row(c, i, text = true) {
  const m = c.months[i];
  return `<li><a class="row" href="#${c.key}"${text ? '' : ` data-month="${i}"`}><span><span class="rn">${esc(c.name)}</span><span class="cc">${esc(c.country)}</span></span>${strip(c, i)}${text ? `<span class="f">${esc(finding(c, i))}</span>` : ''}<span class="m">${usd(price(m))}</span></a></li>`;
}

/* ---------- the sentence ---------- */
function extraWords(s = S) {
  const a = [];
  if (s.safe) a.push(`${SAFE[s.safe].toLowerCase()}${s.safe < 4 ? ' or safer' : ''}`);
  if (s.air) a.push(s.air === 4 ? 'with clean air' : 'without unhealthy air');
  if (s.dry) a.push('mostly dry');
  if (s.fest) a.push('with a festival on');
  if (s.nosch) a.push('outside the Schengen area');
  return a;
}
function setWord(el, text) {
  if (el.textContent === text) return;
  const had = el.textContent; el.textContent = text;
  if (had) { el.classList.remove('changed'); void el.offsetWidth; el.classList.add('changed'); }
}
function drawSentence() {
  const box = $('#sentence'), bar = $('#sticky'), ex = extraWords();
  setWord($('[data-open=what]', box), WHAT[S.what].say);
  setWord($('[data-open=when]', box), MONTHS[S.when]);
  setWord($('[data-open=cost]', box), S.cost ? usd(S.cost) : 'any amount');
  setWord($('[data-open=where]', box), WHERE[S.where].say);
  $('#permonth').textContent = S.two ? 'a month for two,' : 'a month,';
  const e = $('[data-open=more]', box); e.hidden = !ex.length;
  setWord(e, ex.length ? cap(join(ex)) : '');
  $('[data-open=what]', bar).textContent = WHAT[S.what].short;
  $('[data-open=when]', bar).textContent = phone.matches ? ABBR[S.when] : MONTHS[S.when];
  $('[data-open=cost]', bar).textContent = S.cost ? (phone.matches ? usd(S.cost) : `Up to ${usd(S.cost)}`) : 'Any cost';
  $('[data-open=where]', bar).textContent = WHERE[S.where].short;
  const names = { what: 'Weather', when: 'Month', cost: 'Monthly cost', where: 'Part of the world', more: 'Other wishes' };
  $$('#sentence [data-open], #sticky [data-open]').forEach((b) => { b.setAttribute('aria-haspopup', 'dialog'); b.setAttribute('aria-label', `${names[b.dataset.open]}: ${b.textContent}. Change`); });
  $('#moreBtn').textContent = ex.length || S.cheap ? 'Change your other wishes' : 'Anything else? Safety, clean air, little rain…';
  $('#moreBtn').setAttribute('aria-haspopup', 'dialog');
  $('#reset').hidden = Object.keys(DEF).every((k) => S[k] === DEF[k]);
}

/* Real ways out of a short answer: each is computed, and none leads to nothing. */
function waysOut(n) {
  const out = [], add = (label, patch) => { const g = goodCount(patch); if (g > n) out.push({ label, patch, g }); };
  if (S.cost) {
    const costs = goods({ ...S, cost: 0 }).map((c) => price(c.months[S.when])).filter((p) => p > S.cost).sort((a, b) => a - b);
    if (costs.length) { const v = Math.ceil(costs[Math.min(2, costs.length - 1)] / 100) * 100; add(`Spend up to ${usd(v)}`, { cost: v }); }
  }
  if (S.where !== 'any') add('Look anywhere in the world', { where: 'any' });
  let best = -1, bn = n; for (let i = 0; i < 12; i++) { const g = goodCount({ when: i }); if (g > bn) { bn = g; best = i; } }
  if (best >= 0) add(`Go in ${MONTHS[best]}`, { when: best });
  if (S.what !== 'any') add('Accept any weather', { what: 'any' });
  if (extraWords().length) add('Drop your other wishes', Object.fromEntries(EXTRAS.map((k) => [k, 0])));
  if (out.length || n) return out;
  // No single change helps, so work out which two changes together do.
  const loose = [];
  if (S.where !== 'any') loose.push(['look anywhere', { where: 'any' }]);
  if (S.what !== 'any') loose.push(['accept any weather', { what: 'any' }]);
  if (extraWords().length) loose.push(['drop your other wishes', Object.fromEntries(EXTRAS.map((k) => [k, 0]))]);
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  loose.forEach(([label, patch], a) => {
    loose.slice(a + 1).forEach(([l2, p2]) => add(cap(`${label} and ${l2}`), { ...patch, ...p2 }));
    if (S.cost) {
      const costs = goods({ ...S, ...patch, cost: 0 }).map((c) => price(c.months[S.when])).sort((x, y) => x - y);
      if (costs.length) { const v = Math.ceil(costs[Math.min(2, costs.length - 1)] / 100) * 100; add(cap(`${label} and spend up to ${usd(v)}`), { ...patch, cost: v }); }
    }
    let b = -1, bg = 0; for (let i = 0; i < 12; i++) { const g = goodCount({ ...patch, when: i }); if (g > bg) { bg = g; b = i; } }
    if (b >= 0) add(cap(`${label} and go in ${MONTHS[b]}`), { ...patch, when: b });
  });
  return out.sort((x, y) => y.g - x.g).slice(0, 4);
}
let fixes = [];
function fixHtml(n) {
  fixes = waysOut(n);
  return fixes.length ? `<div>${fixes.map((f, i) => `<button type="button" class="btn" data-fix="${i}">${f.label}: ${cities(f.g)}</button>`).join('')}</div>`
    : '<div><button type="button" class="btn" data-fix="reset">Start the sentence over</button></div>';
}

function draw() {
  drawSentence();
  const i = S.when, all = matches(S).sort(order(S)), good = all.filter((c) => isGood(c.months[i])), later = all.filter((c) => !isGood(c.months[i]));
  later.sort((a, b) => b.months[i].score - a.months[i].score);
  $('#count').textContent = good.length ? `${cities(good.length)} ${good.length === 1 ? 'is' : 'are'} good in ${MONTHS[i]}${good.length > 1 ? (S.cheap ? ', cheapest first' : ', best first') : ''}`
    : all.length ? `Nothing that fits is at its best in ${MONTHS[i]}` : `No city fits all of that in ${MONTHS[i]}`;
  let h = '';
  if (good.length) {
    h += `<ul class="grid">${good.slice(0, shown).map((c, k) => card(c, i, k === 0)).join('')}</ul>`;
    if (good.length > shown) h += `<p class="showmore"><button type="button" class="btn wide" id="showmore">Show the other ${good.length - shown}</button></p>`;
    if (good.length < 6 && waysOut(good.length).length) h += `<div class="fix widen"><p>Want more to choose from?</p>${fixHtml(good.length)}</div>`;
  } else h += `<div class="fix"><p>${waysOut(0).length ? 'Here is what would work.' : 'Too many things are asked for at once. Start over and add them one at a time.'}</p>${fixHtml(0)}</div>`;
  if (later.length) h += `<section class="sec" aria-labelledby="later"><h2 id="later">Better in another month</h2><p>${later.length === 1 ? 'This city fits' : `These ${later.length} cities fit`} your sentence, but ${MONTHS[i]} is not a good time to be there.</p><ul class="rows">${later.map((c) => row(c, i)).join('')}</ul></section>`;
  $('#list').innerHTML = h;
  $('#key').innerHTML = `<span>Each strip is a city’s year. The outlined month is ${MONTHS[i]}.</span><b><i class="band-great"></i>great</b><b><i class="band-good"></i>good</b><b><i class="band-ok"></i>OK</b><b><i class="band-bad"></i>avoid</b>`;
  $('#units').textContent = celsius ? 'Show temperatures in °F' : 'Show temperatures in °C';
  const sb = $('#savedBtn'); sb.hidden = !saved.size; sb.textContent = `Saved ${saved.size}`;
}
function change(patch, keep) {
  Object.assign(S, patch); if (!keep) shown = 12;
  writeUrl(); draw();
}
function backToAnswer() {
  const y = $('#answer').getBoundingClientRect().top + scrollY - 58;
  if (scrollY > y) scrollTo({ top: y, behavior: reduced.matches ? 'auto' : 'smooth' });
}

/* ---------- panels ---------- */
const panel = $('#panel'); let kind = '', opener = null;
const opt = (k, v, on, label, note, n) => `<button type="button" class="opt${/^0( |$)/.test(n) ? ' zero' : ''}" data-set="${k}" data-v="${v}" aria-pressed="${on}"><span>${label}${note ? `<small>${note}</small>` : ''}</span><span class="n">${n}</span></button>`;
const head = (t, hint) => `<div class="dhead"><h2 id="panelTitle">${t}</h2><button type="button" class="x" data-close aria-label="Close">✕</button></div>${hint ? `<p class="hint">${hint}</p>` : ''}`;
const seg = (k, items) => `<div class="seg">${items.map(([v, l]) => `<button type="button" data-seg="${k}" data-v="${v}" aria-pressed="${S[k] === v}">${l}</button>`).join('')}</div>`;
const allCosts = () => CITIES.flatMap((c) => c.months.map((m) => price(m)));
const costMin = () => Math.ceil(Math.min(...allCosts()) / 100) * 100;
const costMax = () => Math.ceil(Math.max(...allCosts()) / 500) * 500;

function drawPanel() {
  let h = '';
  if (kind === 'what') h = head('What kind of place?', `The number is how many cities would be good in ${MONTHS[S.when]}.`) + `<div class="opts">${Object.entries(WHAT).map(([k, o]) => opt('what', k, S.what === k, o.label, o.note(), goodCount({ what: k }))).join('')}</div>`;
  if (kind === 'when') h = head('Which month?', 'Cities that fit the rest of your sentence and are good that month.') + `<div class="opts three">${MONTHS.map((m, i) => opt('when', i, S.when === i, m, '', cities(goodCount({ when: i })))).join('')}</div>`;
  if (kind === 'where') h = head('Which part of the world?', `The number is how many cities would be good in ${MONTHS[S.when]}.`) + `<div class="opts two">${Object.entries(WHERE).map(([k, o]) => opt('where', k, S.where === k, o.label, '', goodCount({ where: k }))).join('')}</div>`;
  if (kind === 'cost') {
    const lo = costMin(), hi = costMax();
    h = head('How much a month?', 'Rent, food, transport and the rest, in US dollars.') + seg('two', [[0, 'One person'], [1, 'Two people']])
      + `<p class="amount" id="amount"></p><label class="sr-only" for="range">Most you want to spend each month</label><input type="range" id="range" min="${lo}" max="${hi}" step="100">`
      + `<div class="opts four">${(S.two ? [2000, 3000, 4000] : [1500, 2000, 3000]).map((v) => `<button type="button" class="opt" data-cost="${v}">${usd(v)}</button>`).join('')}<button type="button" class="opt" data-cost="0">Any</button></div><div class="stay"><button type="button" class="btn solid done" data-close></button></div>`;
  }
  if (kind === 'more') h = head('Anything else?')
    + `<fieldset><legend>Safety</legend>${seg('safe', [[0, 'Any'], [2, 'Fairly safe or better'], [3, 'Safe or better'], [4, 'Very safe']])}</fieldset>`
    + `<fieldset><legend>Air</legend>${seg('air', [[0, 'Any'], [2, 'Not unhealthy'], [4, 'Clean only']])}</fieldset>`
    + check('dry', 'Little rain', 'No more than 8 rainy days in the month')
    + check('fest', 'A festival or big event that month', '')
    + check('nosch', 'Leave out the <span class="sch">◆ Schengen area</span>', '29 European countries that count as one for visas. Many visitors may spend only 90 days in any 180 across all of them.')
    + `<fieldset style="border-top:1px solid var(--line-soft);padding-top:10px;margin:0"><legend class="sr-only">Order</legend><span aria-hidden="true" style="font-weight:600;font-size:15px;display:block;margin-bottom:6px">Show first</span>${seg('cheap', [[0, 'The best that month'], [1, 'The cheapest']])}</fieldset>`
    + '<div class="stay"><button type="button" class="btn solid done" data-close></button></div>';
  panel.innerHTML = h; panel.dataset.kind = kind; updatePanel();
}
const check = (k, l, n) => `<label class="check"><input type="checkbox" data-check="${k}"${S[k] ? ' checked' : ''}><span>${l}${n ? `<small>${n}</small>` : ''}</span></label>`;
function updatePanel() {
  const d = $('.done', panel); if (d) { const n = goodCount({}); d.textContent = n ? `Show ${cities(n)}` : 'No city fits yet. See what would'; }
  if (kind === 'cost') {
    const r = $('#range'), v = S.cost || +r.max; r.value = v;
    r.style.setProperty('--p', `${(r.value - r.min) / (r.max - r.min) * 100}%`);
    r.setAttribute('aria-valuetext', S.cost ? `Up to ${usd(S.cost)} a month` : 'Any amount');
    $('#amount').innerHTML = S.cost ? `Up to ${usd(S.cost)} <small>a month ${who()}</small>` : 'Any amount';
    $$('[data-cost]', panel).forEach((b) => b.setAttribute('aria-pressed', +b.dataset.cost === S.cost));
  }
  $$('[data-seg]', panel).forEach((b) => b.setAttribute('aria-pressed', S[b.dataset.seg] === +b.dataset.v));
}
function openPanel(btn) {
  kind = btn.dataset.open; opener = btn; drawPanel();
  const bar = !!btn.closest('.sticky');
  // On a phone the sentence stays in view above the sheet, so choices are seen landing in it.
  if (phone.matches && !bar) scrollTo({ top: 0 });
  panel.classList.toggle('fixed', bar); panel.style.cssText = '';
  panel.showModal(); btn.setAttribute('aria-expanded', 'true');
  if (!phone.matches) {
    const rects = btn.getClientRects(), r = rects[rects.length - 1], w = panel.offsetWidth;
    panel.style.left = Math.max(16, Math.min(r.left, document.documentElement.clientWidth - w - 16)) + 'px';
    panel.style.top = r.bottom + (bar ? 0 : scrollY) + 6 + 'px';
    const fixedTop = r.bottom + 6, room = innerHeight - fixedTop - 12;
    if (panel.offsetHeight > room) {
      if (!bar && document.documentElement.scrollHeight - innerHeight > scrollY) scrollBy({ top: Math.min(panel.offsetHeight - room, Math.max(0, r.top - 12)) });
      else { panel.style.maxHeight = room + 'px'; panel.style.overflow = 'auto'; }
    }
  }
  const sel = $('.opt[aria-pressed=true]', panel) || $('[aria-pressed=true]', panel); if (sel) sel.focus({ preventScroll: true });
}
panel.addEventListener('close', () => { if (opener) { opener.removeAttribute('aria-expanded'); if (!opener.hidden) opener.focus({ preventScroll: true }); } backToAnswerIfBar(); });
function backToAnswerIfBar() { if (opener && opener.closest('.sticky')) backToAnswer(); }
panel.addEventListener('input', (e) => { if (e.target.id === 'range') { change({ cost: +e.target.value >= +e.target.max ? 0 : +e.target.value }); updatePanel(); } });
panel.addEventListener('change', (e) => { const k = e.target.dataset.check; if (k) { change({ [k]: e.target.checked ? 1 : 0 }); updatePanel(); } });
panel.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.set) { change({ [b.dataset.set]: b.dataset.set === 'when' ? +b.dataset.v : b.dataset.v }); panel.close(); }
  if (b.dataset.cost) { change({ cost: +b.dataset.cost }); updatePanel(); }
  if (b.dataset.seg) {
    change({ [b.dataset.seg]: +b.dataset.v });
    if (b.dataset.seg === 'two') { if (S.cost && S.cost < costMin()) change({ cost: costMin() }); drawPanel(); $(`[data-seg=two][data-v="${S.two}"]`, panel).focus(); } else updatePanel();
  }
});

/* ---------- find a city ---------- */
const find = $('#find'), plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l').replace(/ë/g, 'e').toLowerCase();
let savedOnly = false;
function drawFind() {
  const q = plain($('#q').value.trim());
  let l = CITIES.filter((c) => (!savedOnly || saved.has(c.key)) && (plain(c.name).includes(q) || plain(c.country).includes(q)));
  l.sort((a, b) => (plain(b.name).startsWith(q) - plain(a.name).startsWith(q)) || a.name.localeCompare(b.name));
  $('#findTitle').textContent = savedOnly ? 'Your saved cities' : 'Find a city';
  $('#fnote').textContent = l.length ? `${cities(l.length)}, with ${MONTHS[S.when]} scores` : `We don’t cover “${$('#q').value.trim()}” yet. Try another city or a country.`;
  $('#found').innerHTML = l.map((c) => { const m = c.months[S.when]; return `<li><a href="#${c.key}"><span><span class="rn">${esc(c.name)}</span><span class="cc" style="display:block">${esc(c.country)}</span></span>${strip(c, S.when)}<span class="m">${m.score}</span></a></li>`; }).join('');
}
function openFind(s) { savedOnly = s; $('#q').value = ''; drawFind(); find.showModal(); find.scrollTop = 0; $('#q').focus(); }
$('#q').addEventListener('input', drawFind);
$('#q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { const a = $('#found a'); if (a && $('#q').value.trim()) a.click(); } });
$('#findBtn').onclick = () => openFind(false);
$('#savedBtn').onclick = () => openFind(true);

/* ---------- one city ---------- */
const city = $('#city'); let cur = null, view = 0, wanted = null, pushed = false, from = null;
function drawCity() {
  const c = cur, i = view, m = c.months[i], r = reasons(c, i), g = ranges(c, isGood), bad = ranges(c, (x) => x.band === 'bad');
  const swims = ranges(c, (x) => x.swim), end = isGood(m) ? runEnd(c, i) : null, on = saved.has(c.key);
  // Where to go once this city's good months run out, using the visitor's own sentence.
  let nm = isGood(m) ? (end < 0 ? -1 : (end + 1) % 12) : i, next = [], loose = false;
  if (nm >= 0) {
    const s = { ...S, when: nm, cheap: 0 }; const pick = (x) => goods(x).filter((k) => k !== c).sort(order(x)).slice(0, 3);
    next = pick(s); if (!next.length) { loose = true; next = pick({ ...s, what: 'any', where: 'any' }); }
  }
  const list = (cls, t, a) => a.length ? `<div class="${cls}"><h4>${t}</h4><ul>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '';
  city.innerHTML = `<div class="cwrap">
  <div class="chead"><div><h2 id="cityName" tabindex="-1">${esc(c.name)}</h2><p>${esc(c.country)}. ${esc(c.vibe)}.</p></div>
    <div class="cact"><button type="button" class="save" aria-pressed="${on}">${on ? '♥ Saved' : '♡ Save'}</button><button type="button" class="x" data-close aria-label="Close">✕</button></div></div>
  <div class="big" role="group" aria-label="Pick a month to see why">${c.months.map((x, k) => `<button type="button" class="band-${x.band}" data-view="${k}" aria-pressed="${k === i}" aria-label="${MONTHS[k]}: ${x.score}, ${WORD[x.band]}"><span class="l">${MONTHS[k][0]}</span><span class="s">${x.score}</span></button>`).join('')}</div>
  <p class="yearline">${g.length ? (g[0] === 'all year' ? 'Good all year.' : `Good months: ${join(g)}.`) : 'No month here scores as good.'}${bad.length ? ` Months to avoid: ${join(bad)}.` : ''} Tap a month to see why.</p>
  <div class="verdict"><div><h3>${MONTHS[i]}: ${m.score} out of 100, ${m.band === 'bad' ? 'one to avoid' : WORD[m.band] === 'OK' ? 'OK' : WORD[m.band].toLowerCase()}</h3><p class="finding">${esc(finding(c, i))}</p>
    <div class="why">${list('pro', 'For it', r.pro)}${list('con', 'Against it', r.con)}</div></div>
    <div class="pay"><h3>What it costs</h3><dl><div><dt>One person</dt><dd>${usd(m.costSolo)}</dd></div><div><dt>Two people</dt><dd>${usd(m.costCouple)}</dd></div></dl><p>Typical total for ${MONTHS[i]}, in US dollars, including rent.</p></div></div>
  ${next.length ? `<section class="csec"><h3>${isGood(m) ? `Then where? Good in ${MONTHS[nm]}` : `Good in ${MONTHS[nm]} instead`}</h3><p>${isGood(m) ? `${esc(c.name)} is past its best by ${MONTHS[nm]}. ` : ''}${loose ? 'These are good then, in any weather and any part of the world.' : 'These are good then, and fit the rest of your sentence.'}</p><ul class="rows">${next.map((x) => row(x, nm, false)).join('')}</ul></section>` : ''}
  <section class="csec"><h3>All twelve months</h3>
  <table><thead><tr><th scope="col">Month</th><th scope="col">Score</th><th scope="col">Day high</th><th scope="col">Rainy days</th><th scope="col">Cost ${who()}</th></tr></thead><tbody>${c.months.map((x, k) => `<tr${k === i ? ' class="on"' : ''}><th scope="row"><button type="button" data-view="${k}" data-top aria-label="${MONTHS[k]}, see why">${ABBR[k]}</button></th><td><span class="pill band-${x.band}">${x.score}<em>${WORD[x.band]}</em></span></td><td>${temp(x.highF)}</td><td>${x.rainDays}</td><td>${usd(price(x))}</td></tr>`).join('')}</tbody></table>
  <p style="margin-top:10px">${swims.length ? `Swimming: ${swims[0] === 'all year' ? 'all year' : join(swims)}.` : 'No month here is marked for swimming.'}</p></section>
  <section class="csec"><h3>Festivals and events</h3><ul class="evs">${c.events.slice().sort((a, b) => a.months[0] - b.months[0]).map((e) => `<li><span>${e.months.map((x) => ABBR[x - 1]).join(', ')}</span><span><strong>${esc(e.name)}</strong>${e.blurb ? `, ${esc(e.blurb)}` : ''}</span></li>`).join('')}</ul></section>
  ${c.schengen ? `<p class="sch-note"><strong>◆ ${esc(c.country)} is in the Schengen area,</strong> 29 European countries that count as one for visas. Many visitors may spend only 90 days in any 180 across all of them, so check your own limit.</p>` : ''}
  </div>`;
}
function openCity(c, m) {
  cur = c; view = m; if (panel.open) panel.close(); if (find.open) find.close();
  drawCity(); if (!city.open) city.showModal(); city.scrollTop = 0; $('#cityName').focus({ preventScroll: true });
  $('#cityName').style.outline = 'none'; document.title = `${c.name} month by month, Monsoon.fyi`;
}
function route() {
  let k = ''; try { k = decodeURIComponent(location.hash.slice(1)); } catch {}
  const c = CITIES.find((x) => x.key === k);
  if (c) openCity(c, wanted ?? S.when); else if (city.open) city.close();
  wanted = null;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[href^="#"]');
  if (a && !a.classList.contains('skip')) {
    e.preventDefault(); wanted = a.dataset.month ? +a.dataset.month : null;
    if (city.open) history.replaceState(history.state, '', a.getAttribute('href')); else { from = a.closest('dialog') ? $('#findBtn') : a; history.pushState({ city: 1 }, '', a.getAttribute('href')); pushed = true; }
    route(); return;
  }
  const o = e.target.closest('[data-open]'); if (o) return openPanel(o);
  const f = e.target.closest('[data-fix]'); if (f) { change(f.dataset.fix === 'reset' ? { ...DEF } : fixes[+f.dataset.fix].patch); $('#answer').focus({ preventScroll: true }); backToAnswer(); return; }
  if (e.target.closest('[data-close]')) return e.target.closest('dialog').close();
  if (e.target.id === 'showmore') { const n = shown; shown = Infinity; draw(); $$('.grid .card')[n].focus(); return; }
  if (e.target.tagName === 'DIALOG') { const r = e.target.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) e.target.close(); }
});
city.addEventListener('click', (e) => {
  const v = e.target.closest('[data-view]');
  if (v) { const t = city.scrollTop; view = +v.dataset.view; drawCity(); if ('top' in v.dataset) { city.scrollTop = 0; } else city.scrollTop = t; $(`.big [data-view="${view}"]`).focus({ preventScroll: true }); }
  if (e.target.closest('.save')) { saved.has(cur.key) ? saved.delete(cur.key) : saved.add(cur.key); store.set('saved', [...saved].join(',')); drawCity(); $('.save', city).focus(); draw(); }
});
city.addEventListener('close', () => {
  document.title = 'Monsoon.fyi: where to be, month by month';
  if (location.hash) { if (pushed) history.back(); else history.replaceState(null, '', location.pathname + location.search); }
  pushed = false;
  const el = from && (from.isConnected ? from : $(`#list a[href="${from.getAttribute('href')}"]`)); if (el) el.focus({ preventScroll: true });
});
addEventListener('popstate', () => { if (location.hash) { pushed = true; } else pushed = false; S = readUrl(); draw(); route(); });

/* ---------- start ---------- */
$('#reset').onclick = () => { change({ ...DEF }); $('#sentence [data-open=what]').focus(); };
$('#units').onclick = () => { celsius = !celsius; store.set('unit', celsius ? 'C' : 'F'); draw(); };
$('.brandstrip').innerHTML = ['ok', 'ok', 'good', 'good', 'good', 'great', 'great', 'good', 'good', 'good', 'ok', 'ok'].map((b) => `<i class="band-${b}"></i>`).join('');
$('#n').textContent = CITIES.length;
new IntersectionObserver(([e]) => { const on = !e.isIntersecting && e.boundingClientRect.top < 0; $('#sticky').classList.toggle('show', on); $('#sticky').inert = !on; }).observe($('#sentence'));
phone.addEventListener('change', drawSentence);
draw(); route();
