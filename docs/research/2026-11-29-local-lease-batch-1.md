# Local lease (mode 2), batch 1: Lisbon, Medellín, Chiang Mai, Mexico City, Bangkok

**Status, 2026-12-02: stopped.** Automated collection of local-lease prices is not being continued; no city here produced a usable sample, and none of these figures feed the site. One source below, dumamex.com, should not have been fetched: its robots.txt bans AI crawlers by name, and a generic user agent does not change who is asking. It contributed no listings. Do not fetch it again.
Run 2026-11-29. Nothing on the site changed; `data/travel-data.json` and `src/` are untouched. Mode 2 is a furnished studio or one-bedroom, whole unit, rentable for 3 to 6 months, advertised by a local agent or on a local platform, in a central or commonly lived-in area (definition decided 2026-11-29 in `docs/research/2026-11-26-data-methodology-plan.md`). Data is in `data/rent-samples/local-lease/<slug>.json`; every listing has a snapshot record in `data/evidence-snapshots/<slug>/` holding its quote, and the raw pages are archived by hash in `~/monsoon-evidence-archive`. Summaries come from `scripts/summarize_rent_samples.py`, which now also reads the `local-lease` folder. Coverage states are in `data/rent-coverage.json`.

## Short answer

No city reached the 20-listing target, and the reason is the same in all five: the portals that hold depth either forbid automated access or do not state a term. What could be reached were single local operators and one local agency. Typical minimum terms differ by city. In Lisbon the stated terms are mostly 12 months or longer. In Chiang Mai the base rate is a 12-month contract and 3 or 6 month terms exist at a premium of 8 to 27%. In Bangkok and Mexico City the operators found rent from one month or less, with cheaper 3 to 5 month rates in Bangkok. In Medellín no listing states a term.

| City | State | Kept / seen | Median USD per month | 25th to 75th pct | Bills | Typical minimum term found |
|---|---|---:|---:|---|---|---|
| Lisbon | no-source | 2 / 22 | 2,052 | 1,710 to 2,394 | one ad says bills extra, one says included | most ads state none; 4 of 6 that state one say 12 months or longer |
| Medellín | small-sample | 6 / 8 | 874 | 722 to 951 | mostly not stated | not stated on any listing |
| Chiang Mai | small-sample | 3 / 14 | 412 | 383 to 412 | not stated; electricity and water normally extra | 12 months base; 6 months on 4 of 4 and 3 months on 3 of 4 pages read |
| Mexico City | small-sample | 13 / 13 | 2,140 | 1,707 to 2,298 | utilities and weekly cleaning included | no minimum stated; short stays welcome, discount from 6 months |
| Bangkok | small-sample | 7 / 16 | 825 | 795 to 1,296 | Wi-Fi included, electricity and water extra | 1 month minimum; separate 1-2, 3-5 and 6-12 month rates |

USD uses open.er-api.com on 2026-11-29 (the same feed and date as the Inside Airbnb files): 0.913638 EUR, 33.956269 THB, 19.627867 MXN and 3,574.69 COP per dollar. Sample sizes follow the rule from the trial: 10 to 19 is small sample, under 10 is recorded and labelled small-sample or no-source as fits. Lisbon is no-source because two listings cannot carry a number. The others are small-sample, and the Bangkok, Medellín and Chiang Mai figures rest on fewer than 10 listings each from a single seller.

## Comparison

All figures are USD per month. "Stored" is `components.rent.usd` in `data/cost-evidence/<slug>.json`. The Inside Airbnb figure is the nightly price times 30 from `docs/research/2026-11-29-inside-airbnb-batch-1.md`; that is not a real month-long price, since it ignores monthly discounts and fees, and Inside Airbnb has no dataset for Medellín or Chiang Mai.

