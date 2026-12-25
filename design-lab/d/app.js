;(() => {
const C = window.CITIES
const byKey = new Map(C.map((c) => [c.key, c]))
const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const S = M.map((m) => m.slice(0, 3))
const DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const NOLIMIT = 6000
const PLACES = {
  europe: ['Europe', ['E Europe', 'S Europe', 'W Europe', 'N Europe']],
  asia: ['Asia', ['SE Asia', 'E Asia', 'W Asia', 'Central Asia']],
  americas: ['The Americas', ['LATAM', 'S America', 'N America']],
  africa: ['Africa', ['Africa']],
  oceania: ['Australia and New Zealand', ['Oceania']],
}
const WORD = { great: 'Great', good: 'Good', ok: 'OK', bad: 'Avoid' }
const $ = (s, r = document) => r.querySelector(s)
const $$ = (s, r = document) => [...r.querySelectorAll(s)]
const esc = (s) => String(s).replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x])
const usd = (n) => '$' + Math.round(n).toLocaleString('en-US')
const avg = (a) => a.reduce((x, y) => x + y, 0) / a.length
const mod = (n) => ((n % 12) + 12) % 12
const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/* ── State, kept in the address so a year can be shared or reloaded ── */
const DEFAULTS = { budget: 2000, two: false, start: mod(new Date().getMonth() + 1), stay: 3, place: '', swim: false, safe: false, picks: {} }
const st = { ...DEFAULTS, picks: {} }
let oneMonth = new Date().getMonth()

function readHash() {
  const q = new URLSearchParams(location.hash.slice(1))
  const n = (k, lo, hi, d) => { const v = q.has(k) ? Number(q.get(k)) : NaN; return Number.isInteger(v) && v >= lo && v <= hi ? v : d }
  st.budget = n('max', 1200, NOLIMIT, DEFAULTS.budget)
  st.two = q.get('for') === '2'
  st.start = n('from', 1, 12, DEFAULTS.start + 1) - 1
  st.stay = n('stay', 1, 3, 3)
  st.place = PLACES[q.get('in')] ? q.get('in') : ''
  st.swim = q.get('swim') === '1'
  st.safe = q.get('safe') === '1'
  st.picks = {}
  for (const p of (q.get('picks') || '').split(',')) {
    const [m, k] = p.split(':')
    if (byKey.has(k) && +m >= 1 && +m <= 12) st.picks[+m - 1] = k
  }
  remapPicks()
}
function writeHash() {
  const q = new URLSearchParams({ max: st.budget, for: st.two ? 2 : 1, from: st.start + 1, stay: st.stay })
  if (st.place) q.set('in', st.place)
  if (st.swim) q.set('swim', 1)
  if (st.safe) q.set('safe', 1)
  const p = Object.entries(st.picks).map(([m, k]) => `${+m + 1}:${k}`)
  if (p.length) q.set('picks', p.join(','))
  history.replaceState(history.state, '', '#' + q.toString().replace(/%3A/g, ':').replace(/%2C/g, ','))
}

/* ── Reading the data ── */
const cost = (m) => (st.two ? m.costCouple : m.costSolo)
const slots = () => Array.from({ length: 12 / st.stay }, (_, i) => Array.from({ length: st.stay }, (_, j) => mod(st.start + i * st.stay + j)))
const slotOf = (month) => slots().find((s) => s.includes(month))
const range = (ms, long) => { const N = long ? M : S; return ms.length === 1 ? M[ms[0]] : `${N[ms[0]]} to ${N[ms[ms.length - 1]]}` }
const fit = (c, ms) => avg(ms.map((i) => c.months[i].score))
const money = (c, ms) => avg(ms.map((i) => cost(c.months[i])))
const nice = (b) => b === 'great' || b === 'good'
const goodMonths = (c) => c.months.filter((m) => nice(m.band)).length
function bandOf(c, ms) {
  if (ms.length === 1) return c.months[ms[0]].band
  const s = fit(c, ms)
  return s >= 85 ? 'great' : s >= 75 ? 'good' : s >= 65 ? 'ok' : 'bad'
}
const safeEnough = (c) => c.safety.label === 'Safe' || c.safety.label === 'Very safe'
const inBudget = (c, ms, cap = st.budget) => cap >= NOLIMIT || ms.every((i) => cost(c.months[i]) <= cap)
const inPlace = (c, p = st.place) => !p || PLACES[p][1].includes(c.region)
const canSwim = (c, ms) => ms.every((i) => c.months[i].swim)
function fits(c, ms, o = st) {
  return inBudget(c, ms, o.budget) && inPlace(c, o.place) && (!o.swim || canSwim(c, ms)) && (!o.safe || safeEnough(c))
}
function misses(c, ms) {
  const out = []
  if (!inBudget(c, ms)) out.push(`over your ${usd(st.budget)} limit`)
  if (!inPlace(c)) out.push(`not in ${PLACES[st.place][0].replace('The', 'the')}`)
  if (st.swim && !canSwim(c, ms)) out.push('not swimmable the whole stay')
  if (st.safe && !safeEnough(c)) out.push(`rated “${c.safety.label}” for safety`)
  return out
}

