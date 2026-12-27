// Takes over another public list:   node tools/import.mjs polkadot-js [file with their list]
// Look at the printed new names and at the diff before you publish. Names in held.json stay out until somebody checked them.
import { readFileSync, writeFileSync } from 'node:fs';
import { isDomain, isHostingOrGood, sortNames } from './rules.mjs';
const at = (f) => new URL(`../${f}`, import.meta.url);
const SOURCES = {
  'polkadot-js': {
    name: 'polkadot-js/phishing', home: 'https://github.com/polkadot-js/phishing', license: 'Apache-2.0',
    url: 'https://polkadot.js.org/phishing/all.json', read: (v) => v.deny,
  },
};
const id = process.argv[2];
const { read, ...source } = SOURCES[id] ?? {};
if (!read) { console.error(`which list? ${Object.keys(SOURCES).join(', ')}`); process.exit(1); }
const text = process.argv[3] ? readFileSync(process.argv[3], 'utf8') : await (await fetch(source.url, { signal: AbortSignal.timeout(60_000) })).text();
const raw = read(JSON.parse(text));
const held = JSON.parse(readFileSync(at('tools/held.json'), 'utf8'));
const out = new Set();
const left = [];
for (const r of raw) {
  let d = String(r).trim().toLowerCase().replace(/\.+$/, '').replace(/^www\./, '');
  if (/[^\x00-\x7f]/.test(d)) { try { d = new URL(`http://${d}`).hostname; } catch { d = ''; } }
  if (!isDomain(d) || isHostingOrGood(d) || held[d]) left.push(d || r); else out.add(d);
}
const file = at(`imported/${id}.json`);
let before = []; try { before = JSON.parse(readFileSync(file, 'utf8')).domains; } catch { /* first time */ }
// A list that suddenly lost a tenth of its names is more likely broken than right.
if (out.size < before.length * 0.9) { console.error(`only ${out.size} names, ${before.length} before: nothing written`); process.exit(1); }
const known = new Set(before);
const fresh = [...out].filter((d) => !known.has(d));
writeFileSync(file, `${JSON.stringify({ source, fetched: new Date().toISOString().slice(0, 10), domains: sortNames([...out]) }, null, 1)}\n`);
console.log(`${raw.length} read, ${out.size} taken, ${new Set(left).size} left out, ${fresh.length} new`);
if (before.length) console.log(fresh.slice(0, 200).join('\n'));
