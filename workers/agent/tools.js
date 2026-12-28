// The five tools. Scores, costs and legality all come from the site's engine
// (src/lib), and city facts pass through publicCity(), the allowlist the static
// pages use. Everything here is synchronous: `prefs` is shared module state, so a
// call sets it and finishes before another can start.
import detail from '../../src/generated/travel-detail.json';
import {
  MONTHS, PRESETS, SLUG_ALIASES, prefs, cities, cityByKey, cityCost, dataAsOf, qolFor, valueFor, eventsInMonth, whyNow, swimNow,
  stayMonths, monthOccupancy, routeStats, countryCheck, planYear, encodeRouteCompact, decodeRouteCompact, decodeRoute
} from '../../src/lib/data.svelte.js';
import { ANCHOR_PLACES, legWhy, shortName } from '../../src/lib/yearPlan.js';
import { defaultFilters, cityPasses, monthPasses } from '../../src/lib/planner.js';
import { parseMonth, monthParam } from '../../src/lib/urlState.js';
import { publicCity } from '../../src/seo/publicData.js';
import { InputError, validate } from './validate.js';

export { InputError };

const SITE = 'https://monsoon.fyi/';
const IN_TOWN_KM = 60;
const SIDE_TRIP_KM = 300;
const STYLES = ['quality', 'value', 'festival', 'nonschengen'];

export const GUIDE = `Monsoon (monsoon.fyi) scores ${cities.length} cities month by month for people who live abroad a month or more at a time: weather, air, safety, season, events and monthly cost in US dollars. It also checks a year of stays against the Schengen 90/180 rule and a 183-day count per country.

The events Monsoon lists are recurring ones, such as annual festivals. It has no concerts, tours or other one-off events, and does not look anything up live. For a trip built around those: find dated events elsewhere, pass them as "events" to plan_year or check_itinerary, and Monsoon reports which ones the stays reach. Every stay comes back with real dates and coordinates, so the search can also run the other way: plan first, then look for what is on in each city during its dates.

plan_year returns the same plan for the same request. For more variety, use "only", "avoid", "locked", "anchors" or "events", or draft a year from search_cities results and pass it to check_itinerary.

Stays are whole months. Costs are estimates. The Schengen and 183-day checks are planning aids, not legal or tax advice. Links open the city or plan on monsoon.fyi; a plan link holds the stays only, not the events.`;

// ---- Input pieces ----
const str = (description, more = {}) => ({ type: 'string', description, ...more });
const int = (description, minimum, maximum) => ({ type: 'integer', description, minimum, maximum });
const num = (description, minimum, maximum) => ({ type: 'number', description, minimum, maximum });
const bool = (description) => ({ type: 'boolean', description });
const list = (items, description, more = {}) => ({ type: 'array', items, description, ...more });
const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });

const PLACES = ANCHOR_PLACES.map((p) => p.label);
const MONTH = str('Month, such as "mar" or "March"');
const CITY = str('City name or key, such as "Lisbon" or "mexico-city"');
const COMMON = {
  party: str('Whose costs to use (default solo)', { enum: ['solo', 'couple'] }),
  preset: str('What the score favours (default balanced)', { enum: Object.keys(PRESETS) }),
  womens_safety: bool("Blend women's safety into the score (default false)")
};
const LIMITS = {
  max_cost: num('Highest monthly cost in US dollars', 0),
  min_safety: num('Lowest safety score, 0 to 100', 0, 100),
  min_air: num('Lowest air score, 0 to 100; 82 is moderate or better, 97 is good only', 0, 100),
  max_rain_days: num('Most rainy days in a month', 0, 31)
};
const STAY = obj(
  { city: CITY, start: str('First month, such as "jun" or "2027-06"'), months: int('Length in months', 1, 12) },
  ['city', 'start', 'months']
);
const EVENT = obj(
  {
    name: str('What it is'),
    date: str('YYYY-MM-DD'),
    city: str('City it is in. If Monsoon does not cover that city, give lat and lng too'),
    lat: num('Latitude', -90, 90),
    lng: num('Longitude', -180, 180),
    url: str('Where the event was found')
  },
  ['name', 'date']
);
const START = str('Month the year begins, as YYYY-MM (default next month). Sets the dates in the answer');

