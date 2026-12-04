# Rent by month from four Airbnb windows — 2026-12-04

Method: `docs/plans/2026-12-02-airbnb-full-pass.md`. Earlier step: `2026-12-02-airbnb-rent.md`.

## What changed

- February–March rent was re-applied from the deeper pass (four result pages per city instead of
  two), summary `data/rent-samples/airbnb-monthly/2026-12-flex.json`. 16 cities moved more than
  10% (Seville +25%, Ohrid and Copenhagen +17%/+16%, Puebla -15%, Mendoza -13%, Valletta -13%).
  Ipoh keeps the hand estimate of 1,000.
- The 12 monthly rent multipliers (`accomSeasonality.values`) now come from three more passes, each a
  flexible one-month stay: May–June, August–September, October–November (two pages per city, so
  noisier, roughly plus or minus 15%). February and March stay 1.0. May and June use the May–June
  rent divided by the February–March rent, and the same for August–September and October–November.
  April is the midpoint of 1.0 and May; July is the midpoint of May and August. December and
  January could not be measured (Airbnb only offers next month's leftover inventory), so they follow
  a straight line from October–November back to 1.0, times the old hand curve's own holiday bump
  (kept between 0.9 and 1.4).
- A window counts as measured only when it and February–March both have 12 or more listings. A
  window that does not uses the old hand curve's ratio (kept between 0.8 and 1.5) and is marked
  "measured: false" in the city's file. 32 city-windows in 18 cities fell back this way.
- Every value is kept between 0.7 and 2.5 and rounded to two decimals. Split's summer reaches the
  2.5 ceiling.
- Each city's old curve is kept under `accomSeasonality.previous`; the per-window figures are under
  `accomSeasonality.windows`. Ipoh (hand estimate) and the six cities outside the pass keep their
  old curves.
- Alicante and Costa Adeje: the Digi Spain SIM line goes back to its previous source and
  confidence (the Digi page does not say prepaid or contract); figure unchanged at 11.
- Ipoh's static page now says the rent is a hand estimate from the 7 month-long listings found.
- Methodology page and changelog describe the four windows in one paragraph.

## How to re-run

When the seasonal summaries are refreshed:

    python3 scripts/rent/apply_airbnb_pass.py 2026-12-flex --write      # only if the base summary changed
    python3 scripts/rent/apply_airbnb_seasons.py --write
    python3 scripts/build_costs.py build && python3 scripts/rebake_scores.py --write

Both scripts are safe to repeat: a second run with unchanged summaries changes nothing, and the
original hand curve under `previous` is never overwritten. Without `--write` they print what would
change.
