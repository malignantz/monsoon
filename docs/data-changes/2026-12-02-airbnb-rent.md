# Rent: month-long Airbnb price in 120 cities — 2026-12-02

Method and decisions: `docs/plans/2026-12-02-airbnb-full-pass.md`. Pass `2026-12-flex`, summary
`data/rent-samples/airbnb-monthly/2026-12-flex.json`.

## What changed

- Rent in 120 of 121 cities is the 40th percentile of the pass: one month, flexible dates in
  February or March 2027, entire studio or one-bedroom, within 15 km of the centre (Phuket 30 km),
  price before taxes. 12 to 35 listings per city.
- Applied with `python3 scripts/rent/apply_airbnb_pass.py 2026-12-flex --write`, then
  `scripts/build_costs.py build` and `scripts/rebake_scores.py --write`. Each city's old rent
  component is kept in its cost-evidence file under `components.rent.previous`; the pass
  summary is under `components.rent.pass`.
- New rent against old: 1.10 to 3.29 times, median 1.97. Solo monthly total: median 1.46 times.
  Largest rent is Amsterdam, 4,289 (flat seasonal curve).
- Ipoh (7 listings, state `too-few`) is the one hand estimate: 1,000, set by Garrett on
  2026-12-03. The 7 kept listings gave a 40th percentile of 750, too few to use directly; a few
  month-long places sit around 800, and 1,000 leaves some room. Recorded under
  `components.rent.estimate`, with the old 310 (June 2026) under `components.rent.previous`;
  `apply_airbnb_pass.py` never overwrites a rent that carries `estimate`. The city sheet labels
  it "estimate" and says why. Solo monthly total 1,517 (was 842); it ranks 15th on Best Value
  in February at the default cost weight and 11th at cost weight 1. Left at 310 it was 4th and
  1st, because it sat far below every measured city.

## Seasonality

The hand-set `accomSeasonality` curve still sets the other months. `build_costs.py` rescales
it so February and March average 1.0, so those months show the measured price and the rest
keep the curve's relative swing. Cities with steep summer curves now reach well above the
measured price in summer (Ohrid 2.96 times, Sarandë 2.48, Chania 2.14, Kotor 2.06, Split 1.94).
The four-month pass in the plan replaces these curves.

## Knock-on changes

- Budget steps: solo 2,000 to 4,000 (was 1,500 to 3,000), couple 2,500 to 5,000 (was 2,000
  to 4,000), shared by the filter bar and My year. Saved or linked caps round up to the next step.
- Best Value ranks by Score ÷ cost^w, so a uniform rise changes no order; the shifts come from
  cities rising by different factors. February top 10 (w = 0.1) before: Mérida, Nha Trang,
  Da Lat, Agadir, Las Palmas, Boquete, Querétaro, Costa Adeje, Ipoh, Hoi An. After: Nha Trang,
  Da Lat, Mérida, Agadir, Querétaro, Las Palmas, Boquete, Cuenca, Da Nang, Oaxaca.
  July before: Novi Sad, Ohrid, Cluj-Napoca, Agadir, Plovdiv, Cuenca, Sarajevo, Ljubljana,
  Gdańsk, Brno. After: Novi Sad, Cluj-Napoca, Cuenca, Agadir, Sarajevo, Plovdiv, Porto, Ohrid,
  Gdańsk, Brno.
- Scores (weather, air, safety, season, events) do not use cost and are unchanged.
