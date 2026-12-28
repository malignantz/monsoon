// api.monsoon.fyi: Monsoon for Garrett's and Lacy's AI agents. Read-only, and
// every path needs a personal bearer token.
//
//   POST /mcp          MCP over streamable HTTP, stateless
//   POST /v1/<tool>    the same tools as plain JSON
//   GET  /openapi.json describes /v1
//
// AGENT_TOKENS (secret): {"garrett-muse": "<sha256 hex of the token>", …}.
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { GUIDE, TOOLS, callTool, InputError } from './tools.js';
import { openapi } from './openapi.js';

const MAX_BODY = 64 * 1024;

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', ...headers }
  });

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function sameHash(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// The token's name, or null. Checks every entry so timing says nothing.
async function whoIs(request, env) {
  const token = /^Bearer +(\S+)$/i.exec(request.headers.get('Authorization') ?? '')?.[1];
  if (!token) return null;
  const hash = await sha256Hex(token);
  let who = null;
  for (const [name, stored] of Object.entries(JSON.parse(env.AGENT_TOKENS || '{}'))) {
    if (typeof stored === 'string' && sameHash(hash, stored)) who = name;
  }
  return who;
}

// Never logs the question or the answer.
function run(who, name, args) {
  const t0 = Date.now();
  let status = 'ok';
  try {
    return callTool(name, args);
  } catch (e) {
    status = e instanceof InputError ? 'bad_input' : 'error';
    if (status === 'error') console.error(e?.stack ?? String(e));
    throw e;
  } finally {
    console.log(JSON.stringify({ who, tool: name in TOOLS ? name : 'unknown', status, ms: Date.now() - t0 }));
  }
}

const messageOf = (e) => (e instanceof InputError ? e.message : 'Monsoon hit an internal error on this call.');

async function mcp(request, who) {
  const server = new Server({ name: 'monsoon', version: '1.0.0' }, { capabilities: { tools: {} }, instructions: GUIDE });
  server.setRequestHandler(ListToolsRequestSchema, () => ({
    tools: Object.entries(TOOLS).map(([name, t]) => ({
      name,
      title: t.title,
      description: t.description,
      inputSchema: t.input,
      annotations: { readOnlyHint: true, openWorldHint: false }
    }))
  }));
  server.setRequestHandler(CallToolRequestSchema, ({ params }) => {
    try {
      return { content: [{ type: 'text', text: JSON.stringify(run(who, params.name, params.arguments ?? {})) }] };
    } catch (e) {
      return { isError: true, content: [{ type: 'text', text: messageOf(e) }] };
    }
  });
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await server.connect(transport);
  return transport.handleRequest(request);
}

async function rest(request, who, name) {
  if (!Object.hasOwn(TOOLS, name)) return json({ error: `No such tool. Tools: ${Object.keys(TOOLS).join(', ')}.` }, 404);
  if (request.method !== 'POST') return json({ error: 'Use POST with a JSON body.' }, 405, { Allow: 'POST' });
  let args;
  try {
    args = JSON.parse((await request.text()) || '{}');
  } catch {
    return json({ error: 'The body is not valid JSON.' }, 400);
  }
  try {
    return json(run(who, name, args));
  } catch (e) {
    return json({ error: messageOf(e) }, e instanceof InputError ? 400 : 500);
  }
}

export default {
  async fetch(request, env) {
    const who = await whoIs(request, env);
    if (!who) {
      const ip = request.headers.get('CF-Connecting-IP') ?? 'unknown';
      if (env.FAILURES && !(await env.FAILURES.limit({ key: ip })).success) return json({ error: 'Too many attempts.' }, 429, { 'Retry-After': '60' });
      return json({ error: 'Unauthorized.' }, 401, { 'WWW-Authenticate': 'Bearer' });
    }
    if (env.CALLS && !(await env.CALLS.limit({ key: who })).success)
      return json({ error: 'Too many calls; wait a minute.' }, 429, { 'Retry-After': '60' });

    if (request.body) {
      const body = await request.arrayBuffer();
      if (body.byteLength > MAX_BODY) return json({ error: 'The body is too large.' }, 413);
      request = new Request(request.url, { method: request.method, headers: request.headers, body });
    }

    const { pathname } = new URL(request.url);
    if (pathname === '/mcp') {
      // Stateless: there is no server-to-client stream to open or session to end.
      if (request.method !== 'POST') return json({ error: 'Use POST.' }, 405, { Allow: 'POST' });
      return mcp(request, who);
    }
    if (pathname === '/openapi.json') return json(openapi());
    if (pathname.startsWith('/v1/')) return rest(request, who, pathname.slice(4));
    return json({ error: 'Not found. See /openapi.json.' }, 404);
  }
};