// ---- Reading input ----
const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const byName = new Map();
for (const c of cities) for (const n of [c.key, c.name, shortName(c.name), `${shortName(c.name)}, ${c.country}`]) byName.set(plain(n), c);
for (const [old, key] of Object.entries(SLUG_ALIASES)) byName.set(plain(old), cityByKey.get(key));

const pairs = (s) => new Set(Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2)));
function closest(text) {
  const a = pairs(plain(text));
  return cities
    .map((c) => {
      const b = pairs(plain(shortName(c.name)));
      return { c, s: (2 * [...a].filter((x) => b.has(x)).length) / (a.size + b.size || 1) };
    })
    .filter((x) => x.s >= 0.4)
    .sort((x, y) => y.s - x.s)
    .slice(0, 3)
    .map((x) => x.c.key);
}

const findCity = (text) => byName.get(plain(text)) ?? null;
function needCity(text) {
  const c = findCity(text);
  if (c) return c;
  const near = closest(text);
  throw new InputError(`Monsoon does not cover "${text}".${near.length ? ` Closest names: ${near.join(', ')}.` : ''}`);
}

function needMonth(text) {
  const m = parseMonth(text);
  if (m == null) throw new InputError(`"${text}" is not a month.`);
  return m;
}

function needPlace(text) {
  const p = ANCHOR_PLACES.find((x) => plain(x.label) === plain(text) || x.id === text);
  if (!p) throw new InputError(`"${text}" is not a region. Use one of: ${PLACES.join(', ')}.`);
  return p;
}

// The dated year a trip covers: 12 months from `start`.
function tripYear(start) {
  if (start == null) {
    const now = new Date();
    const next = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
    return { year: next.getUTCFullYear(), first: next.getUTCMonth() };
  }
  const hit = /^(20\d\d)-(0[1-9]|1[0-2])$/.exec(start);
  if (!hit) throw new InputError('start: use YYYY-MM, such as "2027-03".');
  return { year: Number(hit[1]), first: Number(hit[2]) - 1 };
}

const pad = (n) => String(n).padStart(2, '0');
const offset = (trip, m) => (m - trip.first + 12) % 12;
const monthLabel = (trip, off) => `${trip.year + Math.floor((trip.first + off) / 12)}-${pad(((trip.first + off) % 12) + 1)}`;

// Month index from "jun" or a dated "2027-06" that falls inside the trip.
function stayStart(text, trip) {
  if (!/^\d{4}-\d{2}$/.test(text)) return needMonth(text);
  const m = Number(text.slice(5)) - 1;
  if (monthLabel(trip, offset(trip, m)) !== text)
    throw new InputError(`${text} is outside the year being planned, ${monthLabel(trip, 0)} to ${monthLabel(trip, 11)}.`);
  return m;
}

const readStays = (stays, trip) => (stays ?? []).map((s) => ({ key: needCity(s.city).key, start: stayStart(s.start, trip), len: s.months }));

function overlaps(stays) {
  const seen = new Map();
  const out = [];
  for (const s of stays)
    for (const m of stayMonths(s)) {
      if (seen.has(m)) out.push(`${MONTHS[m]} is in both ${seen.get(m)} and ${s.key}`);
      else seen.set(m, s.key);
    }
  return out;
}

function limitsOf(a) {
  const f = defaultFilters();
  f.maxCost = a.max_cost ?? '';
  f.minSafety = a.min_safety ?? '';
  f.minAir = a.min_air ?? '';
  f.maxRain = a.max_rain_days ?? '';
  return f;
}

// ---- Events ----
const RAD = Math.PI / 180;
function km(a, b) {
  const h =
    Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lng - a.lng) * RAD) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

// The covered city nearest a point: { city, km }.
const nearest = (point) => cities.map((city) => ({ city, km: km(point, city) })).reduce((a, b) => (b.km < a.km ? b : a));

