# Utilities counted as included in the Airbnb rent — 2026-12-04

What changed: a city's monthly total no longer adds the utilities line (electric, water, home internet) when its
rent is a month-long Airbnb price. That is all 121 site cities: 120 measured by an Airbnb pass
(`components.rent.pass`) and Ipoh, a hand estimate from the pass listings (`components.rent.estimate`). Utilities
are $0 in solo and couple totals, and `util` in `data/travel-data.json` is 0 for every city.

Why: a month-long Airbnb price normally covers electricity, water and internet, so adding a separate utilities
amount (median $110 a month) counted them twice. Some hosts, mostly in hot climates, bill electricity by the meter
on long stays, so a heavy air-conditioning user may pay extra; the methodology page says so.

Mechanism: `utilities_included()` in `scripts/build_costs.py` is true when the rent has a `pass` or `estimate`.
`components_totals()` then leaves utilities out and `derive()` returns `util = 0`. The evidence files are
untouched: `components.utilities` keeps its figure, source and confidence. `scripts/split-data.mjs` marks that item
`included`, drops it from the lowest-confidence calculation, and the city sheet shows it as "Included" with the
researched figure as context. The six evidence-only cities not on the site, and the template, have no Airbnb rent
and still count utilities.

Size of the effect (solo, 121 cities): the monthly total fell by $115 at the median (range $50 to $215), 4.4%
at the median (range 2.3% to 9.6%). Largest percent drops: Gdańsk 9.6%, Paphos 7.3%, Riga 7.0%, Cluj-Napoca 6.9%,
Sarandë 6.8%. Cheap cities moved up a little in Best Value; the top 15 for February and August keep nearly the same
order (August: Gdańsk and Brno swap places, as do Sofia and Bucharest, and Málaga and Vienna).

How to reverse: make `utilities_included()` return `False` (or delete its use in `components_totals()` and
`derive()`), then run `python3 scripts/build_costs.py build` and `python3 scripts/rebake_scores.py --write`. To
count utilities for a local-lease figure later, use the stored `components.utilities.usd` per city. Revert the
copy in the city sheet, methodology page, changelog and SEO text (`src/seo/derive.js`, `src/seo/entry.js`) with it.
