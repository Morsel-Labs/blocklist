// The rules of blocklist.json. No dependency, so that anybody can run and read them.
import { readFileSync, readdirSync } from 'node:fs';

export const REASONS = ['phishing', 'drainer', 'impersonation', 'malware', 'scam'];
const KINDS = ['program', 'contract', 'wallet', 'token'];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
// Chains are written as CAIP-2: namespace:reference. "all": a site is a danger whatever network the wallet is on.
const CHAIN = /^[a-z0-9-]{3,8}:[-_a-zA-Z0-9]{1,32}$/;
const ADDRESS = { solana: /^[1-9A-HJ-NP-Za-km-z]{32,44}$/, eip155: /^0x[0-9a-f]{40}$/ };
const never = JSON.parse(readFileSync(new URL('./never.json', import.meta.url), 'utf8'));
const KNOWN_GOOD = new Set(never.knownGood);
const HOSTING = new Set(never.sharedHosting);

/** The one way a site may be written: lower case, no scheme, path, port or www; other alphabets as xn--. */
export function isDomain(d) {
  if (typeof d !== 'string' || d.length > 253 || d.startsWith('www.')) return false;
  if (/^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/.test(d)) return true;
  const labels = d.split('.');
  return labels.length >= 2 && labels.every((l) => /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(l)) && /[a-z]/.test(labels.at(-1));
}
const parents = (d) => /^[\d.]+$/.test(d) ? [d] : d.split('.').map((_, i, a) => a.slice(i).join('.')).slice(0, -1);
export const isHostingOrGood = (d) => HOSTING.has(d) || parents(d).some((p) => KNOWN_GOOD.has(p) && !HOSTING.has(p));
export const sortNames = (a) => a.sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
const isDay = (s) => DAY.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;
const onlyKeys = (o, keys) => Object.keys(o).filter((k) => !keys.includes(k));

/** Every fault of the list, in words. Empty: the list is good. */
export function faults(list, today = new Date().toISOString().slice(0, 10)) {
  const out = [];
  const bad = (where, what) => out.push(`${where}: ${what}`);
  if (!list || list.schema !== 1) return ['schema must be 1'];
  for (const k of onlyKeys(list, ['schema', 'updated', 'sites', 'addresses', 'cleared'])) bad('file', `unknown field ${k}`);
  for (const k of ['sites', 'addresses', 'cleared']) if (!Array.isArray(list[k])) return [`${k} must be a list`];
  const day = (where, s) => { if (!isDay(s) || s > today) bad(where, `not a day up to today: ${s}`); };
  day('updated', list.updated);

  const common = (where, e, own) => {
    if (!REASONS.includes(e.reason)) bad(where, `reason must be one of ${REASONS.join(', ')}`);
    day(where, e.added);
    if (isDay(e.added) && e.added > list.updated) bad(where, 'added after "updated"');
    if (!Array.isArray(e.evidence) || !e.evidence.length) return bad(where, 'evidence is missing');
    for (const link of e.evidence) {
      let host = null;
      try { const u = new URL(link); if (u.protocol === 'https:') host = u.hostname.replace(/^www\./, ''); } catch { /* said below */ }
      if (!host) bad(where, `evidence must be an https link: ${link}`);
      else if (own && parents(host).includes(own)) bad(where, 'evidence must not lead to the listed site');
    }
  };
  const order = (name, keys) => {
    keys.forEach((k, i) => { if (i && !(keys[i - 1] < k)) bad(name, `${k} is there twice or not in order`); });
  };

  const cleared = new Set(list.cleared.map((e) => e.domain));
  for (const e of list.sites) {
    const w = `site ${e.domain}`;
    for (const k of onlyKeys(e, ['domain', 'reason', 'chains', 'added', 'evidence', 'note'])) bad(w, `unknown field ${k}`);
    if (!isDomain(e.domain)) { bad(w, 'write the bare domain, like example.com'); continue; }
    common(w, e, e.domain);
    if (HOSTING.has(e.domain)) bad(w, 'a hosting platform: list the one bad subdomain');
    else if (parents(e.domain).some((p) => KNOWN_GOOD.has(p) && !HOSTING.has(p))) bad(w, 'belongs to a known good site');
    if (parents(e.domain).some((p) => cleared.has(p))) bad(w, 'is also in "cleared"');
    if (!Array.isArray(e.chains) || !e.chains.length || (e.chains.length > 1 && e.chains.includes('all')) || !e.chains.every((c) => c === 'all' || CHAIN.test(c))) bad(w, 'chains must be ["all"] or CAIP-2 names');
  }
  for (const e of list.addresses) {
    const w = `address ${e.address}`;
    for (const k of onlyKeys(e, ['chain', 'address', 'kind', 'reason', 'added', 'evidence', 'note'])) bad(w, `unknown field ${k}`);
    if (!CHAIN.test(e.chain ?? '')) bad(w, 'chain must be a CAIP-2 name');
    const shape = ADDRESS[String(e.chain).split(':')[0]];
    if (shape ? !shape.test(e.address ?? '') : !/^[\x21-\x7e]{8,128}$/.test(e.address ?? '')) bad(w, 'not an address of this chain (0x addresses in lower case)');
    if (!KINDS.includes(e.kind)) bad(w, `kind must be one of ${KINDS.join(', ')}`);
    common(w, e);
  }
  for (const e of list.cleared) {
    const w = `cleared ${e.domain}`;
    for (const k of onlyKeys(e, ['domain', 'cleared', 'note'])) bad(w, `unknown field ${k}`);
    if (!isDomain(e.domain)) bad(w, 'write the bare domain, like example.com');
    if (HOSTING.has(e.domain)) bad(w, 'a hosting platform would excuse every site on it');
    day(w, e.cleared);
  }
  order('sites', list.sites.map((e) => e.domain));
  order('addresses', list.addresses.map((e) => `${e.chain} ${e.address}`));
  order('cleared', list.cleared.map((e) => e.domain));
  return out;
}

/** Faults of a list taken over from somebody else. */
export function importFaults(name, imported) {
  const d = imported?.domains;
  if (!Array.isArray(d) || !d.length || !imported.source?.home || !imported.source?.license) return [`${name}: source or names are missing`];
  const out = [];
  d.forEach((x, i) => {
    if (!isDomain(x)) out.push(`${name}: not a bare domain: ${x}`);
    else if (isHostingOrGood(x)) out.push(`${name}: a known good site or a hosting platform: ${x}`);
    if (i && !(d[i - 1] < x)) out.push(`${name}: twice or not in order: ${x}`);
  });
  return out;
}

/** The plain lists, for programs that only want names: ours and the imported ones together, without the cleared. */
export function plain(list, imports = []) {
  const cleared = new Set(list.cleared.map((e) => e.domain));
  const all = new Set([...list.sites.map((e) => e.domain), ...imports.flatMap((i) => i.domains)]);
  const names = sortNames([...all].filter((d) => !parents(d).some((p) => cleared.has(p))));
  return {
    'domains.json': `${JSON.stringify(names, null, 1)}\n`,
    'cleared.json': `${JSON.stringify(list.cleared.map((e) => e.domain), null, 1)}\n`,
  };
}

export const readImports = () => readdirSync(new URL('../imported/', import.meta.url)).filter((f) => f.endsWith('.json')).sort()
  .map((f) => [f, JSON.parse(readFileSync(new URL(`../imported/${f}`, import.meta.url), 'utf8'))]);
