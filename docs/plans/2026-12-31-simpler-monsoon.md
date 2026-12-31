# Simpler Monsoon (2026-12-31)

Goal: make monsoon.fyi easier to use. Garrett's words: "easier to use, more intuitive, perhaps simpler". He gets confused using his own site. This plan answers each thing he named, plus what the audit of the live site found.

Branch: `feat/simpler-2026-12-31`. Releases go to preview.monsoon.fyi only. Production waits for Garrett's word.

## 1. Decisions (Garrett, 2026-12-31)

1. **Home screen**: rebuild on the merged design from 2026-12-25 (`design/intuitive-2026-12-24`, folder `design-lab/final`, steps in `design-lab/PLAN.md`).
2. **One score for everyone**: the Balanced / Livability / High season choice is retired. The badge always shows the same 0–100 Score. Best Value is never shown as a number.
3. **Several saved plans**: a shared link opens as a preview and is saved beside your own plans. Nothing is overwritten.
4. **Tutorial**: a short first-visit intro that can be dismissed, a rewritten "How it works" page reachable from the top on every screen, and small plain explanations next to the score and the filters.
5. **Stay limits in Settings**: a switch for the Schengen 90/180 warning and a switch for the 183-days-in-one-country warning. Both on by default.
6. **Swimming**: a personal switch in Settings. On: swim marks and sea temperature show on cards, rows, the city page and My year. Off: none of it shows. Off for new visitors.

## 2. What was wrong (from the audit of the live site)