function readEvents(events, trip) {
  return (events ?? []).map((e) => {
    const day = new Date(`${e.date}T00:00:00Z`);
    if (!/^\d{4}-\d\d-\d\d$/.test(e.date) || Number.isNaN(+day) || day.toISOString().slice(0, 10) !== e.date)
      throw new InputError(`"${e.date}" (${e.name}) is not a date in the form YYYY-MM-DD.`);
    let at = null;
    if (e.lat != null && e.lng != null) at = { lat: e.lat, lng: e.lng };
    else if (e.city) {
      at = findCity(e.city);
      if (!at) throw new InputError(`Monsoon does not cover "${e.city}" (${e.name}). Add its lat and lng and Monsoon will use the nearest city it covers.`);
    } else throw new InputError(`"${e.name}" needs a city, or lat and lng.`);
    const month = day.getUTCMonth();
    return { e, at, month, inYear: monthLabel(trip, offset(trip, month)) === e.date.slice(0, 7) };
  });
}

const REACH = { in_town: 'In the city you are staying in', side_trip: 'Reachable as a side trip', too_far: 'Too far from that month’s stay', no_stay: 'No stay that month', outside_year: 'Not in the year being planned' };

function reachOf({ e, at, month, inYear }, stays) {
  const stay = inYear ? monthOccupancy(stays)[month] : null;
  const base = stay && cityByKey.get(stay.key);
  const d = base ? Math.round(km(at, base)) : null;
  const reach = !inYear ? 'outside_year' : !base ? 'no_stay' : d <= IN_TOWN_KM ? 'in_town' : d <= SIDE_TRIP_KM ? 'side_trip' : 'too_far';
  return { ...e, reach, meaning: REACH[reach], staying_in: base?.key ?? null, km_from_stay: d };
}

// One-month stays that put the traveller in place for each event, where no locked
// stay already holds the month. First event listed wins a contested month.
function staysForEvents(events, locked, trip) {
  const held = monthOccupancy(locked);
  const want = Array(12).fill(null);
  for (const ev of events) {
    if (!ev.inYear || held[ev.month] || want[ev.month]) continue;
    const base = nearest(ev.at);
    if (base.km <= SIDE_TRIP_KM) want[ev.month] = base.city.key;
  }
  const out = [];
  for (let off = 0; off < 12; off++) {
    const m = (trip.first + off) % 12;
    const last = out[out.length - 1];
    if (!want[m]) continue;
    if (last?.key === want[m] && last.end === off - 1) {
      last.len++;
      last.end = off;
    } else out.push({ key: want[m], start: m, len: 1, end: off });
  }
  return out.map(({ key, start, len }) => ({ key, start, len }));
}

// ---- Shaping answers ----
const one = (n) => Math.round(n * 10) / 10;
const link = (params) => {
  const u = new URL(SITE);
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  return u.toString().replace(/%2C/gi, ',');
};
const cityLink = (key, m) => link(m == null ? { city: key } : { city: key, m: monthParam(m) });
const eventOf = (e) => ({ name: e.name, blurb: e.blurb, major: e.tier >= 3 });

function monthFacts(c, m, preset) {
  const x = c.months[m];
  return {
    score: one(qolFor(c, m, preset)),
    cost_usd: cityCost(x),
    high_f: x.high,
    rain_days: x.rain,
    air: x.airCat,
    season: x.season,
    hazard: x.riskNote || null,
    swimming: swimNow(c, m),
    recurring_events: eventsInMonth(c, m, 1).map(eventOf)
  };
}

const cityFacts = (c) => ({
  city: c.key,
  name: c.name,
  country: c.country,
  region: c.region,
  schengen: !!c.schengen,
  safety: c.safety?.score ?? null,
  safety_label: c.safety?.label ?? null,
  english: c.english?.note ?? null,
  lat: c.lat,
  lng: c.lng
});

