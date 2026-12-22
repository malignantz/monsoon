# Design refresh, 2026-12-22

Branch `design/refresh-2026-12-22`, previewed at https://preview.monsoon.fyi. Frontend only: no data, scoring, URL or copy-claim changes. The brand (README, Brand And UI) stands; this work makes the site match it.

## Findings

1. The brand fonts never load. The README names Fraunces, Schibsted Grotesk and Spline Sans Mono; the June PageSpeed pass removed the Google Fonts link, so every visitor gets system fallbacks.
2. Home, desktop: the right half of the hero is empty, the answer to "where should I be" is one small line, and controls take three rows before the first card.
3. Cards: the score badge floats 30px short of the right edge, reserving room for a heart that is invisible until hover.
4. Table: wide empty gaps between columns, and no month strip, the site's signature element.
5. City sheet, phone: the toolbar wraps to three rows before the city name. Facts sit in four unequal boxes. Both a back pill and an × close the sheet.
6. My year: the setup card stacks four rows; sort and filter controls use a different style from home.
7. Phone header takes two rows (about 125px).
8. Static pages: a different logo from the app, month names printed twice under the strip, a ragged 4+2 facts grid, a nav that wraps to two rows on phones.

## Changes

| Part | Files | Change |
| --- | --- | --- |
| Type | `src/fonts.css`, `public/fonts/`, `app.css` | Self-hosted variable fonts, two preloads, shared by app and static pages |
| Shell and static pages | `App.svelte` header and footer, dialogs, `src/seo/*` | One-row phone header; same lockup everywhere; single month labels; even facts grid |
| Home | `ThisMonth`, `CityCard`, `CityTable` | Top three beside the month on desktop; tighter controls; badge on the edge; strip column in the table |
| City sheet, Compare | `CitySheet`, `CompareSheet`, `CompareTray` | One-row sticky toolbar; one ruled facts row; add-to-year in thumb reach on phones |
| My year | `MyYear` | Compact setup card; same controls as home |

Kept on purpose: no bottom tab bar (decided in the mobile plan), no map, one headline number per card, the colour tokens and their contrast ratios.
