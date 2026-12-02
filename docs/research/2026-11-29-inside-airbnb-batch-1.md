# Inside Airbnb, batch 1: licence, coverage and mode 1 numbers

Run 2026-11-29. Nothing on the site changed; `data/travel-data.json` and `src/` are untouched. Scope and decisions are in the "Rent definition (decided 2026-11-29)" section of `docs/research/2026-11-26-data-methodology-plan.md`. Mode 1 means a month-long Airbnb stay: entire place, studio or one-bedroom, bills included. The numbers below are only the first half of that: a nightly price from the dataset, not yet a real month-long price.

## Licence and terms

I read the Inside Airbnb pages on 2026-11-29. No airbnb.com page was fetched. Inside Airbnb's robots.txt only disallows `/get-the-data` for the `ia_archiver` agent, and I fetched each page and each of the three data files once, with a plain user agent.

**Licence.** From https://insideairbnb.com/get-the-data/ and https://insideairbnb.com/data-policies/: "Inside Airbnb's publicly downloadable datasets are currently made available under the Creative Commons Attribution 4.0 International (CC BY 4.0) licence." The get-the-data page says the datasets "covering approximately the last 12 months" are "available to download and use under" that licence.

**Attribution.** Data policies: "Inside Airbnb data should be attributed and cited appropriately." The credit should "Identify Inside Airbnb as the data provider", "Identify the location and data collection date(s) used" and "Include a link to Inside Airbnb or the relevant dataset." Their example for a chart is "Source: Inside Airbnb, New York City, September 2026." They ask that the data be described as publicly available data and not as "free data".

**Derived statistics.** Data policies: "Original research, analysis, statistical findings and visualisations produced using Inside Airbnb data are not automatically subject to the CC BY 4.0 licence. Whether licence obligations apply depends on how the underlying data is used and what protected material, if any, is reproduced or shared." A published median is a statistic, not a copy of the data. CC BY 4.0 itself allows commercial use. So publishing city medians with the credit above is allowed on the licence's face.

**Things to respect.** The same page asks: "Do not scrape data from the site, if you would like to subscribe to the data directly, please email data@insideairbnb.com", "Do not republish the data. We think this site provides the best context for the data." and "download the data once, not each time you run your analysis". So the raw files stay out of git (they are in `~/monsoon-evidence-archive/inside-airbnb/`), the script reuses its cached copy, and the repo holds summaries and six public listing ids per city. Older text on https://insideairbnb.com/data-assumptions/ still says "This site claims "fair use" of any information compiled in producing a non-commercial derivation". That is Inside Airbnb's own claim about its use of Airbnb's public pages, not a condition on us, but it is a reminder that the underlying listings belong to Airbnb users. Public data is "the last 12 months" only; older quarters need an archived-data request, which may carry a funding contribution.

**Verdict.** The licence clearly allows publishing derived medians with attribution, including commercially. I am not a lawyer, and the site is a commercial-leaning product, so Garrett should decide whether he is comfortable; I found no restriction in the text.

