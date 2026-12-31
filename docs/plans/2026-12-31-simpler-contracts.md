# Simpler Monsoon: shared module contracts (wave 1)

Reference for the wave 2 screen streams. Everything here is on `feat/simpler-2026-12-31`; these modules are read-only in wave 2 (plan §11). Tests: `npm run test:filters`, `test:plans`, `test:monthtext` (all in `npm run check`).

Words on screen follow plan §3. Colour keys in code stay `great | good | ok | bad` (the `band-*` CSS classes); the words people read are great / good / okay / poor (`BAND_WORD`).

## Settings and score (`src/lib/data.svelte.js`)

| Export | Meaning |
|---|---|
| `prefs.schengenWarn` (default `true`), `prefs.residencyWarn` (default `true`), `prefs.swim` (default `false`) | New Settings fields, saved by `saveSettings()` in `atlas.settings.v1`. Change, then call `saveSettings()`. |
| `stayLimits()` → `{ schengen, residency }` | The two stay-limit switches. Gate every Schengen counter, pill, note and 183-day row on these. |
| `qolFor(city, m)` → number | The one Score (Balanced weights, safety floor, women's safety when on). |
| `SCORE_WEIGHTS` | `{ weather .35, safety .24, air .18, season .13, events .10 }`. |
| `band(score)` → `'great' \| 'good' \| 'ok' \| 'bad'` | Decided from the rounded Score (`scoreBand.js`, also `bandOf`, `isGood`, `roundScore`, `scoreAtLeast`), so a city shown as 85 is great. The Score filter compares the rounded Score too. |
| `stripCells(city)`, `routeStats(stays)` | Unchanged shapes. |
| `planYear(style, _, costWeight, { locked, anchors, rules })` | `rules = { schengen, residency }` defaults to `stayLimits()`. `schengen: false`: no 90/180 hold and no trimming for it. `residency: false`: a country may reach 183+ days. Return shape unchanged: `{ stays, added, legs, unmet, open }`. |
| `valueFor(...)` | Internal: only the planner's `'value'` style. Never show it as a number. |

## Filters (`src/lib/filters.svelte.js`)

One registry for both views. Every function takes the values object last; it defaults to `filterState` (Cities).

**Values**

| Export | Meaning |
|---|---|
| `filterState` | Cities values (`$state`), URL-backed (App loads it with `loadFilters`). |
| `yearFilters` | My year values (`$state`), saved in `atlas.year.filters.v1`. First load moves the old `atlas.route.filters.v1` over, toward the looser choice; the old key is never deleted. Nothing is written until a value changes. |
| `defaultFilterValues()` | Fresh `{ id: default }` for every filter. |
| `filterCtx(month)` → `{ month, party, currency, units, swim, schengenWarn }` | Context for options, tests, labels and visibility. |

**Registry**

`FILTERS` (registry order), `FILTER_BY_ID`. Each entry: `id`, `key` (URL key or `null`), `label`, `short?`, `legend?(ctx)`, `group`, `placement` (read it with `placementOf`), `views`, `visible?(ctx, values)`, `monthly`, `kind` (`'toggle' | 'select' | 'multi'`), `options(ctx)` → `[{ v, label }]`, `default`, `isActive(v)`, `test(city, ctx, v)`, `chipLabel(v, ctx)`, `glyph?`.

| id | key | label | group | placement | views | visible |
|---|---|---|---|---|---|---|
| `maxBudget` | `b` | Budget | budget | primary | both | always |
| `regions` | `region` | Where | where | primary | both | always |
| `goodValue` | `gv` | Good value | value | primary | both | always |
| `swimOnly` | `swim` | Can swim | swim | primary when `prefs.swim`, else more | both | always |
| `minWater` | `water` | Sea at least | swim | more | both | `prefs.swim` or set |
| `minHigh` | `warm` | Warm: daytime high at least | weather | more | both | always |
| `maxHigh` | `hi` | Not too hot: daytime high at most | weather | more | both | always |
| `maxRain` | `rain` | Rain days at most | weather | more | both | always |
| `air` | `air` | Air quality | airsafety | more | both | always |
| `minSafety` | `safety` | Safety at least | airsafety | more | both | always |
| `nonSchengen` | `ns` | Outside Schengen | limits | more | both | `prefs.schengenWarn` or set |
| `minScore` | `score` | Score at least | score | more | both | always |
| `favOnly` | none | Favorites only | mine | more | both | always |
| `englishOk` | none | English-friendly | language | more | year | always |

Value units: `maxBudget` USD (options are round steps in the visitor's currency), `maxHigh`/`minHigh` °F, `minWater` °C (20 / 24 / 27, labels in the visitor's units; `water=24` in the URL, `80f` also read), `regions` an array of region names. `minWater` reads `city.swim.water.c[m]`; a city with no number fails it.

**Functions**

| Export | Returns |
|---|---|
| `GROUPS` | `[{ id, label }]`: Budget, Where, Good value, Weather, Swimming, Air and safety, Stay limits, Score, Mine, Language (More filters sections, in order). |
| `filtersFor(view, ctx, values)` | `[{ filter, placement }]` offered in that view and visible now, registry order. |
| `placementOf(filter, ctx, values)` | `'primary' \| 'more'`. |
| `filtersIn(groupId)` | Entries in one of `GROUPS` (all views). |
| `applyFilters(list, ctx, values)` | Cities passing every set filter. |
| `monthPassesFilters(city, m, ctx, values)` | One month passes every set filter. |
| `stayPassesFilters(city, start, len, ctx, values)` | Every month of the stay passes (wraps Dec→Jan); replaces `planner.js` `stayPasses`. |
| `countFor(id, v, list, ctx, values)` | How many of `list` match with filter `id` set to `v` (its default = "Any") and the other set filters kept. For `regions` pass the array (e.g. `placeRegions(placeId)`); for a toggle pass `true`. |
| `activeFilters(ctx, values)` / `activeCount(ctx, values)` | Set filters (one removable tag each). |
| `chipText(filter, ctx, values)` | The tag text ("Up to $2,500", "Can swim in December", "Highs at least 75°F", "Southeast Asia"). |
| `setFilter(id, v, values)`, `clearFilter(id, values)`, `clearAllFilters(values)` | Mutate the values object. |
| `normalizeFilters(ctx, values)` | Re-snap after a party, currency or units change (toward looser). Run it in an effect on `ctx`. |
| `showSwim(values)` → boolean | `prefs.swim`, or a set `swimOnly` / `minWater`. Draw swim marks and sea temperature only when true. |
| `seaTempC(city, m)` → °C or `null` | The month's sea temperature, defensively read. |
| `budgetOptions(ctx)` | The budget steps (also `FILTER_BY_ID.maxBudget.options`). |

**Where** (named places; still `region=` with the old slugs)

| Export | Meaning |
|---|---|
| `PLACES` | `[{ id, label, regions, sub? }]`: anywhere, europe, s-europe, e-europe, nw-europe (sub-places of Europe have `sub: true`), se-asia, e-asia, turkey-central-asia, latin-america, africa, oceania, canada. |
| `placeLabel(values)` | "Anywhere", the place name, a single region's plain name (`regionName`), or "Several places". |
| `currentPlace(values)` | The matching place, or `null` for another mix. |
| `setPlace(placeId, values)` | Sets `regions` (unknown id or `'anywhere'` clears it). |
| `placeRegions(placeId)` | The `regions` value a place would set (for `countFor`). |
| `regionName(region)` | "Western Europe" for `'W Europe'` and so on. |

URL helpers (Cities only, used by `urlState.js` and App): `FILTER_KEYS`, `filtersFromQuery(q, ctx)`, `writeFiltersToQuery(q, values, ctx)`, `loadFilters(values)`.

## URL (`src/lib/urlState.js`)

Owned keys: `view m sort cw layout city compare` plus `FILTER_KEYS` (`region b score swim water hi warm rain air safety ns gv`). Passed through: `i route n from` and anything else. `sort` and `cw` are still owned (dropped on the next write) but never read or written. `OWNED_KEYS` and `PASSTHROUGH_KEYS` are exported; the filter test checks no key is used twice.

## Plans and undo (`src/lib/route.svelte.js`, pure helpers in `src/lib/plans.js`)

`route` (`$state { stays, name }`) is the live current plan: reading or assigning `route.stays` / `route.name` works as before. Storage: `atlas.plans.v1` = `{ v: 1, currentId, plans: [{ id, name, stays, updated }] }`, built on first load from `atlas.route.v1`, which keeps mirroring the current plan as `{ name, stays }`. Nothing is written until something differs from what was loaded. Stays are `{ key, start 0-11, len 1-12 }` and may wrap Dec→Jan.

| Export | Returns / meaning |
|---|---|
| `MAX_PLANS` | 12. |
| `planList()` | `[{ id, name, stays, months, current }]` in the order made. `name` may be `''`: show "My year". `months` = months filled. Reactive. |
| `currentPlanId()` | The current plan's id. |
| `switchPlan(id)` | Makes it current (`true` when it switched). |
| `newPlan(name = '')` | `{ ok: true, id }` or `{ ok: false, reason: 'limit' }`; the new plan becomes current. |
| `savePlan(stays, name = '')` | "Save to my plans": adds and switches; same result shape. Undo point `'save-plan'`. |
| `findSamePlan(stays)` | Id of a saved plan with the same stays (any order), else `null`. Check before offering Save: "You already have this plan". |
| `renamePlan(id, name)` | Trimmed, at most 60 characters. |
| `duplicatePlan(id)` | Copy right after it, named "Copy of …", made current; like `newPlan`'s result. |
| `deletePlan(id)` | `{ ok }`. The last plan leaves one empty plan; the current one hands over to its neighbour. Undo point `'delete-plan'`. |
| `clearPlan()` | `{ ok }` (`reason: 'empty'` when already empty). Undo `'clear'`. |
| `removeStay(stayRef)` | `stayRef` = the object from `route.stays` or its index. Undo `'remove'`. |
| `replaceStays(stays, { name })` | "Use this example". Stays are sanitized. Undo `'replace'`. |
| `moveStay(stayRef, { start, len })` | `{ ok: true }` or `{ ok: false, reason: 'overlap' \| 'range' }`. Undo `'move'`. |
| `addCity(key, { start, len })` | Unchanged result `{ ok, stay, start, len, bumped }` / `{ ok: false, reason: 'full' \| 'unknown' }`; now also undo `'add'`. |
| `fillRoute(added)` | Unchanged; now also undo `'fill'`. |
| `undoInfo()` | `{ kind, label }` or `null`, reactive. Labels: "Plan cleared", "Lisbon removed", "Plan replaced", "Porto moved", "Open months filled", "Plan deleted", "Saved to your plans", "Tokyo added". |
| `undo()` | Restores the state before that action (`true` if it did). |
| `dismissUndo()` | Drops the undo point. |

One undo level, shared. It disappears (`undoInfo()` → `null`) as soon as anything else changes the plans, including a plan switch or an edit through `route` directly, and it is not kept across reloads. `newPlan`, `duplicatePlan`, `renamePlan` and `switchPlan` record no undo point.

## Words for Cities (`src/lib/monthText.js`, pure)

`scores` is the city's twelve Scores, e.g. `city.months.map((_, m) => qolFor(city, m))`.

| Export | Returns |
|---|---|
| `MONTHS`, `MONTH_NAMES` | Short and full month names. |
| `BANDS`, `BAND_WORD`, `bandOf(score)`, `isGood(score)` | Colour keys, their words, score → key, great or good. |
| `groupCities(list, m, { score(c, m), cost(c, m) })` | `[{ band, word, heading, note, limit, rest, cities }]`, great → poor, empty groups left out, cheapest first. `rest: true` for poor (behind "Show all"). |
| `shownInGroup(group, open)` | How many to show before "Show all" (a group one over its limit shows whole). |
| `groupHeading(band, m)` / `groupNote(n)` | "Great in December" / "12 cities, cheapest first". |
| `statusText({ matched, total, good, month, filtered })` | "41 of 121 cities are great or good in December." / "64 of 121 cities match. 30 are great or good in December." / "No cities match these filters." |
| `finding(city, m, scores)` | One line for a card: "Warm and dry. Good through February, then heavy rains." |
| `outlook(city, m, scores)` | "Good through February, then …" / "Its last good month, then …" / "Good all year." / "Better from May." / "No month here scores as good." |
| `verdictText(m, score)` | "December is a great month here." |
| `reasons(city, m, { fmtTemp, safetyLabel, swim })` | `{ pro: [], con: [] }`. Pass `fmtTemp` from data.svelte.js, `safetyLabel` from safetyBands.js, `swim: showSwim()`. |
| `bestText(scores)` | "Best in May to July, 88. Weaker months: November to February." |
| `yearSummary(scores)` | The strip in words for screen readers (stripSummary.js). |
| `goodRunEnd(scores, m)`, `goodRunLength(scores, m)`, `nextGoodMonth(scores, m)` | First month after `m` that is not good (−1 none); good months in a row from `m`; next good month (−1 none). |
| `monthRanges(list)` | `[4,5,6,9]` → "May to July and October"; wraps; twelve → "every month". |
| `trouble(month)`, `hazardText(note)`, `skyText(month)`, `heatWord(°F)`, `wetWord(days)` | The building blocks above. |
| `swimLine(city, m, { fmtWater })`, `waterWord(°C)` | Plan §8 swim sentence for the chosen month ('' for a city with no swim spot); never calls a warm sea cold. |
| `plural`, `citiesText` | "1 city", "12 cities". |

## FilterBar (`src/lib/FilterBar.svelte`)

Props: `{ view = 'cities' | 'year', values, ctx, cities, month }`. `values` is `filterState` or `yearFilters`; `ctx` defaults to `filterCtx(month)`; `cities` is the list counts run over. Renders the primary filters as menus (Budget with the one person / two people switch, Where with named places, Can swim as a toggle when primary) and "More filters" grouped by `GROUPS`, each choice with its count. It emits nothing; it changes `values` through `setFilter` / `clearFilter` / `setPlace` and runs `normalizeFilters` after a party switch. Not wired into any screen yet. Tags and the status line come from `activeFilters`, `chipText` and `statusText`.

## Shims (removed in wave 3)

The wave 1 shims for the old screens are gone: `PRESETS`, `PRESET_ALIASES`, `normalizePresetKey` and every preset argument; `LEGACY_GROUPS`, `legacyFiltersIn` and the `legacyGroup` field; the old `planner.js` filter functions (only `COST_OPTIONS` and `RAIN_OPTIONS` remain; the old rule lives on in `scripts/test-filters.mjs` as the migration yardstick); `adoptRoute`, `undoAdoption`, `keepAdoption`, `adoption()` and `removeStayRef`; `mode` / `costWeight` in `readUrlState`, `COST_WEIGHT_STOPS`, `snapCostWeight`, `costWeightStop` and `CostWeight.svelte`. `planYear` keeps an unused second argument so its other positions hold; `generateRoute(style)` takes the style only.

## Sea temperature (`src/lib/water.js`, pure) and the swim mark

Data: sea swim cities carry `city.swim.water = { c: [12 monthly means, °C] }` (or `null` when no sea cell is near the beach); lakes, rivers and cenotes have no number. `city.swim` also has `body` (`sea | lake | river | cenotes`), `name`, `months` (1-12) and `note`.

| Export | Meaning |
|---|---|
| `waterYear(city)` | The twelve values in °C, or `null`. |
| `waterC(city, m)` | One month in °C, or `null`. |
| `waterBand(c)` | `{ id, label }`: Cold, Bracing, Cool, Comfortable, Warm, Bath-warm. |
| `formatWater(c, units)` | "24°C" / "75°F" (`units` = `prefs.units`, `'C'` or `'F'`). |
| `WaterChip.svelte` `{ city, month }` | The one swim mark for cards, rows and stays ("≋ 24°C", strong in a swim month, muted outside; "≋ lake" and so on in swim months only). Draw it only when `showSwim()` is true. |
| `swimLine(city, m, { fmtWater })` in `monthText.js` | The sentence for the chosen month. Pass `fmtWater: (c) => formatWater(c, prefs.units)`. |

## Shared words (`src/lib/scoreWords.js`)

`SCORE_HELP_TITLE`, `SCORE_HELP` (the three lines behind every "What is this?" next to a score; show them inside `ScoreInfo.svelte`), `SCORE_COLOURS`, `WOMENS_SAFETY_TAG` (the removable tag on Cities and My year while the setting is on; removing it sets `prefs.womensSafety = false` and calls `saveSettings()`), `INTRO_LINES`, `INTRO_SEEN_KEY`.

## Component props after wave 2 (the contract between streams)

Each stream writes its side to this table. The other side's file in your worktree is still the old one until the merge, so a prop you pass may be ignored there, and that is expected.

| Component (owner) | Props | Called by |
|---|---|---|
| `ThisMonth` (A) | `bind:month`, `bind:density`, `bind:visibleKeys`, `currentMonth`, `heroKey`, `openKey`, `onopen(key, el?)`, `comparing`, `compareKeys`, `oncompare(key)`, `oncomparemode()`, `onaddtoyear(key, month)`, `onresume()`, `onhowto()`. Gone: `mode`, `preset`, `keyHidden`, `costWeight`, `oncostweight`, `onsettings`. | App (B) |
| `CitySheet` (D) | `city`, `month`, `onclose`, `onmonth(i)`, `onstep(dir)`, `onaddtoyear(key, month)`, `onmethod()`, `compared`, `compareFull`, `oncompare`. Gone: `preset`. | App (B) |
| `CompareSheet` (D) | `keys`, `month`, `covered`, `onmonth`, `onremove`, `onclose`, `onopencity`, `onaddtoyear(key, month)`. Gone: `preset`, `costWeight`, `oncostweight`. | App (B) |
| `CompareTray` (D) | unchanged: `keys`, `onremove`, `onclear`, `onopen`. | App (B) |
| `Settings` (C) | `onclose`. Gone: `bind:preset`. | App (B) |
| `HowTo` (C) | `onclose`, `onmethod()` (opens Methodology), `onsettings()` (opens Settings). | App (B) |
| `Methodology`, `About` (C) | unchanged: `onclose`. | App (B) |
| `MyYear` (B) | B's own. | App (B) |
| `FilterBar` (A) | `view`, `values`, `ctx`, `cities`, `month` (fixed in wave 1). | ThisMonth (A), MyYear (B) |

`onaddtoyear(key, month)` no longer adds at once: App opens the one "Add to my year" panel (B), where the visitor picks the start month and the length. Cards, rows, the city page and the comparison only call it.

## Good value (`src/lib/goodValue.js`, pure; `goodValueAt` in data.svelte.js)

A mark, never a number; it never changes a Score. A city is Good value in a month when its rounded Score is 75 or more and its `cost1` (for one, US dollars) is at or under the cut: the cost at rank ceil(N/3) of all N cities that month, cheapest first. Equal prices pass together. Filters, party size and currency never change it. Test: `npm run test:goodvalue` (in `npm run check`).

| Export | Meaning |
|---|---|
| `goodValueAt(city, m)` (data.svelte.js) | The mark for the app (uses `qolFor` and every city). |
| `isGoodValue(city, m, score, list)`, `inCheapestThird(city, m, list)`, `valueCut(list, m)` | The rule; the cut is cached per list and month. |
| `GOOD_VALUE`, `GOOD_VALUE_RULE`, `goodValueLine(m)` | "Good value", the rule in one sentence, the city page line. |
| `GoodValueTag.svelte` | The quiet outlined tag (title and screen-reader text give the rule). Cards, board rows, the table, My year stays. |
| Filter `goodValue` (`gv=1`) | Main row in both views, a toggle with a ×. `sort=value` and `cw=` stay ignored. |
