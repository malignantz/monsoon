# Month-long Airbnb price: one pass over every city

Written 2026-12-02 for Garrett to approve. Nothing here has been built or run beyond the small tests listed under "What was tested". No site number has changed.

## Goal

One rent figure per city that means the same thing in all 121 cities: what a month in an entire studio or one-bedroom costs on Airbnb. Every city is measured the same way, in the same week, for the same stay dates. A city is never filled in from another source.

## The rule that protects comparability

- One method for the whole column. If a city cannot be measured, it shows "not enough data", not a number from somewhere else.
- All cities are collected in one pass (a few nights), and the site switches all of them at once.
- The same stay dates are used for every city in a pass.
- The pass is repeated as a whole. Airbnb prices are seasonal, so refreshing a few cities a day would compare one city's July with another's January.

## What is searched

For each city and each stay month:

- entire place, one adult, 30 nights starting on the 1st
- Airbnb's entire-place filter and "at least one bedroom" filter switched on
- prices shown in US dollars
- the first two result pages (about 36 listings)

Stay months per pass: February, May, August and November of the coming year. Four months gives a yearly figure and a real seasonal curve, which replaces the hand-set one.

Size of one pass: 121 cities x 4 months x 2 pages = 968 searches.

## What is kept from each result

A listing counts when all of these hold:

1. It lies within 15 km of the city's stored centre point. Each result carries coordinates, so this is checked on every listing.
2. Its description line says "1 bedroom", or gives beds with no bedroom count (that is how Airbnb shows a studio).
3. It has a monthly price breakdown.

Dropped: two or more bedrooms, and "N apartments available" blocks, whose size is unknown.

The price taken is the line "Price after discount", before taxes. Taxes are left out because Airbnb shows them in some views and not others; on the one listing compared both ways, the two views matched to the cent once the tax line was removed.

## The city figure

- Per month: the median of the kept listings. At least 12 kept listings are required; if fewer, two more pages are fetched once. Still fewer: that month is "not enough data".
- Yearly figure: the mean of the four monthly medians. A city needs all four months to get one.
- Also stored: the count, the 25th and 75th percentile, the search link and the collection date, so the site can show "based on N listings, checked on date".

## Guard against wrong places

"Málaga, Spain" returned listings from all over Spain with no error; "Malaga, Andalusia, Spain" returned Málaga. So:

- each city gets a fixed search name stored in the repo, reviewed once
- if fewer than half of a page's listings fall within 15 km, the search is marked wrong, the name is corrected by hand and the city is rerun
- a first dry run fetches one page per city for one month (121 searches) only to settle the names

## How it runs

- A plain script on the box drives the open-source Airbnb search server (MIT licence) with a seven-line change that adds the entire-place and bedroom filters. The change is in `scripts/rent/openbnb-filters.patch`. No Claude session is involved.
- The robots.txt check has to be switched off for search pages; Garrett approved that for this hobby use.
- Pace: one search every 20 seconds, one stay month per night. A pass takes four nights of about 80 minutes each.
- On any refusal or challenge page the script stops for the night and sends one notice. It does not retry.
- Fallback: the hosted OpenBnB service returns the same listings and prices at 2 cents a search (a full pass is about $19). It is reachable only through a Claude session so far.

## Where the data lives

- Raw search results: outside the repo, in `~/monsoon-evidence-archive/airbnb-monthly/<pass date>/`. They are not published.
- In the repo: one small summary per city and pass (count, median, percentiles, search name, link, date), appended and never overwritten, so every published number can be traced to a dated observation.
- The published figure is computed from the newest complete pass.

## Cadence

- Airbnb pass: twice a year, in January and July, each covering the four stay months above.
- Everything else (air quality, safety, other cost lines) can roll: a few cities each day, so each is rechecked once a year. Those do not swing by season, so rolling does not hurt comparison. That schedule is a separate note.
- A change of more than 15% from the previous pass is listed for Garrett in the pass summary before it publishes.

## What was tested

- Self-hosted, first trial: Lisbon, two pages and one listing page. Worked.
- Hosted, 2026-12-02: Lisbon, Sarandë and Málaga for 1 February to 3 March 2027. Medians about $1,745, $648 and $1,851 a month (Málaga from one page after the name fix).
- Self-hosted with the filter change, 2026-12-02: Lisbon and Málaga, one page each. The filters reached Airbnb and no rooms or hostel beds came back. The bedroom filter is a minimum, so two and three bedroom places still appear and are removed by rule 2.

Not yet tested: a run of more than a few searches from the box, the 12-listing minimum in small cities, and whether cleaning fees sit inside the monthly price.

## Decisions (Garrett, 2026-12-02)

1. The first pass uses one stay month: 1 February to 3 March 2027 (242 searches). Four months comes later.
2. When the figure goes live it replaces today's rent number.
3. Open: what to show for a city without enough listings. Garrett may want other data there; to be discussed. Until decided, nothing publishes.

