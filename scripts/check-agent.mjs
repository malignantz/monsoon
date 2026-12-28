// The private agent API (workers/agent): token checks, both doors, the five tools,
// one-off events, planYear's `allow` and `first`, and a leak scan over real answers.
// Runs the Worker in Node through Vite's SSR loader; no network, no wrangler.
// Run: node scripts/check-agent.mjs
import { createHash } from 'node:crypto';
import { createServer } from 'vite';
import { privateMarkers } from './seo/private-markers.mjs';

const server = await createServer({ logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
const log = console.log;
let failed = 0;
const ok = (label, pass, extra = '') => {
  if (!pass) failed++;
  log(`${pass ? '  ok ' : 'FAIL '} ${label}${pass ? '' : ` ${extra}`}`);
};

try {
  const worker = (await server.ssrLoadModule('/workers/agent/worker.js')).default;
  const { TOOLS } = await server.ssrLoadModule('/workers/agent/tools.js');
  const data = await server.ssrLoadModule('/src/lib/data.svelte.js');
  const { planYear, cities, stayMonths } = data;

  const TOKEN = 'test-token';
  const env = { AGENT_TOKENS: JSON.stringify({ 'garrett-muse': createHash('sha256').update(TOKEN).digest('hex') }) };
  const logged = [];
  console.log = (line) => logged.push(line);
  const send = (path, { token = TOKEN, method = 'POST', body, headers = {}, env: e = env } = {}) =>
    worker.fetch(
      new Request(`https://api.monsoon.fyi${path}`, {
        method,
        headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': 'application/json', ...headers },
        body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body)
      }),
      e
    );
  const answers = [];
  const call = async (tool, body) => {
    const res = await send(`/v1/${tool}`, { body });
    const text = await res.text();
    answers.push(text);
    return { status: res.status, ...JSON.parse(text) };
  };

  // ---- The door ----
  for (const path of ['/mcp', '/v1/search_cities', '/openapi.json', '/', '/nope'])
    ok(`${path} refuses a call without a token`, (await send(path, { token: null, body: {} })).status === 401);
  ok('a wrong token is refused', (await send('/v1/search_cities', { token: 'nope', body: { month: 'may' } })).status === 401);
  ok('a token in the URL is refused', (await send(`/v1/search_cities?token=${TOKEN}`, { token: null, body: { month: 'may' } })).status === 401);
  ok('no tokens configured means nobody gets in', (await send('/openapi.json', { method: 'GET', env: {} })).status === 401);
  const spent = { limit: async () => ({ success: false }) };
  ok('repeated failures are slowed', (await send('/', { token: null, env: { ...env, FAILURES: spent } })).status === 429);
  ok('a busy token is slowed', (await send('/', { env: { ...env, CALLS: spent } })).status === 429);
  ok('an oversized body is refused', (await send('/v1/search_cities', { body: 'x'.repeat(70000) })).status === 413);
  ok('broken JSON is a 400', (await send('/v1/search_cities', { body: '{' })).status === 400);
  ok('GET on a tool is a 405', (await send('/v1/search_cities', { method: 'GET' })).status === 405);
  ok('an unknown tool is a 404', (await send('/v1/constructor', { body: {} })).status === 404);

  const spec = await (await send('/openapi.json', { method: 'GET' })).json();
  ok('openapi lists every tool', Object.keys(TOOLS).every((t) => spec.paths[`/v1/${t}`]));

  const rpc = async (method, params) => {
    const res = await send('/mcp', {
      headers: { Accept: 'application/json, text/event-stream' },
      body: { jsonrpc: '2.0', id: 1, method, params }
    });
    return (await res.json()).result;
  };
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  ok('mcp initialises', init?.serverInfo?.name === 'monsoon' && !!init.instructions);
  const listed = await rpc('tools/list', {});
  ok('mcp lists every tool, read-only', listed?.tools?.length === Object.keys(TOOLS).length && listed.tools.every((t) => t.annotations.readOnlyHint));
  const viaMcp = await rpc('tools/call', { name: 'get_city', arguments: { city: 'Lisbon', month: 'may' } });
  ok('mcp and /v1 give the same answer', viaMcp?.content?.[0]?.text === JSON.stringify(await (await send('/v1/get_city', { body: { city: 'Lisbon', month: 'may' } })).json()));
  ok('mcp reports a bad call as a tool error', (await rpc('tools/call', { name: 'get_city', arguments: { city: 'Atlantis' } }))?.isError === true);

  // ---- Lookups ----
  const search = await call('search_cities', { month: 'May', max_cost: 2000, schengen: 'none', limit: 25 });
  ok('search respects its limits', search.cities?.length > 0 && search.cities.every((c) => c.cost_usd <= 2000 && !c.schengen));
  ok('search is ranked by score', search.cities.every((c, i, a) => !i || a[i - 1].score >= c.score));
  const near = await call('search_cities', { month: 'aug', near: { lat: 38.72, lng: -9.14, km: 50 } });
  ok('search near a point', near.cities.some((c) => c.city === 'lisbon') && near.cities.every((c) => c.km_away <= 50));
  ok('a misspelled filter is an error', (await call('search_cities', { month: 'may', maxcost: 10 })).status === 400);
  ok('a bad month is an error', (await call('search_cities', { month: 'smarch' })).status === 400);
  ok('an unknown city suggests a close one', /lisbon/.test((await call('get_city', { city: 'Lisbonn' })).error));
  for (const c of cities) await call('get_city', { city: c.key });
  ok('every city can be looked up by key', answers.slice(-cities.length).every((t) => !JSON.parse(t).error));
  const cmp = await call('compare_cities', { cities: ['Lisbon', 'mexico-city'], month: 'nov' });
  ok('compare names a leader', cmp.leads?.score?.length === 1);
  const solo = await call('get_city', { city: 'lisbon', month: 'may' });
  const couple = await call('get_city', { city: 'lisbon', month: 'may', party: 'couple' });
  const again = await call('get_city', { city: 'lisbon', month: 'may' });
  ok('settings do not carry over between calls', couple.by_month[0].cost_usd > solo.by_month[0].cost_usd && again.by_month[0].cost_usd === solo.by_month[0].cost_usd);

  // ---- Planning ----
  const from = (r) => r.stays.flatMap((s) => s.dates);
  for (const start of ['2027-01', '2027-03', '2027-10']) {
    const y = await call('plan_year', { start });
    ok(`a year from ${start} is full, legal and in order`, y.open_months.length === 0 && y.schengen.within_limit && !y.problems.length && from(y)[0].from === `${start}-01`, JSON.stringify(y.problems));
    ok(`  and no stay crosses its start`, y.stays.every((s) => s.dates.length === 1));
    const back = await call('check_itinerary', { link: y.link, start });
    ok('  and its link opens the same year', JSON.stringify(from(back)) === JSON.stringify(from(y)) && back.totals.cost_usd === y.totals.cost_usd);
  }
  const picky = await call('plan_year', { start: '2027-03', max_cost: 2500, min_safety: 60, avoid: ['Mexico', 'lisbon'] });
  ok('plan respects limits and avoid', picky.stays.every((s) => s.country !== 'Mexico' && s.city !== 'lisbon' && s.safety >= 60 && s.by_month.every((m) => m.cost_usd <= 2500)));
  const few = await call('plan_year', { start: '2027-03', only: ['Lisbon', 'Mexico City'] });
  ok('plan says which months it could not fill', few.stays.every((s) => ['lisbon', 'mexico-city'].includes(s.city)) && few.open_months.length > 0);
  const anchored = await call('plan_year', { start: '2027-03', anchors: [{ month: 'jul', region: 'Europe' }] });
  ok('plan meets an anchor', anchored.unmet_anchors.length === 0);

  // ---- One-off events ----
  const show = { name: 'A concert', date: '2027-07-17', city: 'Lisbon' };
  const gig = await call('plan_year', { start: '2027-03', events: [show] });
  ok('plan puts you in town for an event', gig.events[0].reach === 'in_town' && gig.stays.some((s) => s.city === 'lisbon' && s.chosen_by === 'event'));
  ok('  and still fills the year legally', gig.open_months.length === 0 && gig.schengen.within_limit);
  const sintra = await call('plan_year', { start: '2027-03', events: [{ name: 'Small town show', date: '2027-07-17', lat: 38.8, lng: -9.38 }] });
  ok('an event outside covered cities uses the nearest one', sintra.events[0].staying_in === 'lisbon');
  const held = await call('plan_year', { start: '2027-03', locked: [{ city: 'Tokyo', start: '2027-07', months: 1 }], events: [show] });
  ok('a locked stay beats an event, and the miss is reported', held.events[0].reach === 'too_far' && held.stays.some((s) => s.city === 'tokyo'));
  const late = await call('check_itinerary', { start: '2027-03', stays: [{ city: 'Lisbon', start: 'jul', months: 1 }], events: [show, { ...show, date: '2028-07-17' }, { ...show, date: '2027-09-01' }] });
  ok('check sorts events by reach', late.events.map((e) => e.reach).join() === 'in_town,outside_year,no_stay', JSON.stringify(late.events));
  ok('an impossible date is an error', (await call('check_itinerary', { stays: [{ city: 'Lisbon', start: 'jul', months: 1 }], events: [{ ...show, date: '2027-02-30' }] })).status === 400);
  ok('an event in an unknown place asks for coordinates', /lat and lng/.test((await call('plan_year', { events: [{ ...show, city: 'Atlantis' }] })).error));

  // ---- Checking a drafted year ----
  const long = await call('check_itinerary', { start: '2027-01', stays: [{ city: 'Lisbon', start: 'mar', months: 7 }] });
  ok('check reports Schengen and 183-day problems', long.problems.length === 2 && !long.schengen.within_limit);
  ok('overlapping stays are an error', /overlap/.test((await call('check_itinerary', { stays: [{ city: 'Lisbon', start: 'mar', months: 2 }, { city: 'Tokyo', start: 'apr', months: 1 }] })).error));
  const wrap = await call('check_itinerary', { start: '2027-01', stays: [{ city: 'Tokyo', start: 'dec', months: 2 }] });
  ok('a stay over the year end comes back as two spans', wrap.stays[0].dates.length === 2 && wrap.stays[0].dates[0].to === '2027-01-31');

  // ---- The engine's new options ----
  const all = (o) => JSON.stringify(planYear('quality', 'balanced', undefined, o));
  ok('allow that passes everything changes nothing', all({}) === all({ allow: () => true }));
  ok('allow holds in every generated month', planYear('quality', 'balanced', undefined, { allow: (c, m) => c.months[m].rain <= 8 }).added.every((s) => stayMonths(s).every((m) => data.cityByKey.get(s.key).months[m].rain <= 8)));

  // ---- What leaves the building ----
  ok('logs hold only name, tool, status and time', logged.length > 0 && logged.every((l) => Object.keys(JSON.parse(l)).join() === 'who,tool,status,ms'));
  const text = answers.join('\n');
  const leaks = [...privateMarkers()].filter(([m]) => text.includes(JSON.stringify(m).slice(1, -1)));
  ok(`${answers.length} answers hold no private text`, !leaks.length, leaks.slice(0, 5).map(([m, f]) => `${f}: ${m.slice(0, 60)}`).join(' | '));
} finally {
  console.log = log;
  await server.close();
}
log(failed ? `\n${failed} failed` : '\nagent API: all checks passed');
process.exit(failed ? 1 : 0);