// Real dates for a stay. One that runs over the start of the trip year comes back
// as two spans.
function spans(stay, trip) {
  const offs = stayMonths(stay).map((m) => offset(trip, m)).sort((a, b) => a - b);
  const out = [];
  for (const o of offs) {
    const last = out[out.length - 1];
    if (last && last.b === o - 1) last.b = o;
    else out.push({ a: o, b: o });
  }
  return out.map(({ a, b }) => {
    const end = new Date(Date.UTC(trip.year, trip.first + b + 1, 0));
    return { from: `${monthLabel(trip, a)}-01`, to: end.toISOString().slice(0, 10) };
  });
}

function yearReport(stays, trip, a, events, whyFor = () => undefined) {
  const preset = a.preset ?? 'balanced';
  const r = routeStats(stays, preset);
  const sch = r.schengen;
  const days = countryCheck(stays);
  const occ = monthOccupancy(stays);
  const open = Array.from({ length: 12 }, (_, o) => o).filter((o) => !occ[(trip.first + o) % 12]);
  const problems = [];
  if (sch.breach) problems.push(`Schengen: ${sch.worst} days in a 180-day window (${sch.window}); the limit is 90.`);
  else if (sch.caution) problems.push(`Schengen: ${sch.worst} days in a 180-day window (${sch.window}). Leaving ${sch.over} day${sch.over > 1 ? 's' : ''} early fixes it.`);
  for (const c of days.over) problems.push(`${c.country}: ${c.days} days. 183 or more often triggers tax residency.`);
  const ordered = [...stays].sort((x, y) => offset(trip, x.start) - offset(trip, y.start));
  const route = encodeRouteCompact(ordered);
  if (decodeRouteCompact(route).length !== stays.length) throw new Error('share link lost a stay');
  return {
    stays: ordered.map((s) => {
      const c = cityByKey.get(s.key);
      const months = stayMonths(s);
      return {
        ...cityFacts(c),
        start: monthParam(s.start),
        months: s.len,
        dates: spans(s, trip),
        score: one(months.reduce((n, m) => n + qolFor(c, m, preset), 0) / months.length),
        cost_usd: months.reduce((n, m) => n + cityCost(c.months[m]), 0),
        ...whyFor(s),
        by_month: months.map((m) => ({ month: monthParam(m), ...monthFacts(c, m, preset) }))
      };
    }),
    events: events.length ? events.map((e) => reachOf(e, stays)) : undefined,
    totals: { months: r.months, average_score: one(r.avgQol), cost_usd: r.totalCost },
    open_months: open.map((o) => monthLabel(trip, o)),
    schengen: { most_days_in_180: sch.worst, limit: 90, within_limit: sch.ok },
    days_by_country: days.rows.map(({ country, days: n }) => ({ country, days: n })),
    problems,
    link: stays.length ? link({ i: route }) : null
  };
}

const settingsUsed = (a) => ({ party: a.party ?? 'solo', preset: a.preset ?? 'balanced', womens_safety: a.womens_safety ?? false });

