// "Where this comes from": turns what the data actually carries into rows for
// the city sheet's source disclosures. Pure functions — no rationale, source or
// confidence is made up here. A hand-set input says "Editorial estimate" and
// shows only the note text stored with it; a metric with no provenance record
// says so plainly.
//
// Confidence chips (methodology page explains the rule):
//   high / medium / low — from the data where it carries one (cost components,
//                         per-city prov); otherwise by source type: official
//                         statistics with a stored URL = high, modelled
//                         estimates and secondary city figures = medium,
//                         unsourced estimates = low.
//   editorial           — a hand-set judgment.

import { formatMoney } from './currency.js';
import { waterC, waterBand, formatWater } from './water.js';

// Feedback goes to public GitHub issues, prefilled with city, month and metric.
export const FEEDBACK_REPO = 'https://github.com/malignantz/monsoon';

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const CHIP_LABEL = {
  high: 'High',
  medium: 'Medium',
  low: 'Low',
  editorial: 'Editorial estimate'
};

export function normConfidence(c) {
  const s = String(c ?? '').toLowerCase();
  if (s === 'high') return 'high';
  if (s === 'med' || s === 'medium') return 'medium';
  if (s === 'low') return 'low';
  return null;
}

// "2026-06" -> "Jun 2026", "2026-10-03" -> "3 Oct 2026". Anything else passes through.
export function fmtDate(d) {
  if (!d) return '';
  const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(String(d));
  if (!m) return String(d);
  const mon = MON[Number(m[2]) - 1];
  return m[3] ? `${Number(m[3])} ${mon} ${m[1]}` : `${mon} ${m[1]}`;
}

// "2015-01-01..2024-12-31" -> "2015–2024"; "2022-09-01..2026-08-31" -> "Sep 2022 – Aug 2026".
export function fmtWindow(w) {
  if (!w) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})\s*(?:\.\.|–|-|to)\s*(\d{4})-(\d{2})-(\d{2})$/.exec(String(w).trim());
  if (!m) return String(w);
  if (m[2] === '01' && m[3] === '01' && m[5] === '12' && m[6] === '31') {
    return m[1] === m[4] ? m[1] : `${m[1]}–${m[4]}`;
  }
  return `${MON[Number(m[2]) - 1]} ${m[1]} – ${MON[Number(m[5]) - 1]} ${m[4]}`;
}

// Per-city provenance for a metric family. Tolerates both shapes the pipeline
// may write: a bare source key ("era5-om") or an object
// {source | sources, asOf, confidence, note, station, distanceKm, reanalysis}.
const PROV_KEYS = {
  climate: ['climate', 'temp', 'weather'],
  pm25: ['pm25', 'air']
};

export function provFor(city, metric, sources) {
  const p = city?.prov;
  if (!p) return null;
  let raw = null;
  for (const k of PROV_KEYS[metric] ?? [metric]) {
    if (p[k] != null) {
      raw = p[k];
      break;
    }
  }
  if (raw == null) return null;
  const o = typeof raw === 'string' ? { source: raw } : Array.isArray(raw) ? { sources: raw } : raw;
  const keys = [o.source, ...(Array.isArray(o.sources) ? o.sources : [o.sources])].filter(
    (k) => typeof k === 'string' && k
  );
  const srcs = keys.map((k) => {
    const s = sources?.[k];
    return s ? { key: k, ...s } : { key: k, name: k };
  });
  const text = srcs.map((s) => `${s.name ?? ''} ${s.method ?? ''}`).join(' ').toLowerCase();
  // A named station is a measurement, whatever the source's general method says.
  const station = o.station && o.station !== 'reanalysis' ? o.station : null;
  const reanalysis = !station && (o.reanalysis === true || o.station === 'reanalysis' || /reanalysis/.test(text));
  const modelled = !station && (reanalysis || /\bcams\b|model|forecast/.test(text));
  return {
    srcs,
    asOf: o.asOf ?? null,
    confidence: normConfidence(o.confidence) ?? (modelled ? 'medium' : station ? 'high' : null),
    note: o.note ?? null,
    station,
    distanceKm: o.distanceKm ?? o.distance ?? null,
    reanalysis,
    type: station ? 'Measured' : modelled ? 'Modelled' : null
  };
}