const heat = (f) => (f < 45 ? 'cold' : f < 58 ? 'cool' : f < 70 ? 'mild' : f < 85 ? 'warm' : f < 93 ? 'hot' : 'very hot')
const wet = (r) => (r <= 3 ? 'dry' : r <= 8 ? 'mostly dry' : r <= 13 ? 'showery' : 'rainy')
const cap = (s) => s[0].toUpperCase() + s.slice(1)
const temp = (f) => `${f}°F (${Math.round(((f - 32) * 5) / 9)}°C)`
const badAir = (m) => m.air === 'Unhealthy' || m.air === 'Very Unhealthy'
const hazard = (m) => { const h = m.hazard.replace(/(\d+)F/g, '$1°F'); return h && h[0].toLowerCase() + h.slice(1) }

// One plain sentence on what a stay is like, then the thing most worth knowing.
function finding(c, ms) {
  const mo = ms.map((i) => c.months[i])
  let s = `${cap(heat(avg(mo.map((m) => m.highF))))} and ${wet(avg(mo.map((m) => m.rainDays)))}`
  if (canSwim(c, ms)) s += ', good for swimming'
  s += '.'
  const one = ms.length === 1
  const hz = ms.find((i) => c.months[i].hazard)
  const ar = ms.find((i) => badAir(c.months[i]))
  const ev = c.events.filter((e) => e.months.some((x) => ms.includes(x - 1))).sort((a, b) => b.tier - a.tier)[0]
  if (hz != null) s += ` ${cap(hazard(c.months[hz]))}${one ? '' : ' in ' + M[hz]}.`
  else if (ar != null) s += ` Unhealthy air${one ? '' : ' in ' + M[ar]}.`
  else if (ev) s += ` ${ev.name}${one ? '' : ' in ' + M[ms.find((i) => ev.months.includes(i + 1))]}.`
  return s
}
// Why a weak month is weak, from its own figures.
function weakness(c, i) {
  const m = c.months[i]
  if (m.hazard) return hazard(m)
  if (badAir(m)) return 'unhealthy air'
  if (m.highF >= 93) return `highs of ${m.highF}°F`
  if (m.rainDays >= 12) return `rain on ${m.rainDays} days`
  if (m.highF < 50) return `cold, highs of ${m.highF}°F`
  if (m.season === 'Off') return 'out of season'
  if (m.rainDays >= 9) return `rain on ${m.rainDays} days`
  if (m.highF >= 88) return `hot, highs of ${m.highF}°F`
  if (m.rainDays >= 6) return `rain on ${m.rainDays} days`
  if (m.season === 'Shoulder') return 'between seasons'
  return `score falls to ${m.score}`
}
function turns(c, ms) {
  const last = ms[ms.length - 1]
  for (let k = 1; k <= 12 - ms.length; k++) if (!nice(c.months[mod(last + k)].band)) return mod(last + k)
  return null
}

/* ── Building the year ── */
const km = (a, b) => {
  const r = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}
const yearAvg = new Map(C.map((c) => [c.key, avg(c.months.map((m) => m.score))]))
// Most days inside the Schengen area in any six months running, over a repeating year.
function schengenDays(cities, ss) {
  const d = Array(12).fill(0)
  ss.forEach((ms, i) => { if (cities[i]?.schengen) ms.forEach((m) => (d[m] = DAYS[m])) })
  let worst = 0
  for (let a = 0; a < 12; a++) { let t = 0; for (let k = 0; k < 6; k++) t += d[mod(a + k)]; worst = Math.max(worst, t) }
  return worst
}
function options(ms, o = st) {
  const ok = C.filter((c) => fits(c, ms, o))
  const good = ok.filter((c) => ms.every((i) => nice(c.months[i].band)))
  return good.length ? good : ok.filter((c) => fit(c, ms) >= 65)
}
function buildYear() {
  const ss = slots()
  const locked = ss.map((ms) => byKey.get(st.picks[ms[0]]) || null)
  const used = new Set(locked.filter(Boolean).map((c) => c.key))
  let beam = [{ path: [], v: 0 }]
  ss.forEach((ms, i) => {
    let cand = [locked[i]]
    if (!locked[i]) {
      cand = options(ms)
        // a city at its own best counts for more than one that is the same all year
        .map((c) => [fit(c, ms) + 0.45 * (fit(c, ms) - yearAvg.get(c.key)), c])
        .sort((a, b) => b[0] - a[0]).slice(0, 26).map((x) => x[1])
      if (st.stay < 3) cand = cand.slice(0, 18)
      cand.push(null)
    }
    const next = []
    for (const b of beam) for (const c of cand) {
      let v = b.v
      const path = [...b.path, c]
      if (!c) v -= 200
      else {
        const f = fit(c, ms)
        v += f + 0.45 * (f - yearAvg.get(c.key))
        const prev = b.path[i - 1]
        if (prev) v -= km(prev, c) * 0.0008
        if (!locked[i]) {
          // going back somewhere beats having nowhere to go
          if (used.has(c.key) || b.path.some((x) => x && x.key === c.key)) v -= 90
          else if (b.path.some((x) => x && x.country === c.country)) v -= 6
          if (c.schengen && schengenDays([...path, ...locked.slice(i + 1)], ss) > 93) continue
        }
      }
      next.push({ path, v })
    }
    beam = next.sort((a, b) => b.v - a.v).slice(0, 160)
  })
  return ss.map((ms, i) => ({ ms, city: beam[0].path[i], picked: !!locked[i] }))
}
function remapPicks() {
  const out = {}
  for (const m of Object.keys(st.picks).map(Number).sort((a, b) => mod(a - st.start) - mod(b - st.start))) {
    const s = slotOf(m)[0]
    if (!(s in out)) out[s] = st.picks[m]
  }
  st.picks = out
}
let year = []

