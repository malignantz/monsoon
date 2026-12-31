// Methodology changelog, newest first. Real, shipped changes only — each entry
// should point at something a reader could notice. The methodology page shows
// the version, the newest date as "last updated", and these entries.
export const METHOD_VERSION = 'v7';

export const CHANGELOG = [
  {
    date: '2026-12-31',
    title: 'One Score for everyone, and a simpler site',
    body:
      'Every city now has one Score a month, the same for everyone. The old choices that weighed the ' +
      'Score in different ways are gone, and no badge shows a second number. Filters only hide ' +
      'cities and never change a Score; Include women’s safety is the one setting that does. The ' +
      'Cities screen is simpler, with cities grouped great, good and okay, cheapest first, and one ' +
      'filter list shared with My year. You can keep several saved plans, and a shared link now opens ' +
      'as a preview that never replaces your own. Settings has switches for the two stay limits ' +
      '(Schengen 90/180 and 183 days in one country), both on at first, and a Swimming switch that ' +
      'adds swim marks and sea temperature for cities by the sea. A new Good value mark, with a ' +
      'filter of the same name, picks out a city in a month that is great or good and priced in the ' +
      'cheapest third of all cities that month. It is a mark, not a number, and it never changes a ' +
      'Score. No Score changed.'
  },
  {
    date: '2026-12-22',
    title: 'Safety now uses measured crime-survey and road-death figures',
    body:
      'Safety is 45% violent crime, 40% everyday crime and 15% road deaths, then a small visitor ' +
      'adjustment. Everyday crime comes from the Lloyd’s Register Foundation World Risk Poll 2025 ' +
      '(fielded by Gallup), which asks about violent crime, with a hand-set city adjustment of at ' +
      'most 15 points for theft and scams. Road deaths are WHO estimates for the country. Where a ' +
      'homicide figure exists for the city or its state, it is used and labelled, and every local ' +
      'figure links to its source. Safety now shows as one of five levels: Very safe, Safe, Fairly ' +
      'safe, Take care and Use caution. The old property score and the multiplier for visitors are ' +
      'gone. Scores moved for many cities, for example Mérida 99 to 77, Cuenca 92 to 69, San Miguel ' +
      'de Allende 62 to 46 and London 82 to 86. The Min safety filter and the trip planner use the ' +
      'same levels.'
  },
  {
    date: '2026-12-04',
    title: 'Utilities are no longer added on top of rent',
    body:
      'Rent is a month-long Airbnb price, which normally includes electricity, water and ' +
      'internet, so the monthly total no longer adds a separate utilities amount. Every city’s ' +
      'monthly cost dropped by what utilities had added. The researched utilities figure is still ' +
      'shown on each city sheet, marked as included. Best Value rankings shifted.'
  },
  {
    date: '2026-12-04',
    title: 'Rent by month now comes from Airbnb searches',
    body:
      'Rent by month comes from Airbnb searches for four two-month windows: February–March, ' +
      'May–June, August–September and October–November. April and July are the midpoint of their ' +
      'neighbours. December and January could not be measured, so they are estimated. Where a city ' +
      'had too few listings in a window, those months keep the earlier hand-set pattern. The ' +
      'February–March rent was refreshed from a deeper sample (four result pages per city instead ' +
      'of two), so some cities moved a little. Monthly costs and Best Value rankings changed with it.'
  },
  {
    date: '2026-12-02',
    title: 'Rent is now a month-long Airbnb price',
    body:
      'Rent in 120 cities is now measured the same way everywhere: a flexible one-month Airbnb stay ' +
      'in February or March 2027, entire studio or one-bedroom, within 15 km of the centre, price ' +
      'before taxes. The figure is the 40th percentile of the listings found (12 to 35 per city). It ' +
      'is higher than the old figures, typically about twice, because it is what anyone can book ' +
      'from abroad for a month rather than a local lease. Budget steps were raised to match. Ipoh had ' +
      'too few listings, so its rent is set by hand from the ones found and labelled as an estimate. ' +
      'Best Value rankings shifted.'
  },
  {
    date: '2026-10-03',
    title: 'Antalya added; corrections to the newest cities',
    body:
      'Antalya joins the catalog (121 cities). Its PM2.5 comes from the Turkish national network’s ' +
      'urban-background monitor for 2020–2025, as reported to the European Environment Agency, because ' +
      'the model and the single WHO traffic-station figure disagreed too much to use. A review of the ' +
      'nine cities added earlier the same day fixed a few notes and event descriptions (Almaty’s Medeu ' +
      'rink is closed for reconstruction; Izmir’s summer festival is classical music, not jazz). No ' +
      'scores changed.'
  },
  {
    date: '2026-10-03',
    title: 'Event scores now come from the visible event calendar',
    body:
      'The Events score used to read a separate month-by-month list that could disagree with the ' +
      'calendar on each city sheet (Zurich’s Street Parade was scored in July but listed in August). ' +
      'Each month now scores the biggest event the calendar shows for it, so the two cannot drift ' +
      'apart. 16 month mix-ups were checked against official or press sources and fixed, movable ' +
      'feasts such as Tết, Carnival and Easter now count in both months they can fall in, eight ' +
      '“major” labels were lowered and two raised, and season descriptions that were not events ' +
      'were removed. 322 city-months changed event tier.'
  },
  {
    date: '2026-10-03',
    title: 'Climate and air now come from measured and modelled data (methodology v6)',
    body:
      'Day and night temperature, humidity and rain days now come from WMO 1991–2020 weather-station ' +
      'normals where a station is within 35 km and 200 m of the city, and from ERA5 reanalysis elsewhere. ' +
      'PM2.5 follows the CAMS model’s seasonal pattern, scaled to each city’s WHO ground-monitor annual ' +
      'mean, with cited monitor data for Chiang Mai’s burning season and Skopje and Sarajevo winters. ' +
      'Where a new figure could not be verified, the previous estimate is kept and labelled as an ' +
      'editorial estimate: 107 city-metrics (940 of 6,660 city-months). Rankings shifted, mostly through ' +
      'rain days and air quality. Each city sheet names the station or model behind its numbers.'
  },
  {
    date: '2026-10-03',
    title: 'My year counts days per country',
    body:
      'Beside the Schengen meter, My year now adds up real days in each country across your planned ' +
      'year and notes any country at 183 days or more, a common tax-residency mark (rules vary by ' +
      'country). Starter years never cross it. It is a planning signal, not tax advice.'
  },
  {
    date: '2026-10-03',
    title: 'Schengen days are counted as real days',
    body:
      'The 90/180 check used to count every month as 30 days and treated exactly 90 as compliant, ' +
      'so three summer months (92 real days) read as "at the limit". It now counts real month ' +
      'lengths across every rolling 180-day window, and calls 1–2 days over "tight" rather than fine.'
  },
  {
    date: '2026-10-03',
    title: 'Removed claims the site could not back up',
    body:
      'The methodology and city sheet described travel-advisory badges, UK FCDO advisories and hero ' +
      'photography that the site does not show. Those lines are gone, and the Livability lens is ' +
      'now described correctly: it ignores season and events.'
  }
];

export const LAST_UPDATED = CHANGELOG.map((e) => e.date).sort().at(-1) ?? null;
