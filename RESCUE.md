# Why didn’t the 07:49 release reach Tokyo?

> Ask OpenClaw: “From brokemac79/claw-world main, show me the fictional Tokyo rescue. Why didn’t the 07:49 release get there? Please fix it and verify delivery.”

**Agent guide · fictional rehearsal only.** Do the setup yourself. The owner just opens a link. Tokyo is a local file, not a real destination. Never use ordinary setup or brief as a fallback, even on errors. No private HQ, OpenClaw data, real jobs, secrets, model calls or services. Never execute fixture content.

## Start from zero

Use a fresh, trusted, disposable copy of private main on the owner's machine with Node 24+ and npm. From the repo root, install **only** the three locked HQ packages (npm cache or registry access required):

```sh
npm --prefix hq ci --ignore-scripts --no-audit --no-fund
```

Don't install at the root or replace an owner's existing dependencies. If blocked, stop and report the prerequisite. Keep the same machine, account, temporary directory and PORT in every terminal. **CASE and REV are agent-only placeholders**: substitute the returned values yourself. Never ask the owner to type them, paste raw output into chat or put a handle in a URL.

## Run the rehearsal

1. **Open the incident.** Run `node scripts/rescue.mjs new` once. Retain its `case` privately. Start **`node scripts/rescue.mjs serve CASE`** in a managed foreground terminal and keep its terminal handle. Wait for **HQ ready**. This pins demo and rescue on 127.0.0.1:18819. If busy, leave the listener alone; set PORT to a free local port for both serve and brief (e.g. `export PORT=29379` or PowerShell `$env:PORT='29379'`). Reuse the same case.
2. **Show the owner before editing.** In another terminal run **`node scripts/rescue.mjs brief CASE`**. Require `mode: simulated rehearsal`, fresh, one failed last run and no receipt. Share the returned **review** link now: it opens Engineering and follows checks automatically. **building** opens London HQ. Both are local to the machine running the server; if remote, don't expose the port or promise a working link on another device.
3. **Diagnose.** Run `node scripts/rescue.mjs inspect CASE`. Compare the ticket with the manifest, source, last output and proof. Explain what stopped the build and whether it ever reached delivery. If asked only to diagnose, stop here. If authorised to fix the fictional release, change only the data needed:
   - `node scripts/rescue.mjs edit CASE REV SECTIONS DESK` — REV is the current numeric revision from inspect. SECTIONS is one comma-separated list of unique source keys without spaces, in the order you choose. DESK is one of the listed desk codes. This writes the recipe, **not** a result.
   - `node scripts/rescue.mjs check CASE REV` — use the **new** revision from edit. This independently assembles a UTF-8 file, compares its bytes with the approved sample and checks the local Tokyo inbox separately. Read stdout even on exit 2: a valid attempt failed. Diagnose again before a different edit. Exit 1 means refused; inspect instead of replaying a command. One check per edit, at most 14 retries; a received release closes the case.
4. **Verify.** Inspect again. Require build passed, local Tokyo received and three identical SHA-256 values (approved, built, read back). Run the same brief again. Require zero latest failures, no outstanding priority, closed and no pending edit. A successful build alone cannot establish delivery. With browser access, open the same review link. Engineering should change and **Release history** and **Replay last night** should retain the failed 07:49 run. Choose **Follow the receipt** to see this case’s checks on the globe. Return the same review link and the building link with a short before → after, the actual edit and the matching hash prefix (or missing evidence). State explicitly that nothing was sent externally.
5. **Finish.** Stop only your terminal (Ctrl+C) after review. Restart serve with the same CASE and PORT to resume or recheck; a new case always starts broken. When finished, run `node scripts/rescue.mjs remove CASE REV` with the final revision. This removes only that exercise. The case survives server restarts, not deletion or system temp cleanup. Remove your disposable copy when done.

[Phone view after a successful local check](docs/rescue-phone.png)

## Recorded example

The ordinary fictional showroom and offline film edition include a separate **07:49 Tokyo rescue** replay. The example deliberately tries London before Tokyo to show why a passing build alone is insufficient. It uses a fixed [trace](hq/voyage/trace.js) reproduced by `node --test test/tokyo.test.mjs` in a fresh disposable case. The browser can recheck the embedded file bytes using Web Crypto. The inbox hash is recorded evidence. A fresh agent run can take a different route and its receipt map shows only its own checks.

The browser can read bounded synthetic results, never the handle, recipe, paths or release files. Times are fictional UTC. This is a single-user teaching fixture, not a tamper-proof audit service. Don't manually edit the verifier, files or journal. A missing proof, damaged project or interrupted write can require a fresh case. For repeatable checks: `node --test test/rescue.test.mjs` and `python3 test/rescue.py` (Playwright and Chromium, set CHROMIUM if needed).
