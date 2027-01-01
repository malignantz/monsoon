# Using and running the agent API

A private, read-only API that lets Garrett's and Lacy's AI agents ask Monsoon questions and plan years. It is live at `https://api.monsoon.fyi` and has been since 2026-12-28. Why it is built this way: [`plans/2026-12-28-agent-api.md`](plans/2026-12-28-agent-api.md).

## Tokens

Every request needs `Authorization: Bearer <token>`. There is one token per person per agent:

| Token | For |
| --- | --- |
| `garrett-claude`, `garrett-muse` | Garrett's agents |
| `lacy-claude`, `lacy-muse` | Lacy's agents |

They are on the Debian box only, in `~/.config/garrettholmes/monsoon-agent-tokens.json`. This repo is public, so never put one here. To show one:

```sh
jq -r '."garrett-muse"' ~/.config/garrettholmes/monsoon-agent-tokens.json
```

To revoke or replace one, run `node scripts/agent-token.mjs remove garrett-muse` or `add garrett-muse`. Both take effect at once, and the other tokens keep working.

## Connecting an agent

**Muse.** Give it the address `https://api.monsoon.fyi`, the description at `https://api.monsoon.fyi/openapi.json` and its token, to be sent as a bearer token. Reading the description needs the token too. If Muse connects by MCP instead, the address is `https://api.monsoon.fyi/mcp`.

**Claude.** In Settings, Connectors, add a custom connector with the address `https://api.monsoon.fyi/mcp`, choose API key sign-in and paste the token.

Neither has been tried with a real account yet. The API was tested by calling it directly with all four tokens. It is also unknown whether Claude Duet supports custom connectors, and whether Muse's scheduled runs need an approval for each call.

## What to ask

- "Where is good in March for under $2,500 a month?"
- "Lisbon or Valencia in May?"
- "Plan a year from March 2027 around three concerts I would like."
- "Plan a year on islands only, never above $3,000 a month, then look for one-off events in each city while we are there."
- "Here is my year. Does it break the Schengen rule?"

Monsoon knows recurring events only. For concerts and other one-off events, the agent finds them elsewhere and passes in the dates; Monsoon builds the year around them and says which ones each stay reaches.

## Calling it directly

```sh
TOKEN=$(jq -r '."garrett-claude"' ~/.config/garrettholmes/monsoon-agent-tokens.json)
curl -s https://api.monsoon.fyi/v1/plan_year \
  -H "Authorization: Bearer $TOKEN" -H 'content-type: application/json' \
  -d '{"start":"2027-03","max_cost":3000,
       "events":[{"name":"Example concert","date":"2027-06-12","city":"Lisbon"}]}'
```

The tools are `search_cities`, `get_city`, `compare_cities`, `plan_year` and `check_itinerary`, each at `/v1/<tool>`. Their inputs are in `/openapi.json`, which is generated from `workers/agent/tools.js`.

| Answer | Meaning |
| --- | --- |
| 401 | Missing or wrong token. It gives no further detail on purpose |
| 429 | Over 60 calls a minute for a token, or 10 failed sign-ins a minute from one address |

## Running it

- Check: `npm run check:agent`. Release: `npm run deploy:agent`, or a production `npm run deploy`, which releases it after the site.
- The Worker is `monsoon-agent` on Cloudflare. Its log records the token name, tool, status and time taken, never the question.
- After the first release on a new hostname, the box can keep a "no such name" answer for a while and make the final check fail. `curl --resolve` gets past it.
- `wrangler dev` writes a `.wrangler/` folder holding the connection's approximate location. It is ignored by git; keep it that way.

## State on 2027-01-01

The code is on branch `feat/agent-api`, not on `main`. The branch left `main` at `455ca33`. The simpler-Monsoon rework has since gone live on monsoon.fyi (`40dea7b`), so the API still answers from the older engine and data.

- **Same as the site:** the scoring formula. The API's default preset, `balanced`, uses the weights the site now uses for its one Score.
- **Different from the site:** the `livability` and `highSeason` presets no longer exist there, and the site has newer city and swimming data.
- A production `npm run deploy` from `main` does not release the API.

The branch does not merge cleanly. `README.md`, `package.json` and `src/lib/data.svelte.js` conflict, and these parts of the API need to change with them:

| The API uses | On `main` now |
| --- | --- |
| `PRESETS` and the `preset` input | Gone. `SCORE_WEIGHTS` is the only set of weights |
| `qolFor`, `valueFor` and `routeStats` with a preset | No preset argument. In `valueFor` the cost weight takes its place, so a leftover preset would be ignored without an error |
| `planYear(style, preset, costWeight, options)` | The preset is an unused argument, and the options have `rules` for the stay limits. The API's own `allow` and `first` options have to be added again |
| `defaultFilters`, `cityPasses`, `monthPasses` from `planner.js` | Gone. `filters.svelte.js` has `monthPassesFilters` and `stayPassesFilters` |

`npm run check:agent` covers every tool, and is the test that the move worked.