// ---- Tools ----
export const TOOLS = {
  search_cities: {
    title: 'Search cities for a month',
    description: 'Ranks cities for one month by score or by value for money, with limits on cost, safety, air, rain and region. Can also list cities near a point.',
    input: obj(
      {
        month: MONTH,
        sort: str('score (default), value (score for the money) or cost (cheapest first)', { enum: ['score', 'value', 'cost'] }),
        ...LIMITS,
        regions: list(str('Region'), `Keep only these regions: ${PLACES.join(', ')}`),
        schengen: str('Schengen cities: any (default), only or none', { enum: ['any', 'only', 'none'] }),
        english_ok: bool('Only cities where English works day to day'),
        swimming: bool('Only cities with swimming that month'),
        with_events: bool('Only cities with a recurring event that month'),
        near: obj({ lat: num('Latitude', -90, 90), lng: num('Longitude', -180, 180), km: num('Radius in kilometres (default 300)', 1, 5000) }, ['lat', 'lng']),
        limit: int('How many cities (default 10)', 1, 25),
        ...COMMON
      },
      ['month']
    ),
    run(a) {
      const m = needMonth(a.month);
      const preset = a.preset ?? 'balanced';
      const f = limitsOf(a);
      if (a.regions?.length) f.regions = a.regions.flatMap((r) => needPlace(r).regions);
      f.nonSchengen = a.schengen === 'none';
      f.englishOk = !!a.english_ok;
      f.swimOnly = !!a.swimming;
      const rank = {
        score: (c) => qolFor(c, m, preset),
        value: (c) => valueFor(c, m, preset),
        cost: (c) => -cityCost(c.months[m])
      }[a.sort ?? 'score'];
      const hits = cities
        .filter((c) => cityPasses(c, f) && monthPasses(c, m, f))
        .filter((c) => a.schengen !== 'only' || c.schengen)
        .filter((c) => !a.with_events || eventsInMonth(c, m, 1).length)
        .filter((c) => !a.near || km(a.near, c) <= (a.near.km ?? 300))
        .sort((x, y) => rank(y) - rank(x));
      return {
        month: monthParam(m),
        matches: hits.length,
        cities: hits.slice(0, a.limit ?? 10).map((c) => ({
          ...cityFacts(c),
          ...monthFacts(c, m, preset),
          why: whyNow(c, m),
          km_away: a.near ? Math.round(km(a.near, c)) : undefined,
          link: cityLink(c.key, m)
        }))
      };
    }
  },

  get_city: {
    title: 'Get one city',
    description: 'Everything Monsoon publishes about a city: each month, cost line items and safety parts with their sources, recurring events and swimming.',
    input: obj({ city: CITY, month: str('Give only this month (default all 12)'), ...COMMON }, ['city']),
    run(a) {
      const c = needCity(a.city);
      const only = a.month == null ? null : needMonth(a.month);
      const { key, months, events, prov, ...facts } = publicCity(c, detail.cities[cities.indexOf(c)]);
      const show = only == null ? months.map((_, i) => i) : [only];
      return {
        city: key,
        ...facts,
        recurring_events: events.map((e) => ({ ...eventOf(e), months: e.months.map((m) => monthParam(m - 1)) })),
        by_month: show.map((m) => ({ month: monthParam(m), ...monthFacts(c, m, a.preset ?? 'balanced'), low_f: months[m].low, pm25: months[m].pm25 })),
        link: cityLink(key, only)
      };
    }
  },

  compare_cities: {
    title: 'Compare cities in a month',
    description: 'Puts two to four cities side by side for one month and says which leads on score, cost, safety and rain.',
    input: obj({ cities: list(CITY, 'Two to four cities', { minItems: 2, maxItems: 4 }), month: MONTH, ...COMMON }, ['cities', 'month']),
    run(a) {
      const m = needMonth(a.month);
      const picked = [...new Set(a.cities.map(needCity))];
      if (picked.length < 2) throw new InputError('cities: give at least two different cities.');
      const rows = picked.map((c) => ({ ...cityFacts(c), ...monthFacts(c, m, a.preset ?? 'balanced'), why: whyNow(c, m) }));
      const lead = (field, sign) => {
        const known = rows.filter((r) => r[field] != null);
        const best = Math.max(...known.map((r) => sign * r[field]));
        return known.filter((r) => sign * r[field] === best).map((r) => r.city);
      };
      return {
        month: monthParam(m),
        cities: rows,
        leads: { score: lead('score', 1), lowest_cost: lead('cost_usd', -1), safety: lead('safety', 1), fewest_rain_days: lead('rain_days', -1) },
        // The site compares up to three at once.
        link: link({ compare: picked.slice(0, 3).map((c) => c.key).join(','), m: monthParam(m) })
      };
    }
  },

  plan_year: {
    title: 'Plan a year',
    description: 'Builds a 12-month itinerary that keeps the stays it adds inside the Schengen 90/180 rule and under 183 days a country. Works around fixed stays, regions to be in on given months, and dated one-off events such as concerts, which it bases you near.',
    input: obj({
      start: START,
      style: str('quality (default, best scores), value (score for the money), festival (leans to recurring festivals) or nonschengen', { enum: STYLES }),
      locked: list(STAY, 'Stays already decided', { maxItems: 12 }),
      events: list(EVENT, 'Dated events to be in place for, most important first. Each takes its month unless a locked stay holds it', { maxItems: 30 }),
      anchors: list(obj({ month: MONTH, region: str(`One of: ${PLACES.join(', ')}`) }, ['month', 'region']), 'Regions to be in on given months', { maxItems: 12 }),
      ...LIMITS,
      only: list(CITY, 'Choose only from these cities'),
      avoid: list(str('City or country'), 'Cities or countries to leave out'),
      ...COMMON
    }),
    run(a) {
      const trip = tripYear(a.start);
      const locked = readStays(a.locked, trip);
      const clash = overlaps(locked);
      if (clash.length) throw new InputError(`locked: stays overlap. ${clash.join('; ')}.`);
      const events = readEvents(a.events, trip);
      const forEvents = staysForEvents(events, locked, trip);
      const f = limitsOf(a);
      const only = a.only?.length ? new Set(a.only.map(needCity)) : null;
      const avoid = new Set((a.avoid ?? []).flatMap((x) => {
        const inCountry = cities.filter((c) => plain(c.country) === plain(x));
        return inCountry.length ? inCountry : [needCity(x)];
      }));
      const style = a.style ?? 'quality';
      const preset = a.preset ?? 'balanced';
      const plan = planYear(style, preset, undefined, {
        locked: [...locked, ...forEvents],
        anchors: (a.anchors ?? []).map((x) => {
          const p = needPlace(x.region);
          return { month: needMonth(x.month), regions: p.regions, label: p.label };
        }),
        allow: (c, m) => (!only || only.has(c)) && !avoid.has(c) && cityPasses(c, f) && monthPasses(c, m, f),
        first: trip.first
      });
      const same = (x) => (y) => x.key === y.key && x.start === y.start;
      const report = yearReport(plan.stays, trip, a, events, (s) => {
        const leg = plan.legs.find(same(s));
        if (leg) return { chosen_by: 'monsoon', why: legWhy(leg, { style, preset }) };
        return forEvents.some(same(s)) ? { chosen_by: 'event' } : { chosen_by: 'locked' };
      });
      return { style, ...report, unmet_anchors: plan.unmet.map((u) => ({ month: monthParam(u.month), region: u.label })) };
    }
  },

  check_itinerary: {
    title: 'Check an itinerary',
    description: 'Checks a year someone else drafted: cost, scores, open months, overlaps, Schengen 90/180, 183 days a country, and which dated events the stays reach. Returns a monsoon.fyi link that opens it.',
    input: obj({
      stays: list(STAY, 'The stays, in any order', { maxItems: 12 }),
      link: str('A monsoon.fyi itinerary link, instead of stays'),
      start: START,
      events: list(EVENT, 'Dated events to test against the stays', { maxItems: 30 }),
      ...COMMON
    }),
    run(a) {
      const trip = tripYear(a.start);
      if (!a.stays?.length === !a.link) throw new InputError('Give either stays or link.');
      let stays;
      if (a.link) {
        let q;
        try {
          q = new URL(a.link).searchParams;
        } catch {
          throw new InputError('link: not a web address.');
        }
        stays = q.has('i') ? decodeRouteCompact(q.get('i')) : decodeRoute(q.get('route'));
        if (!stays.length) throw new InputError('link: no itinerary in it.');
      } else stays = readStays(a.stays, trip);
      const clash = overlaps(stays);
      if (clash.length) throw new InputError(`stays overlap. ${clash.join('; ')}.`);
      return yearReport(stays, trip, a, readEvents(a.events, trip));
    }
  }
};

export function callTool(name, args) {
  if (!Object.hasOwn(TOOLS, name)) throw new InputError(`No tool "${name}". Tools: ${Object.keys(TOOLS).join(', ')}.`);
  const tool = TOOLS[name];
  validate(tool.input, args);
  prefs.party = args.party ?? 'solo';
  prefs.womensSafety = args.womens_safety ?? false;
  prefs.units = 'F';
  prefs.currency = 'USD';
  return { ...tool.run(args), settings: settingsUsed(args), data_as_of: dataAsOf };
}
