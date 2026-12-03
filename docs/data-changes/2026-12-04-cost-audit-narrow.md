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

| Line | Source improved, figure kept | Figure changed | Left as was (nothing better found) | Blocked |
|---|---:|---:|---:|---:|
| Transit | 16 | 18 | 57 | 22 |
| Phone data | 20 | 18 | 52 | 23 |
| Coworking | 11 | 2 | 95 | 5 |

(These are the counts after the follow-up below; the first-pass counts were 14/20/50/23/6, 23/25/38/21/6 and
7/1/94/5/6 with a "not searched" column.) Counts come from comparing each city file with the pilot head. "Improved" means the line now cites an operator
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
- Bratislava 25 to 44 (+76%)* dpb.sk, 30-day ticket EUR 40.50 (regular price, the half-price promo ended 30 Nov)
- Bucharest 22 to 33 (+50%)* stb.ro, integrated surface + metro pass RON 160 (surface only RON 80)
- Funchal 38 to 44 (+16%) horariosdofunchal.pt, 30-day municipal EUR 41
- Ljubljana 45 to 40 (-11%) lpp.si, EUR 37
- Madrid 55 to 35 (-36%)* crtm.es, Abono 30 días zone A EUR 32.70
- Málaga 42 to 26 (-38%)* malaga.eu, city notice: EMT monthly card EUR 23.95 with the 40% discount valid all of 2026 (undiscounted EUR 39.95 = USD 43)
- Porto 42 to 33 (-21%)* stcp.pt, Andante 3-zone / municipal EUR 30 (metropolitan-wide is EUR 40 = USD 43)
- Prague 28 to 25 (-11%) pid.cz, CZK 550
- Sofia 20 to 28 (+40%)* metrosofia.com, EUR 25.50 from 1 Jan 2026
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
- Belgrade 8 to 9 (+12%) yettel.rs, 50 GB RSD 999
- Budapest 10 to 19 (+90%)* telekom.hu, 10 GB HUF 6,490 (only Telekom checked)
- Florianópolis 15 to 5 (-67%)* tim.com.br, 16 GB R$30 (chip not included)
- Gdańsk 10 to 8 (-20%) orange.pl, 30 GB PLN 31
- Ipoh 12 to 7 (-42%)* celcomdigi.com, 50 GB RM30
- João Pessoa 15 to 5 (-67%)* claro.com.br, 17 GB R$30 (chip not included)
- Lagos (Algarve) 18 to 12 (-33%)* vodafone.pt, 55 GB EUR 10 per 4 weeks
- Ljubljana 18 to 11 (-39%)* bob.si, 70 GB EUR 9.99 (no tier at 10-30 GB)
- Melbourne 28 to 20 (-29%)* amaysim.com.au, 15 GB AUD 30 per 28 days
- Novi Sad 8 to 12 (+50%)* yettel.rs, 10 GB add-on RSD 1,249; confidence med
- Porto 18 to 12 (-33%)* vodafone.pt, 55 GB EUR 10 per 4 weeks
- San José 15 to 11 (-27%)* kolbi.cr, 10 GB CRC 5,000
- Tallinn 12 to 14 (+17%) elisa.ee, 12 GB EUR 13.20
- Warsaw 10 to 8 (-20%), Wrocław 10 to 8 (-20%) orange.pl, 30 GB PLN 31 (same national plan as Kraków)

Coworking:
- Utrecht 260 to 175 (-33%)* hubbzoffices.com, three operators (Hubbz EUR 139, Frame Offices EUR 150-250, MyOffice EUR 98, all ex VAT)
- Lagos (Algarve) 180 to 244 (+36%)* nestcoworking.eu EUR 250 and a second operator EUR 200, midpoint EUR 225,
  tax not stated; confidence med


## Solo totals that moved

34 cities moved against the pilot head (`5d664e2`), none by more than 5%. The largest are Lagos (Algarve)
2784 to 2842 (+2.1%, the coworking change), Utrecht 4568 to 4483 (-1.9%, the coworking change), Barcelona
3869 to 3839 (-0.8%), Berlin 3579 to 3552 (-0.8%), Bratislava 2682 to 2701 (+0.7%), Vancouver 4256 to 4228
(-0.7%). The rest moved 0.6% or less.

## Reverted in review

