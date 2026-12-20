# Local release checks

## Private builds and the offline tour · 20 December 2026

[First visit](README.md) · [Operator guide](GUIDE.md) · [Film and records](snow-day/CAPTURE.md) · [Repeat the OpenShell trials](snow-day/README.md#replay-your-own-report-in-hq)

**Local checks passed. Public registration remains closed.** The tests used disposable installations. They do not establish hosted reliability or independent owner adoption.

| Check | What it covered | Limit |
| --- | --- | --- |
| One request, two HQs | Two local OpenClaw 2026.12.15 gateways, five synthetic schedules and a local model. The agent returned both links. Yesterday kept the two readings separate. | The shared GitHub account was simulated. The test did not run the schedules. |
| Private planning | A read-only PR check supplied counts of changed files. A changed revision invalidated approval even when the estimate stayed the same. | A matching receipt cannot prove the review took place or that someone imported the calendar. |
| Recorded permissions | Three OpenClaw runs with different file permissions. Thirty-two writer trials. Eight wrote identical calendar files. | The tour replays these results. Run the command below for fresh evidence. |
| Keyboard and narrow screens | Browser checks covered the story, both evidence panels, denied clipboard access and return to HQ. | Automated checks cannot certify accessibility. |

### Repeat the local checks

Use a fresh checkout, Node 24+ and npm. For browser checks, install Python Playwright and Chromium. Set `CHROMIUM` to the executable if needed.

```sh
npm ci --ignore-scripts
npm --prefix hq ci --ignore-scripts
npm test
node scripts/tour.mjs --film
python3 test/tour-play.py
python3 test/tour-keys.py
python3 test/tour-mailroom.py
python3 test/tour-repeat.py
python3 test/tour-home.py
python3 test/week-practice.py
```

For the optional accessibility check, set `AXE_PATH` to a trusted axe-core script. Run `python3 test/tour-accessibility.py`.

For fresh permissions evidence, use a separate clean checkout with the [live prerequisites](snow-day/README.md#replay-your-own-report-in-hq). Run `npm run --silent snow:replay` once. Expect a successful exit and `pairChecked: true` in the final JSON. Keep both files together. This check compares their contents. It cannot authenticate their origin.

The older checks below describe their own builds. The World trial uses separate services from private HQ.

## Snow Day · 19 December 2026

[Reproduction guide](snow-day/README.md) · [Agent and writer records](snow-day/runs/20.json) · [Grant matrix](snow-day/runs/sweep.json)

The offline player includes the interactive story, films, security desk, separate local planner and an entry to the original HQ. The optional loopback lab uses fictional data. The approval path, decline, conflicting evidence and separate keys experiment were exercised with local containers. No connected calendar, shared deployment or user installation is implied.

## World release check · 16 December 2026

**Local rehearsal passed. Public registration remains closed.** Synthetic owners,
no deployment. Reviewed London baseline `50b7d90`,
privacy `68d5d16`, Worker, recovery and packaged checks `306576b`.

## Repeat from the repository root

```sh
npm ci --ignore-scripts
npm --prefix hq ci --ignore-scripts
npm test
npm run test:package -- --browser
python3 test/private-building.py
python3 test/handover.py
python3 test/follow.py
python3 test/follow.py --no-webgl
python3 test/coldstart.py
```

Use Python Playwright and Chromium. Set CHROMIUM and, if needed, PYTHON. For Snap,
set TMPDIR as in [Operations](OPERATIONS.md). Omit `--browser` for the package/API
and load checks alone. No credentials or running preview needed.

The cold-start check takes a ZIP of the current Git commit and uses a temporary
home directory, an isolated synthetic CLI and an offline npm cache. Run it after
the locked HQ install above to populate npm’s local cache. Only the three package
tarballs matching the HQ lockfile are copied. It checks setup, reuse, mode
separation, agent links, a 20-second watch and shutdown. This tests the handover
without requiring an owner's OpenClaw installation.

## Linux arm64 · Node 24.22.1

- **43/43 Node tests before the handover additions**, including OAuth doubles, invitation denial vs visitor access,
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

## Windows · independent local checks

- **46/46 Node tests** with Node 24.13.0, including the restore rehearsal and three
  handover tests. Chromium opened the 17-room skyline, followed the simulated alert to
  Engineering and the private fixture to Repairs, and showed the correct activity.
  Saved layouts, Classic, rooftop navigation and the two-owner World rehearsal passed.
- Two dependency-free copies ran the documented npm commands, one with a synthetic
  CLI and one in demo mode. A second invocation reused the same listener. No root
  dependency install, account or global service was needed.
- A separate temporary **OpenClaw 2026.12.13** gateway with Node 24.24.0 on loopback
  answered health, cron list, cron runs, sessions.list and gateway status. Private HQ
  and the agent brief read the empty profile. No active jobs, external channels or
  real user records were used. This verifies the read path. A real owner's populated
  installation and a real connected device still need a pilot.
- The packaged Worker handled two local HTTPS browser sign-ins with a simulated
  provider, private and listed saves, exports and sign-out. The local test certificate
  was trusted for the test only. Separate provider doubles covered PKCE, cancellation,
  denial, redirect refusal, outage, stale sessions, moderation and revocation.
- A two-minute local run with ten synthetic owners completed 1,200 mixed requests
  plus 24 readiness probes. The mixed requests had a 44 ms p95 in this run.
  This was local D1 emulation with controlled pacing. Hosted capacity remains unknown.

## Still required before opening

1. Approve an operator, contact, lawful processing/retention, rights and abuse process,
   backup deletion reconciliation, provider logging and publication rights.
2. Verify permanent HTTPS origin, private hosting gate, header trust and edge limits.
   With approval, exercise actual GitHub allow/deny and recovery with a second owner,
   real cookies, device connectivity, pause, revocation and sustained expiry.
3. Rehearse provider-native D1 restore and separate key recovery, set recovery targets,
   test alerts and sustained mixed traffic, contention, latency and cost. The browser
   still collects up to 2,000 rows. Do not open at scale on that assumption.

[Health, limits, migration and restore runbook](OPERATIONS.md) · [Privacy](PRIVACY.md)
