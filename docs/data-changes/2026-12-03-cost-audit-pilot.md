# Cost-line audit, pilot on 8 cities — 2026-12-03

Cities: Lisbon, Chiang Mai, Mexico City, Kraków, Medellín, Cape Town, Tbilisi, Da Nang. Seven non-rent lines each
(utilities, groceries, eating out, transit, coworking, SIM, everything else): 56 lines. Rent was not touched.
Method follows `docs/adding-a-city.md` (snapshot every quote, USD conversion, confidence rubric) and
`docs/research/2026-11-26-data-methodology-plan.md` (primary sources first).

## Result

| City | Source improved | of which figure changed | Left as was | Of the left: nothing better found / blocked / not searched |
|---|---:|---:|---:|---|
| Lisbon | 1 | 0 | 6 | 6 / 0 / 0 |
| Chiang Mai | 0 | 0 | 7 | 5 / 2 / 0 |
| Mexico City | 2 | 1 | 5 | 0 / 1 / 4 |
| Kraków | 2 | 2 | 5 | 0 / 0 / 5 (coworking: one aggregator listing found, not adopted) |
| Medellín | 1 | 0 | 6 | 6 / 0 / 0 |
| Cape Town | 3 | 2 | 4 | 4 / 0 / 0 |
| Tbilisi | 2 | 0 | 5 | 5 / 0 / 0 |
| Da Nang | 1 | 0 | 6 | 5 / 1 / 0 |
| Total | 12 | 5 | 44 | |

"Improved" means the line now cites a page that is linked, snapshotted and dated 2026-12. 44 of 56 lines
kept their old source. "Nothing better found" means the researcher looked and only crowdsourced or blog pages
turned up (see Numbeo below). "Not searched" means the researcher ran out of budget; those lines are unaudited,
not confirmed.

Figures changed (all USD per month, solo; rates are open.er-api.com of 2026-12-03):

- Kraków transit 30 → 47: non-resident 30-day network pass PLN 193 (ztp.krakow.pl). Residents pay PLN 99.
- Kraków SIM 10 → 8: Orange prepaid PLN 31 / 31 days, 30 GB (orange.pl).
- Mexico City coworking 120 → 160, confidence low: workin.space (an aggregator) lists coworking from USD 139 ex-IVA
  across 10 offers; 139 + 16% = 161. Kept because all the listed offers sit above the old 120, but it is the
  weakest change in this batch. Replace it with an operator page when one can be fetched.
- Cape Town utilities 110 → 140: City of Cape Town domestic electricity tariff (300 kWh assumed) plus a fibre
  price read from a page that was not snapshotted plus a water estimate of ours. Confidence med; the fibre part
  has no snapshot and the water part is an assumption.
- Cape Town coworking 120 → 132: Ideas Cartel R2,000 per month plus 15% VAT (ideascartel.com).

Rejected after review: Kraków coworking 160 → 174 (one Regus listing on workin.space, within noise; reverted,
the page is kept as a cross-check row) and Tbilisi SIM 10 → 15 (the page shows 15 for unlimited and about 6 for
data-only, so 10 is kept and only the source changes).

Solo monthly totals that moved: Kraków 2166 → 2181 (+0.7%), Mexico City 2488 → 2528 (+1.6%), Cape Town 3153 →
3195 (+1.3%). No city moved more than 5%. Couple totals: Kraków 2902 → 2930, Mexico City 3288 → 3352, Cape Town
4104 → 4157. The other five cities did not move.

Transit lines re-sourced with the figure kept: Lisbon (Metro Lisboa 2026 tariff, Navegante metropolitano EUR 40,
municipal EUR 30; stored 42 is within 5%), Mexico City, Medellín, Cape Town (MyCiTi), Tbilisi. Da Nang
utilities cites the EVN tariff but only for the electricity part (about USD 29 of the stored 65); the line says
"partly verified" and the figure is unchanged.

## Numbeo

