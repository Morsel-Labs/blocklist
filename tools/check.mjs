// node tools/check.mjs: is everything in order?   node tools/check.mjs --write: also makes the plain lists again.
import { readFileSync, writeFileSync } from 'node:fs';
import { faults, importFaults, plain, readImports } from './rules.mjs';
const at = (f) => new URL(`../${f}`, import.meta.url);
const list = JSON.parse(readFileSync(at('blocklist.json'), 'utf8'));
const imports = readImports();
const out = [...faults(list), ...imports.flatMap(([f, v]) => importFaults(f, v))];
for (const [file, text] of Object.entries(plain(list, imports.map(([, v]) => v)))) {
  if (process.argv.includes('--write') && !out.length) writeFileSync(at(file), text);
  let now = ''; try { now = readFileSync(at(file), 'utf8'); } catch { /* missing */ }
  if (now !== text) out.push(`${file} is old: run node tools/check.mjs --write`);
}
if (out.length) { console.error(out.join('\n')); process.exit(1); }
console.log(`ok: ${list.sites.length} sites of our own, ${imports.map(([f, v]) => `${v.domains.length} from ${f}`).join(', ')}, ${list.addresses.length} addresses, ${list.cleared.length} cleared`);
