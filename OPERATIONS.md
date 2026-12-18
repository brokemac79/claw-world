# Run One World

## Developer preview

Use Node 24 with npm. At the repository root:

```sh
npm ci --ignore-scripts
npm test
npm run preview
```

Visit http://127.0.0.1:18817/ and click **Setup**. This uses local Wrangler and a separate local D1 emulator. No OAuth credentials required. Ctrl+C stops it. Do not expose the development server. The HQ and connector do not need Wrangler.

For browser tests use Python Playwright with Chromium. The test files use the Linux Snap browser; change executable_path for other platforms. Run against an empty local preview database. The browser suite uses invented test accounts and intentionally exercises writes here, not on a deployed Site.

```sh
mkdir -p ~/snap/chromium/common/hq-test
export TMPDIR=~/snap/chromium/common/hq-test
python3 test/browser.py
python3 test/community.py
python3 test/drag.py
python3 test/hq.py
```

The last check requires the HQ dependencies and substitutes a fake CLI. The Node tests use a SQLite adapter for D1 and a simulated GitHub provider. No live devices or GitHub users are enrolled.

To check the street effects, offline festival and three-owner postcard rehearsal, install the locked HQ dependencies too. Set `CHROMIUM` to your browser executable and `PYTHON` to your Playwright Python if needed. The packaged test starts its own local Worker and temporary database.

```sh
npm ci --prefix hq --ignore-scripts
node scripts/tour.mjs --film
python3 test/city-life.py
python3 test/festival.py
node test/packaged.mjs --browser
```

## Publishing boundary

This repository is the private source of truth. The ChatGPT Site has its own deployment-only Git history. Never push this monorepo to Sites, and do not overwrite City Lights. To build a private review package in a **new, empty** directory:

```sh
npm run build -- ../one-world-artifact
```

Review `.openai/hosting.json` (project-specific; use your own ID for a fork), `dist/client`, `dist/server/index.js` and `drizzle`. Assets include a separate sample interior and the optional connector source, not the local HQ server. Sync only this output to the designated Site checkout, preserving Git history. Review the tree, commit, archive using git archive and verify the pushed SHA before saving a Sites version. Only use the owner-only deployment tool while in preview. Check the deployment status, privacy policy on the Site, signed-out denial and D1 tables. No automatic GitHub-to-Sites publishing.

The server checks public GitHub data on demand with a shared ten-minute refresh lease, not per visitor. Visible tabs poll every five minutes. On outage the client keeps a dated edition; `npm run edition` refreshes the bundled public fallback. Review public titles before committing. A new stable release within its first hour triggers a 90-second celebration once per browser if reduced motion is off. **Fireworks** also starts/stops it manually. This is not an always-on scheduler or a synchronised livestream. ClawHub listings and story timelines are dated archives, not live Discord messages.

## Before any real users

1. The Site is owner-only and defaults to temporary preview mode. Do not use a ChatGPT credential or bypass token for devices. Verify the hosted owner experience first. Confirm domain, legal/operator contact, permission to publish artwork, security and abuse controls, backup and D1 retention plans. Require separate approval to change the audience, register OAuth or enrol devices.
2. Select the permanent HTTPS origin without a trailing slash. Register one dedicated GitHub OAuth App using that homepage and **exactly** that origin plus `/auth/callback`. Leave device flow off. Configure the Worker through protected environment settings, not in Git or chat. Verify the provider forwards the origin, cookies and connector Authorization header to the Worker. Until registration opens, keep device access disabled outside isolated tests.
3. Set `WORLD_MODE=github`, `WORLD_ORIGIN`, `WORLD_CONTACT`, `WORLD_CLIENT_ID`, secret `WORLD_CLIENT_SECRET`, secret `WORLD_IDENTITY_KEY` (32 cryptographically random bytes encoded as exactly 64 hex digits; preserve the original spelling and case), `WORLD_ADMIN_IDS` and `WORLD_ALLOW_IDS`. The last two are comma-separated numeric GitHub IDs; include admins in the allowlist. Leave `WORLD_ACCESS` unset. Back up the identity key securely, not beside the database. Do not rotate it casually; a fingerprint check prevents accidental creation of duplicate identities. Account sessions are separate from ChatGPT access.
4. Test login, denial, logout, consent, account export and deletion on isolated state with real OAuth before launch. Test a real connector from a machine with ordinary HTTPS access only after device access is approved. Never weaken the private Site gate to get a test through. Trial users and profiles are not promoted. Let preview records expire, check cleanup, and then start real sign-ins with the same database and identity key through alpha, beta and open registration.
5. In GitHub mode the directory is **readable by visitors** and the invitation list restricts sign-in, not visibility. Never remove an owner from the allowlist without first handling listing withdrawal, revocation and erasure. For an approved open launch only, remove the allowlist and explicitly set `WORLD_ACCESS=open`; keep admins, key, origin, OAuth app and data unchanged. Users may sign in again but need not register twice. No permissions are added to private HQ.