Numbeo was first used as a fallback and then withdrawn the same day: its terms ban automated collection and
require a paid licence for business use. Every line that had been re-sourced from it was put back to its
previous figure, source, date and confidence, and no Numbeo row or snapshot is in the branch (checked by grep).
Lines where Numbeo was the only candidate found, so the gap is open sources: Lisbon 5, Chiang Mai 5, Medellín 6,
Cape Town 4, Tbilisi 4, Da Nang 4. Mexico City and Kraków were not searched on four lines each (utilities,
groceries, eating out, everything else), so their count is unknown, not zero. Confidence on lines left as they
were was not changed.

## Which lines are easy and hard

- Easy: transit (operator fare pages, usually static HTML or a PDF) and SIM (operator prepaid pages). Coworking
  when the operator publishes a monthly price.
- Medium: utilities, when the tariff owner publishes a rate table; the basket is still an assumption.
- Hard: groceries (supermarket sites are JavaScript or return 403), eating out and everything else (no
  primary source exists; only blogs and Numbeo), coworking in cities where operators say "contact us" or show
  prices as images.
- Blocked, not worked around: AIS prepaid page (503), Tops supermarket (403), Claro Colombia (empty JS shell).

## Procedure for the other 113 cities

1. Open `data/cost-evidence/<slug>.json`. List each non-rent line with its source, date and whether an evidence
   row with a URL backs it. Weak = blog, aggregator, "estimated", no URL, dead link, or older than 12 months.
2. Look for the owner of the price: tariff owner, transit operator fare page, mobile operator prepaid page,
   coworking operator price page, supermarket shop, national statistics office. Do not use Numbeo (terms ban
   automated use). Do not fetch sites that disallow AI crawlers; do not work around 403, captchas or logins;
   record the line as blocked.
3. Snapshot before writing:
   `python3 scripts/collect_evidence.py snapshot --city <slug> --component <line> --url URL --quote "text on the page"`
   (add `--browser` for JavaScript pages; for PDFs quote the flowed text, e.g. table cells in reading order).
   It refuses a quote that is not on the page.
4. Convert with the open.er-api.com rate fetched that day, state the rate in the note, and round to whole USD.
5. Change `usd` only if the new source clearly supports another number for the same basket; otherwise keep it
   and update source, date and note. A line made of parts needs each part priced, or the note says "partly
   verified" and the figure stays.
6. Edit the component: `source` is the plain domain (the site links a line by matching that domain against
   `evidence[]` URLs and takes the first match, so put new rows first), `asOf` the month seen, `confidence` per
   the rubric in `docs/adding-a-city.md` section 4 (raise only on a better source; never lower because nothing
   better was found), and copy the old values to `components.<line>.previous` if the figure or source changed.
   Add an evidence row with the quote, URL, date `YYYY-MM-DD` and the printed `snapshot` path.
7. Run `python3 scripts/build_costs.py build`, `python3 scripts/rebake_scores.py --write`,
   `python3 scripts/sanity_check.py`, then `npm run check` and `npm run check:build`.
8. Log per line: old and new figure, URL, action (improved, changed, left, blocked, not searched), and
   how hard it was. Record solo and couple totals before and after; flag any city that moves more than 5%.

## Effort for all 121 cities

About 25 tool calls per city (range 20 to 35) for the 8 pilot cities, researcher side, with four researchers
working in parallel. One city yields about 1.5 improved lines out of 7, and 0.6 changed figures. Most of the
yield is transit, SIM and coworking; groceries, eating out and everything else are unlikely to improve without a
different kind of source (a priced basket from supermarket sites, or official price statistics). For 121 cities
that is roughly 3,000 calls for the same yield of 12 to 20 percent of lines. A transit, SIM and coworking only
pass would be cheaper and cover most of what can be sourced. Review time is separate: each changed figure
needs a human glance, and the Mexico City coworking and Cape Town utilities lines would have been questioned.