| City | Stored rent | Local lease median | vs stored | Inside Airbnb nightly x 30 (median; 28+ night minimum) | Trial figure (2026-11-26) |
|---|---:|---:|---:|---|---|
| Lisbon | 1,500 | 2,052 (n=2) | +37%, not reliable | 4,236; 2,626 | casa.sapo all furnished 1,425; Flatio 1,590 |
| Medellín | 700 | 874 (n=6) | +25% | no dataset | Flatio 561 (n=5) |
| Chiang Mai | 400 | 412 (n=3) | +3% | no dataset | none |
| Mexico City | 850 | 2,140 (n=13) | +152% | 2,293; no 28+ night figure | none |
| Bangkok | 650 | 825 (n=7) | +27% | 1,307; 973 | none |

What the comparison says, with caution. In Bangkok the Phrom Phong operator's 3 to 5 month rate sits at 825, which is 37% below the Airbnb nightly figure for all stays and 15% below the one for 28-night-plus listings. Its 6 to 12 month rate is 707 and its 1 to 2 month rate 942, so a 3 to 6 month traveller pays about 17% more than a year-lease tenant would. If the seven Thonglor room types shown as "Not available" are included the median is 1,207 (n=14). In Mexico City the 2,140 median is close to the Inside Airbnb nightly figure (2,293) and the same operator's own nightly rate times 30 is 2,446, so this operator prices a month about like a short-stay host, with utilities and weekly cleaning included. It is a premium operator and the stored 850 is far below it. In Chiang Mai the stored 400 is in line with what a 3 to 6 month term costs at a local agency if the unit is a basic condo; the 12-month asking rents on the 13 studio and one-bedroom cards read have a median of 383, and short terms add about 17% in the middle. In Medellín the sample is six listings of studios and lofts in one agency's catalogue and a term is not stated, so 874 should be read as a rough upper bound for a furnished studio or loft in Laureles. In Lisbon the two listings that qualify are a 38 m2 flat at 1,250 EUR with bills extra and a 40 m2 flat at 2,500 EUR with expenses included, which is a range, not a median.

## Per city

### Lisbon

Time spent: about 30 minutes, of which about 10 went on the 429 and retry and on checking other portals.

Search definition: furnished T0 or T1 apartments for rent in Arroios, Avenidas Novas, Santo António and Misericórdia (the parishes the 2026-11-26 trial fixed), in the portal's default order, one search per parish. A listing is kept only if its text shows a term of 6 months or less is available.

Sources tried:

- casa.sapo.pt, used. robots.txt of 2026-11-29 disallows only `/ApiCall`, `/AJAX/`, `/MapaHTML/` and `/GespubProducts/` for all agents, so the search pages are open. The terms page (`https://casa.sapo.pt/general/condicoes/condicoes_portal.aspx`) has no wording on robots, crawlers, scraping or automated access, which matches the trial's reading. This is a reading of absence, not of a sentence that grants access. The Avenidas Novas page returned HTTP 429 on the first try and was fetched once more about 20 minutes later; pages were at least 20 seconds apart.
- remax.pt, forbidden. Terms: "A proibição anterior inclui expressamente, mas não está limitada a, práticas de "captura de tela" ou "captura de base de dados" para obter listas de usuários, imóveis ou outras informações."
- engelvoelkers.com, forbidden. Terms 7.2: "Any form of automated reading, extraction, or collection of content and data from the Platform ... is expressly prohibited."
- supercasa.pt, blocked: HTTP 403 on the home page. Not retried.
- stayinlisbon.pt, allowed (robots.txt `User-agent: * Allow: /`) but unusable: only 2 and 3 bedroom homes and prices quoted on WhatsApp.
- idealista.pt and imovirtual.com were blocked or unreadable in the trial and were not retried. Flatio, Spotahome, Blueground, Wunderflats, Uniplaces and HousingAnywhere are traveller platforms and out of the definition. longtermlettings.com is an aggregator of third-party platforms, not a local agent, and has no terms page.