/* ── Pieces ── */
const chip = (score, band) => `<span class="score ${band}"><b class="num">${Math.round(score)}</b><span>${WORD[band]}</span></span>`
function strip(c, ms, from = 0) {
  const w = c.months.map((m, i) => (nice(m.band) ? null : S[i])).filter(Boolean)
  return `<span class="strip" aria-hidden="true">${Array.from({ length: 12 }, (_, k) => mod(from + k)).map((i) => `<i class="${c.months[i].band}${ms.includes(i) ? ' on' : ''}"></i>`).join('')}</span><span class="sr-only">${w.length ? 'Weaker months: ' + w.join(', ') : 'Good all year'}.</span>`
}
const schTag = (c) => (c.schengen ? '<span class="sch">◆ Schengen</span>' : '')
const per = () => (st.two ? 'a month for two' : 'a month')

function card(c, ms, { choose = false, note = '', h = 3 } = {}) {
  const id = `card-${choose ? 'p' : 'h'}-${c.key}`
  return `<article class="card">
    <div class="c-top"><div><h${h}><button type="button" class="cover" id="${id}" data-act="city" data-key="${c.key}" data-month="${ms[0]}">${esc(c.name)}</button></h${h}><p class="country">${esc(c.country)} ${schTag(c)}</p></div>${chip(fit(c, ms), bandOf(c, ms))}</div>
    ${strip(c, ms)}
    <p class="why">${esc(finding(c, ms))}</p>
    <div class="c-foot"><span><b class="num">${usd(money(c, ms))}</b> ${per()}</span>${choose ? `<button type="button" class="btn small" data-act="pick" data-key="${c.key}" data-month="${ms[0]}" aria-label="Choose ${esc(c.name)}">Choose</button>` : ''}</div>
    ${note ? `<p class="miss">${esc(cap(note))}</p>` : ''}
  </article>`
}

function limitsHTML(p, full) {
  const opt = (v, l, on) => `<option value="${v}"${on ? ' selected' : ''}>${l}</option>`
  return `<div class="lim-main">
    <div class="lim budget"><div class="b-line"><label for="${p}-budget">Spend up to</label><output for="${p}-budget" data-out="budget"></output></div>
      <input type="range" id="${p}-budget" data-lim="budget" min="1200" max="${NOLIMIT}" step="100" value="${st.budget}"></div>
    <fieldset class="seg"><legend class="sr-only">Travelling as</legend>
      <label><input type="radio" name="${p}-two" data-lim="two" value="1"${st.two ? '' : ' checked'}><span>One person</span></label>
      <label><input type="radio" name="${p}-two" data-lim="two" value="2"${st.two ? ' checked' : ''}><span>Two</span></label></fieldset>
  </div>
  <button type="button" class="more" data-act="more" aria-expanded="false" aria-controls="${p}-more"></button>
  <div class="lim-more" id="${p}-more">
    ${full ? `<label class="lim sel"><span>Start in</span><select data-lim="start">${M.map((m, i) => opt(i, m, i === st.start)).join('')}</select></label>
    <label class="lim sel"><span>Move every</span><select data-lim="stay">${opt(1, 'month', st.stay === 1)}${opt(2, '2 months', st.stay === 2)}${opt(3, '3 months', st.stay === 3)}</select></label>` : ''}
    <label class="lim sel"><span>Where</span><select data-lim="place">${opt('', 'Anywhere', !st.place)}${Object.entries(PLACES).map(([k, v]) => opt(k, v[0], st.place === k)).join('')}</select></label>
    <label class="tick"><input type="checkbox" data-lim="swim"${st.swim ? ' checked' : ''}><span>I can swim there</span></label>
    <label class="tick"><input type="checkbox" data-lim="safe"${st.safe ? ' checked' : ''}><span>Safer cities</span></label>
  </div>`
}
function syncLimits() {
  const text = st.budget >= NOLIMIT ? 'any amount' : `${usd(st.budget)} a month`
  $$('[data-out=budget]').forEach((o) => (o.textContent = text))
  $$('[data-lim]').forEach((el) => {
    const k = el.dataset.lim
    if (el.type === 'checkbox') el.checked = st[k]
    else if (k === 'two') el.checked = (el.value === '2') === st.two
    else el.value = st[k]
    if (k === 'budget') { el.style.setProperty('--at', ((st.budget - 1200) / (NOLIMIT - 1200)) * 100 + '%'); el.setAttribute('aria-valuetext', text) }
  })
  const home = [`from ${S[st.start]}`, st.stay === 1 ? 'moving monthly' : `${st.stay}-month stays`, st.place ? PLACES[st.place][0] : 'anywhere', st.swim && 'swimming', st.safe && 'safer cities'].filter(Boolean).join(', ')
  $$('.more').forEach((b) => {
    const panel = !!b.closest('dialog')
    const t = panel ? [st.place ? PLACES[st.place][0] : 'anywhere', st.swim && 'swimming', st.safe && 'safer cities'].filter(Boolean).join(', ') : home
    b.innerHTML = `<span>${esc(cap(t))}</span><u>${b.getAttribute('aria-expanded') === 'true' ? 'Done' : 'Change'}</u>`
  })
}

