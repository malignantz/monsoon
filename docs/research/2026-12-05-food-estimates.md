# Food costs: a spread test and an anchor pilot

Run 2026-12-05. Data: `data/research/2026-12-05-eating-out-anchor-pilot.json`. Shipped costs were not changed.

## The question

Each city's "eating out" figure rests on a different blogger's habits, so cities are not strictly comparable. Can we fix the habits and anchor the figure to prices read from real menus? And what does it cost to do that?

## Part 1: the spread test

Three independent researchers (all the same kind of model, working from background knowledge and some web search) each estimated groceries and eating out for five cities. One of them wrote its figures before researching items. Their raw files are not in the repo; this is a summary.

Monthly USD, eating out. Spread is (highest − lowest) ÷ lowest.

| City | Site today | Researcher A | B | C | Spread |
|---|---:|---:|---:|---:|---:|
| Lisbon | 280 | 350 | 330 | 340 | 6% |
| Chiang Mai | 170 | 250 | 250 | 210 | 19% |
| Medellín | 160 | 280 | 260 | 230 | 22% |
| Budapest | 180 | 300 | 300 | 310 | 3% |
| Da Nang | 180 | 230 | 230 | 190 | 21% |

Groceries (site / A / B / C): Lisbon 270 / 280 / 280 / 290, Chiang Mai 100 / 150 / 150 / 160, Medellín 220 / 220 / 200 / 190, Budapest 220 / 270 / 270 / 270, Da Nang 120 / 160 / 160 / 140. Spread: Lisbon 4%, Chiang Mai 7%, Medellín 16%, Budapest 0%, Da Nang 14%.

What it showed:

- The three agreed within 22% on eating out in every city. But they are one kind of model guessing. Agreement is not a measure of certainty.
- The site ran below all three on eating out by $50 to $120 a month in every city. On groceries it ran $40 to $50 low in Chiang Mai, Budapest and Da Nang.
- Itemized grocery pricing mostly failed. Supermarket sites blocked, errored or ban AI crawlers. Of 80 item prices per researcher, 61 to 75 were labelled guesses. Da Nang was all guesses.
- Where real catalogue prices were found (Medellín), they were about double the guesses for produce and water.
- Assumed exchange rates differed (Medellín: 3,250, 3,466 and 3,900 pesos per dollar).
- The habits behind each figure also differed: from about 4 to about 10 meals out a week.

Garrett decided against a full itemized basket. This pilot is the smaller step.

## Part 2: the anchor pilot

**Fixed weekly habits, the same in every city:** 4 inexpensive local meals (one main, no alcohol), 1 mid-range meal (main plus one drink), 5 café coffees (cappuccino or local equivalent), 2 beers (0.5 L draft, or a bottle where draft is not the norm). Monthly is weekly × 4.33.

**Rules.** Three prices per item from the operator's own page: its website menu, or its own page on a delivery platform where the operator sets the price. No Numbeo. Aggregators and blogs only to find the operator. robots.txt checked first; sites that ban AI crawlers by name were skipped. No workarounds for captchas, logins or 403s. One exchange rate per currency from open.er-api.com on 2026-12-05. A time box of about 10 minutes per item, then "not found".

Medians in USD per unit. "Found" counts at most three prices per item, out of 12.

| City | Found / 12 | Cheap meal | Mid meal | Coffee | Beer | Monthly | Site today | A / B / C |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Lisbon | 11 | 6.48 | 17.32 | 3.68 | 3.14 (2 prices) | 294 | 280 | 350 / 330 / 340 |
| Chiang Mai | 5 | 2.27 (2) | 6.00 (1) | 1.91 (1) | 2.91 (1) | 132 | 170 | 250 / 250 / 210 |
| Medellín | 12 | 5.25 | 12.84 | 2.74 | 2.88 | 231 | 160 | 280 / 260 / 230 |
| Budapest | 12 | 11.28 | 18.41 | 2.27 (4 prices) | 3.66 | 356 | 180 | 300 / 300 / 310 |
| Da Nang | 4 | 1.92 (1) | 6.71 (1) | 1.73 (1) | 2.68 (1) | 123 | 180 | 230 / 230 / 190 |

Every item had at least one price in every city, so every monthly figure includes all four items. But the Chiang Mai and Da Nang figures rest on one or two prices per item and should not be read as anchors.

Hit rate by item across the five cities (out of 15): cheap meal 12, mid meal 11, coffee 11, beer 10. Overall 44 of 60. By city: Medellín and Budapest 12, Lisbon 11, Chiang Mai 5, Da Nang 4.

**First pass against second pass.** The first pass stopped after 3 to 7 minutes, well short of the time box, and Chiang Mai had no prices at all. A second pass pushed harder and dropped some venues. The shifts:

- Lisbon cheap meal $10.82 → $6.48, after a hotel venue was removed. Mid meal $24.52 → $17.32. Beer $5.35 → $3.14.
- Budapest coffee $3.78 → $2.27 (two more café and pub prices), and beer went from not found to 3 prices.
- Medellín beer $4.33 → $2.88; the other items moved under 12%.
- Chiang Mai and Da Nang went from nearly nothing to 5 and 4 prices.

