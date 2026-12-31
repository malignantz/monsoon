# Adding a city

One input file per city, one command. Everything else (climate, PM2.5, scores, IDs,
static pages) is derived. The pipeline never changes an existing city's record; it
checks that by hash on every run.

## 1. The steps

1. **Pick the city and check it can ship.** It needs (a) a U.S. advisory below Level 3
   for the city itself, (b) usable climate data: a WMO 1991–2020 station within 35 km and
   200 m, or a lowland/coastal site where ERA5 is trustworthy (no station + highland =
   pending), and (c) a World Bank/UNODC homicide rate for the country (or a citable city
   or state figure), plus the country in the World Risk Poll file (`data/wrp-violent-crime.json`)
   and the road-death file (`data/worldbank-road-deaths.json`). Run the candidate check in step 3 below before researching.
2. **Write the two input files** (see section 2 for what each field needs):
   - `data/cities/<slug>.json` — contract in `data/cities/_schema.json`.
   - `data/cost-evidence/<slug>.json` — contract in `data/cost-evidence/_schema.json`
     (`provenance: "researched"`, no `monthlyOverride`/`totalsOverride`).
   - The slug is the repo-wide convention (`scripts/city_inputs.py slug()` =
     `scripts/check-city-ids.mjs`): lowercase, strip accents, non-alphanumerics → `-`.
     Note `ł` does not decompose (`Wrocław` → `wroc-aw`).
   - New country? Add its homicide rate to `data/worldbank-homicide.json` from the World
     Bank API (`VC.IHR.PSRC.P5`); if the latest submission is older than ~4 years, use the
     WHO GHO modelled estimate (`VIOLENCE_HOMICIDERATE`) and say so in `source`, as for
     Georgia, Thailand, Sri Lanka and Senegal. Its visa rule goes in the city file (`visa`)
     unless `scripts/add_visa.py` already covers the country.
3. **Validate:** `python3 scripts/city_inputs.py <slug>`.
4. **Bake:** `python3 scripts/add_city.py <slug>` (or `--all`). It runs, in order:
   validate → `fetch_climate.py --only` / `fetch_air.py --only` (Open-Meteo, incremental)
   → `build_station_normals.py` → `calibrate_climate.py` (frozen fit) → `calibrate_air.py`
   → new-city hold-back rules → compose the record → write only that record →
   `seed_holdbacks.py` + `apply_climate_air.py --write` (all-city pass, must reproduce the
   record exactly) → hash check of every pre-existing city → append the ID to
   `src/lib/cityIds.v1.js` → checks (`sanity_check`, `rebake --check`, events invariant,
   `npm run build`, `check:ids`, `check:seeds`, `test:schengen`, `test:daycount`,
   `scripts/build.sh` with the leak check, `check:seo`, and a static page + sitemap entry
   per new city).
   - Exit 2 = **pending**: a metric was held back. A new city has no previous value to fall
     back on, so it is not added. The reason is printed; fix the input or wait for data.
   - Open-Meteo's free quota resets at 00:00 UTC. Fetches are cached under `data/raw/`
     (gitignored) and the derived per-city normals are committed, so a quota stop is safe:
     rerun the same command later. Use `--offline` to bake from what is cached.
   - `--no-build` skips the npm/SEO steps for a fast loop; run `add_city.py --check`
     before committing.
4b. **Sea temperature (sea swim cities only).** Add `swim.spot` {lat, lng, note} by hand: the
   beach named in `swim.name`, just offshore, not the city centre. Then run
   `python3 scripts/sea_temp.py fetch`. It writes `swim.water` (12 monthly °C values, source, cell,
   distance) into the city file and `data/sea-temp.json`. Re-bake the city, then run
   `python3 scripts/check_sea_temp.py` (also in `npm run check`) and read its warnings. Lakes,
   rivers and cenotes get no spot and no water. Method and sources:
   `docs/data-changes/2026-12-31-sea-temperature.md`.
5. **Log it.** Add a `docs/data-changes/<date>-<topic>.md` entry (one line per city: why
   it was added) and a `src/lib/changelog.js` entry. Commit the input files, the derived
   data files and `src/lib/cityIds.v1.js` together.

Re-running is safe: `add_city.py <slug>` replaces that city's record in place.
`add_city.py --check` verifies every managed city's record still equals what its inputs
produce.

## 2. What to research, and the evidence standard

Record only URLs you opened that support the figure, with an access date and, where
useful, a short quote (≤ 25 words). If you cannot source a number, label it an editorial
estimate and write the rationale. Never invent an event blurb or a citation.