function provRowBits(pv) {
  const when = [];
  const win = pv.srcs.map((s) => fmtWindow(s.window)).filter(Boolean);
  if (win.length) when.push(`${[...new Set(win)].join(', ')} average`);
  if (pv.asOf) when.push(`as of ${fmtDate(pv.asOf)}`);
  else {
    const got = pv.srcs.map((s) => s.retrieved).filter(Boolean).sort().at(-1);
    if (got) when.push(`retrieved ${fmtDate(got)}`);
  }
  const notes = [];
  if (pv.station) notes.push(`Station: ${pv.station}${pv.distanceKm != null ? ` (${pv.distanceKm} km away)` : ''}`);
  else if (pv.reanalysis) notes.push('Reanalysis grid cell, not a weather station.');
  if (pv.note) notes.push(pv.note);
  return {
    sources: pv.srcs.map((s) => ({ name: s.name, url: s.url ?? null })),
    when: when.join(' · '),
    chip: pv.confidence,
    type: pv.type,
    rationale: notes.join(' ') || null,
    licence: [...new Set(pv.srcs.map((s) => s.licence).filter(Boolean))].join('; ') || null
  };
}

const ESTIMATE_SOURCE = 'Estimate, to be replaced with measured data';

// ---- Month group: score, weather, hazard, air, season, events ----
// weights: SCORE_WEIGHTS (one Score, the same for everyone). Older callers may
// still pass presetLabel / peakPenalty; they are ignored.
export function monthRows(city, mIdx, { sources, settings, weights, detailReady, fmtTemp }) {
  const m = city.months[mIdx];
  const s = settings ?? {};
  const pct = (x) => Math.round(x * 100);
  const rows = [];

  rows.push({
    label: 'Score',
    input: 'The five parts below, weighted the same way for everyone.',
    sources: [],
    sourceText: 'Worked out on this page from the parts below',
    method: `Weather ${pct(weights.weather)}% · safety ${pct(weights.safety)}% · air ${pct(weights.air)}% · season ${pct(weights.season)}% · festivals ${pct(weights.events)}%. Safety below ${s.safety_floor_threshold ?? 55} pulls the whole Score down.`
  });

  const clim = provFor(city, 'climate', sources);
  rows.push({
    label: 'Weather',
    value: Math.round(m.weather),
    input: detailReady
      ? `Day ${fmtTemp(m.high)} / night ${fmtTemp(m.low)} · humidity ${m.hum}% · ${m.rain} rain days (monthly averages)`
      : `${m.rain} rain days (monthly average)`,
    ...(clim ? provRowBits(clim) : { sources: [], sourceText: ESTIMATE_SOURCE, chip: 'low' }),
    method: 'Temperature 40% (day high 60%, night low 40%, each against a comfort range), humidity 25%, rain days 35% on a tiered penalty.'
  });

  if (m.risk >= 1) {
    rows.push({
      label: m.risk >= 2 ? 'Severe hazard flag' : 'Hazard flag',
      input: m.riskNote || 'Seasonal hazard month',
      sources: [],
      chip: 'editorial',
      method: `Multiplies the weather score by ${m.risk >= 2 ? s.extreme_severe_mult ?? 0.55 : s.extreme_elevated_mult ?? 0.8}.`
    });
  }

  const air = provFor(city, 'pm25', sources);
  rows.push({
    label: 'Air',
    value: Math.round(m.air),
    input: detailReady ? `PM2.5 ${m.pm25} µg/m³ monthly mean (${m.airCat})` : `${m.airCat} PM2.5`,
    ...(air ? provRowBits(air) : { sources: [], sourceText: ESTIMATE_SOURCE, chip: 'low' }),
    method: `100 up to ${s.air_clean_pm ?? 10} µg/m³; −${s.air_pen_per_ug ?? 1.2} per µg/m³ to ${s.air_moderate_pm ?? 35}, then −${(s.air_pen_per_ug ?? 1.2) + (s.air_extra_pen_per_ug ?? 1.8)} per µg/m³ above. Thresholds follow the WHO 2021 guideline and interim targets.`
  });

  rows.push({
    label: 'Season',
    value: Math.round(m.seasonScore),
    input: `${m.season} season`,
    sources: [],
    chip: 'editorial',
    method: `Peak ${s.season_Peak ?? 100} · In ${s.season_In ?? 90} · Shoulder ${s.season_Shoulder ?? 70} · Off ${s.season_Off ?? 40}. The phase is hand-set per city and month.`
  });

  const tier = m.evtTier ?? 0;
  rows.push({
    label: 'Festivals',
    value: Math.round(m.eventScore),
    input: tier > 0
      ? `${m.evt ? `${m.evt}, ` : ''}tier ${tier} of 3`
      : 'No notable festival this month (tier 0)',
    sources: [],
    chip: 'editorial',
    method: `${s.event_base ?? 50} + ${s.event_per_tier ?? 16.67} per tier. The month counts the biggest festival on this city’s calendar. Dates and tiers are set by hand.`
  });

  // Sea temperature has its own row in the Swimming block (waterRow below),
  // shown only when swimming shows.
  return rows;
}

