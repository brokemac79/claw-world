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
3. Set `WORLD_MODE=github`, `WORLD_ORIGIN`, `WORLD_CONTACT`, `WORLD_CLIENT_ID`, secret `WORLD_CLIENT_SECRET`, secret `WORLD_IDENTITY_KEY` (at least 32 cryptographically random bytes encoded as hex), `WORLD_ADMIN_IDS` and `WORLD_ALLOW_IDS`. The last two are comma-separated numeric GitHub IDs; include admins in the allowlist. Leave `WORLD_ACCESS` unset. Back up the identity key securely, not beside the database. Do not rotate it casually; a fingerprint check prevents accidental creation of duplicate identities. Account sessions are separate from ChatGPT access.
4. Test login, denial, logout, consent, account export and deletion on isolated state with real OAuth before launch. Test a real connector from a machine with ordinary HTTPS access only after device access is approved. Never weaken the private Site gate to get a test through. Trial users and profiles are not promoted. Let preview records expire, check cleanup, and then start real sign-ins with the same database and identity key through alpha, beta and open registration.
5. In GitHub mode the directory is **readable by visitors** and the invitation list restricts sign-in, not visibility. Never remove an owner from the allowlist without first handling listing withdrawal, revocation and erasure. For an approved open launch only, remove the allowlist and explicitly set `WORLD_ACCESS=open`; keep admins, key, origin, OAuth app and data unchanged. Users may sign in again but need not register twice. No permissions are added to private HQ.

## Maintenance

- Keep D1 migrations in order. Do not edit applied migrations. Verify the schema after deployment. Back up and test recovery before enrolling real owners.
- This is an alpha. Replace global OAuth and exchange limits with fair per-client edge limits before opening registration, review provider logs/cookie handling, add operational alerting and bound the directory response before scale. Review abuse and public moderation with a second owner.
- Setup and permissions: see [Privacy](PRIVACY.md) and [connector](connector/README.md).

## Atelier handover

V8 adds two independent HQ entry points. For anonymous **fictional** local trials use `npm --prefix hq run demo`; for a private owner use `npm --prefix hq start`. Never run a World worker from the HQ folder. Both HQ modes default to loopback, on different ports. Do not change dashboard networking to test a room. See [setup](README.md), [room kit](docs/ROOMS.md), [design review](docs/DESIGN.md), [notices](NOTICE.md) and [security](SECURITY.md). The old recordings and public project edition are not live data. Review publication rights before changing visibility. Nothing here creates an OAuth application, publishes a site, configures an OpenClaw gateway or enrols an owner.

For a disposable pilot, start fresh if changing operators: remove trial rows under the agreed retention rules and ask real owners to register again. Do not ship identity keys, pilot records, feed files, browser state or secrets to a new host. The deployment packaging command still selects only world/ and the connector; never serve a checkout as a static root.