/* ── The year ── */
function gapHTML(ms, stop) {
  if (stop && options(ms).length) {
    return `<p class="gap-t">Out of Schengen days here</p><p class="why">Everywhere that fits is in Europe’s Schengen area, where most visitors can stay only 90 days in any 180.</p>
      <div class="acts">${st.place ? '<button type="button" class="btn small" data-act="loosen" data-k="place" data-v="">Look anywhere</button>' : ''}<button type="button" class="btn small quiet" id="swap-${ms[0]}" data-act="swap" data-month="${ms[0]}">Choose a city anyway</button></div>`
  }
  const cheapest = C.filter((c) => fits(c, ms, { ...st, budget: NOLIMIT }) && ms.every((i) => nice(c.months[i].band)))
    .map((c) => [Math.max(...ms.map((i) => cost(c.months[i]))), c]).sort((a, b) => a[0] - b[0])[0]
  const acts = []
  let line = ''
  if (cheapest && st.budget < NOLIMIT) {
    const to = Math.min(NOLIMIT, Math.ceil(cheapest[0] / 100) * 100)
    line = `The cheapest good option is ${cheapest[1].name}, at up to ${usd(cheapest[0])} a month.`
    acts.push(to >= NOLIMIT ? ['budget', NOLIMIT, 'Remove the spending limit'] : ['budget', to, `Raise the limit to ${usd(to)}`])
  }
  for (const [k, v, l] of [['swim', false, 'Allow stops without swimming'], ['place', '', 'Look anywhere'], ['safe', false, 'Include all safety ratings']])
    if (st[k] && options(ms, { ...st, [k]: v }).some((c) => ms.every((i) => nice(c.months[i].band)))) acts.push([k, v, l])
  if (!acts.length) acts.push(['all', '', 'Clear all limits'])
  return `<p class="gap-t">Nowhere good fits your limits</p><p class="why">${esc(line || 'Loosen one of them to fill this stay.')}</p>
    <div class="acts">${acts.map(([k, v, l], i) => `<button type="button" class="btn small${i ? ' quiet' : ''}" data-act="loosen" data-k="${k}" data-v="${v}">${esc(l)}</button>`).join('')}</div>`
}
function stopHTML({ ms, city: c, picked }, i) {
  const id = `stop-${ms[0]}`
  const at = i * st.stay
  if (!c) return `<li class="stop gap"><div class="who"><p class="when">${range(ms, 1)}</p>${gapHTML(ms, true)}</div></li>`
  const t = turns(c, ms)
  const col = t == null ? 0 : mod(t - st.start)
  const note = t == null ? 'No weak months: you could stay on' : `${M[t]}: ${weakness(c, t)}`
  const miss = picked ? misses(c, ms) : []
  const m = money(c, ms)
  return `<li class="stop" style="--at:${at};--len:${st.stay}">
    <div class="who"><p class="when">${range(ms, 1)}${picked ? '<em>your pick</em>' : ''}</p>
      <h3><button type="button" class="name" id="${id}" data-act="city" data-key="${c.key}" data-month="${ms[0]}">${esc(c.name)}</button></h3>
      <p class="country">${esc(c.country)} ${schTag(c)}</p></div>
    <div class="track">${strip(c, ms, st.start)}
      <p class="turn${t == null ? ' none' : ''}${col > 7 && col !== at + st.stay ? ' right' : ''}${col === at + st.stay ? ' next' : ''}" style="--col:${col}"><span class="only-phone">${t == null ? '' : 'Turns in '}</span>${esc(note)}</p></div>
    <p class="why">${esc(finding(c, ms))}${miss.length ? ` <span class="miss">${esc(cap(miss.join(', ')))}.</span>` : ''}</p>
    ${chip(fit(c, ms), bandOf(c, ms))}
    <p class="cost"><b class="num">${usd(m)}</b><span> ${per()}</span></p>
    <button type="button" class="btn small swap" id="swap-${ms[0]}" data-act="swap" data-month="${ms[0]}" aria-label="Swap ${esc(c.name)} for another city, ${range(ms, 1)}">Swap</button>
  </li>`
}
function renderYear() {
  year = buildYear()
  const inUse = year.filter((s) => s.city)
  const all = inUse.flatMap((s) => s.ms.map((i) => s.city.months[i]))
  const good = all.filter((m) => nice(m.band)).length
  const mean = all.length ? avg(all.map(cost)) : 0
  const worst = inUse.map((s) => s.city).sort((a, b) => goodMonths(a) - goodMonths(b))[0]
  const gw = worst && goodMonths(worst)
  const sd = schengenDays(year.map((s) => s.city), year.map((s) => s.ms))
  let sch = ''
  if (sd) {
    const rule = 'The Schengen area is most of mainland Europe, counted as one place at the border. Visitors who don’t hold a passport from there can usually stay 90 days in any 180.'
    const now = sd > 93 ? ` <strong>This year has ${sd} days in one six-month stretch.</strong> Swap a Schengen stop to fix that.` : sd > 90 ? ` This year reaches ${sd}, so leave ${sd - 90 === 1 ? 'a day' : sd - 90 + ' days'} early.` : ` This year reaches ${sd} at most.`
    sch = `<p class="schnote${sd > 93 ? ' over' : ''}"><span class="sch">◆ Schengen</span> ${rule}${now}</p>`
  }
  $('#year').innerHTML = `
    <div class="y-head"><h2 aria-live="polite">${good} good ${good === 1 ? 'month' : 'months'} out of 12${all.length ? `, for about <span class="num">${usd(mean)}</span> ${per()}` : ''}</h2>
    ${worst && gw < good ? `<p>Stay in ${esc(worst.name)} all year and only ${gw} would be good.</p>` : ''}</div>
    <p class="key"><span><i class="great"></i>great</span><span><i class="good"></i>good</span><span><i class="ok"></i>OK</span><span><i class="bad"></i>avoid</span><span class="key-t">Each strip is a city’s year. The tall part is your stay.</span></p>
    <div><div class="months" aria-hidden="true">${Array.from({ length: 12 }, (_, k) => { const n = S[mod(st.start + k)]; return `<span>${n[0]}<s>${n.slice(1)}</s></span>` }).join('')}</div>
    <ol class="stops">${year.map(stopHTML).join('')}</ol></div>
    ${sch}
    ${Object.keys(st.picks).length ? '<button type="button" class="link" id="clear" data-act="clear">Clear my picks and rebuild the year</button>' : ''}`
}