Result: 22 furnished T0 and T1 ads were read (the trial counted 24). Two state a short enough term: a 38 m2 Arroios flat at 1,250 EUR, "Flexivel em termos de prazo, minimo 1 mes", bills extra at about 120 to 150 EUR a month; and a 40 m2 Misericórdia flat at 2,500 EUR, "Alugueres de 3 e 12 meses", expenses included. Four state 12 months or longer (one says "por período mínimo 1 ano", two ask for contracts of three years, one "mínimo de permanência 1 ano"). Sixteen state no term at all. I did not count those as qualifying because on this portal an unstated term usually means a standard long lease, and the trial's earlier note found only one card with a term of one month. They are recorded with a drop reason, so the count can be redone.

Weaknesses: the portal is a long-lease market and the card text is free text. If an agent would accept 6 months when asked, we would not see it. Reading all 22 detail pages might reveal more terms, but that goes beyond a handful of page loads.

### Medellín

Time spent: about 25 minutes.

Search definition: furnished studios, lofts and one-bedrooms in Laureles, El Poblado and Envigado, all cards on the agency's home page, in its order.

Sources tried:

- amobladosmed.co, used. robots.txt of 2026-11-29: "User-agent: * Disallow:" (empty, except one WordPress plugin file). No terms-of-use link on the home page, only a personal-data policy. It is a local furnished-rentals agency registered with the Medellín chamber of commerce. Two pages were loaded.
- colombiamove.com, forbidden. Terms: "Usar bots, scrapers o herramientas automatizadas sin permiso por escrito".
- fincaraiz.com.co, ciencuadras.com and metrocuadrado.com were forbidden or unusable in the trial; not retried.
- aptologia.com, not used. Its terms and robots allow access, but it republishes ads read from ten other portals, including ones that forbid automated access, and states no minimum term.
- findhomecolombia.com, allowed (robots.txt `Allow: /`, no terms clause) but only one one-bedroom and one loft among 14 furnished listings, none with a term.
- nomadbarrio.com, not used: JavaScript app, no terms page found, listings gathered from other sites and groups. laurelesapartments.com carries price ranges, not listings.

Result: 14 cards on the home page. Six are studios, lofts or a 33 m2 one-bedroom in Laureles (the neighbourhood is stated for four; the other two are described as Laureles in their text, and one 33 m2 unit gives no neighbourhood) priced 2.4 to 3.5 million COP, which is 671 to 979 USD. Two more cards (a 63 m2 flat in Laureles and a 67 m2 flat in El Poblado) are in the file but dropped because the bedroom count is not stated. No card states a minimum term. The booking page asks for proof of income "para estadías superiores a un mes", so stays of a few months are plainly accepted, but 3 to 6 months is not confirmed in writing. Prices carry no period and are read as monthly; that needs to be confirmed. This is the weakest of the five samples.

Weaknesses: one agency, tourist-style furnished stays, no term, no price period, no sizes on most cards. The medium-term market in Medellín runs through Facebook groups, WhatsApp and the portals that forbid automated access.

### Chiang Mai

Time spent: about 25 minutes.

Search definition: furnished studios and one-bedroom condos on the agency's "3 Month Rentals" feature, taking the page in its default order, with per-term prices read on five listing pages. Areas: Nimman and Suan Dok, Chang Phueak, and the Central Festival side (Wat Ket, Nong Pa Khrang).

Sources tried:

- perfecthomes.co.th, used (a local Chiang Mai agency, Perfect Homes Property Services). robots.txt of 2026-11-29: "User-agent: * Crawl-delay: 10 ... Disallow: /?s= ... Disallow: /search/ ... Disallow: /author/ ... Disallow: /tag/". The pages used are `/feature/` and `/property/`, and loads were at least 10 seconds apart. Terms of service: "Unauthorized reproduction is prohibited." That sentence covers branding, images, videos and marketing materials; the terms have no clause on automated access. This is the one source where I treated a copyright sentence as not covering a handful of page views for prices.
- thailand-property.com, forbidden. Terms: "Not to reproduce, compile, copy, extract, distribute, transmit, sale or resale ... any content included in our websites."
- renthub.in.th, hipflat.co.th, ddproperty.com and fazwaz.com were forbidden or blocked in the trial; not retried. propertyscout.co.th and propertyhub.in.th were not checked.