**The `price` column.** The data dictionary (https://docs.google.com/spreadsheets/d/1iWCNJcSutYqpULSQHlNyGInUvHg2BoUGoNRIGa6Szc4, linked from the get-the-data page, version 4.3) says: "daily price in local currency. NOTE: the $ sign is a technical artifact of the export, please ignore it". `minimum_nights` is "minimum number of night stay for the listing (calendar rules may be different)". `availability_365` is "The availability of the listing x days in the future as determined by the calendar. Note a listing may not be available because it has been booked by a guest or blocked by the host." The dictionary does not say what date the price applies to, or whether it includes fees or discounts. The files also carry `price_quote_*` columns (a quoted total for a specific stay); I did not use them, but they may let a later batch estimate fees without visiting Airbnb. The currency is not a column in the file. I took it from the country (EUR, THB, MXN) and confirmed it against `price_quote_raw` for Lisbon and Mexico City; for Bangkok the quote field was null, so Thai baht is inferred from the magnitudes (median 1,479).

## Coverage

The get-the-data page lists 124 city, region or country datasets (checked 2026-11-29). Scrape dates run from 2026-09-14 to 2026-11-09. All shown datasets were scraped within the last 12 months, since the public policy is to publish only about the last 12 months.

Of Monsoon's 121 cities, 38 have a dataset for that city itself and 6 more sit inside a wider dataset (Crete, Sicily twice, Malta, New Zealand twice), so 44 are covered if regional data counts and 38 if only city-level data counts. All 44 are fresh (newest scrape within 12 months). 77 cities have no dataset. Not covered, notably: Medellín (the Colombian dataset is Bogotá), Chiang Mai, Phuket, Bali, Hanoi, Ho Chi Minh City, Kuala Lumpur, Tbilisi, Kraków, Warsaw, Marrakech, Oaxaca and the other Mexican cities except Mexico City, Cusco, Nice, Izmir, Antalya. The page also mentions country-level files (Mexico, Portugal, Spain and others); I did not look inside them. Alicante might sit inside the Valencia dataset; I did not check.

Metro versus city mismatches. Bangkok is "Bangkok, Central Thailand". "Lisbon" is the Lisbon dataset, and its neighbourhood names (Santa Maria Maior, Misericórdia, Parque das Nações) show it centred on the city, though I did not map the boundary. Seville is "sevilla", Valencia is the Comunitat Valenciana code `vc`. The six region-level matches are not city samples; filtering by neighbourhood would be needed.

| Monsoon city | Inside Airbnb dataset | Level | Latest scrape |
|---|---|---|---|
| Bangkok | thailand/central-thailand/bangkok | city | 2026-09-22 |
| Budapest | hungary/közép-magyarország/budapest | city | 2026-09-21 |
| Seville | spain/andalucía/sevilla | city | 2026-09-25 |
| Valencia | spain/vc/valencia | city | 2026-09-20 |
| Lisbon | portugal/lisbon/lisbon | city | 2026-09-19 |
| Catania (Sicily) | italy/sicilia/sicily | region (whole island of Sicily, not Catania alone) | 2026-09-25 |
| Athens | greece/attica/athens | city | 2026-09-22 |
| Chania (Crete) | greece/crete/crete | region (whole island of Crete, not Chania alone) | 2026-09-25 |
| Mexico City | mexico/df/mexico-city | city | 2026-09-23 |
| Buenos Aires | argentina/ciudad-autónoma-de-buenos-aires/buenos-aires | city | 2026-09-23 |
| Santiago | chile/rm/santiago | city | 2026-09-23 |
| Porto | portugal/norte/porto | city | 2026-09-19 |
| Istanbul | turkey/marmara/istanbul | city | 2026-09-25 |
| Taipei | taiwan/northern-taiwan/taipei | city | 2026-09-28 |
| Cape Town | south-africa/wc/cape-town | city | 2026-09-23 |
| Barcelona | spain/catalonia/barcelona | city | 2026-09-17 |
| Madrid | spain/comunidad-de-madrid/madrid | city | 2026-09-17 |
| Málaga | spain/andalucía/malaga | city | 2026-09-28 |
| Rome | italy/lazio/rome | city | 2026-09-17 |
| Florence | italy/toscana/florence | city | 2026-09-19 |
| Bologna | italy/emilia-romagna/bologna | city | 2026-09-19 |
| Palermo | italy/sicilia/sicily | region (whole island of Sicily, not Palermo alone) | 2026-09-25 |
| Valletta | malta | region (whole country of Malta, not Valletta alone) | 2026-09-21 |
| Thessaloniki | greece/central-macedonia/thessaloniki | city | 2026-09-22 |
| Prague | czech-republic/prague/prague | city | 2026-09-20 |
| Riga | latvia/riga/riga | city | 2026-09-25 |
| Amsterdam | the-netherlands/north-holland/amsterdam | city | 2026-09-16 |
| Berlin | germany/be/berlin | city | 2026-09-19 |
| Vienna | austria/vienna/vienna | city | 2026-09-17 |
| Zurich | switzerland/zürich/zurich | city | 2026-09-25 |
| London | united-kingdom/england/london | city | 2026-09-17 |
| Paris | france/ile-de-france/paris | city | 2026-09-16 |
| Dublin | ireland/leinster/dublin | city | 2026-09-17 |
| Copenhagen | denmark/hovedstaden/copenhagen | city | 2026-09-25 |
| Stockholm | sweden/stockholms-län/stockholm | city | 2026-09-25 |
| Geneva | switzerland/geneva/geneva | city | 2026-09-23 |
| Munich | germany/bv/munich | city | 2026-09-23 |
| Oslo | norway/oslo/oslo | city | 2026-09-25 |
| The Hague | the-netherlands/south-holland/the-hague | city | 2026-09-21 |
| Vancouver | canada/bc/vancouver | city | 2026-09-17 |
| Melbourne | australia/vic/melbourne | city | 2026-09-16 |
| Auckland | new-zealand | region (whole country of New Zealand, not Auckland alone) | 2026-11-01 |
| Wellington | new-zealand | region (whole country of New Zealand, not Wellington alone) | 2026-11-01 |
| Tokyo | japan/kantō/tokyo | city | 2026-09-25 |

The full per-city state, with the 77 uncovered cities marked `no-source` and their reason, is in `data/rent-coverage.json`, checked by `scripts/check_rent_coverage.py` inside `npm run check:evidence`.

## Method

`scripts/inside_airbnb_rent.py` downloads each city's `listings.csv.gz` once into `~/monsoon-evidence-archive/inside-airbnb/` (sha256 recorded in the summary), then keeps a listing only if it is an entire home/apt with 0 or 1 bedrooms, has a price, has `minimum_nights` of 31 or less, shows availability (`has_availability` is t and `availability_365` above 0) and has a `last_review` in the 365 days before the scrape. It then drops the lowest 1% and highest 1% of nightly prices as outliers. Percentiles use linear interpolation, like the rest of the repo. Monthly is nightly x 30. USD uses the open.er-api.com feed that the cost evidence and the rent trial cite, read on 2026-11-29: 0.913638 EUR, 33.956269 THB and 19.627867 MXN per USD. Summaries are in `data/rent-samples/inside-airbnb/<slug>.json`; they hold no listing rows beyond six public ids per city for the hand check.

| Step | Lisbon | Bangkok | Mexico City |
|---|---:|---:|---:|
| All listings | 25,020 | 30,922 | 30,468 |
| Entire home/apt | 18,658 | 20,811 | 20,348 |
| Bedrooms 0 or 1 | 8,643 | 14,869 | 9,954 |
| Has a price | 7,847 | 13,722 | 9,338 |
| Minimum nights 31 or less | 7,825 | 13,306 | 9,312 |
| Available (has_availability, availability_365 above 0) | 7,818 | 13,303 | 9,305 |
| Reviewed in the 12 months before scrape | 6,617 | 8,141 | 7,905 |
| Kept after dropping lowest and highest 1% of price | 6,483 | 7,977 | 7,745 |

## Batch one results

| City | Kept / total | Nightly median (local) | 25th to 75th (local) | Nightly median USD | x 30 USD (25th / median / 75th) | Stored rent USD | min nights 28+ (n, median nightly USD, x 30 USD) |
|---|---:|---|---|---:|---|---:|---|
| Lisbon | 6,483 / 25,020 | 129 EUR | 104 to 166 | $141.19 | $3,423 / $4,236 / $5,434 | $1,500 | 110, $87.53, $2,626 |
| Medellín | no source | not in Inside Airbnb | | | | $700 | |
| Chiang Mai | no source | not in Inside Airbnb | | | | $400 | |
| Mexico City | 7,745 / 30,468 | 1,500 MXN | 1,154 to 1,941 | $76.42 | $1,764 / $2,293 / $2,967 | $850 | 13 listings, too few (under 20) |
| Bangkok | 7,977 / 30,922 | 1,479 THB | 1,050 to 2,018 | $43.56 | $928 / $1,307 / $1,783 | $650 | 1698, $32.43, $973 |

**Read this first.** The "x 30" figure is the nightly price times 30. It is before Airbnb's monthly discount, cleaning fee and service fee, so it is not a true month-long price. Whether the dataset's price already reflects any monthly discount is not stated in the dictionary. The planned hand check was dropped on 2026-12-02: a 30-night Airbnb search returns the discounted monthly price directly (Lisbon studio and one-bedroom median about $1,700 for February 2027, against $4,236 here), so month-long prices will come from 30-night searches, not from this nightly figure.

## Against stored rent and the Flatio trial

- Lisbon: nightly x 30 at the median is about 2.8 times stored rent ($1,500) and 2.7 times the Flatio median ($1,590, 20 listings, bills included). For the 110 listings aimed at monthly stays (minimum nights 28 or more), the median nightly is $87.53 and x 30 is $2,626, still 1.75 times stored rent. The casa.sapo resident-market median was $1,425.
- Bangkok: x 30 at the median is $1,307, twice stored rent ($650). The 1,698 monthly-aimed listings give $973, 1.5 times stored rent. No earlier trial.
- Mexico City: x 30 at the median is $2,293, 2.7 times stored rent ($850). Only 13 kept listings have a minimum of 28 nights or more, so that variant is not given. No earlier trial.
- Medellín and Chiang Mai: no Inside Airbnb data. Stored rent is $700 and $400. The trial's Medellín Flatio median was $561 (5 listings), and Chiang Mai had no usable portal.

Short-term nightly prices times 30 run well above what a month actually costs, so the gap to stored rent is expected and does not by itself say stored rent is low. Lisbon's monthly-aimed variant lands near $2,626 against Flatio's $1,590, which suggests that even those listings keep a nightly price well above what a 30-night total would be, or that Flatio's cheapest-30-day "from" price sits low. Only the hand check can tell which.

## Weaknesses

- Not a month-long price: no monthly discount, cleaning fee or service fee, and bills are assumed included because Airbnb prices usually include them.
- Asking prices as of one scrape day (mid to late September, a busy month in Lisbon). The date basis of the price column is not documented.
- Neighbourhoods were not enforced; each dataset is the whole city or metro area. Bangkok's median may sit in the centre of a very large metro.
- "Studio or one bedroom" is `bedrooms` of 0 or 1. Listings with no bedroom count were dropped, and some one-bedroom flats sleep six. I put no cap on guests.
- The sign-of-life rule drops many Bangkok listings (13,303 available, 8,141 reviewed within 12 months). New listings with no reviews are lost.
- Many listings share round prices (1,050 THB, 1,500 MXN), so "nearest to median" picks are ties.
- Accented letters are missing from some neighbourhood names in the files.
- Duplicate or multi-listing hosts are not de-duplicated.
- I did not verify any listing on airbnb.com, by design.

## Time spent

About 50 minutes: 10 reading the repo and trial, 10 on the licence pages and dictionary, 5 on coverage, 15 on the script and checker, 10 on write-ups.