// ---- Sea temperature at the swim spot (display only; scripts/sea_temp.py) ----
// fmtTemp takes °F (the app's climate unit); it is probed once to follow the
// visitor's °C/°F setting.
export function waterRow(city, mIdx, { sources, fmtTemp } = {}) {
  const c = waterC(city, mIdx);
  if (c == null) return null;
  const units = fmtTemp && /F$/.test(fmtTemp(32)) ? 'F' : 'C';
  const pv = provFor(city, 'water', sources);
  const band = waterBand(c);
  const spot = pv?.srcs?.length && city.prov?.water?.spot ? ` at ${city.prov.water.spot}` : '';
  return {
    label: 'Sea temperature',
    value: formatWater(c, units),
    input: `${band ? `${band.label} water` : 'Sea temperature'}${spot}, monthly average. Shown only. It never changes the Score.`,
    ...(pv ? { ...provRowBits(pv), type: 'Satellite-based climatology' } : { sources: [] }),
    method: 'The average sea temperature at the surface for this month over 1991 to 2020, at the nearest point of open sea to the beach. The swim season is set by hand and can differ (surf, lifeguard seasons).'
  };
}

// ---- Safety group: violent, everyday crime, road, visitor adjustment, women's, advisory ----
// "country figure", "state figure: Yucatán state", "city figure: Phuket".
export function scopeText(v) {
  const scope = v?.scope ?? 'country';
  if (scope === 'country') return 'country figure';
  const geo = v?.geography ? `: ${v.geography}` : '';
  return `${scope} figure${geo}`;
}

// "+3", "-2" (true minus), "0".
export function fmtAdj(n) {
  const x = Number(n);
  if (!Number.isFinite(x) || x === 0) return '0';
  return x > 0 ? `+${x}` : `\u2212${Math.abs(x)}`;
}