/* ── One month at a time ── */
function renderMonth() {
  const ms = [oneMonth]
  const list = C.filter((c) => fits(c, ms) && nice(c.months[oneMonth].band)).sort((a, b) => fit(b, ms) - fit(a, ms))
  $('#month').innerHTML = `<h2 id="month-h">Only planning one month?</h2>
    <p class="sub">Choose it and see where is good then, within the same limits.</p>
    <div class="mpick" role="group" aria-label="Month">${S.map((m, i) => `<button type="button" id="m-${i}" data-act="month" data-month="${i}" aria-label="${M[i]}" aria-pressed="${i === oneMonth}">${m}</button>`).join('')}</div>
    ${list.length ? `<div class="cards">${list.slice(0, 3).map((c) => card(c, ms)).join('')}</div>` : `<div class="empty">${gapHTML(ms)}</div>`}
    <button type="button" class="btn" id="seeall" data-act="all" data-month="${oneMonth}">${list.length > 3 ? `See all ${list.length} good cities in ${M[oneMonth]}` : `See every city in ${M[oneMonth]}`}</button>`
}

function render() {
  const f = document.activeElement?.id
  renderYear(); renderMonth(); syncLimits(); writeHash()
  if (f && document.activeElement?.id !== f) document.getElementById(f)?.focus({ preventScroll: true })
}

/* ── Panel: choosing a stop, one city, search ── */
const panel = $('#panel')
let stack = []
let opener = null
const top = () => stack[stack.length - 1]
function open(view) {
  if (!stack.length) opener = document.activeElement?.id
  else { top().scroll = $('.p-body', panel)?.scrollTop; top().focus = document.activeElement?.id }
  stack.push(view)
  history.pushState({ depth: stack.length }, '')
  drawPanel(true)
}
const back = (n = 1) => history.go(-n)
addEventListener('popstate', (e) => {
  const d = Math.min(e.state?.depth || 0, stack.length)
  if (d === stack.length) return
  stack.length = d
  writeHash()
  if (d) return drawPanel(false)
  if (panel.open) panel.close()
  document.documentElement.classList.remove('locked')
  document.getElementById(opener)?.focus({ preventScroll: true })
})
panel.addEventListener('cancel', (e) => { e.preventDefault(); back() })
panel.addEventListener('click', (e) => { if (e.target === panel) back(stack.length) })