| Input | Type | Standard |
|---|---|---|
| Coordinates, timezone, Schengen | Fact | The point is the long-stay district; stations are matched from it. |
| Visa (new countries) | Fact | Official government page for US/UK/EU/AU passports (`visaSources`). |
| English tier | Editorial | EF EPI country band, +1 for an expat hub; rationale. |
| Cost components | Sourced | Rent: furnished 1BR in a nomad area from listing portals or their market reports; transit: official fares; coworking: the space's price page; SIM: operator page. Convert currency and state the rate. One evidence receipt per figure. |
| Homicide | Sourced | Country World Bank/UNODC (or WHO GHO if stale). `homicideOverride` only with a full-year figure for a named city or state that a page you opened shows: `{rate, scope: city or state, geography, year, source, url}`. A state figure applies to every catalog city in that state. |
| City crime adjustment (`crimeAdj`, −15 to 15), visitor adjustment (`visitorAdj`, −8 to 5), women's adjustment | Editorial | 1–2 sentence rationale each, what you consulted (OSAC, US/UK/AU advisories, national statistics, credible news), and the comparable catalog cities you calibrated against (`calibratedAgainst`). `visitorAdj` is 0 unless there is a reason, and a positive value is dropped when the homicide figure is a local one already below the national rate. Field contract: `data/cities/_schema.json`. |
| U.S. advisory | Fact | Level, exact text, date and URL from travel.state.gov; regional/local level if the city's area differs. Reference only, never scored. |
| Season phase | Editorial | Rationale + tourism statistics or credible guides. |
| Hazard flags | Editorial, sourced | Typhoon/hurricane/cyclone, monsoon, extreme heat, smoke/haze, dust; met-service or NOAA/JMA-type source per flag. Level 2 is rare. |
| Swim months | Editorial, sourced | Sea ≳ 20–21 °C or the local swim season; sea-temperature source. |
| Swim spot (sea) | Fact | The beach in `swim.name`, placed just offshore; `swim.water` is derived from it by `scripts/sea_temp.py`, never by hand. |
| Events | Sourced | Verified months (latest edition); tier rubric below; factual blurbs only. |
| Draw, vibe, narrative, activities | Editorial | Existing voice; concrete; no superlatives you cannot back. |
| Climate (high/low/humidity/rain days), PM2.5 | Pipeline | Never authored by hand. |

**Event tiers** (`docs/data-changes/2026-10-03-events.md`): 3 = a genuinely major festival
worth planning a stay around; 2 = notable (a national holiday, city day or religious feast
without a draw for visitors is at most 2); 1 = minor or recurring. Movable feasts list
every month they can fall in.

### Snapshot every cost quote when you collect it (from 2026-11-26)

Aggregator pages change monthly, so a quote that is not saved when it is written usually
cannot be checked later (only 14% could be, see
`docs/research/2026-11-26-evidence-verification.md`). Every new evidence row is therefore
captured at collection time:

```
python3 scripts/collect_evidence.py snapshot --city lisbon --component rent \
  --url "https://…" --quote "T1 mobilado em Arroios, 45 m², 1.350 €/mês"
```

- It fetches the page and refuses (exit 1, nothing written) unless the quote is on it,
  word for word after the usual smoothing (case, accents, number formats). Quotes under
  25 letters are refused; quote more of the line. Repeat `--quote` for several figures on
  one page.
- Pages that need JavaScript: add `--browser` (headless Chrome at /opt/google/chrome/chrome,
  Playwright loaded from `~/concert_bot/node_modules`; override with `CHROME_PATH` and
  `PLAYWRIGHT_NODE_MODULES`).
- The raw page goes to `~/monsoon-evidence-archive/<sha256>.html.gz`, outside git
  (`--archive-dir` or `MONSOON_EVIDENCE_ARCHIVE` to change). The small record with the
  date, HTTP status, hash and an excerpt of about 400 characters each side of the quote goes
  to `data/evidence-snapshots/<city>/<component>-<sha12>.json` and is committed.
- `--wayback` also makes sure the Internet Archive holds a copy from the last 7 days,
  requesting one through Save Page Now if not (one request per 10 seconds). Use it for the
  rows that carry a number, not for bulk runs.
- Put the printed path in the evidence row as `"snapshot": "lisbon/rent-….json"` and date
  the row `YYYY-MM-DD`. `python3 scripts/build_costs.py check` (part of `npm run check`)
  fails for any row dated 2026-11-26 or later whose snapshot is missing or does not contain
  its quote. Older rows are grandfathered.
