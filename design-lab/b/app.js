(() => {
const C = window.CITIES, byKey = Object.fromEntries(C.map(c => [c.key, c]))
const M = ['January','February','March','April','May','June','July','August','September','October','November','December']
const S = M.map(m => m.slice(0, 3)), WORD = { great: 'Great', good: 'Good', ok: 'So-so', bad: 'Bad' }
const STEPS = [1200, 1400, 1600, 1800, 2000, 2250, 2500, 3000, 3500, 4000, 5000, 6000, Infinity]
const PAIRS = [['marrakech', 'krakow'], ['da-lat', 'cluj-napoca'], ['boquete', 'cuenca'], ['nha-trang', 'sarande']]
  .map(p => p.map(k => byKey[k])).filter(p => p[0] && p[1])
const PLACES = [
  ['Europe', { eu: ['All of Europe', 'E Europe', 'S Europe', 'W Europe', 'N Europe'], se: ['Southern Europe', 'S Europe'], ee: ['Eastern Europe', 'E Europe'], we: ['Western Europe', 'W Europe'], ne: ['Northern Europe', 'N Europe'] }],
  ['Asia', { sea: ['Southeast Asia', 'SE Asia'], ea: ['East Asia', 'E Asia'], ca: ['Turkey and Central Asia', 'W Asia', 'Central Asia'] }],
  ['Americas', { la: ['Latin America', 'LATAM', 'S America'], na: ['Canada', 'N America'] }],
  ['Africa and Oceania', { af: ['Africa', 'Africa'], oc: ['Australia and New Zealand', 'Oceania'] }]]
const WHERE = Object.assign({}, ...PLACES.map(p => p[1]))
const $ = s => document.querySelector(s)
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const usd = n => '$' + Math.round(n).toLocaleString('en-US')
const good = m => m.band === 'great' || m.band === 'good'
const days = n => n === 1 ? '1 day of rain' : n === 0 ? 'no rainy days' : n + ' days of rain'
const cap = s => s[0].toUpperCase() + s.slice(1)

const st = { m: new Date().getMonth(), step: 6, party: 1, swim: false, where: '', shown: 12, touched: false, pair: 0, city: null }

/* ---- url ---- */
function readUrl() {
  const p = new URLSearchParams(location.search)
  const m = +p.get('m'); if (m >= 1 && m <= 12) st.m = m - 1
  if (p.get('for') === '2') { st.party = 2; st.step = 8 }
  if (p.has('max')) { const i = STEPS.indexOf(p.get('max') === 'any' ? Infinity : +p.get('max')); if (i >= 0) { st.step = i; st.touched = true } }
  st.swim = p.get('swim') === '1'
  if (WHERE[p.get('in')]) st.where = p.get('in')
  st.city = byKey[p.get('city')] || null
}
function url() {
  const p = new URLSearchParams({ m: st.m + 1 })
  if (st.party === 2) p.set('for', 2)
  if (st.touched) p.set('max', STEPS[st.step] === Infinity ? 'any' : STEPS[st.step])
  if (st.swim) p.set('swim', 1)
  if (st.where) p.set('in', st.where)
  if (st.city) p.set('city', st.city.key)
  return location.pathname + '?' + p
}
let ut; const saveUrl = () => { clearTimeout(ut); ut = setTimeout(() => history.replaceState(history.state, '', url()), 150) }

/* ---- plain words, all derived from the month's own numbers ---- */
const cost = m => st.party === 2 ? m.costCouple : m.costSolo
function tempWord(f) { return f >= 95 ? 'very hot' : f >= 88 ? 'hot' : f >= 72 ? 'warm' : f >= 60 ? 'mild' : f >= 48 ? 'cool' : 'cold' }
function weather(m) {
  const w = cap(tempWord(m.highF)), r = m.rainDays
  return w + (r >= 20 ? ' but very rainy' : r >= 15 ? ' but rainy' : r >= 11 ? ' with some rain' : r <= 5 ? ' and dry' : '') + `, ${m.highF}°F`
}
function problems(c, m) {
  const out = [], hz = m.hazard.replace(/\s*\(.*\)/, ''), hot = /heat|hot/i.test(hz)
  const add = (s, t) => out.push({ s, t })
  if (hz) { if (hot) add(2.6, `${hz}, ${m.highF}°F`); else if (/wet|rain/i.test(hz)) add(2.6, `${hz}, ${days(m.rainDays)}`); else add(2.6, hz) }
  if (!hot && m.highF >= 90) add(m.highF >= 95 ? 2.4 : 1.4, `${cap(tempWord(m.highF))}, ${m.highF}°F`)
  if (m.highF < 56) add(m.highF < 48 ? 2.4 : 1.6, `${cap(tempWord(m.highF))}, ${m.highF}°F`)
  if (m.rainDays >= 12 && !/wet|rain/i.test(hz)) add(m.rainDays >= 18 ? 2.5 : 1.5, cap(days(m.rainDays)))
  if (/Unhealthy/.test(m.air)) add(2.7, cap(m.air.toLowerCase()) + ' air'); else if (m.air === 'Mediocre') add(1, 'Mediocre air')
  if (c.safety.label === 'Use caution') add(2.55, 'Use caution: low safety score'); else if (c.safety.label === 'Take care') add(1.3, 'Take care: lower safety score')
  if (m.season === 'Off') add(.8, 'Off season')
  return out.sort((a, b) => b.s - a.s)
}
const weak = (c, m) => (problems(c, m)[0] || {}).t || weather(m)
const short = (c, i) => good(c.months[i]) ? weather(c.months[i]) : weak(c, c.months[i])
function until(c, i, N = M) {
  if (c.months.every(good)) return 'Good all year.'
  if (!good(c.months[i])) { for (let k = 1; k < 12; k++) if (good(c.months[(i + k) % 12])) return `Better from ${N[(i + k) % 12]}.`; return 'No good months.' }
  let k = 0; while (good(c.months[(i + k + 1) % 12])) k++
  return k ? `Good until ${N[(i + k) % 12]}.` : `Good in ${N[i]} only.`.replace(' only', c.months.filter(good).length === 1 ? ' only' : ', then it dips')
}
const finding = (c, i) => `${short(c, i)}. ${until(c, i, S)}`
function yearText(c) {
  const g = M.filter((_, i) => good(c.months[i])), b = M.filter((_, i) => c.months[i].band === 'bad')
  return (g.length === 12 ? 'Good all year.' : g.length ? `Good months: ${g.join(', ')}.` : 'No good months.') + (b.length ? ` Bad months: ${b.join(', ')}.` : '')
}

/* ---- strips ---- */
const strip = (c, on, swim) => `<span class="strip" aria-hidden="true">${c.months.map((m, i) => `<span class="c${i === on ? ' on' : ''}${swim && m.swim ? ' sw1' : ''}"><span class="fill ${m.band}"></span></span>`).join('')}</span>`
const big = (c, on, btn) => c.months.map((m, i) => {
  const f = `<span class="fill ${m.band}"><span class="n">${m.score}</span><span class="l" aria-hidden="true">${S[i][0]}</span></span>`
  return btn ? `<button type="button" class="c${i === on ? ' on' : ''}" data-m="${i}" aria-pressed="${i === on}" aria-label="${M[i]}: ${m.score}, ${WORD[m.band]}">${f}</button>` : `<span class="c">${f}</span>`
}).join('')
const party = () => st.party === 2 ? 'for two' : 'for one'

function notes(c, below) {
  let hi = 0, lo = 0
  c.months.forEach((m, i) => { if (m.score > c.months[hi].score) hi = i; if (m.score < c.months[lo].score) lo = i })
  const [l, r] = hi < lo ? [hi, lo] : [lo, hi]
  const at = (i, right, late) => `<span class="${late ? 'n-late' : ''}" data-i="${i}" data-r="${right ? 1 : ''}">${short(c, i)}</span>`
  return at(l, l >= 3, l === lo) + (l === r ? '' : at(r, r > 8, r === lo))
}

/* keep each note inside the strip's width, with its tick over its own month */
function fitNotes(root) {
  root.querySelectorAll('.note').forEach(n => {
    const W = n.clientWidth; let end = -99
    n.querySelectorAll('span').forEach(s => {
      s.style.visibility = ''
      const x = (+s.dataset.i + .5) / 12 * W, w = s.offsetWidth
      let l = s.dataset.r ? x + W / 24 - w : x - W / 24
      l = Math.max(0, Math.min(W - w, l)); s.style.left = l + 'px'; s.style.setProperty('--tick', x - l + 'px')
      if (l < end + 8) s.style.visibility = 'hidden'; else end = l + w
    })
  })
}
addEventListener('resize', () => { fitNotes($('#board')); if (st.city) fitNotes(dlg) })

/* ---- hero: two cities, one year ---- */
let heroM = st.m, timers = [], playing = false
const pair = () => PAIRS[st.pair]
const best = i => { const [a, b] = pair(); return b.months[i].score > a.months[i].score ? 1 : 0 }
function buildHero() {
  const [a, b] = pair(), runs = []
  for (let i = 0; i < 12; i++) { const w = best(i), r = runs[runs.length - 1]; r && r.w === w ? r.n++ : runs.push({ w, s: i, n: 1 }) }
  const y = w => w ? 77 : 25
  let d = `M8 ${y(runs[0].w)}`
  runs.forEach((r, k) => { if (k) d += ` H${r.s * 100 - 26} C${r.s * 100 + 6} ${y(runs[k - 1].w)} ${r.s * 100 - 6} ${y(r.w)} ${r.s * 100 + 26} ${y(r.w)}` })
  d += ' H1192'
  const seen = new Set()
  const labels = runs.map((r, k) => {
    const nm = pair()[r.w].name, t = k === 0 ? `Be in ${nm}` : seen.has(r.w) ? 'then back' : `then ${nm}`; seen.add(r.w)
    return r.n < 3 ? '' : `<span class="t" style="left:calc(${r.s / 12 * 100}% + ${k ? 12 : 2}px);${r.w ? 'top:7px' : 'bottom:7px'}">${t}</span>`
  }).join('')
  const who = (c, k) => `<div class="who ${k}-who ${k === 'b' ? 'second' : ''}"><button type="button" class="nm" data-open="${c.key}">${c.name}</button><span class="ct">${c.country}</span><span class="here" data-here="${k}">Be here</span></div>`
  $('#board').innerHTML = `
    ${who(a, 'a')}
    <div class="say a-say" id="say0"></div>
    <div class="note a-note" aria-hidden="true">${notes(a)}</div>
    <div class="track" id="track" role="slider" tabindex="0" aria-label="Month, comparing ${a.name} and ${b.name}" aria-valuemin="1" aria-valuemax="12">
      <div class="head"></div>
      <div class="strip lg">${big(a)}</div>
      <div class="trail"><div class="rest"><svg viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>${labels}</div><span class="pill"></span></div>
      <div class="strip lg second">${big(b)}</div>
    </div>
    <div class="note below b-note second" aria-hidden="true">${notes(b, true)}</div>
    ${who(b, 'b')}
    <div class="say b-say second" id="say1"></div>`
  bindTrack(); paintHero(); fitNotes($('#board'))
  document.fonts?.ready.then(() => fitNotes($('#board')))
}
function paintHero() {
  const w = best(heroM), t = $('#track')
  t.style.setProperty('--hm', heroM)
  const p = t.querySelector('.pill'); p.textContent = S[heroM]; p.classList.toggle('low', !!w && !$('#board').classList.contains('intro-1'))
  pair().forEach((c, k) => {
    const m = c.months[heroM]
    $('#say' + k).innerHTML = `<span class="chipn ${m.band}">${m.score}</span><p><strong>${WORD[m.band]} in ${M[heroM]}</strong>${short(c, heroM)} · ${usd(cost(m))} a month</p>`
    $(`[data-here=${'ab'[k]}]`).hidden = k !== w
  })
  t.setAttribute('aria-valuenow', heroM + 1)
  t.setAttribute('aria-valuetext', `${M[heroM]}. ` + pair().map(c => `${c.name} ${c.months[heroM].score}, ${WORD[c.months[heroM].band].toLowerCase()}`).join('. ') + `. Be in ${pair()[w].name}.`)
}
function bindTrack() {
  const t = $('#track'); let down = false
  const at = e => { const r = t.getBoundingClientRect(); return Math.max(0, Math.min(11, Math.floor((e.clientX - r.left) / r.width * 12))) }
  t.addEventListener('pointerdown', e => { stopIntro(); down = true; t.setPointerCapture(e.pointerId); if (e.pointerType === 'mouse') setMonth(at(e)) })
  t.addEventListener('pointermove', e => { if (down) { t.classList.add('dragging'); setMonth(at(e)) } })
  t.addEventListener('pointerup', e => { if (down) setMonth(at(e)); down = false; t.classList.remove('dragging') })
  t.addEventListener('pointercancel', () => { down = false; t.classList.remove('dragging') })
  t.addEventListener('keydown', e => {
    const n = { ArrowRight: st.m + 1, ArrowUp: st.m + 1, ArrowLeft: st.m - 1, ArrowDown: st.m - 1, Home: 0, End: 11 }[e.key]
    if (n === undefined) return; e.preventDefault(); stopIntro(); setMonth((n + 12) % 12)
  })
}
/* Opening: one city alone at its best, then at its worst, then the second takes over. */
function intro() {
  if (calm.matches || scrollY > 80 || st.city) return
  const a = pair()[0].months, hi = a.reduce((x, m, i) => m.score > a[x].score ? i : x, 0), lo = a.reduce((x, m, i) => m.score < a[x].score ? i : x, 0)
  const b = $('#board'); playing = true; b.classList.add('intro-1'); heroM = 3; if (a[3].band !== 'great') heroM = hi; paintHero()
  const step = (ms, f) => timers.push(setTimeout(f, ms))
  step(1300, () => { heroM = lo; paintHero(); b.querySelectorAll('.a-note .n-late').forEach(e => e.classList.remove('n-late')) })
  step(2700, () => { b.classList.remove('intro-1'); paintHero() })
  step(6200, stopIntro)
}
function stopIntro() { if (!playing) return; playing = false; timers.forEach(clearTimeout); timers = []; $('#board').classList.remove('intro-1'); heroM = st.m; paintHero() }

/* ---- list ---- */
const inWhere = c => !st.where || WHERE[st.where].slice(1).includes(c.region)
const fits = (c, i, o = {}) => cost(c.months[i]) <= (o.max ?? STEPS[st.step]) && (!(o.swim ?? st.swim) || c.months[i].swim) && (o.where === '' || inWhere(c))
const maxText = () => STEPS[st.step] === Infinity ? 'at any cost' : `up to ${usd(STEPS[st.step])} a month ${party()}`
function render(move) {
  const i = st.m, max = STEPS[st.step]
  $('#h2').textContent = 'Where to be in ' + M[i]
  $('.places').style.setProperty('--m', i)
  $('.places').classList.toggle('swimming', st.swim)
  document.querySelectorAll('.mos button').forEach((b, k) => b.setAttribute('aria-pressed', k === i))
  $('#max').value = st.step
  $('#maxl').textContent = max === Infinity ? 'Any monthly cost' : `Up to ${usd(max)} a month`
  $('#max').setAttribute('aria-valuetext', max === Infinity ? 'Any monthly cost' : `Up to ${usd(max)} a month`)
  document.querySelectorAll('.party button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.p === st.party))
  $('#swim').setAttribute('aria-pressed', st.swim); $('#where').value = st.where

  const list = C.filter(c => fits(c, i)).sort((a, b) => b.months[i].score - a.months[i].score || cost(a.months[i]) - cost(b.months[i]))
  const n = list.length, nm = st.where ? ' in ' + WHERE[st.where][0].replace('All of ', '') : ''
  $('#count').textContent = `${n} ${n === 1 ? 'city' : 'cities'}${nm} ${maxText()}. Best scores first.${st.swim ? ' Underlined months are warm enough to swim.' : ''}`
  const ul = $('#rows'), old = new Map()
  if (move && !calm.matches) for (const li of ul.children) { const r = li.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) old.set(li.dataset.k, r.top) }
  ul.innerHTML = list.slice(0, st.shown).map(c => {
    const m = c.months[i]
    return `<li data-k="${c.key}"><button type="button" class="row g" data-open="${c.key}">
      <span class="id"><span class="nm">${c.name}</span><span class="ct">${c.country}</span></span>
      ${strip(c, i, st.swim)}
      <span class="say"><span class="chipn ${m.band}"><span class="sr-only">Score </span>${m.score}</span>
      <span class="tx"><span class="fd">${finding(c, i)}</span><span class="money">${usd(cost(m))}<small> a month</small></span><span class="sr-only">${yearText(c)}</span></span></span>
    </button></li>`
  }).join('')
  for (const li of ul.children) {
    const t = old.get(li.dataset.k); if (t === undefined) { if (old.size) li.animate([{ opacity: 0 }, { opacity: 1 }], 320); continue }
    const dy = t - li.getBoundingClientRect().top
    if (dy) li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.22,1,.36,1)' })
  }
  const more = $('#more')
  if (!n) {
    const opt = []
    const add = (t, o, set) => { const k = C.filter(c => fits(c, i, o)).length; if (k) opt.push([`${t} (${k})`, set]) }
    if (max !== Infinity) add('Show any cost', { max: Infinity }, () => { st.step = 12; st.touched = true })
    if (st.swim) add('Drop swimming', { swim: false }, () => { st.swim = false })
    if (st.where) add('Look everywhere', { where: '' }, () => { st.where = '' })
    if (st.swim || st.where) for (let k = 1; k < 12; k++) { const j = (i + k) % 12, q = C.filter(c => fits(c, j)).length; if (q) { opt.push([`Try ${M[j]} (${q})`, () => setMonth(j)]); break } }
    if (!opt.length) opt.push(['Clear all filters', () => Object.assign(st, { step: 12, touched: true, swim: false, where: '' })])
    more.innerHTML = `<div class="empty"><h3>Nothing fits in ${M[i]}</h3>Change one thing and these open up:<div></div></div>`
    opt.forEach(([t, f]) => { const b = document.createElement('button'); b.className = 'btn'; b.textContent = t; b.onclick = () => { f(); update(); $('#places').focus({ preventScroll: true }) }; more.querySelector('div div').append(b) })
  } else {
    const over = C.filter(c => fits(c, i, { max: Infinity })).length - n
    more.innerHTML = (n > st.shown ? `<button type="button" class="btn" id="all">Show all ${n} cities</button>` : '') +
      (over ? `<p>${over} more ${over === 1 ? 'costs' : 'cost'} over ${usd(max)}. <button type="button" class="quiet" id="any">Show any cost</button></p>` : '')
    if ($('#all')) $('#all').onclick = () => { const k = st.shown; st.shown = 999; render(); $('#rows').children[k]?.firstElementChild.focus({ preventScroll: true }) }
    if ($('#any')) $('#any').onclick = () => { st.step = 12; st.touched = true; update(); toList() }
  }
}
function toList() { const b = $('#bar'); if (b.getBoundingClientRect().top <= 1) { const y = $('.list').getBoundingClientRect().top + scrollY - b.offsetHeight; if (scrollY > y) scrollTo({ top: y }) } }
function update() { render(true); saveUrl() }
function setMonth(i) {
  if (i === st.m && heroM === i) return
  st.m = heroM = i; st.shown = 12; paintHero(); update(); if (st.city) renderSheet()
}

/* ---- city sheet ---- */
const dlg = $('#sheet')
function reasons(c, i) {
  const m = c.months[i], out = [], f = m.highF, add = (k, h, t) => out.push([k, h, t])
  const cel = Math.round((f - 32) * 5 / 9)
  add(f >= 91 || f < 50 ? 'minus' : f >= 62 && f <= 87 ? 'plus' : 'zero', cap(tempWord(f)), `Daytime highs near ${f}°F (${cel}°C)`)
  add(m.rainDays >= 13 ? 'minus' : m.rainDays <= 8 ? 'plus' : 'zero', m.rainDays >= 13 ? 'Rainy' : m.rainDays <= 5 ? 'Dry' : 'Some rain', cap(days(m.rainDays)) + ' in the month')
  if (m.hazard) add('minus', 'Watch for', m.hazard)
  add(/Unhealthy|Mediocre/.test(m.air) ? 'minus' : m.air === 'Good' ? 'plus' : 'zero', 'Air', `${cap(m.air.toLowerCase())} air quality`)
  const l = c.safety.label
  add(l === 'Use caution' || l === 'Take care' ? 'minus' : l === 'Fairly safe' ? 'zero' : 'plus', 'Safety', `${l}, the same all year`)
  add({ Peak: 'plus', In: 'plus', Shoulder: 'zero', Off: 'minus' }[m.season], 'Season', { Peak: 'The most popular time to visit', In: 'A usual time to visit', Shoulder: 'Between the busy and quiet times', Off: 'The quiet time for visitors' }[m.season])
  c.events.filter(e => e.months.includes(i + 1)).forEach(e => add('plus', e.name, e.blurb ? cap(e.blurb) : 'On this month'))
  const order = good(m) ? ['plus', 'zero', 'minus'] : ['minus', 'zero', 'plus']
  return out.sort((a, b) => order.indexOf(a[0]) - order.indexOf(b[0]))
}
function weakRun(c) {
  const w = c.months.map(m => !good(m)); if (w.every(x => !x)) return null
  if (w.every(Boolean)) return Array.from({ length: 12 }, (_, i) => i)
  let bestR = []
  for (let s = 0; s < 12; s++) if (w[s] && !w[(s + 11) % 12]) { const r = []; for (let k = s; w[k % 12] && r.length < 12; k++) r.push(k % 12); if (r.length > bestR.length) bestR = r }
  return bestR
}
const avg = (c, r) => r.reduce((t, i) => t + c.months[i].score, 0) / r.length
function nextStops(c, r) {
  const seen = new Set([c.country])
  return C.filter(x => x !== c && r.every(i => good(x.months[i]) && fits(x, i, { where: '' })))
    .sort((a, b) => avg(b, r) - avg(a, r)).filter(x => !seen.has(x.country) && seen.add(x.country)).slice(0, 3)
}
const span = r => r.length === 12 ? 'all year' : r.length === 1 ? M[r[0]] : `${M[r[0]]} to ${M[r[r.length - 1]]}`
function renderSheet(focus) {
  const c = st.city, i = st.m, m = c.months[i], r = weakRun(c), y = dlg.scrollTop
  const costs = c.months.map(cost), lo = Math.min(...costs), hi = Math.max(...costs)
  const active = document.activeElement, keep = dlg.contains(active) ? (active.dataset.m !== undefined ? '[data-m="' + i + '"]' : active.id ? '#' + active.id : '') : ''
  let next = ''
  if (!r) next = `<section class="sec"><h3>No need to move on</h3><p>${c.name} scores 75 or more in every month.</p></section>`
  else {
    const go = r.length < 12 ? nextStops(c, r) : []
    const lim = STEPS[st.step] === Infinity ? '' : ` Each costs ${maxText()} throughout.`
    next = `<section class="sec"><h3>${r.length === 12 ? `${c.name} has no month scoring 75 or more` : `Where to be instead, ${span(r)}`}</h3>` +
      (r.length === 12 ? `<p>Its best is ${M[c.months.reduce((x, q, k) => q.score > c.months[x].score ? k : x, 0)]}.</p>` : go.length
        ? `<p>These stay good while ${c.name} is weak.${lim}${st.swim ? ' All are warm enough to swim.' : ''} The number is their average score for ${r.length === 1 ? 'that month' : 'those months'}.</p>` + go.map(x => { const a = avg(x, r), b = a >= 85 ? 'great' : 'good'; return `<button type="button" class="go" data-open="${x.key}"><span><span class="nm">${x.name}</span><small>${x.country}</small></span>${strip(x, -1).replace(/class="c"/g, (() => { let k = -1; return () => `class="c${r.includes(++k) ? ' run' : ''}"` })())}<span class="chipn ${b}">${Math.round(a)}</span></button>` }).join('')
        : `<p>No city stays good for that whole stretch ${maxText()}${st.swim ? ' and warm enough to swim' : ''}.</p>${STEPS[st.step] === Infinity ? '' : '<button type="button" class="btn" id="sany">Look at any cost</button>'}`) + '</section>'
  }
  const cell = f => c.months.map((q, k) => `<td class="${k === i ? 'on' : ''}">${f(q)}</td>`).join('')
  const line = (h, f) => `<tr><th colspan="12" scope="rowgroup">${h}</th></tr><tr>${cell(f)}</tr>`
  dlg.innerHTML = `<div class="sh">
    <div class="shtop"><h2 id="sname" tabindex="-1">${c.name} <small>${c.country}</small></h2><button type="button" class="arrow" id="x" aria-label="Close ${c.name}">×</button></div>
    <p class="vibe">${c.vibe}</p>
    <div class="note" aria-hidden="true">${notes(c)}</div>
    <div class="strip lg" role="group" aria-label="${c.name}, twelve months">${big(c, i, true)}</div>
    <div class="verdict">
      <div><div class="vh"><span class="chipn ${m.band}">${m.score}</span><h3>${WORD[m.band]} in ${M[i]}<span>${until(c, i)}</span></h3>
        <button type="button" class="arrow" id="sp" aria-label="Previous month">‹</button><button type="button" class="arrow" id="sn" aria-label="Next month">›</button></div>
        <ul class="why">${reasons(c, i).map(([k, h, t]) => `<li class="${k}"><span class="mk" aria-hidden="true">${{ plus: '+', minus: '−', zero: '·' }[k]}</span><span><span class="sr-only">${{ plus: 'Helps: ', minus: 'Hurts: ', zero: '' }[k]}</span><b>${h}.</b> ${t}</span></li>`).join('')}</ul></div>
      <div class="costs"><h3>Cost in ${M[i]}</h3><dl><div><dt>For one</dt><dd>${usd(m.costSolo)}</dd></div><div><dt>For two</dt><dd>${usd(m.costCouple)}</dd></div></dl>
        <p>Over the year ${party()}: ${usd(lo)} in ${M[costs.indexOf(lo)]}, the cheapest month, to ${usd(hi)} in ${M[costs.indexOf(hi)]}.</p>
        <p>${m.swim ? `Warm enough to swim in ${M[i]}.` : c.months.some(q => q.swim) ? `Not a swimming month. Swim in ${c.months.map((q, k) => q.swim ? S[k] : 0).filter(Boolean).join(', ')}.` : 'No swimming season here.'}</p></div>
    </div>
    ${next}
    <section class="sec"><h3>The year in numbers</h3>
      <table class="alm"><thead><tr>${S.map((s, k) => `<th scope="col" class="${k === i ? 'on' : ''}"><abbr title="${M[k]}" style="text-decoration:none">${innerWidth < 760 ? s[0] : s}</abbr></th>`).join('')}</tr></thead><tbody>
      ${line('Daytime high, °F', q => q.highF)}${line('Days with rain', q => q.rainDays)}${line(`Monthly cost ${party()}, ${innerWidth < 760 ? 'thousands of US dollars' : 'US dollars'}`, q => innerWidth < 760 ? (cost(q) / 1000).toFixed(1) : usd(cost(q)))}</tbody></table></section>
    ${c.events.length ? `<section class="sec"><h3>Worth timing a stay for</h3><ul class="ev">${c.events.map(e => `<li><b>${e.name}</b>, ${e.months.map(k => M[k - 1]).join(', ')}.${e.blurb ? ` ${cap(e.blurb)}.` : ''}</li>`).join('')}</ul></section>` : ''}
    ${c.schengen ? `<p class="sch"><b>◆ In the Schengen area.</b> That is a group of European countries that share one border. Many visitors can stay 90 days in any 180 across all of them together, so check your own limit.</p>` : ''}
  </div>`
  dlg.querySelectorAll('.strip.lg [data-m]').forEach(b => b.onclick = () => setMonth(+b.dataset.m))
  $('#x').onclick = close
  $('#sp').onclick = () => setMonth((st.m + 11) % 12); $('#sn').onclick = () => setMonth((st.m + 1) % 12)
  if ($('#sany')) $('#sany').onclick = () => { st.step = 12; st.touched = true; update(); renderSheet() }
  fitNotes(dlg)
  if (focus) { dlg.scrollTop = 0; $('#sname').focus({ preventScroll: true }) } else { dlg.scrollTop = y; if (keep) dlg.querySelector(keep)?.focus({ preventScroll: true }) }
}
let opener = null
function open(c, push = true) {
  stopIntro(); const was = st.city; if (!was) opener = document.activeElement?.dataset?.open || null
  clearTimeout(ut); st.city = c
  if (push) history[was ? 'replaceState' : 'pushState']({ sheet: 1 }, '', url())
  if (!dlg.open) dlg.showModal(); document.documentElement.style.overflow = 'hidden'; renderSheet(true)
}
function hide() {
  st.city = null; if (dlg.open) dlg.close(); document.documentElement.style.overflow = ''
  const o = opener && document.querySelector(`main [data-open="${opener}"]`); (o || $('#q')).focus({ preventScroll: true }); if (!o) shut()
}
function close() { if (history.state?.sheet) history.back(); else { hide(); saveUrl() } }
dlg.addEventListener('cancel', e => { e.preventDefault(); close() })
dlg.addEventListener('click', e => { if (e.target === dlg) close() })
addEventListener('popstate', () => { const c = byKey[new URLSearchParams(location.search).get('city')]; if (c) open(c, false); else { hide(); saveUrl() } })
document.addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) open(byKey[b.dataset.open]) })