function pHead(title, sub = '') {
  return `<div class="p-head">${stack.length > 1 ? '<button type="button" class="ico" data-act="back" aria-label="Back"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4l-6 6 6 6"/></svg></button>' : ''}<div class="p-title"><h2 id="panel-h" tabindex="-1">${title}</h2>${sub}</div><button type="button" class="ico" data-act="close" aria-label="Close"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15"/></svg></button></div>`
}
const searchBox = (label) => `<div class="search"><label class="sr-only" for="q">${label}</label><input type="search" id="q" placeholder="Find a city by name" autocomplete="off" value="${esc(top().q || '')}"></div>`

function drawPanel(fresh) {
  const v = top()
  panel.innerHTML = v.type === 'city' ? cityView(v) : v.type === 'find' ? findView() : chooseView(v)
  if (!panel.open) { panel.showModal(); document.documentElement.classList.add('locked') }
  if (v.type === 'choose') { syncLimits(); drawList() }
  if (v.type === 'find') drawFind()
  if (fresh) {
    if (v.type === 'find') $('#q').focus()
    else $('#panel-h').focus()
    $('.p-body', panel).scrollTop = 0
  } else {
    $('.p-body', panel).scrollTop = v.scroll || 0
    ;(document.getElementById(v.focus) || $('#panel-h')).focus({ preventScroll: true })
  }
}

function chooseView(v) {
  const now = v.stop && year.find((s) => s.ms[0] === v.ms[0])
  const sub = now?.city ? `<p>Now: ${esc(now.city.name)}${now.picked ? ', your pick. <button type="button" class="link in" data-act="unpick" data-month="' + v.ms[0] + '">Undo my pick</button>' : ''}</p>` : '<p>Best for that month first</p>'
  return `${pHead(v.stop ? `Where to be ${v.ms.length > 1 ? range(v.ms, 1) : 'in ' + M[v.ms[0]]}` : `Where is good in ${M[v.ms[0]]}`, sub)}
    <div class="p-body">${searchBox('Find a city by name')}<div class="limits in-panel">${limitsHTML('p', false)}</div><div id="list"></div></div>`
}
function drawList() {
  const v = top(); const ms = v.ms
  const q = plain((v.q || '').trim())
  const hit = (c) => !q || plain(c.name + ' ' + c.country).includes(q)
  const sorted = C.filter(hit).sort((a, b) => fit(b, ms) - fit(a, ms))
  const cur = v.stop && year.find((s) => s.ms[0] === ms[0])?.city
  const inn = sorted.filter((c) => fits(c, ms) && c !== cur)
  const out = q ? sorted.filter((c) => !fits(c, ms) && c !== cur) : []
  const n = v.n || 20
  const good = inn.filter((c) => nice(bandOf(c, ms))).length
  let h = `<p class="count" role="status">${q ? `${inn.length + out.length} ${inn.length + out.length === 1 ? 'match' : 'matches'} for “${esc(v.q.trim())}”` : inn.length ? `${inn.length} ${inn.length === 1 ? 'city fits' : 'cities fit'} your limits, ${good} of them good or great then. Best score first.` : ''}</p>`
  if (inn.length) h += `<div class="cards one">${inn.slice(0, n).map((c) => card(c, ms, { choose: true })).join('')}</div>`
  if (inn.length > n) h += `<button type="button" class="btn quiet wide" data-act="moreList">Show ${Math.min(20, inn.length - n)} more</button>`
  if (!inn.length && !q) h += `<div class="empty">${gapHTML(ms)}</div>`
  if (out.length) h += `<h3 class="outh">Outside your limits</h3><div class="cards one">${out.map((c) => card(c, ms, { choose: true, note: misses(c, ms).join(', ') })).join('')}</div>`
  if (q && !inn.length && !out.length) h += cur && hit(cur) ? `<p class="empty">${esc(cur.name)} is already your stop for these months.</p>` : `<p class="empty">No city here matches that name. Monsoon covers 121 cities; try a country instead.</p>`
  $('#list').innerHTML = h
}

const findView = () => `${pHead('Find a city')}<div class="p-body">${searchBox('Find a city or country')}<div id="list"></div></div>`
function drawFind() {
  const q = plain((top().q || '').trim())
  const list = C.filter((c) => !q || plain(c.name + ' ' + c.country).includes(q)).sort((a, b) => (q ? plain(b.name).startsWith(q) - plain(a.name).startsWith(q) : 0) || a.name.localeCompare(b.name))
  $('#list').innerHTML = `<p class="count" role="status">${q ? `${list.length} ${list.length === 1 ? 'match' : 'matches'}` : `All ${list.length} cities. Each strip runs January to December.`}</p>
    ${list.length ? `<ul class="rows">${list.map((c) => `<li><button type="button" id="f-${c.key}" data-act="city" data-key="${c.key}" data-month="${best(c)}"><span class="r-n"><b>${esc(c.name)}</b> <span>${esc(c.country)}</span></span>${strip(c, [])}</button></li>`).join('')}</ul>` : '<p class="empty">No city here matches that name. Try a country instead.</p>'}`
}
const best = (c) => c.months.reduce((b, m, i) => (m.score > c.months[b].score ? i : b), 0)