- Listing pages: `collect_evidence.py fetch --browser --url … --text-out page.txt` saves the
  page once and prints its sha256; read the listings from the text, then
  `snapshot --from-archive <sha256> --quote … --quote …` records them without a second page
  view. Measured rent samples live in `data/rent-samples/<slug>.json`
  (`scripts/summarize_rent_samples.py` computes the summaries; method in
  `docs/research/2026-11-26-rent-sampling-trial.md`).
- Do not use a portal whose terms or robots.txt forbid automated access; record by hand
  from a normal browser session instead and keep a screenshot.

## 3. Climate/air hold-backs for a new city

The criteria in `docs/data-changes/2026-10-03-climate-air.md` apply, adapted because a new
city has no previous value (`seed_holdbacks.new_city_holds`):

- **pending** — no station and no ERA5 yet → pending.
- **who-scale** — CAMS→WHO factor outside [0.6, 2.0] without a cited override in
  `data/air-overrides.json` → PM2.5 pending.
- **highland** — highland/complex terrain without a station → humidity and night lows pending.
- **station-vs-era5** — station and ERA5 disagree by ≥ 4.5 °C on average → temperature pending.
- **trop-rain** — tropical ERA5 rain days where the provisional threshold changes the answer
  by more than 4 days (days ≥ 1 mm vs ≥ the fitted threshold) → those months pending.
- **manual** — `climateAir.manualHolds` in the city file (e.g. a smog season the model misses).
- *shape* and *material* need a previous value and do not apply; the confidence label
  (station = Measured; ERA5/CAMS = Modelled, medium/low) carries that uncertainty.

The ERA5 rain thresholds and the ERA5-vs-station skill table are frozen in
`data/climate-calibrated.json`; `calibrate_climate.py --refit` is a methodology change that
moves other cities and needs its own data-change entry.

To check a candidate before researching: does a station match? Run
`python3 scripts/build_station_normals.py` after creating a minimal `data/cities/<slug>.json`,
or look up the WMO composite files cached under `data/raw/wmo-normals/`.

## 4. Confidence rubric

| Label | Climate / air | Cost items | Safety |
|---|---|---|---|
| **Measured** (high) | WMO station ≤ 20 km and ≤ 100 m height difference; PM2.5 scaled to ≥ 2 recent WHO years within 10 km | A primary source states the figure (operator, fare table, listing-portal statistics) | Homicide from WB/UNODC or a cited city figure |
| **Modelled** (medium) | Station ≤ 35 km / 200 m; ERA5 in lowland/coastal cells; PM2.5 scaled to older or fewer WHO years | Reputable secondary source, or derived from primary data with stated assumptions | WHO GHO modelled homicide |
| **Editorial estimate** (low) | Raw CAMS; ERA5 rain days; anything held back | Aggregator sites, a single anecdote, or our own estimate | `crimeAdj`, `visitorAdj`, women's adjustment |

Rate cost items `low` when that is the honest answer.

## 5. Checklist

- [ ] Advisory for the city's own area below Level 3; date and URL recorded.
- [ ] Station or lowland ERA5 available; country homicide rate in `data/worldbank-homicide.json`.
- [ ] `data/cities/<slug>.json` valid (`python3 scripts/city_inputs.py <slug>`).
- [ ] Every URL opened; quotes short; editorial values have rationale + comparables.
- [ ] Cost evidence: eight components, one receipt each, honest confidence (some `low` is normal).
- [ ] Events: months verified, tiers per rubric, no invented blurbs.
- [ ] `python3 scripts/add_city.py <slug>` exits 0 (not pending); invariant printed.
- [ ] Sceptical-traveller pass: monthly scores, best months, cost and safety next to two
      comparable cities look right; fix inputs that are clearly off and say what changed.
- [ ] `python3 scripts/add_city.py --check` passes; data-change entry + changelog entry written.

## Legacy scripts

The 111 original cities still bake through the older all-city scripts; those now skip any
city that has a `data/cities/` file, so they cannot overwrite a new city.
`scripts/build_safety_inputs.py` and `scripts/add-coords.js` are retired (they refuse to
run): the first would overwrite `data/safety-inputs.json` with values that predate
`womensAdj` and the v4 field names; the second re-serialised every float in `travel-data.json`. `safety_v4.py` (which replaced `safety_v3.py` on 2026-12-07; see
`docs/data-changes/2026-12-07-safety-v4.md`) rebuilds the safety object of every legacy city from
`data/safety-inputs.json`, recomputes the month scores and keeps `safety.narrative`.