## Maintenance

- Keep D1 migrations in order. Do not edit applied migrations. Verify the schema after deployment. Back up and test recovery before enrolling real owners.
- This remains an alpha. Require the checks below, independent moderation review and tested edge controls before opening registration.
- Setup and permissions: see [Privacy](PRIVACY.md) and [connector](connector/README.md).

### Registration, health and limits

- Apply migrations through `0003_visits.sql`. Deploy compatible client and Worker together: in GitHub mode the browser echoes the **session-specific** value from `/api/me` in `X-World-Session` on account changes, export and review. A tab from a different login gets 409; refresh it. Preserve this header through the proxy. Do not log it. Sign-out ends this session and cancels pending pairing; disconnect separately to stop an enrolled device.
- On a **new, empty** GitHub database, check the key independently, then initialise via a normal `GET /api/me` on the intended origin. Never clear the identity row to fix a mismatch. Existing persistent owners without their fingerprint block registration. `GET /api/ready` is passive: expect 200 and `{"ok":true}` after setup. It checks configured mode, GitHub settings and fingerprint when applicable, and D1 reads including a migration sentinel. A preview can also be ready: independently verify `/api/me` mode. This does **not** prove writes, TLS, OAuth or delivery. Check a signed-out visit, real canary login and erasure separately.
- Optional `WORLD_DIAGNOSTICS=1`: JSON lines with event, fixed route group, HTTP status, elapsed ms and bounded callback/Wire outcome. Alert on repeated non-200 probes, 5xx or failed callbacks (even though they redirect with 303), rising 429s and persistent stale/fallback Wire. No alarms are installed. Restrict provider logs separately: disable raw URLs/query strings, request headers, cookies, SQL parameters and bodies. Confirm retention with the host.
- In GitHub mode set `WORLD_TRUST_CF_IP=1` **only after verifying** the edge overwrites CF-Connecting-IP on every path and direct access cannot supply it. Missing or malformed values then stop login initiation and exchange. Each operation allows 10 attempts/minute per address plus 60 globally. Without opt-in only the global ceiling applies. Shared networks share a budget. Add upstream request/body, anonymous-read and abuse limits before a public pilot; Worker quotas still incur D1 work. Trial: 20 starts/minute globally, 100 active seats. Per owner/minute: 40 changes, 5 reports, 6 pairing codes and 6 signals. 429 includes Retry-After. JSON requests: 1 KiB. OAuth responses and cached edition: 64 KiB each.
- Directory, review and exported reports are paged (100 rows; pass the returned `X-World-Next` as URL-encoded `after` until absent). No snapshot isolation across pages. The browser stops at 20 pages or 12 seconds per operation rather than presenting partial data. If directory loading fails, use **My HQ** for withdrawal, export and deletion while account endpoints are available. Keep pilots small; introduce server-side city lookup and a large-export workflow before these limits matter.

### Recovery drill

1. Run `node --test test/recovery.test.mjs` for a synthetic online SQLite backup and fresh restore, not a hosted D1 export. Agree backup frequency, encryption, access, expiry, deletion handling and recovery targets with the actual operator. Escrow the original identity key independently; the database fingerprint cannot replace it.
2. Restore a consistent provider snapshot to an **isolated offline copy**. Keep traffic and connectors off. Check schema, migration sequence, integrity, foreign keys and original fingerprint/key via the read-only probe. Do not let a blank or incomplete restore initialise itself.
3. Review [quarantine SQL](scripts/quarantine-restore.sql) for the target engine. Apply atomically **only to the isolated restore**, with cascading foreign keys enabled. This invalidates all sessions, flows, device links, pending codes and public links, drops trials and keeps designs and suspensions. Reconcile later erasures, withdrawals, reports and moderation decisions from a separately governed recovery record; if unavailable do not reopen an old snapshot.
4. Recheck integrity, foreign keys, empty directory and revoked access, then verify a returning owner sees one private account. Require fresh consent and pairing. Obtain operator approval before any cutover. Rehearse D1-specific export/restore and measure recovery separately.

## Atelier handover

V8 adds two independent HQ entry points. For anonymous **fictional** local trials use `npm --prefix hq run demo`; for a private owner use `npm --prefix hq start`. Never run a World worker from the HQ folder. Both HQ modes default to loopback, on different ports. Do not change dashboard networking to test a room. See [setup](README.md), [room kit](docs/ROOMS.md), [design review](docs/DESIGN.md), [notices](NOTICE.md) and [security](SECURITY.md). The old recordings and public project edition are not live data. Review publication rights before changing visibility. Nothing here creates an OAuth application, publishes a site, configures an OpenClaw gateway or enrols an owner.

For a disposable pilot, start fresh if changing operators: remove trial rows under the agreed retention rules and ask real owners to register again. Do not ship identity keys, pilot records, feed files, browser state or secrets to a new host. The deployment packaging command still selects only world/ and the connector; never serve a checkout as a static root.