function reasons(c, i) {
  const m = c.months[i]
  const r = []
  const add = (k, t) => r.push([k, t])
  if (m.hazard) add('minus', cap(hazard(m)))
  add(m.highF >= 93 || m.highF < 50 ? 'minus' : m.highF >= 66 && m.highF < 88 ? 'plus' : 'mid', `${cap(heat(m.highF))}, with highs around ${temp(m.highF)}`)
  add(m.rainDays <= 6 ? 'plus' : m.rainDays >= 13 ? 'minus' : 'mid', m.rainDays ? `Rain on about ${m.rainDays} ${m.rainDays === 1 ? 'day' : 'days'}` : 'Almost no rain')
  add(m.air === 'Good' ? 'plus' : m.air === 'Moderate' ? 'mid' : 'minus', { Good: 'Clean air', Moderate: 'Moderate air quality', Mediocre: 'Mediocre air quality', Unhealthy: 'Unhealthy air', 'Very Unhealthy': 'Very unhealthy air' }[m.air])
  if (c.months.some((x) => x.swim)) add(m.swim ? 'plus' : 'mid', m.swim ? 'Good for swimming' : 'Not a swimming month')
  add(m.season === 'Off' ? 'minus' : m.season === 'Shoulder' ? 'mid' : 'plus', { Peak: 'The high season here', In: 'In season', Shoulder: 'Between seasons', Off: 'Out of season' }[m.season])
  add(safeEnough(c) ? 'plus' : c.safety.label === 'Use caution' ? 'minus' : 'mid', `Safety rating: ${c.safety.label.toLowerCase()}`)
  c.events.filter((e) => e.months.includes(i + 1)).forEach((e) => add('plus', `${e.name}: ${e.blurb}`))
  const o = { minus: 0, mid: 1, plus: 2 }
  return r.sort((a, b) => (nice(m.band) ? o[b[0]] - o[a[0]] : o[a[0]] - o[b[0]]))
}
const mark = { plus: ['+', 'Helps'], mid: ['·', 'Neutral'], minus: ['−', 'Hurts'] }
function cityView(v) {
  const c = byKey.get(v.key); const i = v.month; const m = c.months[i]
  const s = slotOf(i); const now = year.find((x) => x.ms[0] === s[0])
  const here = now.city === c
  const g = goodMonths(c)
  const costs = c.months.map(cost)
  const lo = Math.min(...costs); const hi = Math.max(...costs)
  const others = year.filter((x) => x.city === c)
  return `${pHead(esc(c.name), `<p>${esc(c.country)} ${schTag(c)}</p>`)}
  <div class="p-body city">
    <p class="vibe">${esc(c.vibe)}.</p>
    <h3 class="yr">${g === 12 ? 'Good all year' : g === 0 ? 'No good months' : `${g} good ${g === 1 ? 'month' : 'months'}, ${12 - g} to avoid or think twice about`}</h3>
    <div class="big" role="group" aria-label="Choose a month">${c.months.map((x, k) => `<button type="button" id="cm-${k}" class="${x.band}" data-act="cm" data-month="${k}" aria-pressed="${k === i}" aria-label="${M[k]}: ${WORD[x.band]}, ${x.score}"><i></i><span aria-hidden="true">${S[k][0]}<s>${S[k].slice(1)}</s></span></button>`).join('')}</div>
    <section class="detail" aria-live="polite">
      <div class="d-head"><button type="button" class="ico" id="cm-prev" data-act="cm" data-month="${mod(i - 1)}" aria-label="Previous month"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12.5 4l-6 6 6 6"/></svg></button><h3>Why ${M[i]} is ${{ great: 'great', good: 'good', ok: 'only OK', bad: 'one to avoid' }[m.band]}</h3>${chip(m.score, m.band)}<button type="button" class="ico" id="cm-next" data-act="cm" data-month="${mod(i + 1)}" aria-label="Next month"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M7.5 4l6 6-6 6"/></svg></button></div>
      <ul class="reasons">${reasons(c, i).map(([k, t]) => `<li class="${k}"><b aria-hidden="true">${mark[k][0]}</b><span><span class="sr-only">${mark[k][1]}: </span>${esc(t)}</span></li>`).join('')}</ul>
      <p class="d-cost"><span>Living there in ${M[i]}</span><span><b class="num">${usd(m.costSolo)}</b> for one</span><span><b class="num">${usd(m.costCouple)}</b> for two</span></p>
    </section>
    <h3>All twelve months</h3>
    <table><thead><tr><th scope="col">Month</th><th scope="col">Score</th><th scope="col">High</th><th scope="col">Rain</th><th scope="col">Cost for ${st.two ? 'two' : 'one'}</th></tr></thead>
    <tbody>${c.months.map((x, k) => `<tr${k === i ? ' class="sel"' : ''}><th scope="row">${S[k]}</th><td><i class="dotb ${x.band}"></i><span class="num">${x.score}</span> <span class="w">${WORD[x.band]}</span></td><td class="num">${x.highF}°F</td><td><span class="num">${x.rainDays}</span> ${x.rainDays === 1 ? 'day' : 'days'}</td><td class="num">${usd(cost(x))}</td></tr>`).join('')}</tbody></table>
    <p class="fine">${lo === hi ? '' : `Cheapest in ${M[costs.indexOf(lo)]} at ${usd(lo)}, dearest in ${M[costs.indexOf(hi)]} at ${usd(hi)}. `}Flights are not included.</p>
    ${c.schengen ? '<p class="schnote"><span class="sch">◆ Schengen</span> This city is in the Schengen area, most of mainland Europe counted as one place at the border. Visitors who don’t hold a passport from there can usually stay 90 days in any 180 across all of it.</p>' : ''}
  </div>
  <div class="p-foot">${here
    ? `<p><b>In your year</b><br>${range(s, 1)}</p><button type="button" class="btn quiet" data-act="swap" id="foot" data-month="${s[0]}">Swap it</button>`
    : `<p>${now.city ? `Replaces <b>${esc(now.city.name)}</b>` : 'Fills an empty stay'}${others.length ? `<br>Also in ${range(others[0].ms)}` : ''}</p><button type="button" class="btn" id="foot" data-act="pick" data-key="${c.key}" data-month="${s[0]}">Stay here ${range(s)}</button>`}</div>`
}