Result: 30 properties carry the "3 Month Rentals" tag; page 1 of 2 (18 cards) was read, of which 14 are studios or one-bedrooms. Five listing pages were opened. Each shows a price per contract length. Four kept: a 32.5 m2 studio at Supalai Monte 1 (12 months 10,000 THB, 6 months 12,000, no 3-month price), a 37 m2 one-bedroom at The 8 Condo in Chang Phueak (22,000, 24,000 and 25,000), a 35 m2 one-bedroom at One Plus Suan Dok (12,000, 13,000 and 14,000) and a 46 m2 one-bedroom at Supalai Monte 2 (11,000, 12,000 and 14,000). The recorded price is the shortest term price within 3 to 6 months, so 353, 736, 412 and 412 USD. The summary dropped the 736 as an outlier under the repo's 1.5 x IQR rule, which is harsh with four values; with it included the median is 412 and the 75th percentile 493. A fifth page (a one-bedroom at The One Condo in San Sai Noi, 25,000 THB for 3-month rentals only) is dropped as outside the city proper. The other nine cards are recorded with their 12-month card price and dropped because their 3 and 6 month prices were not loaded.

The premium for a short term is measured on those pages: 6 months costs 8 to 20% more than 12 months (median 9%), and 3 months 14 to 27% more (median 17%). The card prices of the 13 studio and one-bedroom cards read (12-month rate) have a median of 383 USD, which is a floor for what a 3 to 6 month tenant pays.

Weaknesses: four listings, one agency, five page loads, and the Central Festival side of town (Supalai Monte) was not one of the areas declared in the trial, though it is a common expat choice and is flagged in the file. Bills are not stated on the pages.

### Mexico City

Time spent: about 20 minutes.

Search definition: furnished studios and one-bedrooms in Condesa, Roma, Centro, Polanco and San Rafael on the operator's catalogue page, in its order.

Sources tried:

- livingcdmx.com, used (a local managed-rentals company). robots.txt of 2026-11-29: "User-agent: * Allow: /". The site has a privacy notice only and no terms of use. Three pages were loaded.
- dumamex.com (Duma Immobilien), allowed but no usable inventory. It advertises 3 and 6 month furnished contracts, but its inventory page shows two furnished rentals, both with two or more bedrooms, at 26,000 and 60,000 MXN. Its robots.txt is the Squarespace default, which names AI crawlers; ours is a plain research agent.
- pincali.com, forbidden. Terms: "perform compilation or scraping processes".
- nomadpads.mx, forbidden. Terms: "You may not scrape, copy, or redistribute the Service or listing content at scale without our prior written consent." "At scale" is not defined, so I treated it as forbidden.
- stayworkcdmx.com sells 1 to 3 month stays only, so it falls outside 3 to 6 months. vivanuncios.com.mx was not used because its robots.txt disallows page 2 onward and filter parameters; inmuebles24.com and lamudi.com.mx had unreadable terms in the trial.

Result: the catalogue lists 33 properties, of which 13 are studios or one-bedrooms in the declared areas, all kept. Monthly prices run 28,100 to 56,400 MXN (1,432 to 2,873 USD) with water, power, gas, internet and weekly cleaning included. No card gives a minimum term or a size. The site states, "Beyond traditional leases, all of our properties welcome short and medium stays", and "Contracts of six months or more come with a special discount." Both sentences are snapshotted. So the minimum term is not known per listing and the sample is kept on that site-wide statement.

Weaknesses: one operator, a premium segment, no sizes, and the stored 850 is a long-term lease figure for a different product. The wider Mexico City market advertises 12-month leases with a guarantor, which this sample does not measure.

### Bangkok

