# One GitHub account, several OpenClaws

Send the setup request to each OpenClaw, specifying its existing profile if they run on the same machine. A single gateway with several agents needs only one HQ. Private setup does not sign you into World or publish your building.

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

- The active GitHub CLI account supplies merged PR and open review counts. The same account shows the same totals across HQs. Count once. GitHub cannot say which OpenClaw did that work. For no GitHub activity use `--personal --no-github`.
- Schedules, sessions and activity come from the specific OpenClaw. Saved rooms stay in the local browser. Profile checks help prevent accidental mix-ups. They do not authenticate local processes or isolate other users on a shared OS account.
- Each instance refreshes independently. Use different local OS users or hosts when installations need a security boundary.
