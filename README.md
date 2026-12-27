# Morsel blocklist

Sites and addresses that we believe try to steal from people who use a crypto wallet. Morsel Labs keeps this list for [Morsel Wallet](https://morselwallet.app), for every network the wallet supports. Everybody may read it and use it.

## Is my site on it by mistake?
Write to **support@morselwallet.app** with the subject "Blocklist" and tell us:
1. the address of the site,
2. what the site does,
3. how we can see that it is yours: write from an address at that domain, or offer to put a word of ours on the site or in its DNS.

A person reads every request. If we were wrong, we take the site off and add it to `cleared`, so that it does not come back by accident. It is free. Nobody can pay to be removed, or to have somebody else listed.

**Blocked in the wallet but not listed here?** Morsel Wallet also uses the public lists of [MetaMask](https://github.com/MetaMask/eth-phishing-detect), [ScamSniffer](https://github.com/scamsniffer/scam-database) and [PhishDestroy](https://github.com/phishdestroy/destroylist). Write to us in that case too.

## Found a dangerous site?
Report it in Morsel Wallet's browser, or write to support@morselwallet.app with the address and what happened. Never send a seed phrase or a private key: we never ask for one.

Pull requests and issues are closed on purpose. Only Morsel Labs changes this list, and every change stays visible in the history.

## Files
| File | What |
|---|---|
| [`domains.json`](domains.json) | **Every listed site**, names only. The file most programs want. GitHub shows it only as [raw text](https://raw.githubusercontent.com/Morsel-Labs/blocklist/main/domains.json), because it is long |
| [`blocklist.json`](blocklist.json) | The sites and addresses we listed ourselves, with the reason, the date and the evidence of each |
| [`imported/polkadot-js.json`](imported/polkadot-js.json) | Sites taken over from [polkadot-js/phishing](https://github.com/polkadot-js/phishing), a public list kept by its community |
| [`cleared.json`](cleared.json) | Only the domains we checked and found good |

`domains.json` and `cleared.json` are made from the others. A cleared site is left out even when an imported list names it.

We left out a few names of the imported list that are whole platforms, much visited sites without a second source, or sites another security list has cleared. They stand in [`tools/held.json`](tools/held.json). **Being there is no accusation.**

## How to read an entry of ours
```json
{
  "domain": "example.com",
  "reason": "phishing",
  "chains": ["all"],
  "added": "2026-12-27",
  "evidence": ["https://…"]
}
```
- **domain** covers the site and everything under it. On a hosting platform such as `vercel.app`, only the one bad site is listed, never the platform.
- **reason** is `phishing`, `drainer`, `impersonation`, `malware` or `scam`.
- **chains** is `all`, or names in the [CAIP-2](https://chainagnostic.org/CAIPs/caip-2) form, such as `solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp` or `eip155:1`.
- **evidence** says why we listed it. No entry without it.

`addresses` holds programs, contracts, wallets and tokens in the same way, each with its chain.

## Use it
```
https://raw.githubusercontent.com/Morsel-Labs/blocklist/main/domains.json
```
Ask at most every few minutes, keep your last good copy, and check a site on the user's own device, so that nobody learns which sites a person visits.

## Licence
Our own part is under the [MIT licence](LICENSE). The part from polkadot-js/phishing is under the Apache License 2.0 ([text](LICENSES/polkadot-js-phishing-Apache-2.0.txt)). We changed it: names written in one form, doubles removed, and the names in `tools/held.json` left out.

The list is given as it is. A site that is not on it is not proven safe.

## Rules
`node tools/check.mjs` refuses an entry without evidence, a well-known good site, a whole hosting platform, doubles and wrong dates.
