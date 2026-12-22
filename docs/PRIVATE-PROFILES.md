# One GitHub account, several OpenClaws

## One prompt, one computer

> Build private HQs for my existing OpenClaw profiles. First clone https://github.com/brokemac79/claw-world from main into a new folder using existing access. Use existing GitHub access. Inside the clone run npm run --silent move-in -- --profiles home,work --brief once in the foreground with yieldMs 60000. Wait for completion. Reply with only the command stdout verbatim, including every slot and the shared account totals once, even on exit 2. No preface, summary or repeated links. If no output, explain the blocker. No retries, new profiles, environment changes, publishing or job changes.

Replace the example names with the owner's exact choices. Use a trusted single-user computer with the normal CLI, Node 24+ and npm. A running agent can use its standard profile. The setup recognises the matching default state directory and openclaw.json for that profile. Each child starts with only its own profile selector. The original agent keeps its settings. From the checkout root:

```sh
npm run --silent move-in -- --profiles home,work
npm run --silent move-in -- --profiles home,work --no-github
```

Choose **one**. Without permission for GitHub counts use the second form. Keep the npm separator `--`. Run in the foreground and collect the same process if it takes time. This runs ordinary private personal setup sequentially, including locked HQ dependencies if missing. Each verified HQ stays open on its own stable loopback port. No registry, discovery, onboarding or configuration writes.

- Supply 1–8 distinct existing profile names, comma-separated without spaces. Start with a letter or digit; use only ASCII letters, digits, hyphens and underscores, up to 64 characters. Duplicate names ignoring case reject the whole request. A single gateway with several agents still needs just one HQ.
- Only the named standard locations are checked: a readable, non-empty regular `~/.openclaw-<name>/openclaw.json` (for explicit `default`, `~/.openclaw/openclaw.json`). No linked profile directories or linked configs. This checks existence, not contents. The CLI receives `--profile`; it is up to the owner to have configured distinct gateways. Never copy credentials, edit a config or guess a replacement.
- Invalid input or ambiguous settings (including PORT, HQ_INSTANCE, unmatched profile selectors, OpenClaw home, custom state/config, gateway or authentication overrides, shared HQ feeds or archive) stop the whole request. Do not strip settings from a running agent. For customised installations or different hosts use their own existing terminals below.

### Read the result

For chat, append `--brief` last. It keeps the numbered slots, building links, schedule coverage, any actual review links and shared GitHub totals. A missing or unavailable profile gets no link. Only urgent work gets a review link. A partial reading can miss issues. `--brief` cannot be combined with `--stop`.

Omit `--brief` for the detailed JSON below.

- `hqs` follows input order, with one-based `slot` rather than names. For each verified private reading give `building`, the `priority` and `review` if present, plus `rounds` and any `recent` link. Use the exact URLs on this computer. Keep failed schedules separate from waiting decisions. Readings are taken in turn, not simultaneously.
- Compare `personal.mappedSchedules` with `schedules`, including fallback and unassigned counts. This is first-open coverage, not a claim about a saved layout. Report `partial` readings and unavailable layouts. Null means unknown, never zero.
- Only the top-level `github` describes the shared account. HQs using the same OS user, local cache directory and GitHub CLI login share one five-minute account reading. A public OpenClaw release check is shared for an hour. Each HQ keeps its own schedules, sessions and alerts. Do not add counts or attribute them to individual profiles. After switching CLI accounts, restart the private HQs to use the new login. For each of `merged7d` and `reviewRequests`, its Status field is `available` for agreement, `partial` for one agreed value with gaps among verified HQs, `conflict` for different fresh values (null), or `unavailable` for no fresh value (null). Local-only reports `disabled`. No sign-in or change to access.
- Exit 0: all requested slots handled. Exit 2: partial setup; keep the working links. Exit 1: rejected request or no successes. Missing profiles, busy ports or failed verification get no link. Two requested names hashing to the same port both fail setup. Do not move or kill another listener. Use individual terminals with separate free ports when necessary.

### Stop just the requested HQs

```sh
npm run --silent move-in -- --profiles work --stop
npm run --silent move-in -- --profiles home,work --stop
```

Use the same checkout, user, home and temporary directory. Only a matching group session marker is withdrawn; no process signals, CLI reads or login. `stop-requested` is a request, not proof an arbitrary port is free. `not-managed` leaves the listener alone. No wildcard. Repeating setup reuses only a matching group session with the same GitHub preference (`started: false`). To change that preference, explicitly stop the matching session first. Single-HQ and manual sessions remain separate.

## One command per installation

Ask each existing OpenClaw to run `npm run --silent move-in` in its own normal environment. Check the returned instance, room coverage and building link. It waits for a fresh private reading and leaves the local server running. Append `-- --no-github` if activity counts were not requested. To stop the server that this command started, use `npm run --silent move-in -- --stop` in the same checkout, profile, system user and temporary directory with the same PORT. This retires the matching local session marker. It never sends a signal to another process. A manually launched server stays open.

## On one host

Start one terminal per existing profile. For PowerShell in the first terminal run

```powershell
$env:HQ_OPENCLAW_PROFILE = 'work'
npm run setup -- --personal
```

In the second use `home` instead of `work`. Leave PORT unset. For each verification use the same setting in another terminal and run `npm run --silent brief`. The result includes an instance label, a building link and any attention link. For a POSIX shell use `export HQ_OPENCLAW_PROFILE=work`. Use the profile name the owner already uses with `openclaw --profile`. This never creates an OpenClaw profile or changes a gateway. If the hosting environment already sets OPENCLAW_PROFILE, keep that environment. Avoid combining an explicit new profile with ambient gateway overrides.

Each named profile gets a stable loopback port and a separate saved layout in that browser. Without profile or overrides the original port 18774 and saved layout still work. If a port is occupied, leave its process alone. Choose a free PORT for that installation and use it for setup, brief and watch. Use the same port across restarts to retain that browser's saved layout. Keep separate optional archive and input directories per instance.

## Different machines or unnamed installations

Run setup on each host in its normal CLI environment. Set HQ_INSTANCE to a unique short label such as `office-pc` in the process and repeat it for checks. It selects the layout and port, never a gateway. For a remote host use the existing loopback tunnel instructions with a different local port per HQ. A link labelled localhost on someone else's computer cannot reach your machine. Labels can contain letters, digits, hyphens or underscores, starting with a letter or digit. Keep them short and non-sensitive. Close stale tabs when changing which machine a tunnel serves.

## What belongs to whom

- The active GitHub CLI account supplies merged PR and open review counts. Readings can differ in time. Count once and flag disagreements. GitHub cannot say which OpenClaw did that work. For no GitHub activity use `--personal --no-github`.
- Schedules, sessions and activity come from the specific OpenClaw. Saved rooms stay in the local browser. Profile checks help prevent accidental mix-ups. They do not authenticate local processes or isolate other users on a shared OS account.
- Each instance refreshes independently. Use different local OS users or hosts when installations need a security boundary.
