# Sea temperature: 2026-12-31

What changed: every city with a sea swim spot now has a monthly sea temperature, Jan to Dec, in °C. It sits in `swim.water` next to the swim months. It is display only and never changes a score. The swim months stay as they were: they are editorial and also follow surf, monsoon and lifeguard seasons. No free-text note was changed.

This is the data half of the feature. The UI comes later and can use `src/lib/water.js`.

## Status: interim source

The planned source is the ESA SST_cci Climatology v3.0 (0.05° grid, about 5 km). It is **not used** in this change. Its server, CEDA, publishes this robots.txt on both data hosts, checked on 2026-12-31:

- `https://dap.ceda.ac.uk/robots.txt`: `User-agent: *` and `Disallow: /`
- `https://data.ceda.ac.uk/robots.txt`: `User-agent: *` and `Disallow: /`

CEDA's own help pages do invite scripted use of the same service. The article "CEDA Archive Web Download Service" (help.ceda.ac.uk/article/4431) describes "accessing file contents directly via the internet from within data processing scripts" through its OPeNDAP interface, and article 5191 explains bulk downloads with wget. The two disagree. This repo does not automate against a robots.txt (see `docs/adding-a-city.md` and `docs/research/2026-11-29-local-lease-batch-1.md`), so CCI is not used. Decided 2026-12-31: stay on NOAA OISST, because the robots.txt says no and the NOAA numbers agree with the expected CCI values to within 1.3 °C. `scripts/sea_temp.py` reads CCI only with `--allow-ceda`.

One slip to record: while this note was being written, a shell mistake ran `sea_temp.py fetch --allow-ceda` by accident. It made 74 requests to dap.ceda.ac.uk between 10:13 and 10:15 UTC (one `.das`, three 25 by 25 cell windows, 70 single-cell reads, all answered normally, at least 1.1 s apart) before it was stopped. It wrote nothing to the repo. The responses sit in `~/monsoon-evidence-archive/sea-temp/cache/`. They were never used, and the folder was deleted on 2026-12-31 after the decision to stay on NOAA.

So all numbers today come from the fallback: **NOAA OISST v2.1 long-term monthly means, 1991–2020** (0.25° grid, about 25 km). 56 of 57 sea cities have numbers. Oslo has none: the nearest OISST sea cell to Sørenga is 59 km away, past the 25 km limit.

OISST is coarse. Near a coast it describes the sea a few kilometres out, not the water at the beach. It cannot tell False Bay from the Atlantic side of the Cape Peninsula, the inner Bay of Kotor from the open Adriatic, or Wellington Harbour from Cook Strait. Read these numbers as "the sea off this coast". If the CCI run is approved, it replaces them city by city.

## Sources