The first pass is `2026-12-feb` in `data/airbnb-search.json`, run with `node scripts/rent/airbnb_pass.mjs 2026-12-feb <page>`.

## First pass result (run 2026-12-02)

- 242 searches from the box, no refusals. Summary per city: `data/rent-samples/airbnb-monthly/2026-12-feb.json`.
- 115 of 121 cities have 12 or more studio or one-bedroom listings. Short: Valencia 9, Tokyo 11, Osaka 11, Busan 8, Ipoh 5, Wellington 0.
- The new figure is higher than the stored rent in every city: 1.4 to 4.7 times, typically 2.3 times. City order mostly holds (rank correlation 0.87).
- Stability inside the method: for five cities pages 3 and 4 were fetched too. Their median was within 10% of pages 1 and 2 in every case (Lisbon 2,530 against 2,340; Sarandë 777 against 808).
- Not stable across settings: the hosted test the same day, without the bedroom filter, gave Lisbon about $1,700 and Sarandë about $620 for the same dates. Only half of the Lisbon listings were the same. Airbnb's default ordering changes with the filters, so the level of the number depends on the exact search. The cause is not established. Every pass must use identical settings, and numbers from different settings must never be mixed.
- Málaga needs a map box (the name returns Ronda). Phuket needs a 30 km radius. Both are recorded in `data/airbnb-search.json`.

## Stay-length and flexible-date test (run 2026-12-02)

Twelve searches, page one only (18 listings each), same filters as the pass. Raw files:
`~/monsoon-evidence-archive/airbnb-monthly/flex-test/`. Median of kept listings, US dollars:

| City | 30 nights fixed (the pass) | Flexible, one month in Feb or Mar | Monthly-stay mode, 1 Feb, 1 month | 35 nights fixed (1 Feb to 8 Mar) |
|---|---|---|---|---|
| Barcelona | 5,337 | 3,249 | 4,746 | 3,279 |
| Lisbon | 2,496 | 2,172 | 2,105 | 2,731 |
| Sarandë | 763 | 680 | 724 | 691 |
| Bangkok | 1,303 | 1,286 | 1,388 | 1,254 |

- Barcelona: the 30-night and 35-night searches share no listings at all. The 30-night search
  returns short-let flats priced by the night with a discount; the 35-night search returns a
  different, cheaper set. This fits Catalonia's rule that stays under 32 days need a tourist
  licence, but the cause was not checked against the listings themselves.
- Elsewhere flexible dates moved the median by 1% to 13%, on samples of 14 to 18.
- The server patch now takes `extraParams`, passed straight onto the search address
  (`date_picker_type=flexible_dates`, `flexible_trip_lengths[]=one_month`,
  `flexible_trip_dates[]=<month>`; `date_picker_type=monthly_stay`, `monthly_start_date`,
  `monthly_length`).
- Settled from the raw results: Airbnb's price line is a per-month figure whatever the night
  count (the same listing at 30 and 35 nights differs by about 1%, 32 shared listings), so
  nothing is scaled by nights. In flexible mode Airbnb picks a window of 28 to 32 nights for
  each listing inside the allowed months; most start on 1 February, some slide into March.
  The same listing is about 5% cheaper in flexible mode than at the fixed 30 nights.

## Definition changed to flexible month (Garrett, 2026-12-02)

This replaces the fixed 1 February to 3 March search and the median described above.

- Search: flexible dates, "one month", February or March 2027. Same filters as before.
  Reason: the site is for people who would move a trip by a week or two to save money, and
  exact dates nearly always cost more. People travelling for an event are not the audience
  for this figure.
- City figure: the 40th percentile of the kept listings, not the median. Stored as `p40Usd`
  beside the median, the quartiles and the cheapest listing.
- Still open: whether the 40th percentile is the right point. The trial figures are 1.5 to 3
  times the rent the site shows today, while the cheapest listing seen sits near today's
  figure in most cities. Garrett is spot-checking listings before this is fixed.
- Sample noise: page one alone and pages one and two together differed by about 15% in
  Lisbon (1,944 against 2,427). Two pages is the minimum.

Twelve-city trial, two pages, US dollars a month before tax:

| City | Site today | 40th percentile | Median | Cheapest | Listings kept |
|---|---|---|---|---|---|
| Siem Reap | 370 | 621 | 770 | 326 | 23 |
| Sarandë | 430 | 664 | 728 | 414 | 30 |
| Chiang Mai | 400 | 827 | 909 | 387 | 35 |
| Bangkok | 650 | 1,160 | 1,286 | 478 | 34 |
| João Pessoa | 380 | 1,182 | 1,298 | 666 | 16 |
| Kraków | 650 | 1,366 | 1,399 | 827 | 35 |
| Medellín | 700 | 1,375 | 1,521 | 777 | 21 |
| Mexico City | 850 | 1,758 | 1,837 | 937 | 26 |
| Málaga | 1,000 | 2,028 | 2,084 | 1,425 | 19 |
| Cape Town | 750 | 2,298 | 2,478 | 1,198 | 28 |
| Lisbon | 1,500 | 2,427 | 2,620 | 1,331 | 33 |
| Barcelona | 1,400 | 2,721 | 2,834 | 1,922 | 21 |

