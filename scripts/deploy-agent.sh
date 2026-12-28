#!/usr/bin/env bash
# Build and deploy the private agent API, https://api.monsoon.fyi (workers/agent).
# scripts/deploy.sh runs this after a production release; run it alone
# (npm run deploy:agent) for a change to the Worker only.
#
# Never touches the AGENT_TOKENS secret; see scripts/agent-token.mjs.
set -euo pipefail
cd "$(dirname "$0")/.."

[ "${SKIP_CHECKS:-}" = "1" ] || npm run check:agent
npx vite build --logLevel error -c workers/agent/vite.config.js
wrangler deploy --config workers/agent/wrangler.toml

# A request with no token must be turned away.
code=000
for _ in $(seq 1 20); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 -X POST https://api.monsoon.fyi/v1/search_cities || true)
  if [ "$code" = "401" ]; then
    echo "✅ Agent API live: https://api.monsoon.fyi (refuses calls without a token)"
    exit 0
  fi
  sleep 6
done
echo "❌ api.monsoon.fyi answered $code to a call without a token; expected 401." >&2
exit 1
