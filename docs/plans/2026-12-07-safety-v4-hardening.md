# Safety v4: shoring up the weak spots, then one release

Written 2026-12-07. Branch `feat/safety-v4`, preview https://feat-safety-v4.monsoon-24p.pages.dev.
Background and the full list of weak spots: `docs/data-changes/2026-12-07-safety-v4.md`.

## Goal

Release safety v4 to monsoon.fyi once, with every part that moves a score either measured,
or hand-set under a written rule with a link. Public scores should move one time, not twice.

## Order

Stages 1 to 4 change scores, so they happen before the release. Stage 5 is the release.
Stage 6 is upkeep that does not block it.

## Stage 1: research the everyday-crime adjustment for every city

The problem: `crimeAdj` (up to 15 points either way) was back-solved so that v4 roughly kept
the old hand judgement. 21 of 111 legacy cities sit at the limit (11 at +15, 10 at −15). It is the
largest unsourced part of the score.

The fix:

- Default is 0. A city moves off 0 only with evidence that has a link.
- Steps of 5 only (−15, −10, −5, 0, +5, +10, +15). Finer steps claim precision we do not have.
- A written rubric, the same for every city. Draft:
  - Evidence allowed: government travel advice that names the city or its region (US State
    Department, UK FCDO, Canada, Australia), national or city police statistics on theft and
    robbery where the page is fetchable, and the country's own victimisation survey if it has
    a city or regional cut.
  - −5: at least two governments name the city for pickpocketing, bag snatching or scams.
  - −10: named for street robbery or express kidnapping, or city theft/robbery figures well
    above the national rate.
  - −15: named for armed robbery or carjacking as a common risk to visitors.
  - +5 / +10: city or regional figures clearly below the national rate, from a fetched page.
    Advisory silence alone is never a reason to add points.
  - +15: not available. No evidence type we can fetch supports it.
- Two researchers per city working apart from the same rubric. Where they differ by more than
  one step, a third pass decides and the reason is recorded.
- Output: one record per city with the step, the rubric line that applied and the links, in
  `data/research/safety-v4/crime-adj/`. The site shows the links.
- `sanity_check.py` gains a rule: a non-zero adjustment without a link fails the check.

Cost: 121 cities × 2 short research runs on cheaper agents, four at a time. About one working
session. Source rules as always: no Numbeo, no sites that ban AI crawlers, nothing behind a
login or captcha.

Expected effect: cities now at +15 on old judgement alone (Mérida, Porto, Funchal and others)
fall back unless the evidence holds. Cities at −15 (Paris, London, Bangkok and others) mostly
have advisory text to support a negative step, though probably a smaller one.

## Stage 2: municipal homicide figures where a state stands in for a city

The problem: Guanajuato state (63 per 100k) is used for both Guanajuato city and San Miguel de
Allende. The same weakness applies, less sharply, to every city using a state or department.

The fix:

- Mexico: INEGI publishes deaths by homicide by municipality as open data. Compute a rate for
  each of the eight Mexican cities with the INEGI population for the same year.
- Rule addition: for a municipality under 500,000 people, use a three-year average and say so,
  because one year in a small place swings too much.
- Try the same for Antigua, Lake Atitlán, Boquete and San José (Costa Rica). Where no municipal
  figure can be fetched, the state figure stays, labelled as it is now.
- To confirm first: that the INEGI municipal table can be fetched and matches the state totals
  already in use. If not, the state figures stay and the write-up says so.

## Stage 3: bring the dated figures up to date

- Medellín: replace the 2023 figure with the official full-year 2024 or 2025 city figure.
- Montevideo: keep the department (it is the city), replace the three-year average with the
  latest full year if the Interior Ministry page is fetchable.
- Cape Town: check for a newer fiscal year.
- Taiwan homicide baseline: fetch a figure from the National Police Agency or the health
  ministry's cause-of-death tables, or mark it "unsourced" on the site.
- Road deaths: the World Bank series still ends at 2019 (checked 2026-12-07). WHO's newer
  estimates carry a non-commercial licence, so they stay out. No change to the data; the site
  shows the year next to the bar.
- Run `scripts/refresh_advisories.py` (71 of 121 advisory dates are over a year old).

## Stage 4: say what the survey part is, and tidy the screen

- The survey asks about violent crime and worry about it, country-wide. The bar is called
  "Everyday crime", which overstates it. Rename it to match (for example "Crime people
  report") and let the Stage 1 adjustment carry the theft-and-scams part, named as such.
- Hand tags such as Mérida's "very low crime" can contradict the level. Rule: tags are
  re-derived or removed when they disagree with the level; a check enforces it.
- Bar colours follow the same five levels as the label (a road bar at 63 currently shows red).
- Remove the unused `badge` field.
- No better measured source for theft exists under our rules (police theft counts are not
  comparable between countries). This stays a stated limit in the methodology.

## Stage 5: review and release

1. Re-bake, run `npm run check` and `npm run check:build`.
2. A short review sheet for Garrett: the 15 biggest movers against the live site, every city
   that changed level between today's preview and the final bake, and any pair that looks odd
   side by side.
3. New preview. Garrett says go.
4. Merge to `main`, `npm run deploy`, spot-check five city pages live, remove the worktree.
5. Update the write-up, the changelog entry and the Notion project row.

## Stage 6: upkeep, after release

- Yearly: refresh homicide, road and survey tables, re-run advisories. The check already
  flags figures older than the limit.
- Revisit the weights (45 / 40 / 15) only if the review sheet shows a pattern, not city by city.

## Decisions for Garrett

1. One release after Stages 1 to 4 (recommended), or release the current preview now and
   follow with a second change?
2. Adjustment default of 0 with no "+15": cities lose points they had on reputation alone.
   Acceptable?
3. Three-year averages for small municipalities.