The full pass is `2026-12-flex`, started 2026-12-02 from the box at one search every 45
seconds (Garrett asked for a slow pace). Run with
`node scripts/rent/airbnb_pass.mjs 2026-12-flex <page>`, then
`python3 scripts/rent/summarize_airbnb_pass.py 2026-12-flex --write`.

## Local price as a second figure (discussion, 2026-12-02)

Not decided and nothing collected. Recorded so the reasoning is not lost.

Garrett looked up Barcelona one-bedroom rentals on Idealista, sorted cheapest first, 551
listings, and sent three of them:

| Position | Price a month | What it is |
|---|---|---|
| 7 of 551 | EUR 850, plus EUR 150 utilities | Seasonal rental, El Raval, furnished, two months' deposit, agency fee and tax extra |
| not placed | EUR 900 | Habitual-residence lease, El Putxet, rent-capped (stressed-area index EUR 637.82) |
| 222 of 551 (40th percentile) | EUR 1,550 | Temporary rental, La Bordeta, one month's deposit; the ad requires "reliable justification for the temporary nature of the stay" |

- Barcelona's local 40th percentile, EUR 1,550, is about 60 to 65% of the Airbnb flexible
  40th percentile (USD 2,721).
- The 551 mixes long leases and seasonal rentals, furnished and unfurnished. It is the price
  of all one-bedrooms, not only those a visitor can sign.
- Seasonal rentals can be as cheap as capped leases, but come with strings: deposit, agency
  fee, utilities on top, proof that the stay is temporary, usually a viewing in person.
- Working view: one figure cannot serve both cases. Airbnb is what anyone can book from
  abroad for a month. The local figure is what someone on the ground pays for two months or
  more if they pass the landlord's checks. If both are shown they are labelled as such and
  never blended.
- The obstacle is collecting it the same way everywhere. Idealista covers Spain, Italy and
  Portugal only and answers scripts from the box with a captcha, which will not be worked
  around. It publishes price reports and sells a data service; neither has been checked.
- Next step when picked up: scout what is openly published per country before collecting
  anything. This may also answer decision 3 (cities without enough Airbnb listings).

## Go with Airbnb figures first (Garrett, 2026-12-02)

The site moves to the Airbnb flexible-month figure now, without waiting for local figures.
Local figures are worked out separately and added later as a second labelled number.

## What the search price includes (checked 2026-12-03)

Garrett opened one listing from the pass at checkout (1 February to 1 March 2027, one adult).
The search price was USD 2,023.67; the total at checkout was USD 2,050, which is 1.3% more.
So the price collected already holds the cleaning and service fees, and only taxes come on
top. This is one listing in one city. Local tourist taxes differ, so the site says "before
taxes" and does not claim a fixed tax share.

## Results so far (2026-12-04)

February to March, four pages per city (`2026-12-flex`):

- 120 of 121 cities had enough listings (12 or more kept). Ipoh found 7. It uses a hand estimate of $1,000 (Garrett's decision).
- Going from two pages to four moved the typical city's figure by 3%. 16 cities moved more than 10%: Seville +25%, Ohrid +17%, Copenhagen, Medellín and Phuket +16%, Puebla −15%. Two pages alone carry about ±15% noise.

Seasonal windows, two pages each:

- May to June: 115 cities ok. August to September: 106 ok. October to November: 107 ok.
- Florianópolis returned the wrong place in the August window at 15 km. It now uses a 30 km radius, like Phuket.
- The measured swing between a city's cheapest and dearest window has a median of 1.23. 19 cities are above 1.5.
- The old hand-set curves were often far off. Ohrid August: 2.52 by hand, 1.54 measured. Split August: 1.74 by hand, 3.18 measured (capped at 2.5 on the site). Seville August: 1.34 against 0.73. Berlin May: 1.0 against 1.69. Lake Atitlán October: 0.96 against 1.86.

December and January:

- These cannot be measured in December. A flexible "december/january" search returns only next January's leftover dates.
- Both months are estimated: a straight line from the October figure back to February, times the old curve's holiday bump, clamped to 0.9 to 1.4.
- They should be measured in a pass run before October next year.

Thin samples:

- 32 city-windows in 18 cities had too few listings and keep the hand curve for that window. Kuching, Bali, Mérida and Agadir are short in all three windows.
- A deeper sample (pages 3 and 4 for the 107 weakest city-windows) was run on 2026-12-04. Its results will be added when summarized.

How the figures reach the site:

- Branch `feat/airbnb-seasons`, script `scripts/rent/apply_airbnb_seasons.py`, note `docs/data-changes/2026-12-04-airbnb-seasons.md`.

Open questions:

- Is the 40th percentile the right point? Garrett has not confirmed it.
- When should a second, labelled local-lease figure be added? A scout of sources is on branch `research/local-rent-sources`.