/* ---- find a city ---- */
const q = $('#q'), hits = $('#hits'), plain = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/gi, 'l').toLowerCase()
let sel = -1, found = []
function shut() { hits.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); sel = -1 }
function search() {
  const t = plain(q.value.trim()); if (!t) return shut()
  const rank = c => { const n = plain(c.name); return n.startsWith(t) ? 0 : n.split(/[\s(/]+/).some(w => w.startsWith(t)) ? 1 : n.includes(t) ? 2 : plain(c.country).startsWith(t) ? 3 : 9 }
  found = C.map(c => [rank(c), c]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).map(x => x[1]).slice(0, 12); sel = found.length ? 0 : -1
  hits.innerHTML = found.length ? found.map((c, k) => `<div class="hit" role="option" id="hit${k}" data-k="${k}" aria-selected="${k === sel}"><span><b>${c.name}</b><small>${c.country}</small></span>${strip(c, st.m)}</div>`).join('') : `<p class="none" role="option" aria-disabled="true"></p>`
  if (!found.length) hits.firstElementChild.textContent = `Nothing matches “${q.value.trim()}”. Monsoon covers ${C.length} cities.`
  hits.hidden = false; q.setAttribute('aria-expanded', 'true'); mark()
}
function mark() { [...hits.children].forEach((h, k) => h.classList.contains('hit') && h.setAttribute('aria-selected', k === sel)); if (sel >= 0) { q.setAttribute('aria-activedescendant', 'hit' + sel); hits.children[sel].scrollIntoView({ block: 'nearest' }) } else q.removeAttribute('aria-activedescendant') }
function pick(c) { if (!c) return; q.value = ''; shut(); open(c); opener = null }
q.addEventListener('input', () => { stopIntro(); search() }); q.addEventListener('focus', () => { if (q.value) search() })
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { if (hits.hidden || !found.length) return; e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % found.length; mark() }
  else if (e.key === 'Enter') { e.preventDefault(); if (!hits.hidden) pick(found[sel]) } else if (e.key === 'Escape') shut()
})
q.addEventListener('blur', () => setTimeout(shut, 120))
hits.addEventListener('pointerdown', e => e.preventDefault())
hits.addEventListener('click', e => { const h = e.target.closest('.hit'); if (h) pick(found[+h.dataset.k]) })