export function safetyRows(city) {
  const saf = city.safety ?? {};
  const v = saf.violent ?? {};
  const cr = saf.crime ?? {};
  const rd = saf.road ?? {};
  const vis = saf.visitor ?? {};
  const rows = [];

  const vsrc = String(v.source ?? '');
  const whoModel = /WHO GHO/i.test(vsrc);
  const official = /World Bank|UNODC|INEGI|official/i.test(vsrc) && !whoModel;
  const local = v.scope && v.scope !== 'country';
  rows.push({
    label: 'Violent crime',
    value: v.sub != null ? Math.round(v.sub) : null,
    input: v.homicideRate != null
      ? `Intentional homicides: ${v.homicideRate} per 100,000 (${scopeText(v)}${v.year ? `, ${v.year}` : ''})${local && v.countryRate != null ? `. The country figure is ${v.countryRate}.` : ''}`
      : 'Intentional-homicide rate',
    sources: vsrc ? [{ name: vsrc, url: v.url ?? null }] : [],
    when: v.year ? `${v.year}` : saf.asOf ? `reviewed ${fmtDate(saf.asOf)}` : '',
    chip: v.url && official ? 'high' : vsrc ? 'medium' : null,
    type: whoModel ? 'Modelled' : official ? 'Measured' : vsrc ? 'Secondary source' : null,
    method: '45% of the score. A fixed curve: 1 per 100,000 gives 100, 5 gives 80, 10 gives 65, 30 gives 35, 60 gives 10.'
  });

  if (cr.sub != null) {
    rows.push({
      label: 'Everyday crime',
      value: Math.round(cr.sub),
      input: `${cr.harmed ?? '—'}% in ${city.country} say they or someone they know was seriously harmed by violent crime in the past two years; ${cr.veryWorried ?? '—'}% are very worried about it (country figures, 2025). Country level ${Math.round(cr.baseline ?? 0)}.`,
      sources: [{ name: cr.dataSource || 'Lloyd\u2019s Register Foundation World Risk Poll 2025', url: cr.url ?? null }],
      when: '2025',
      chip: cr.url ? 'high' : 'medium',
      type: 'Measured (survey, country level)',
      method: '40% of the score. The poll asks about violent crime, not theft, so a hand-set city adjustment of at most 15 points covers pickpocketing, bag-snatching, scams and cities calmer or rougher than their country.'
    });
    rows.push({
      label: 'City adjustment',
      value: fmtAdj(cr.adj),
      input: 'Moves the country level for this city, within 15 points either way',
      sources: [],
      chip: 'editorial',
      rationale: cr.note || null
    });
  }

  if (rd.sub != null) {
    rows.push({
      label: 'Road deaths',
      value: Math.round(rd.sub),
      input: `Road traffic deaths: ${rd.deathsPer100k ?? '—'} per 100,000 (${scopeText(rd)}${rd.year ? `, ${rd.year}` : ''})`,
      sources: [{ name: rd.source || 'WHO estimate via World Bank', url: rd.url ?? null }],
      when: rd.year ? `${rd.year}` : '',
      chip: rd.url ? 'high' : 'medium',
      type: 'Modelled (WHO estimate)',
      method: '15% of the score. A fixed curve: 2 per 100,000 gives 100, 10 gives 72, 20 gives 42, 30 gives 20.'
    });
  }

  const tagText = (vis.tags ?? []).map((x) => String(x).replace(/-/g, ' ')).join(', ');
  const notApplied = vis.adj != null && vis.applied != null && vis.adj !== vis.applied;
  rows.push({
    label: 'Visitor adjustment',
    value: fmtAdj(vis.applied),
    input: `Base ${Math.round(saf.base ?? 0)} → safety ${saf.score ?? '—'}${notApplied ? `. Set at ${fmtAdj(vis.adj)}, not applied: the homicide figure is already a local one below the national rate, so it would count the same good news twice.` : ''}`,
    sources: [],
    chip: 'editorial',
    rationale: [vis.rationale, tagText ? `Tags: ${tagText}.` : ''].filter(Boolean).join(' ') || null,
    method: 'Hand-set, between \u22128 and +5 points, for risks that fall differently on visitors than on residents.'
  });

  if (saf.consulted?.length) {
    rows.push({
      label: 'Also consulted',
      input: 'Read for context; they do not set the score',
      sources: saf.consulted.map((c) => ({ name: c.title, url: c.url ?? null })),
      chip: null
    });
  }

  const w = saf.womensSafety ?? {};
  if (w.sub != null) {
    rows.push({
      label: "Women's street-safety",
      value: Math.round(w.sub),
      input: `${w.cs ?? '—'}% of women in ${city.country} say they feel safe walking alone at night → baseline ${Math.round(w.baseline ?? 0)}`,
      sources: [{ name: w.dataSource || 'Gallup World Poll via the Georgetown WPS Index', url: w.url ?? null }],
      chip: w.url ? 'high' : 'medium',
      when: '',
      type: 'Measured (survey, country level)',
      method: 'Shown beside safety, not in the score unless the setting is on (then blended 50/50).'
    });
    rows.push({
      label: 'City adjustment',
      value: w.adj ? `${w.adj > 0 ? '+' : ''}${w.adj}` : '0',
      input: "Moves the country baseline for this city's conditions",
      sources: [],
      chip: 'editorial',
      rationale: w.source || null
    });
  }

  if (saf.advisory) {
    rows.push({
      label: 'US advisory (not scored)',
      input: `${saf.advisory}${saf.advisoryLevel ? ` (Level ${saf.advisoryLevel})` : ''}`,
      sources: [{ name: saf.source || 'U.S. Department of State', url: saf.url ?? null }],
      when: saf.date ? `dated ${fmtDate(saf.date)}` : '',
      chip: saf.url ? 'high' : null,
      method: 'Shown for reference. Advisories never change the safety score.'
    });
  }
  return rows;
}

