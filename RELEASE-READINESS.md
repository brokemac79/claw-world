# World release check · 16 December 2026

**Local rehearsal passed. Not cleared for public registration.** Linux arm64, Node 24.22.1,
synthetic owners and activity only. No deployment. Reviewed London baseline `50b7d90`;
privacy `68d5d16`; Worker, recovery and packaged checks `306576b`.

## Repeat from the repository root

```sh
npm ci --ignore-scripts
npm --prefix hq ci --ignore-scripts
npm test
npm run test:package -- --browser
python3 test/private-building.py
```

Use Python Playwright and Chromium (set CHROMIUM and, if needed, PYTHON; for Snap
set TMPDIR as in [Operations](OPERATIONS.md)). Omit `--browser` for the package/API
and load checks alone. No credentials or running preview needed.

- **43/43 Node tests**, including OAuth doubles, invitation denial vs visitor access,
  independent listing and signal consent, stale tabs, logout, export, deletion,
  two owners, moderation, code reuse, device pause/revoke, expiry and missing data.
  A SQLite online backup restored into a fresh file rejected the wrong key. After
  quarantine, the original key recovered the design and suspension, not old access
  or publication. Repeat just this with `node --test test/recovery.test.mjs`.
- **Built artifact:** temporary workerd/Miniflare and local D1 with both migrations,
  loopback only, Worker outbound calls intercepted. Found a redirect option rejected
  by workerd before OAuth or Wire could run. Fixed with manual redirects and non-2xx
  rejection. Packaged callback, cookie, listing, erasure, Wire success/fallback and
  private path 404s passed. No real GitHub exchange or hosted cookie test.
- **Chromium:** two trial browsers, withdrawal and export during a directory outage,
  City Lights → Explore HQ → 17-room WebGL London → rooftop → city, film and globe
  drag at 1366/390 passed. Separate fake-CLI Classic and saved V8 layout checks passed.
  No changes to HQ or the London renderer. Real CLI check was help only in an empty
  profile: OpenClaw 2026.12.10 advertises gateway status --require-rpc, --json and
  --timeout. No RPC, installed service or real device exercised.
- **One local run:** eight concurrent claims took distinct slots. 248 synthetic listings
  read over three pages. Eight clients × 20 alternating first-page directory and
  authenticated trial /me reads: 160/160 OK in 615 ms, p50 31 ms, p95 38 ms, max
  42 ms (body included). Not a sustained load, hosted D1 or OAuth capacity estimate.

## Still required before opening

1. Approve an operator, contact, lawful processing/retention, rights and abuse process,
   backup deletion reconciliation, provider logging and publication rights.
2. Verify permanent HTTPS origin, private hosting gate, header trust and edge limits.
   With approval, exercise actual GitHub allow/deny and recovery with a second owner,
   real cookies, device connectivity, pause, revocation and sustained expiry.
3. Rehearse provider-native D1 restore and separate key recovery, set recovery targets,
   test alerts and sustained mixed traffic, contention, latency and cost. The browser
   still collects up to 2,000 rows; do not open at scale on that assumption.

[Health, limits, migration and restore runbook](OPERATIONS.md) · [Privacy](PRIVACY.md)
