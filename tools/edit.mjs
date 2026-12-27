// Block a site:    node tools/edit.mjs block example.com phishing https://link-to-evidence [more links]
// Clear a site:    node tools/edit.mjs clear example.com "why"      (also takes it out of the imported lists' names)
// Nothing is written when a rule is broken.
import { readFileSync, writeFileSync } from 'node:fs';
import { faults, plain, readImports } from './rules.mjs';
const at = (f) => new URL(`../${f}`, import.meta.url);
const [what, domain, ...rest] = process.argv.slice(2);
const list = JSON.parse(readFileSync(at('blocklist.json'), 'utf8'));
const today = new Date().toISOString().slice(0, 10);
const sort = (a) => a.sort((x, y) => (x.domain < y.domain ? -1 : 1));
if (what === 'block') {
  const [reason, ...evidence] = rest;
  list.sites.push({ domain, reason, chains: ['all'], added: today, evidence });
  sort(list.sites);
} else if (what === 'clear') {
  list.sites = list.sites.filter((e) => e.domain !== domain && !e.domain.endsWith(`.${domain}`));
  list.cleared.push({ domain, cleared: today, ...(rest[0] ? { note: rest[0] } : {}) });
  sort(list.cleared);
} else { console.error('block or clear?'); process.exit(1); }
list.updated = today;
const bad = faults(list);
if (bad.length) { console.error(`Nothing written.\n${bad.join('\n')}`); process.exit(1); }
writeFileSync(at('blocklist.json'), `${JSON.stringify(list, null, 2).replace(/\[\n\s+("[^"\n]*")\n\s+\]/g, '[$1]')}\n`);
for (const [f, t] of Object.entries(plain(list, readImports().map(([, v]) => v)))) writeFileSync(at(f), t);
console.log(`${what}: ${domain}`);