// ---- Rent: where the figure comes from (city sheet, under the cost table) ----
const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// "2026-12-03" or "2026-12" -> "December 2026".
export function fmtMonthYear(d) {
  const m = /^(\d{4})-(\d{2})/.exec(String(d ?? ''));
  return m ? `${MONTH_LONG[Number(m[2]) - 1]} ${m[1]}` : '';
}

// [2, 3] -> "February–March" (or "February or March" with sep ' or ').
export const fmtStayMonths = (months, sep = '–') => (months ?? []).map((m) => MONTH_LONG[m - 1]).filter(Boolean).join(sep);

// One plain line for city.rentSrc (scripts/split-data.mjs): the Airbnb pass, a hand
// estimate from too few pass listings, or an older estimate when the city's rent is
// not from the newest pass. badge is the short label shown before the text, if any.
export function rentLine(city) {
  const r = city.rentSrc;
  if (!r) return null;
  if (r.n) {
    return { badge: null, text: `month-long Airbnb, studio or one-bedroom, 40th percentile of ${r.n} listings, checked ${fmtMonthYear(r.on)}.` };
  }
  if (r.est) {
    const few = r.few != null ? ` (${r.few})` : '';
    return { badge: 'estimate', text: `Airbnb had too few month-long studio or one-bedroom listings here${few} to measure it like the other cities; set by hand from those listings, ${fmtMonthYear(r.on)}.` };
  }
  const when = fmtMonthYear(r.asOf);
  const few = r.few != null ? ` Airbnb had too few month-long listings here (${r.few}) to measure it like the other cities.` : '';
  return { badge: 'older estimate', text: `from a cost-of-living source${when ? `, ${when}` : ''}.${few}` };
}

// ---- Cost group: the city's itemized components ----
// fmt formats a US-dollar amount (the app passes fmtMoney so the line items
// follow the display currency); the default keeps this module standalone.
export function costRows(city, fmt = (usd) => formatMoney(usd, 'USD')) {
  const cp = city.costProv;
  if (!cp?.items?.length) return [];
  return cp.items.map((i) => ({
    label: i.label,
    value: i.included ? 'Included' : fmt(i.usd),
    input: i.included
      ? `Included in the Airbnb rent. On a local lease, about ${fmt(i.usd)} a month.${i.note ? ` Basis: ${i.note}.` : ''}`
      : i.note || '',
    sources: i.url ? [{ name: i.source ?? i.url, url: i.url }] : [],
    sourceText: i.url ? null : i.n ? `Airbnb search results, ${i.n} listings` : i.est != null ? `Hand estimate from the ${i.est} month-long Airbnb listings found` : i.source ? (/estimat/i.test(i.source) ? 'Estimated (no source named)' : `${i.source} (no page link stored)`) : 'No source named',
    when: fmtDate(i.asOf ?? cp.asOf),
    chip: normConfidence(i.confidence)
  }));
}

// The newest and oldest dates behind this city's numbers, for the sheet footer.
export function cityDataDates(city, sources, meta) {
  const ds = [city.safety?.asOf ?? meta.safety, city.costProv?.asOf ?? meta.cost];
  for (const metric of ['climate', 'pm25']) {
    const pv = provFor(city, metric, sources);
    if (pv) ds.push(pv.asOf ?? pv.srcs.map((s) => s.retrieved).filter(Boolean).sort().at(-1));
  }
  const ok = ds.filter(Boolean).map((d) => String(d).slice(0, 7)).sort();
  return { from: ok[0] ?? null, to: ok.at(-1) ?? null };
}

// Prefilled GitHub issue for "Report this number".
export function reportUrl({ city, month, metric, shown }) {
  const title = `Data: ${city} · ${month} · ${metric}`;
  const body = [
    `City: ${city}`,
    `Month: ${month}`,
    `Metric: ${metric}`,
    shown ? `Shown on the site: ${shown}` : '',
    '',
    'What looks wrong, and a source if you have one:',
    ''
  ]
    .filter((l, i, a) => l !== '' || a[i - 1] !== '')
    .join('\n');
  return `${FEEDBACK_REPO}/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;
}
