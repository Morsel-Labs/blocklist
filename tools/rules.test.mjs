import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { faults, importFaults, plain } from './rules.mjs';
const site = (domain, more = {}) => ({ domain, reason: 'phishing', chains: ['all'], added: '2026-12-01', evidence: ['https://example.org/report'], ...more });
const list = (more = {}) => ({ schema: 1, updated: '2026-12-02', sites: [], addresses: [], cleared: [], ...more });
const red = (l, re) => assert.match(faults(l, '2026-12-27').join('\n'), re);

test('the published list is good', () => assert.deepEqual(faults(JSON.parse(readFileSync(new URL('../blocklist.json', import.meta.url), 'utf8'))), []));
test('a good entry passes', () => assert.deepEqual(faults(list({ sites: [site('evil.example'), site('evil.vercel.app')] }), '2026-12-27'), []));
test('known good sites and hosting platforms can never be listed', () => {
  for (const d of ['jup.ag', 'claim.jup.ag', 'solana.com', 'x1.xyz', 'morselwallet.app']) red(list({ sites: [site(d)] }), /known good/);
  for (const d of ['vercel.app', 'github.io']) red(list({ sites: [site(d)] }), /hosting platform/);
});
test('one way to write a site', () => {
  for (const d of ['Evil.example', 'www.evil.example', 'https://evil.example', 'evil.example/x', 'evil', 'evil..example', 'еvil.example', '1.2.3', '1.2.3.400', '']) red(list({ sites: [site(d)] }), /bare domain/);
});
test('evidence, reason, dates', () => {
  red(list({ sites: [site('evil.example', { evidence: [] })] }), /evidence is missing/);
  red(list({ sites: [site('evil.example', { evidence: ['http://a.example'] })] }), /https link/);
  red(list({ sites: [site('evil.example', { evidence: ['https://www.evil.example/x'] })] }), /must not lead/);
  red(list({ sites: [site('evil.example', { reason: 'ugly' })] }), /reason must/);
  red(list({ sites: [site('evil.example', { added: '2026-02-30' })] }), /not a day/);
  red(list({ sites: [site('evil.example', { added: '2027-01-01' })] }), /not a day/);
  red(list({ sites: [site('evil.example', { sevrity: 1 })] }), /unknown field/);
});
test('order, doubles, cleared', () => {
  red(list({ sites: [site('b.example'), site('a.example')] }), /not in order/);
  red(list({ sites: [site('a.example'), site('a.example')] }), /twice/);
  red(list({ sites: [site('app.a.example')], cleared: [{ domain: 'a.example', cleared: '2026-12-02' }] }), /also in "cleared"/);
  red(list({ cleared: [{ domain: 'vercel.app', cleared: '2026-12-02' }] }), /excuse every site/);
});
test('addresses of any chain', () => {
  const a = (chain, address) => list({ addresses: [{ chain, address, kind: 'program', reason: 'drainer', added: '2026-12-01', evidence: ['https://example.org/r'] }] });
  assert.deepEqual(faults(a('solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp', 'So11111111111111111111111111111111111111112'), '2026-12-27'), []);
  assert.deepEqual(faults(a('eip155:1', `0x${'ab'.repeat(20)}`), '2026-12-27'), []);
  red(a('eip155:1', `0x${'AB'.repeat(20)}`), /not an address/);
  red(a('solana', 'So11111111111111111111111111111111111111112'), /CAIP-2/);
});
test('the plain list holds both kinds once, without the cleared ones and what is under them', () => {
  const l = list({ sites: [site('evil.example')], cleared: [{ domain: 'good.example', cleared: '2026-12-02' }] });
  const other = { domains: ['1.2.3.4', 'app.good.example', 'bad.example', 'evil.example', 'good.example'] };
  assert.deepEqual(JSON.parse(plain(l, [other])['domains.json']), ['1.2.3.4', 'bad.example', 'evil.example']);
});
test('an imported list cannot name a good site, a platform, or a name twice', () => {
  const f = (...domains) => importFaults('x', { source: { home: 'h', license: 'l' }, domains }).join('\n');
  assert.equal(f('a.example', 'b.vercel.app'), '');
  assert.match(f('jup.ag'), /known good/); assert.match(f('za.com'), /platform/); assert.match(f('b.example', 'a.example'), /order/); assert.match(f('A.example'), /bare/);
});