| Key | Source | Licence | Period | Used |
|---|---|---|---|---|
| `oisst-ltm` | NOAA OISST v2.1 long-term monthly means, NOAA PSL, file `sst.mon.ltm.1991-2020.nc` (https://psl.noaa.gov/data/gridded/data.noaa.oisst.v2.highres.html; dataset doi:10.25921/RE9P-PT57) | The NOAA CDR Program use agreement for OISST (UseAgreement_01B-09.pdf on the NCEI OISST CDR page) says the data "are nonproprietary, publicly available, and no restrictions are placed upon their use". PSL asks for the acknowledgement below. | 1991–2020 | yes, 56 cities |
| `sst-cci-clim3` | ESA SST_cci Climatology v3.0, doi:10.5285/62800d3d2227449085b430b503d36b01 | CC BY 4.0 | 1991–2020 | no, see above |

Acknowledgement, shown on the methodology page: "NOAA OISST V2 High Resolution Dataset data provided by the NOAA PSL, Boulder, Colorado, USA, from their website at https://psl.noaa.gov". The CCI attribution, for when it is used: "Sea temperature: ESA Climate Change Initiative SST_cci Climatology v3.0 (1991–2020), doi:10.5285/62800d3d2227449085b430b503d36b01, CC BY 4.0; monthly means at the nearest sea cell to each beach, derived by Monsoon."

The OISST file was downloaded once (46 MB; the sha256 is in `data/sea-temp.json`). It lives outside git in `~/monsoon-evidence-archive/sea-temp/oisst/`. psl.noaa.gov has no robots.txt. PSL's OPeNDAP server answered HTTP 504 all day on 2026-12-31, so the file is read locally by `scripts/hdf5_min.py`, a small HDF5 reader in plain Python. It matched netCDF4-python exactly on 36,000 random cells across all 12 months.

## Method

1. **Spots.** Each sea city has a hand-placed `swim.spot` {lat, lng, note}: the beach named in `swim.name`, just offshore, not the city centre. Examples: Lisbon at Carcavelos, Rome at Ostia, Tirana at Durrës, Thessaloniki at Perea, Dumaguete at Dauin, Cape Town at Muizenberg on False Bay, Phuket at Kata on the west coast, Izmir at Urla (the first beach its swim name lists). The coordinates come from geographic knowledge, not from a geocoder.
2. **Cell.** `scripts/sea_temp.py` takes the nearest OISST cell that has a value in all 12 months, within 25 km of the spot. With CCI it takes the nearest valid CCI cell within 10 km and falls back to OISST. A cell further away is never used, and the value is null. One exception is written in the data: for Cape Town the nearest OISST cell is centred over the peninsula, so `spot.oisstCell` picks the False Bay cell beside it (13.6 km). The two cells differ by at most 0.2 °C.
3. **Value.** OISST: the file's monthly long-term mean, rounded to 0.1 °C. CCI, when run: the mean of the daily climatology on days 8, 15 and 22 of each month, rounded to 0.1 °C. Days of the year follow a leap-year calendar, because the climatology has 366 daily files. Scale factor, offset and units are read from the file's own `.das`.
4. **Data shape.** `swim.water` = {c: 12 values, src, cell: [lat, lng], km}, in `data/swim-inputs.json` and `data/cities/<slug>.json`. `add_swim.py` and `add_city.py` carry it into `data/travel-data.json`. The core bundle gets `swim.water.c` only. The detail bundle gets `prov.water` (source, spot, cell, distance, confidence), which the city sheet's source panel lists. `split-data.mjs` adds `prov.water` and the used source rows at build time, because `apply_climate_air.py` rewrites `prov` and `sources` in travel-data.json.
5. **Below 5 °C.** The number stays in the data and `formatWater` prints "under 5°C". No spot goes below 11 °C today.

## Spot check

Each spot was checked against the Natural Earth 1:10m coastline (public domain, downloaded once) with `scripts/verify_spots.py`. Every spot is within 2 km of that line except Kotor (4.9 km), because the 1:10m coastline leaves out the inner Bay of Kotor. At this scale the outline is off by a few hundred metres to a kilometre. So the check shows that each spot is on the right coast. It cannot show that a spot is in the water rather than on the sand. A finer check would need OpenStreetMap coastlines. The public Overpass API was not used, because its robots.txt disallows `/api/`.

"Cell km" is the distance from the spot to the OISST cell centre. The CCI check (nearest valid cell within 10 km, most under 4 km) could not be run.

| City | Beach (spot) | Spot lat, lng | Coast km (NE 1:10m) | OISST cell | Cell km |
|---|---|---|---|---|---|
| Agadir | Agadir Bay | 30.414, -9.615 | 0.37 | 30.375, -9.625 | 4.4 |
| Alicante | El Postiguet | 38.344, -0.476 | 0.30 | 38.375, -0.375 | 9.5 |
| Antalya | Konyaaltı | 36.864, 30.643 | 0.31 | 36.875, 30.625 | 2.0 |
| Athens | Glyfada (Athens Riviera) | 37.862, 23.745 | 0.07 | 37.875, 23.625 | 10.6 |
| Auckland | Mission Bay | -36.845, 174.833 | 0.66 | -36.625, 174.875 | 24.7 |
| Bali (Canggu/Ubud) | Batu Bolong, Canggu | -8.662, 115.128 | 1.19 | -8.625, 115.125 | 4.1 |
| Barcelona | Barceloneta | 41.377, 2.197 | 0.74 | 41.375, 2.375 | 14.9 |
| Busan | Haeundae | 35.156, 129.16 | 0.09 | 35.125, 129.125 | 4.7 |
| Cape Town | Muizenberg (False Bay) | -34.112, 18.478 | 0.37 | -34.125, 18.625 (hand-picked cell) | 13.6 |
| Catania (Sicily) | San Giovanni li Cuti | 37.516, 15.103 | 0.66 | 37.375, 15.125 | 15.8 |
| Chania (Crete) | Nea Chora, Chania | 35.522, 24.005 | 0.21 | 35.625, 24.125 | 15.8 |
| Copenhagen | Islands Brygge harbour bath | 55.665, 12.577 | 0.01 | 55.625, 12.625 | 5.4 |
| Costa Adeje (Tenerife) | Playa del Duque | 28.092, -16.743 | 0.23 | 28.125, -16.625 | 12.1 |
| Da Nang | My Khe beach | 16.06, 108.25 | 0.05 | 16.125, 108.375 | 15.2 |
| Dakar | Ngor | 14.753, -17.516 | 1.03 | 14.875, -17.625 | 17.9 |
| Dublin | Forty Foot, Sandycove | 53.29, -6.11 | 0.08 | 53.375, -6.125 | 9.5 |
| Dumaguete | Dauin | 9.19, 123.272 | 0.81 | 9.125, 123.375 | 13.4 |
| Florianópolis | Joaquina (east coast) | -27.63, -48.444 | 0.08 | -27.625, -48.375 | 6.8 |
| Fukuoka | Momochi Seaside Park | 33.597, 130.352 | 0.04 | 33.625, 130.125 | 21.3 |
| Funchal (Madeira) | Barreirinha lido | 32.644, -16.9 | 0.23 | 32.625, -16.875 | 3.2 |
| Galle | Unawatuna Bay | 6.007, 80.249 | 0.20 | 6.125, 80.125 | 19.0 |
| Gdańsk | Brzeźno | 54.414, 18.63 | 0.43 | 54.375, 18.875 | 16.4 |
| George Town (Penang) | Batu Ferringhi | 5.476, 100.247 | 0.92 | 5.375, 100.125 | 17.6 |
| Helsinki | Hietaniemi | 60.17, 24.893 | 1.27 | 60.125, 24.875 | 5.1 |
| Hoi An | An Bang beach | 15.913, 108.358 | 0.27 | 16.125, 108.375 | 23.6 |
| Hua Hin | Hua Hin beach | 12.568, 99.965 | 1.17 | 12.625, 100.125 | 18.5 |
| Izmir | Urla | 38.372, 26.765 | 0.15 | 38.375, 26.875 | 9.6 |
| João Pessoa | Tambaú | -7.115, -34.819 | 1.24 | -7.125, -34.625 | 21.4 |
| Kotor | Bay of Kotor at Kotor | 42.428, 18.765 | 4.86 | 42.375, 18.625 | 12.9 |
| La Paz (Baja) | Balandra / El Tecolote | 24.33, -110.33 | 0.05 | 24.375, -110.375 | 6.8 |
| Lagos (Algarve) | Praia Dona Ana | 37.09, -8.668 | 0.66 | 37.125, -8.625 | 5.4 |
| Las Palmas | Las Canteras | 28.138, -15.44 | 0.16 | 28.125, -15.375 | 6.5 |
| Lima | Miraflores (Costa Verde) | -12.127, -77.042 | 0.70 | -12.125, -77.125 | 9.0 |
| Lisbon | Carcavelos | 38.675, -9.336 | 0.22 | 38.625, -9.375 | 6.5 |
| Melbourne | St Kilda | -37.869, 144.968 | 1.44 | -37.875, 144.875 | 8.2 |
| Montevideo | Pocitos | -34.916, -56.15 | 0.41 | -34.875, -56.125 | 5.1 |
| Málaga | La Malagueta | 36.716, -4.408 | 0.72 | 36.625, -4.375 | 10.5 |
| Nha Trang | Nha Trang Bay | 12.24, 109.2 | 0.77 | 12.125, 109.375 | 22.9 |
| Nice | Baie des Anges | 43.692, 7.262 | 0.00 | 43.625, 7.375 | 11.8 |
| Oslo | Sørenga | 59.903, 10.752 | 1.09 | none within 25 km (nearest 59.1 km) | none |
| Palermo | Mondello | 38.204, 13.328 | 0.13 | 38.125, 13.375 | 9.7 |
| Paphos | Paphos town beaches | 34.752, 32.41 | 0.35 | 34.875, 32.375 | 14.0 |
| Phuket | Kata (west coast) | 7.82, 98.294 | 1.06 | 7.875, 98.125 | 19.6 |
| Porto | Matosinhos | 41.177, -8.695 | 0.23 | 41.125, -8.625 | 8.2 |
| Riga | Vecāķi | 57.066, 24.105 | 1.84 | 57.125, 24.125 | 6.7 |
| Rome | Ostia | 41.728, 12.275 | 0.18 | 41.625, 12.375 | 14.1 |
| Sarandë | Sarandë town beach | 39.87, 20.003 | 0.06 | 39.875, 19.875 | 10.9 |
| Split | Bačvice | 43.501, 16.446 | 1.08 | 43.375, 16.375 | 15.1 |
| Tallinn | Pirita | 59.468, 24.822 | 1.21 | 59.625, 24.875 | 17.7 |
| The Hague | Scheveningen | 52.112, 4.27 | 0.71 | 52.125, 4.375 | 7.3 |
| Thessaloniki | Perea | 40.497, 22.928 | 1.97 | 40.375, 22.875 | 14.3 |
| Tirana | Durrës beach | 41.298, 19.475 | 1.26 | 41.375, 19.375 | 12.0 |
| Valencia | Malvarrosa | 39.479, -0.32 | 0.90 | 39.375, -0.125 | 20.4 |
| Valletta | St Peter's Pool | 35.832, 14.565 | 0.22 | 35.875, 14.625 | 7.2 |
| Vancouver | English Bay | 49.284, -123.15 | 0.20 | 49.125, -123.125 | 17.8 |
| Viña del Mar | Reñaca | -32.97, -71.55 | 0.51 | -32.875, -71.625 | 12.7 |
| Wellington | Oriental Bay | -41.29, 174.792 | 0.89 | -41.375, 174.875 | 11.7 |

Cells on another stretch of water than the beach (OISST only): Kotor (open Adriatic outside the bay), Wellington (Cook Strait, not the harbour), Fukuoka (Genkai Sea outside Hakata Bay, the side Itoshima's beaches face), Vancouver (Strait of Georgia off the Fraser delta, south of English Bay), Izmir (middle Gulf of Izmir east of Urla). Montevideo, Costa Adeje, Porto and Lagos use a cell whose centre is on the shore; its value is still sea.

## Sanity check against the expected values

The research pass on 2026-12-31 read CCI at these beaches (day 15 of each month). OISST at the new spots:

| City | Month | Expected (CCI) | Got (OISST) | Difference |
|---|---|---|---|---|
| Barcelona | Jan | 13.6 | 13.5 | -0.1 |
| Barcelona | Apr | 14.5 | 14.4 | -0.1 |
| Barcelona | Jun | 20.9 | 20.6 | -0.3 |
| Barcelona | Aug | 25.6 | 25.3 | -0.3 |
| Barcelona | Oct | 21.2 | 20.9 | -0.3 |
| Barcelona | Dec | 14.9 | 14.9 | 0.0 |
| Antalya | Jan | 17.7 | 17.8 | +0.1 |
| Antalya | Aug | 29.4 | 29.0 | -0.4 |
| Busan | Jan | 13.5 | 14.8 | +1.3 |
| Busan | Aug | 25.8 | 26.1 | +0.3 |
| Las Palmas | Jan | 19.6 | 19.5 | -0.1 |
| Las Palmas | Aug | 22.7 | 22.7 | 0.0 |
| Las Palmas | Oct | 23.3 | 23.2 | -0.1 |
| Agadir | Jan | 16.9 | 17.3 | +0.4 |
| Agadir | Aug | 20.4 | 20.1 | -0.3 |
| Phuket | Jan | 28.4 | 28.4 | 0.0 |
| Phuket | Apr | 30.4 | 29.7 | -0.7 |
| Lisbon | Jan | 14.5 | 15.2 | +0.7 |
| Lisbon | Aug | 17.4 | 18.7 | +1.3 |

All 19 are within 1.3 °C, and the mean difference is +0.1 °C. The two largest gaps are where the coarse cell sits off a cold or upwelling coast: Busan in winter, and Lisbon (Carcavelos) in summer, where OISST reads warmer than the beach.

## Warnings for an editor

From `python3 scripts/check_sea_temp.py`. Nothing below was changed. CCI and OISST could not be compared, because CCI was not read.

No number:

- Oslo: no sea cell within 25 km of Sørenga.

Swim months (editorial) against the new numbers:

- Swim months under 18 °C: Cape Town Mar 17.6; Gdańsk Jul 17.7; Riga Jul 17.9; Tallinn Jul 16.4, Aug 17.4; Vancouver Jul 16.1, Aug 16.3; Copenhagen Jun 14.3, Jul 17.1, Aug 17.9; Helsinki Jul 16.1, Aug 17.2; Wellington Jan 15.9, Feb 16.6; Porto Jul 17.1, Aug 17.3; Dublin Jul 14.7, Aug 15.1, Sep 14.5; The Hague Jul 17.5; Viña del Mar Jan 16.8, Feb 17.2. Most of these are cold-water swim cultures whose notes already say "brisk".
- Months not tagged at 22 °C or more: Da Nang and Hoi An Jan 23.5, Feb 23.1, Sep 29.3, Oct 27.9, Nov 26.5, Dec 24.9; Nha Trang Oct 28.0, Nov 26.8, Dec 25.5; Fukuoka Oct 22.7; Galle May to Oct, 27.5 to 29.0; Phuket May to Oct, 28.6 to 29.9. Their notes explain why: monsoon surf, or the end of the lifeguard season.

Notes that quote a water temperature more than 1.5 °C away from the new numbers:

- Cape Town: "False Bay side ~20°C in summer" against Dec 18.1 (Jan 18.6, Feb 18.5). OISST cannot resolve False Bay, which runs warmer than the open sea, so the data may be at fault here, not the note.
- Copenhagen: "Harbour water 16–19°C" against Jun 14.3. The note covers the swim months, Jun to Aug.
- João Pessoa: "~27°C year-round" against Mar and Apr 28.7.
- Izmir: "Çeşme on the open coast runs cooler (about 20–22 °C)" against Aug 23.7. The value is for Urla, not Çeşme, so this one is expected.

Checked and consistent with the new numbers: Lisbon's "17–19°C even in summer" (Jul and Aug 18.3 and 18.7), La Paz's "Jan–Mar averages ~19–20 °C" (21.0, 20.6, 21.0) and Dakar's "Feb–Apr ~20–21 °C" (20.0, 19.9, 20.6). The note check is a heuristic. It reads the months named next to each temperature, else the swim months.

Later the same day one note was brought in line with the numbers: Nice's "October is marginal (~19°C)" now says ~20°C (Oct 19.8, shown as 20°C). Changed in `data/swim-inputs.json`, applied with `scripts/add_swim.py`, bundle regenerated.

## Not covered

- Lakes, rivers and cenotes get no numbers. Mérida's swim body is cenotes, so Progreso beach has none.
- Coastal cities without a swim tag get nothing: Istanbul, Tokyo, Osaka, Taipei, Buenos Aires and others.
- Oslo, until a finer source can be used.
- Cities not yet live (Dakar, Galle, La Paz, Lima, Viña del Mar) have numbers in their input files. They appear on the site when those cities are added.

## Checks

- `npm run check` now runs `test:water` (the helper module) and `check:sea` (`scripts/check_sea_temp.py --quiet`). `check:sea` fails if a sea city has no `water` key, if the values are not 12 numbers between −2 and 33 °C, if a cell is past its source's limit, or if the catalog and the inputs disagree. It counts the warnings above without failing.
- With `swim.water`, `prov.water` and the water source rows taken out, `src/generated/travel-core.json` and `travel-detail.json` are byte-identical to main. Scores, costs and climate did not change. `travel-data.json` differs from main only in `swim.spot` and `swim.water`.

## How to re-run

```
python3 scripts/sea_temp.py spots                  # spot table, writes nothing
python3 scripts/sea_temp.py fetch                  # OISST only (today's state)
python3 scripts/sea_temp.py fetch --allow-ceda     # adds CCI once allowed: about 2,050 requests, 1.1 s apart, cached
python3 scripts/add_swim.py                        # original cities into travel-data.json
python3 scripts/add_city.py --check --no-build     # add_city.py cities: must print OK for each
node scripts/split-data.mjs && npm run check
python3 scripts/verify_spots.py                    # optional, needs the Natural Earth files
```

For the add_city.py cities, the documented bake is `python3 scripts/add_city.py --all --offline --no-build`. On today's main it also runs `apply_climate_air.py --write`, which changes the climate of 13 original cities in `travel-data.json` and rewrites four climate and air files, and then it stops at its own invariant. This change therefore checked those files out again, ran `add_swim.py`, and copied only the `swim` block of the add_city.py cities into the catalog, built the same way as `add_city.compose`. `add_city.py --check` then passed for every city.

The CEDA cache is keyed by URL under `~/monsoon-evidence-archive/sea-temp/cache/`, so a re-run asks only for what is missing. The fetcher sends one request at a time, at least 1.1 s apart, with a User-Agent naming monsoon.fyi, and stops at the first error.