/* ── Events ── */
let tt
function toast(t) { $('#toast').textContent = t; $('#toast').classList.add('on'); clearTimeout(tt); tt = setTimeout(() => $('#toast').classList.remove('on'), 3200) }
function redrawBehind() { render(); if (top()?.type === 'choose') drawList() }

const acts = {
  find: () => open({ type: 'find' }),
  city: (d) => open({ type: 'city', key: d.key, month: +d.month }),
  swap: (d) => open({ type: 'choose', stop: true, ms: slotOf(+d.month) }),
  all: (d) => open({ type: 'choose', stop: false, ms: [+d.month] }),
  tomonth: () => { $('#month').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); $('#m-' + oneMonth).focus({ preventScroll: true }) },
  back: () => back(),
  close: () => back(stack.length),
  month: (d) => { oneMonth = +d.month; renderMonth(); $('#m-' + oneMonth).focus({ preventScroll: true }) },
  cm: (d, el) => {
    const y = $('.p-body', panel).scrollTop; const id = el.id
    top().month = +d.month; drawPanel(false); $('.p-body', panel).scrollTop = y
    document.getElementById(id)?.focus({ preventScroll: true })
  },
  pick: (d) => {
    const s = slotOf(+d.month)
    st.picks[s[0]] = d.key
    opener = 'stop-' + s[0]
    render(); back(stack.length)
    toast(`${byKey.get(d.key).name} is in your year, ${range(s, 1)}`)
    setTimeout(() => document.getElementById('stop-' + s[0])?.closest('.stop').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }), 120)
  },
  unpick: (d) => { delete st.picks[+d.month]; render(); drawPanel(true) },
  clear: () => { st.picks = {}; render(); $('#year').focus({ preventScroll: true }) },
  loosen: (d) => {
    if (d.k === 'all') Object.assign(st, { budget: NOLIMIT, place: '', swim: false, safe: false })
    else st[d.k] = d.k === 'budget' ? +d.v : d.k === 'place' ? '' : false
    redrawBehind()
    toast('Limits updated')
  },
  more: (d, el) => { const o = el.getAttribute('aria-expanded') !== 'true'; el.setAttribute('aria-expanded', o); syncLimits() },
  moreList: () => { top().n = (top().n || 20) + 20; const y = $('.p-body', panel).scrollTop; const k = $$('#list .cover').length; drawList(); $('.p-body', panel).scrollTop = y; $$('#list .cover')[k]?.focus({ preventScroll: true }) },
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]')
  if (el) acts[el.dataset.act](el.dataset, el)
})
let raf
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.id === 'q') { top().q = el.value; top().n = 20; return top().type === 'find' ? drawFind() : drawList() }
  const k = el.dataset.lim
  if (!k) return
  if (el.type === 'checkbox') st[k] = el.checked
  else if (k === 'two') st.two = el.value === '2'
  else if (k === 'place') st.place = el.value
  else st[k] = +el.value
  if (k === 'start' || k === 'stay') remapPicks()
  syncLimits()
  cancelAnimationFrame(raf); raf = requestAnimationFrame(redrawBehind)
})
$('.brand').addEventListener('click', (e) => { e.preventDefault(); Object.assign(st, DEFAULTS, { picks: {} }); render(); scrollTo(0, 0) })

history.replaceState({ depth: 0 }, '')
readHash()
$('#limits').innerHTML = limitsHTML('h', true)
render()
addEventListener('hashchange', () => { if (!stack.length) { readHash(); render() } })
})()