- Munich transit 65 to 72: the MVG page prints only the price valid from 2027-01-01, not the current one.
- Kuala Lumpur transit 70 to 36: the researcher's own fetch of the operator page got a 403, and only the
  snapshot script got through; treated as a block.
- Chania coworking 125 to 312: one operator, +150%.
- Auckland transit 105 to 118: derived from the weekly fare cap, not a monthly pass.

## Not done / caveats

- Older Numbeo citations were removed in the follow-up below; see there for what remains in notes.
- Snapshot bodies are archived outside git; the repo holds the snapshot records.
- Some tariff pages are undated or old (Gdańsk 2023, Split, Wrocław); noted in the line notes.

## Follow-up, later on 2026-12-04 (approved by Garrett)

Digi Spain SIM changes reverted. Barcelona (18), Granada (18) and Las Palmas (18) went back to their previous
figure, source and confidence, and their snapshots were deleted. The Digi page does not say whether the plan is
prepaid or a contract, and Madrid, Valencia and Palermo had been left alone for that reason, so the Spanish
cities are now treated alike. (Alicante and Costa Adeje still cite the Digi page as a source with the figure kept.)

Single-carrier SIM moves of more than 30%, second carrier looked for:
- Budapest stays 19: Yettel's own page (10 GB, 30 days, HUF 6,250 full price, about USD 18) agrees with Telekom (USD 19).
- Bali stays 3: Telkomsel's pack is 13 GB general plus 10 GB social-media quota for 30 days, and XL's 22 GB / 28
  days at Rp 62,000 is also about USD 3.
- Taipei back to 18, Busan back to 29, Cluj-Napoca back to 8, Catania back to 18. In Taipei and Busan the new
  page is a visitor or unlimited plan that is not comparable (the only other carrier pages were 3-7 day SIMs, or
  blocked by robots). In Cluj and Catania the carriers sell 100 GB or more, far outside the 10-30 GB class, and the
  second carrier was more than 30% away from the first. The pages are kept as supporting evidence rows; the
  figures are the previous ones.

Transit fare tables rechecked once: Gdańsk (still only the 2023 table), Split (price list undated, non-resident
eligibility unstated) and Bologna (the EUR 31 pass on the TPER page sits under Ferrara and Imola; for Bologna it
lists only the EUR 39 impersonal pass) went back to 35, 30 and 45, with the pages kept as supporting rows.

Cities that had not been searched: Málaga transit 42 to 26 (city notice, see above); Málaga SIM stays 18 (Orange
prepaid is a clear page but Digi is not, same rule as above); Paphos transit 65 and SIM 22 got operator sources
with the figures kept; Paphos coworking stays 200 (one operator at EUR 150, not enough); Sarandë SIM stays 8
(one carrier, +160%); Valletta SIM stays 22 (the second carrier's plan is postpaid) and Valletta transit stays 50
(the operator lists no monthly pass, so the stored figure is still unsupported); Da Lat and Hoi An: no first-party
page (transit there is a rental basket; Viettel's page is behind a script challenge). Coworking was searched again
for Belgrade, Cuenca, Helsinki, London, Oslo, Santiago, Utrecht, Cusco, Madrid, Palermo, Sarajevo and Berlin: London,
Cusco, Madrid and Berlin got an operator page with the figure kept, Utrecht changed (above), the rest found nothing.
Coworking in Ho Chi Minh City and Valencia was already sourced in the first pass.

Numbeo citations removed. 49 cost lines in 24 cities had Numbeo in their source (35 lines in 21 cities on the
site, the rest in Dakar, La Paz (Baja) and Viña del Mar, which are not on the site yet). Each now says source
"estimated" with confidence "low" (the rubric's level for an unsourced estimate; "estimated" is the label the
site already shows as "Estimated (no source named)"), the Numbeo name and any "(Numbeo ...)" remark was cut from the
note, and the 22 evidence rows whose source was Numbeo were deleted. Where a "previous" block named Numbeo, the
name was replaced by "estimated" (16 lines). Figures were not changed and no stored snapshot contained Numbeo.
Visible effect on the site: no city total moves. On the 35 lines the confidence chip changes: 21 from Medium to
Low, 10 from High to Low, 4 were already Low. Some notes still carry numbers that came from Numbeo (for example
a utilities figure for an 85 m2 flat) because the figure was kept as it was; the name is gone, the numbers are
not, and those lines are now honestly marked as estimates.
