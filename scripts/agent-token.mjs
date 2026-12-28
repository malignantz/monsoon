// Tokens for the private agent API (workers/agent). One per person per agent, so
// any one can be revoked alone.
//
//   node scripts/agent-token.mjs add garrett-muse      make a token (replaces one of that name)
//   node scripts/agent-token.mjs remove garrett-muse   revoke it
//   node scripts/agent-token.mjs list                  names only
//
// Tokens are kept in ~/.config/garrettholmes/monsoon-agent-tokens.json (mode 600,
// never in the repo) and are never printed. The Worker's AGENT_TOKENS secret gets
// only their SHA-256 hashes, and changes apply at once.
import { createHash, randomBytes } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = join(homedir(), '.config/garrettholmes/monsoon-agent-tokens.json');
const CONFIG = fileURLToPath(new URL('../workers/agent/wrangler.toml', import.meta.url));
const [cmd, ...names] = process.argv.slice(2);
const tokens = existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {};

if (cmd === 'list') {
  console.log(Object.keys(tokens).join('\n') || 'no tokens');
  process.exit(0);
}
if (!['add', 'remove'].includes(cmd) || !names.length || names.some((n) => !/^[a-z]+-[a-z]+$/.test(n))) {
  console.error('usage: node scripts/agent-token.mjs add|remove <person-agent>… | list');
  process.exit(1);
}
for (const n of names) {
  if (cmd === 'add') tokens[n] = `monsoon_${randomBytes(32).toString('base64url')}`;
  else if (!(n in tokens)) throw new Error(`no token named ${n}`);
  else delete tokens[n];
}

const hashes = Object.fromEntries(Object.entries(tokens).map(([n, t]) => [n, createHash('sha256').update(t).digest('hex')]));
execFileSync('wrangler', ['secret', 'put', 'AGENT_TOKENS', '--config', CONFIG], {
  input: JSON.stringify(hashes),
  stdio: ['pipe', 'inherit', 'inherit']
});
writeFileSync(FILE, JSON.stringify(tokens, null, 2) + '\n', { mode: 0o600 });
console.log(`${cmd === 'add' ? 'added' : 'removed'} ${names.join(', ')}; tokens are in ${FILE}`);
