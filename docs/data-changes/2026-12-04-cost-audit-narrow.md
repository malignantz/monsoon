# Cost-line audit, narrow pass on 113 cities — 2026-12-04

Scope: the 113 cities that were not in the pilot (`2026-12-03-cost-audit-pilot.md`), and only three lines for
each: transit, phone data (simData) and coworking. Rent, utilities, groceries, eating out and everything else
were not touched. Six cities that have evidence files but are not yet on the site (Dakar, Galle, La Paz (Baja),
Lima, Montréal, Viña del Mar) were left out; the site has 121 cities, 8 in the pilot and 113 here.

Method: the pilot procedure. For each line, look for the owner's own page (transit operator or city fare table,
mobile carrier's prepaid page, coworking operator's price page), snapshot it, and change the figure only if the
page clearly contradicts the stored one. Exchange rates are open.er-api.com of 2026-12-03 and are stated in each
note. Numbeo was not used. robots.txt was checked before fetching; blocked pages (403, bot challenge, JS-only,
AI-crawler bans) were logged and not worked around. Aggregators were used only to find operator pages.
Fifteen sonnet researchers worked in waves of four; every diff was reviewed before commit.

## Result per line (113 cities each)

| Line | Source improved, figure kept | Figure changed | Left as was (nothing better found) | Blocked | Not searched |
|---|---:|---:|---:|---:|---:|
| Transit | 14 | 20 | 50 | 23 | 6 |
| Phone data | 23 | 25 | 38 | 21 | 6 |
| Coworking | 7 | 1 | 94 | 5 | 6 |

Counts come from comparing each city file with the pilot head. "Improved" means the line now cites an operator
page that is linked and snapshotted. "Left as was" is the researcher's finding that no first-party page turned
up; the lines are unchanged, and confidence was not lowered. These are not all equally well searched: the
shared web-search allowance ran out partway through the last wave. Because of that, the six cities of the final
batch (Da Lat, Hoi An, Málaga, Paphos, Sarandë, Valletta) were not searched at all (all three lines), and
coworking in the other cities of that wave (Belgrade, Cuenca, Helsinki, London, Oslo, Santiago, Utrecht, Berlin,
Cusco, Ho Chi Minh City, Madrid, Palermo, Sarajevo, Valencia) was checked only from guessed operator URLs.
Treat "left as was" for those as unaudited, not confirmed. Coworking in general is the weakest line: most
operators show "contact us", "from" prices or a price on a booking widget; only one coworking figure changed.

Blocked, not worked around:
- Transit (23): Almaty, Amsterdam, Belgrade, Geneva, George Town, Helsinki, Ho Chi Minh City, Kuala Lumpur,
  London, Melbourne, Nice, Oslo, Paris, Riga, Rome, Santiago, Sarajevo, Seville, Stockholm, Tallinn,
  Thessaloniki, Tokyo, Vienna.
- Phone data (21): Amsterdam, Antalya, Athens, Boquete, Bucharest, Chania, Cuenca, Cusco, Dumaguete,
  Guanajuato, Hanoi, Ho Chi Minh City, Lake Atitlán, Mérida, Montevideo, Nha Trang, Oaxaca, Puebla,
  Querétaro, Utrecht, Vancouver.
- Coworking (5): Berlin, Cluj-Napoca, Hanoi, Thessaloniki, Tokyo.

## Figure changes (USD per month, solo)

Old to new, source domain. Percent is the change of the line. Changes over 20% are marked with an asterisk.