| # | Problem | Fix in this plan |
|---|---|---|
| 1 | One badge shows four different numbers (Score, Best Value, lens, women's safety) | §4 one score |
| 2 | Best Value breaks its own filters (a "Score 85+" filter with cards reading 81–84) | §4 |
| 3 | A shared link silently takes over My year; "Save a copy" overwrites your plan | §6 plans |
| 4 | Two filter systems with different names (Cities, My year) | §5 filters |
| 5 | The lens has three names and two homes | §4 (retired) |
| 6 | "Add to year" picks the months for you; no way to move a stay | §6 |
| 7 | The Schengen pill opens a city picker; the check cannot be switched off | §7 |
| 8 | Swim wording gives the wrong reason ("too cold now" at 90°F) | §8 |
| 9 | No filter for "warm" (only a maximum high) | §5 |
| 10 | Clear, Remove and "Use this year" have no undo | §6 |
| 11 | Help differs by screen width; on a phone it is only in the footer | §9 |
| 12 | Settings mixes things that change scores with things that only change display | §7 |

## 3. Words (one vocabulary, used everywhere)

| Use | Never use |
|---|---|
| **Cities** (the home view) | This month, Explore, Ranking |
| **My year** (the planning view) | Route, Itinerary, Trip |
| **plan** (one saved year; you can have several) | route, itinerary, trip |
| **stay** (one city for one or more months) | stop, leg |
| **favorite** (a starred city) | saved city, shortlist |
| **Score** (0–100, the same for everyone) | QoL, Best Value number, index |
| **great / good / okay / poor** (the four colours) | band, tier |
| **filters** (they only hide cities) | refine, lens, optimize for, ranked for |
| **Share this plan**, **Shared plan**, **Save to my plans** | Save a copy, Keep it, Show my year |
| **Stay limits** (the two day-count warnings) | visa-legal, compliance |
| **Swimming**, **sea temperature** | swimmable, SST |

Style for all text on screen: short sentences, plain words, sentence case, no em dashes, no jargon. Say what a control does, not what it is called inside the code.

## 4. One score

- `qolFor(city, month)` always uses the Balanced weights (weather 35, safety 24, air 18, season 13, events 10) with the safety floor. A third argument is accepted and ignored, so old callers keep working during the build.
- The lens picker is removed from Settings, the Cities toolbar and My year. A saved lens in `atlas.prefs.v1` is ignored.
- The score badge always shows the Score with its colour and word. No badge shows Best Value.
- Cards are grouped by colour (great, good, okay, then the rest behind "Show all"), cheapest first inside each group. There is no sort control on the cards view. The table view sorts by its column headers and has no Best Value column.
- Old links with `sort=value` or `cw=` still open; those keys are read, ignored and dropped on the next URL write. `CostWeight.svelte` and `valueWin.js` go away from the Cities view. `valueFor` stays as an internal function for the "best value" planning style in My year.
- Women's safety is the one setting that changes scores. When it is on, Cities and My year show a removable tag: "Scores include women's safety".
- The Score filter ("Score at least: okay 65+, good 75+, great 85+") now always agrees with the badge.
- Methodology, How it works, About and the changelog say this plainly: one score, the same for everyone, filters never change it.

## 5. One filter list

One registry (`src/lib/filters.svelte.js`) serves both views with the same names, options and component. The two views keep separate values: Cities filters live in the URL, My year filters are saved on the device.

| Group | Filter | Key | Where shown |
|---|---|---|---|
| Budget | Budget (per month; the menu also switches one person / two people, the same switch as in Settings) | `b` | main row |
| Where | Regions, with named places | `region` | main row |
| Weather | Daytime high at least (new, "warm") | `warm` | More filters |
| Weather | Daytime high at most | `hi` | More filters |
| Weather | Rain days at most | `rain` | More filters |
| Swimming | Can swim this month | `swim` | main row when Swimming is on, else More filters |
| Swimming | Sea at least (new) | `water` | More filters, only when Swimming is on or the filter is set |
| Air and safety | Air quality | `air` | More filters |
| Air and safety | Safety at least | `safety` | More filters |
| Stay limits | Outside Schengen | `ns` | More filters, only when the Schengen warning is on or the filter is set |
| Score | Score at least | `score` | More filters |
| Mine | Favorites only | not in URL | More filters |
| Language | English-friendly (My year only; data is editorial) | not in URL | More filters in My year |

Rules:

- Every old URL key and value keeps working and gives the same cities as before.
- Filters only hide cities. The status line says so in numbers: "64 of 121 cities match. Clear filters".
- Each set filter shows as a removable tag. Menus show how many cities each choice leaves.
- In My year a stay passes when every month of the stay passes. Old saved My year filters (`atlas.route.filters.v1`) are moved over once, always toward the looser choice.
- A set swim filter (also from an old link) shows swim information for that visit even when the Swimming switch is off.

## 6. Plans and sharing

**Saved plans.** Storage key `atlas.plans.v1`: `{ v: 1, currentId, plans: [{ id, name, stays, updated }] }`. The first load builds it from `atlas.route.v1`. The current plan is mirrored back to `atlas.route.v1` so an older build still finds it. Up to 12 plans. `route` stays the live object for the current plan, so existing code keeps working.

**Plan switcher** in My year: the plan's name with a menu: switch plan, new plan, rename, duplicate, delete. An unnamed plan shows as "My year".

**Shared links** (`?i=`, format unchanged, see `docs/itinerary-sharing.md`):

- Always open as a read-only preview titled "Shared plan" (plus its name). Never adopted automatically.
- Buttons: **Save to my plans** (adds it as a new plan, opens it, removes the share keys from the URL; a toast confirms "Saved to your plans. Your other plans are unchanged." with Undo) and **Close** (back to your own plan; for a first-time visitor: "Start my own year").
- If the same stays are already saved: "You already have this plan" and **Open it**.
- One quiet line under the title: "Prices show for one person in US dollars. Change in Settings." (uses the visitor's own settings), so the receiver knows why numbers can differ from the sender's.
- Adding a city while previewing still goes to your own current plan, and the toast says so.

**Undo.** Clear plan, Remove stay, Replace with an example year, Fill the open months, Delete plan: each shows a toast or banner with Undo that lasts until the next change or a reload. No confirm dialogs.

**Add to my year.** One small panel used from cards, rows, the city page and the comparison: choose the start month (the viewed month by default) and the length (1 to 6 months, 1 by default; taken months are marked), see which plan it goes to, confirm. The toast offers Undo and "Open My year".

**Move a stay.** In My year each stay has Edit: change the start month or the length in the same panel.

**Empty My year** shows an example year from `planYear` with "Use this example" and "Start empty". The planner options sit behind one button, "Change this plan".

## 7. Settings

Changes apply at once. No Save button.

1. **Who is traveling**: One person / Two people. "Sets which prices you see."
2. **Display**: Temperature, Currency, Appearance. "These change how things look. They never change scores."
3. **Scores**: Include women's safety. "The only setting that changes scores."
4. **Stay limits**:
   - "Schengen 90/180 warning": "Warn me when a plan has more than 90 days in the Schengen area in any 180 days. Turn off if you have an EU passport or residence permit."
   - "183 days in one country": "Warn me when a plan puts 183 days or more in one country, the usual mark for tax residency."
5. **Swimming**: "Show swimming and sea temperature." "Adds swim marks and sea temperature to cities and plans."

New fields in `prefs` (saved in `atlas.settings.v1`): `schengenWarn` (default true), `residencyWarn` (default true), `swim` (default false).

When the Schengen warning is off: no Schengen counter, pill, notes or marks anywhere; the planner does not hold a plan to 90/180; the "Outside Schengen" filter and planning style are hidden; the plan text export leaves the line out. When the 183-day warning is off: no days-per-country rows or warnings; the planner does not hold a plan under 183 days. With a warning on, its pill explains the rule in one short panel with a "This doesn't apply to me" link that turns the switch off.

## 8. Swimming and sea temperature

**Data** (branch `feat/sea-temp`): monthly sea temperature for every city with a sea swim spot, from NOAA OISST v2.1 monthly averages (1991–2020, about 25 km grid), read at the nearest sea cell to the named beach. The finer ESA SST CCI climatology was planned but not used: its host's robots.txt disallows robots. Stored as `swim.water.c` (12 values in °C). Lakes, rivers and cenotes get no number. Helper module `src/lib/water.js`. Method and checks: `docs/data-changes/2026-12-31-sea-temperature.md`.

**Display, only when Swimming is on** (or a swim filter is set):

- Cards and rows: one small chip, "≋ 24°C", strong in a swim month and muted outside it. Lake, river and cenote cities show "≋ lake" and so on in swim months only.
- City page: a Swimming block with the spot's name, the swim season, twelve months of sea temperature, and one plain line for the chosen month.
- My year: each stay shows its sea temperature range.

**Words for the chosen month** (fixes the "too cold now" error): in the swim season, "Good for swimming in July. Sea about 29°C (bath-warm)." Outside the season with sea under 20°C, "Sea about 14°C in January: cold." Outside the season with warmer sea, "Outside the usual swim season" plus the city's own note (rough seas, monsoon, jellyfish). Never give cold as the reason when the sea is warm. With no number, "Outside the usual swim season."

**When Swimming is off**, the city page of a swim city has one quiet link: "Show swimming and sea temperature", which turns the switch on.

Temperature words: under 16 cold, 16–17.9 bracing, 18–19.9 cool, 20–24.9 comfortable, 25–28.9 warm, 29 and up bath-warm.

## 9. Tutorial and help

- **Intro** on the first visit, above the city list, dismissed with "Got it" and never shown again: three short lines. (1) Pick a month. (2) Green cities are good that month; the number is a Score out of 100. (3) Add cities to My year to plan twelve months. Plus a "How it works" link.
- **Header on every width**: Cities, My year, a "How it works" button, the Settings gear.
- **How it works** rewritten in the §3 words: the Score and what is in it; the colours; filters only hide cities; My year, plans and sharing; stay limits; swimming; where the numbers come from.
- **Next to the score**: a small "What is this?" that says in three lines what the Score is, that it is the same for everyone, and that filters do not change it.

## 10. Home screen (Cities)

Built per `design-lab/PLAN.md` with the changes above: heading "Where to be in December."; twelve named months; the filter row (Budget, Where, Can swim when Swimming is on, More filters, search); the status line with tags; cities grouped great, good, okay with "Show all" for the rest; one card markup with name, year strip, one-line finding, price and one score badge; the two-city example with a route line; the table and the comparison still reachable from a small "More ways to look" link. Old links (`m`, `b`, `region`, `swim`, `hi`, `rain`, `air`, `safety`, `ns`, `score`, `city`, `view`, `compare`, `layout`, `sort`, `cw`, `i`, `n`) all still open.

## 11. Build order and who owns which files

Agents work in their own git worktrees and commit to their own branches. Nobody edits a file another workstream owns; needs across streams go in the agent's final report.

**Wave 0 (data, runs alongside)**: `feat/sea-temp`. Data, `scripts/sea_temp.py`, `src/lib/water.js`, sources, docs.

**Wave 1 (foundation, one agent, on `feat/simpler-2026-12-31`)**: logic only, no visual redesign. `data.svelte.js` (new prefs, one score, planner rules), `filters.svelte.js` (registry for both views, new filters, value stores, counts, migration), `planner.js` (thin wrappers over the registry), `route.svelte.js` + new `plans.js` (several plans, undo), `urlState.js`, new `monthText.js`, a plain working `FilterBar.svelte`, tests wired into `npm run check`. The app must still build and run after this wave with the old screens.

**Wave 2 (four agents in parallel)**:

| Stream | Branch | Owns |
|---|---|---|
| A. Cities | `simpler/cities` | `ThisMonth.svelte`, `FilterBar.svelte`, `MoreFilters` (from `RefineSheet`/`FilterControl`), `MonthPicker.svelte`, `MonthStrip.svelte`, `Legend.svelte`, `CityCard.svelte`, `CityTable.svelte`, `CityPair.svelte`, `Intro.svelte`, `Dropdown.svelte`, `CostWeight.svelte`, `valueWin.js`, `stripSummary.js` |
| B. My year | `simpler/year` | `App.svelte`, `MyYear.svelte`, `yearPlan.js`, `exportText.js`, `PlanSwitcher.svelte`, `AddToYear.svelte`, `StayLimits` panel |
| C. Settings and help | `simpler/help` | `Settings.svelte`, `HowTo.svelte`, `Methodology.svelte`, `About.svelte`, `ScoreInfo.svelte`, `changelog.js`, `README.md`, `src/seo/*` and `scripts/seo/*` wording |
| D. City page | `simpler/city` | `CitySheet.svelte`, `CompareSheet.svelte`, `CompareTray.svelte`, `compare.js`, `Sources.svelte`, `SwimBlock.svelte`, `WaterChip.svelte` |

Shared modules from wave 1 are read-only in wave 2. A change needed there is reported, not made, unless it is a plain bug fix of a few lines, which is then listed in the report.

**Wave 3**: merge the four streams, remove leftover shims, run `npm run check` and `npm run check:build`, test in a browser at 320, 390, 768, 1200 and 1366 wide in light and dark with keyboard, Back and Escape, run the old-link set, an independent review, fixes, then `bash scripts/deploy.sh preview`.

## 12. Done means

- The badge shows the same number for a city and month wherever it appears, and it agrees with the Score filter.
- Every old link in §10 opens and shows the same cities as before (order may differ on the cards view).
- A shared link never changes a saved plan without a press of "Save to my plans".
- Both stay-limit switches work in every place listed in §7, on and off.
- With Swimming off, no swim mark or sea temperature shows anywhere except the one link on the city page. With it on, cards, rows, the city page and My year show them, and no warm sea is called cold.
- The words in §3 are the only ones used.
- `npm run check` and `npm run check:build` pass. No console errors at any tested width.
- Existing scores, prices and climate numbers are unchanged by the data work.

## 13. After the preview

- Garrett tries preview.monsoon.fyi and gives the word for production.
- Compare the share of visitors who change something or open a city with the baseline from 2026-12-25 (51% did nothing, 20% used a filter, 29% opened a city).
- Not in this plan: accounts or syncing plans between devices, per-passport visa rules, lake and river temperatures.