/* ---- wire up ---- */
readUrl(); heroM = st.m
$('.mark').innerHTML = ['ok','ok','good','good','good','great','great','good','good','good','ok','ok'].map(b => `<i class="${b}"></i>`).join('')
$('.mos').innerHTML = M.map((m, i) => `<button type="button" aria-label="${m}"><span class="f">${S[i]}</span><span class="s">${S[i][0]}</span></button>`).join('')
document.querySelectorAll('.mos button').forEach((b, i) => b.onclick = () => { stopIntro(); setMonth(i); toList() })
$('#prev').onclick = () => { stopIntro(); setMonth((st.m + 11) % 12) }; $('#next').onclick = () => { stopIntro(); setMonth((st.m + 1) % 12) }
$('#max').max = STEPS.length - 1
$('#max').oninput = e => { st.step = +e.target.value; st.touched = true; st.shown = 12; update() }
document.querySelectorAll('.party button').forEach(b => b.onclick = () => { st.party = +b.dataset.p; if (!st.touched) st.step = st.party === 2 ? 8 : 6; st.shown = 12; paintHero(); update() })
$('#where').innerHTML = '<option value="">Anywhere</option>' + PLACES.map(([g, o]) => `<optgroup label="${g}">${Object.entries(o).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</optgroup>`).join('')
$('#where').onchange = e => { st.where = e.target.value; st.shown = 12; update() }
$('#swim').onclick = () => { st.swim = !st.swim; st.shown = 12; update() }
$('#pair').onclick = () => { stopIntro(); st.pair = (st.pair + 1) % PAIRS.length; buildHero() }
buildHero(); render(); if (st.city) open(st.city, false); else intro()
})()