One venue's presence moves a three-price median by 40% or more, so these medians are fragile.

**Delivery platforms.** 18 of the 45 prices counted come from delivery-platform pages (Wolt, Glovo, DiDi Food, Wongnai × LINE MAN): Medellín 8 of 12, Budapest 6 of 13, Chiang Mai 3 of 5, Lisbon 1 of 11, Da Nang 0 of 4. The operator sets those prices, but they may carry a delivery markup over the in-person price. We cannot tell how much.

**Caveats on single prices** (also flagged in the JSON):

- Budapest cheap meal: one Wolt "daily main" was read on a weekend and the page showed it as not available. A café menu PDF gives no district.
- Chiang Mai beer: the price is tagged "PROMOTION" on the pub's own page and the pub is by Tha Phae Gate, which is tourist-adjacent. Chiang Mai coffee is a cappuccino at a noodle shop.
- Da Nang: two prices come from a brewery's image menu read by eye. A Pizza 4P's price was dropped from the mid meal because the page is chain-wide, not Da Nang specific, and dated 2023.
- Lisbon: one cheap meal is a supermarket canteen chain, branch not stated. Beer has two prices, one a "caneca" with no size on the menu.
- Medellín: beer is bottled, size not stated, not scaled. Several venues are in Bello and Sabaneta, the wider metro area. Cheap meals are set lunches, one of them Italian.
- Prices were seen on 2026-12-05; no page carried its own date. One Lisbon menu PDF is dated January 2026.
- I opened three pages again to check they exist and load (Nádas, Renegade, Mì Quảng Bà Mua). I did not re-verify every price.

## How long each city took, and what blocked it

Minutes are the researchers' own wall-clock reading and look short against real search effort. First pass plus second pass.

| City | Minutes | What blocked |
|---|---:|---|
| Lisbon | 7 + 7 | Search returns TimeOut, TheFork and similar, not operators. Uber Eats behind Cloudflare, Glovo needs an address, many PDFs are images. Productive trick: search for text inside menu PDFs. |
| Chiang Mai | 6 + 11 | Almost no neighbourhood operator has a readable site. Grab 403. Three specialty roasters ban AI crawlers by name or return 403. Wongnai pages worked until Cloudflare and rate limits (429) stopped them. |
| Medellín | 5 + 5 | Own sites are mostly image menus. DiDi Food merchant pages were readable and robots allow them, which is why this city filled so fast. Tostao opts out of AI training. |
| Budapest | 3 + 12 | A goulash chain bans AI crawlers. Wolt is server-rendered and readable. Pub sites with plain-text drinks lists gave the beer. |
| Da Nang | 4 + 8 | Local canteens and bia hơi places have no sites. GrabFood and Highlands 403, ShopeeFood and several chains are JS-only shells, Facebook needs a login. |

## What fixed habits do to cheap-food cities

The habits are 5 restaurant meals, 5 coffees and 2 beers a week. The researchers assumed 7 to 10 meals out a week in Chiang Mai and Da Nang, 5 to 7 in Medellín, and 4 to 7 in Lisbon and Budapest.

What the numbers show:

- In Chiang Mai the fixed-habit figure is $132 against $170 on the site and $210 to $250 from the researchers. In Da Nang it is $123 against $180 and $190 to $230. Both are below the site, not above it.
- Part of that is the habit count. Residents who eat out nearly every meal will spend more than five meals' worth. The fixed count makes those cities look cheaper than residents' real spending. If we scaled Chiang Mai to 10 cheap meals a week at $2.27, that adds about $100 a month.
- The other part is thin evidence. One price per item is not an anchor.
- In Budapest the fixed-habit figure ($356) is double the site's ($180) and above all three researchers ($300 to $310). Most of it is a cheap meal of $11.28, drawn from Wolt delivery menus and cafés. A resident's lunch menu may cost less. Lisbon's cheap meal is $6.48, with a supermarket canteen and a $5.50 bifana pulling it down. So the Budapest-over-Lisbon order is probably an artefact of which venues we found, not a real ranking.
- Medellín ($231) sits between the site ($160) and the researchers ($230 to $280), with 8 of 12 prices from delivery pages.

So the fixed habits can compare cities only if the sample of places is comparable. At three prices per item it is not yet.

## Questions for the owner

- Should the figure be a fixed basket for comparison, or a basket scaled to how often people in each city really eat out? The first is comparable and the second is closer to real spending.
- Is a delivery-platform price acceptable as an operator price, given a possible markup? If not, Medellín falls to 4 of 12 and Budapest to 7 of 13.
- Is an image menu read by eye acceptable? If not, Da Nang falls further.
- Is a chain's menu (canteen, coffee chain) acceptable as a neighbourhood price?
- Should a city with fewer than three prices on any item keep its current figure, and only show an anchored figure when every item has three?
- Should the 0.5 L beer be allowed to be a bottle with no stated size?
- Is about an hour a city worth it for a figure that moves a few dollars, or should we use the anchor only as a check on the blogger figures?
- Do we want the missing-price cities (Chiang Mai, Da Nang) retried by hand with a native-language speaker, or dropped from the pilot?