Transit:
- Athens 38 to 29 (-24%)* oasa.gr, 30-day urban pass EUR 27
- Barcelona 55 to 25 (-55%)* tmb.cat, T-usual 30-day zone 1 EUR 22.80 (stored figure was a 10-trip ticket)
- Berlin 95 to 68 (-28%)* bvg.de, Deutschlandticket EUR 63 (stored figure was from the old EUR 49 price)
- Bologna 45 to 34 (-24%)* tper.it, personal monthly EUR 31 (transferable EUR 39 = USD 42; the page also shows
  other cities' prices, so a human should glance at it)
- Bratislava 25 to 44 (+76%)* dpb.sk, 30-day ticket EUR 40.50 (regular price, the half-price promo ended 30 Nov)
- Bucharest 22 to 33 (+50%)* stb.ro, integrated surface + metro pass RON 160 (surface only RON 80)
- Funchal 38 to 44 (+16%) horariosdofunchal.pt, 30-day municipal EUR 41
- Gdańsk 35 to 29 (-17%) ztm.gda.pl, named monthly PLN 117 (tariff list dated April 2023, may be stale)
- Ljubljana 45 to 40 (-11%) lpp.si, EUR 37
- Madrid 55 to 35 (-36%)* crtm.es, Abono 30 días zone A EUR 32.70
- Porto 42 to 33 (-21%)* stcp.pt, Andante 3-zone / municipal EUR 30 (metropolitan-wide is EUR 40 = USD 43)
- Prague 28 to 25 (-11%) pid.cz, CZK 550
- Sofia 20 to 28 (+40%)* metrosofia.com, EUR 25.50 from 1 Jan 2026
- Split 30 to 38 (+27%)* promet-split.hr, personalised monthly coupon EUR 35 (price list undated)
- The Hague 100 to 112 (+12%) htm.nl, Regio Vrij zone DH74 EUR 103
- Vancouver 110 to 82 (-25%)* translink.ca, 1-zone monthly CA$117.20
- Vilnius 36 to 41 (+14%) judu.lt, 30-day EUR 38
- Warsaw 35 to 27 (-23%)* warszawa19115.pl, zone 1 PLN 110 (zones 1+2 PLN 180 = USD 44)
- Wellington 90 to 101 (+12%) metlink.org.nz, 30-day bus NZD 187
- Zürich 125 to 104 (-17%) zvv.ch, personal NetworkPass zones 1-2 CHF 88 (transferable CHF 101)

Phone data:
- Antigua 12 to 16 (+33%)* claro.com.gt, 17 GB Q120
- Arequipa 12 to 6 (-50%)* claro.com.pe, 24 GB S/20
- Bali 12 to 3 (-75%)* telkomsel.com, 23 GB Rp 57,000
- Barcelona 18 to 11 (-39%)* digimobil.es, 50 GB EUR 7 plus a top-up buffer; confidence med
- Belgrade 8 to 9 (+12%) yettel.rs, 50 GB RSD 999
- Budapest 10 to 19 (+90%)* telekom.hu, 10 GB HUF 6,490 (only Telekom checked)
- Busan 29 to 54 (+86%)* roaming.kt.com, KT 30-day plan KRW 71,500 (a bigger, unlimited allowance than the
  10-30 GB class; KT's 5 GB prepaid is KRW 55,000 = USD 41)
- Catania 18 to 6 (-67%)* ho-mobile.it, 100 GB EUR 5.95 (SIM needs ID; first month free promo)
- Cluj-Napoca 8 to 3 (-62%)* digi.ro, 100 GB EUR 2.50 ex VAT (a much bigger pack than the 10-30 GB class)
- Florianópolis 15 to 5 (-67%)* tim.com.br, 16 GB R$30 (chip not included)
- Gdańsk 10 to 8 (-20%) orange.pl, 30 GB PLN 31
- Granada 18 to 5 (-72%)* digimobil.es, 25 GB EUR 5
- Ipoh 12 to 7 (-42%)* celcomdigi.com, 50 GB RM30
- João Pessoa 15 to 5 (-67%)* claro.com.br, 17 GB R$30 (chip not included)
- Lagos (Algarve) 18 to 12 (-33%)* vodafone.pt, 55 GB EUR 10 per 4 weeks
- Las Palmas 18 to 5 (-72%)* digimobil.es, 25 GB EUR 5 (cheapest operator, so the low end)
- Ljubljana 18 to 11 (-39%)* bob.si, 70 GB EUR 9.99 (no tier at 10-30 GB)
- Melbourne 28 to 20 (-29%)* amaysim.com.au, 15 GB AUD 30 per 28 days
- Novi Sad 8 to 12 (+50%)* yettel.rs, 10 GB add-on RSD 1,249; confidence med
- Porto 18 to 12 (-33%)* vodafone.pt, 55 GB EUR 10 per 4 weeks
- San José 15 to 11 (-27%)* kolbi.cr, 10 GB CRC 5,000
- Taipei 18 to 30 (+67%)* cht.com.tw, visitor 30-day unlimited pass NT$1,000 (stored figure was a resident plan)
- Tallinn 12 to 14 (+17%) elisa.ee, 12 GB EUR 13.20
- Warsaw 10 to 8 (-20%), Wrocław 10 to 8 (-20%) orange.pl, 30 GB PLN 31 (same national plan as Kraków)

Coworking:
- Lagos (Algarve) 180 to 244 (+36%)* nestcoworking.eu EUR 250 and a second operator EUR 200, midpoint EUR 225,
  tax not stated; confidence med

Weak spots to look at (kept, but a person should glance): the three Digi Spain SIM changes (Barcelona, Granada,
Las Palmas) rest on a page that does not say prepaid vs contract. Madrid, Valencia and Palermo were left alone
for the same reason, so the treatment is not consistent. Single-operator SIM changes of more than 30%
(Budapest, Catania, Cluj-Napoca, Bali, Taipei, Busan) are first-party prices but one carrier each.

## Solo totals that moved

40 cities moved. The largest is Lagos (Algarve) 2784 to 2842 (+2.1%, the coworking change). Next: Busan
2286 to 2311 (+1.1%), Barcelona 3869 to 3832 (-1.0%), Berlin 3579 to 3552 (-0.8%), Bratislava 2682 to 2701
(+0.7%), Vancouver 4256 to 4228 (-0.7%). The other 34 moved 0.6% or less. No city moved more than 5%.

## Reverted in review

- Munich transit 65 to 72: the MVG page prints only the price valid from 2027-01-01, not the current one.
- Kuala Lumpur transit 70 to 36: the researcher's own fetch of the operator page got a 403, and only the
  snapshot script got through; treated as a block.
- Chania coworking 125 to 312: one operator, +150%.
- Auckland transit 105 to 118: derived from the weekly fare cap, not a monthly pass.

## Not done / caveats

- The six cities listed above and most last-wave coworking lines are unaudited (search allowance ran out).
- Pre-existing references to Numbeo still sit in 28 evidence files (on lines outside this scope, or on lines
  left as they were, for example Agadir, Izmir, Yerevan, Palermo, Thessaloniki, João Pessoa). They were not
  added by this pass, and the lines were left untouched on instruction. Where a line was re-sourced, the old
  source stays in `previous`. They should be cleaned up in a separate pass.
- Snapshot bodies are archived outside git; the repo holds the snapshot records.
- Some tariff pages are undated or old (Gdańsk 2023, Split, Wrocław); noted in the line notes.
