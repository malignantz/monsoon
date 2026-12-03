// Month-long Airbnb search pass (see docs/plans/2026-12-02-airbnb-full-pass.md).
// Usage: node scripts/rent/airbnb_pass.mjs <pass-id> <page 1|2> [--only slug,slug] [--limit N]
// Raw results go to ~/monsoon-evidence-archive/airbnb-monthly/<pass-id>/ and are never committed.
// Resumable: a city/page already saved is skipped. Stops after two failures in a row.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { pathToFileURL, fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ARCHIVE = path.join(os.homedir(), 'monsoon-evidence-archive');
const SERVER = path.join(ARCHIVE, 'tools', 'mcp-server-airbnb');
const sdk = (p) => import(pathToFileURL(path.join(SERVER, 'node_modules/@modelcontextprotocol/sdk/dist/client', p)).href);
const { Client } = await sdk('index.js');
const { StdioClientTransport } = await sdk('stdio.js');

const [passId, pageArg, ...rest] = process.argv.slice(2);
const page = Number(pageArg);
if (!passId || ![1, 2, 3, 4].includes(page)) { console.error('usage: airbnb_pass.mjs <pass-id> <page> [--only a,b] [--limit N]'); process.exit(2); }
const opt = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : null; };
const only = opt('--only')?.split(',');
const limit = Number(opt('--limit') || 0);

const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'airbnb-search.json'), 'utf8'));
const pass = cfg.passes[passId];
if (!pass) { console.error('unknown pass', passId); process.exit(2); }
const out = path.join(ARCHIVE, 'airbnb-monthly', passId);
fs.mkdirSync(out, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const t = new StdioClientTransport({ command: 'node', args: [path.join(SERVER, 'dist/index.js'), '--ignore-robots-txt'], env: { ...process.env, DISABLE_GEOCODING: 'true' }, stderr: 'ignore' });
const c = new Client({ name: 'monsoon-airbnb-pass', version: '1' }, { capabilities: {} });
await c.connect(t);

let done = 0, fails = 0;
for (const [slug, city] of Object.entries(cfg.cities)) {
  if (only && !only.includes(slug)) continue;
  const file = path.join(out, `${slug}-p${page}.json`);
  if (fs.existsSync(file)) continue;
  const args = { ...(city.bounds ? { bounds: city.bounds } : {}), location: city.search, ...(pass.extraParams ? { extraParams: pass.extraParams } : { checkin: pass.checkin, checkout: pass.checkout }), adults: 1, roomTypes: ['Entire home/apt'], minBedrooms: 1 };
  if (page > 1) {
    const prev = path.join(out, `${slug}-p1.json`);
    if (!fs.existsSync(prev)) continue;
    const cur = JSON.parse(fs.readFileSync(prev, 'utf8')).result?.paginationInfo?.pageCursors?.[page - 1];
    if (!cur) { console.log(slug, 'no cursor for page', page); continue; }
    args.cursor = cur;
  }
  if (done) await sleep(cfg.paceSeconds * 1000);
  let result = null, error = null;
  try {
    const r = await c.callTool({ name: 'airbnb_search', arguments: args });
    result = JSON.parse(r.content?.[0]?.text ?? '');
    if (!Array.isArray(result.searchResults)) { error = JSON.stringify(result).slice(0, 300); result = null; }
  } catch (e) { error = String(e).slice(0, 300); }
  done++;
  if (!result) {
    fails++;
    console.log(new Date().toISOString(), slug, 'FAILED', error);
    if (fails >= 2) { console.log('two failures in a row, stopping'); break; }
    continue;
  }
  fails = 0;
  fs.writeFileSync(file, JSON.stringify({ slug, search: city.search, page, fetchedAt: new Date().toISOString(), args, result }));
  console.log(new Date().toISOString(), slug, result.searchResults.length);
  if (limit && done >= limit) break;
}
await c.close();
console.log('done, searches made:', done);