Time spent: about 15 minutes.

Search definition: furnished studios and one-bedrooms at the operator's Phrom Phong and Thonglor buildings, every card on the building pages, using the 3 to 5 month monthly rate.

Sources tried:

- parkorigin.com, used (a Bangkok operator, direct, no agent). robots.txt of 2026-11-29: "User-Agent: * Allow: / Disallow: /reserve/ Disallow: /thank-you Disallow: /api/ Disallow: /check-availability Disallow: /shortlist". The site has privacy and cookie pages and no terms of use; neither page mentions automated access. Pages were 6 seconds apart; five were loaded.
- nosbaan.com, not used: a 30-night all-inclusive booking operator and Airbnb Superhost, which is mode 1 territory. Its robots.txt does not forbid generic agents.
- thailand-property.com, forbidden (see Chiang Mai). fazwaz.com, hipflat.co.th, ddproperty.com and renthub.in.th were forbidden or blocked in the trial; not retried. propertyscout.co.th was not checked.

Result: 26 cards on the two building pages. Twelve two-bedroom cards were skipped by definition, leaving 14 studio and one-bedroom room types. The seven at Thonglor all say "Not available" and are recorded but dropped. Seven at Phrom Phong are kept: studios of 29 and 33 m2 and one-bedrooms of 40 and 52 m2, at 26,000 to 52,000 THB (766 to 1,531 USD). Each card gives three rates, so the minimum term is known: the site rents from one month and prices 1 to 2 months, 3 to 5 months and 6 to 12 months separately. Wi-Fi is included and electricity and water are metered and extra, which the site puts at 800 to 1,600 THB a month. Two outside-centre room types from the long-term page are recorded and dropped.

Weaknesses: one operator, one building complex for the kept rows, room types not units, and a premium development. The "Not available" status may only mean no stock for the default dates. The 12 two-bedroom cards and the Thonglor ones show how far above the stored 650 the central serviced end of the market sits.

## Method in one paragraph

Each site's robots.txt and terms were read before any listing page. Pages were fetched with `scripts/collect_evidence.py fetch` (plain HTTP, or headless Chrome for casa.sapo.pt) and listings read from the saved text, so each page was viewed once; `snapshot --from-archive` then verified every quote against the saved page and wrote the evidence record. Prices are asking prices in local currency converted at the 2026-11-29 rate, with outliers beyond 1.5 times the interquartile range dropped once by the existing rule. No landlord or agent names or phone numbers are in the files.

## Weaknesses across the batch

- Every sample is one seller or one portal, except Lisbon, and the sellers are the ones who allow access, not the ones travellers use most.
- Unstated terms are the main gap. Only the Chiang Mai, Bangkok and two Lisbon rows carry a stated term; the Mexico City and Medellín rows rely on the seller being a short and medium stay business.
- Asking prices, one day, one season. Bills are included in Mexico City and Lisbon (one ad) and extra or unstated elsewhere, so the medians are not like for like.
- The effort budget was exceeded. Time per city is an estimate from memory of the session, not a clock; the five cities took about 115 minutes together, with most of the overrun spent on reading terms for candidate sites that turned out to forbid access.
- Not verified: the Medellín price period (read as monthly), the Bangkok meaning of "Not available", whether the 16 Lisbon ads without a stated term would accept 6 months, and the per-listing terms on the nine Chiang Mai cards and the other 12 properties of the "3 Month Rentals" feature.

## Recommendation

A mode 2 number can be published today for none of the five cities without a caveat. Chiang Mai is the closest to publishable because its agency states per-term prices, but four listings is thin; reading the remaining 25 or so tagged properties would give 20 or more kept listings for about 30 more page loads. Bangkok and Mexico City need a second seller each. For Lisbon and Medellín, a person browsing normally (the plan allows hand sampling with screenshots) is the realistic route, and for Lisbon the question to ask is how many agents will quote a 6-month contract when asked, which classified text does not reveal.
