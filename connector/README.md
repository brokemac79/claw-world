# Optional status light

**Not for the private ChatGPT rehearsal.** That Site requires owner authentication and deliberately rejects device pairing. Use **Simulate connection** there. Never give a connector a ChatGPT login, browser cookie or GitHub secret.

One account can manage several [World HQs](../docs/MULTI-WORLD.md). On one Linux host with multiple existing named profiles, use a clean terminal per profile. Set `export HQ_OPENCLAW_PROFILE=work` before **every** connector command for Work, including pairing, counts, running and removal. Repeat with `home` for Home. Each profile uses its own `claw-world-beacon-PROFILE` directory and corresponding user unit. The default profile keeps the original location. A custom HQ_INSTANCE label alone does not select a connector. Only use a verified profile and its matching World pairing code. Previously configured default connectors do not migrate automatically.

For a future device-accessible HTTPS world:

1. On the machine that runs OpenClaw, check Node 22+ and the configured CLI are available. Read `beacon.mjs`. Verify the World address with the operator.
2. In the World sign in, list a plot, then **My HQ → Connect OpenClaw → Generate pairing code**. Enter it only at the hidden prompt. It is single-use and expires after 10 minutes.
3. From this repo's top level (replace the example address with the verified origin, no trailing slash):

```sh
node connector/beacon.mjs pair https://world.example.org
node connector/beacon.mjs once
```

Check the building lights up. Run `node connector/beacon.mjs run` in the foreground. Ctrl+C stops it. Only a successful Gateway check sends an authenticated empty heartbeat. Its output stays on this computer. Keep the device credential in the private XDG config file `claw-world-beacon/pair.json` with mode 0600.

## Choose what the city sees

In **My HQ → Heartbeat & sharing**, choose a whole number from 1 to 72 hours. The default is 24. The next successful check adopts the interval. Restart the foreground connector to check sooner. Use the current connector version. Old copies do not read these settings. The light marks a check-in within 30 minutes. A missed check-in becomes overdue after 15 minutes of grace.

Presence alone is the default. Each total also needs explicit permission on this computer. Select only the fields you want in My HQ, save, and run the command shown there. For example, to allow only automation counts, use `node connector/beacon.mjs counts runs,jobs`. To allow those and OpenClaw PRs merged, use `node connector/beacon.mjs counts runs,jobs,ocMerges GITHUB_LOGIN` with your public GitHub login. Each command replaces the previous local choices. No GitHub credential is needed.

| Field | What it counts in the previous 24 hours |
| --- | --- |
| `runs`, `jobs` | Recorded automation starts and distinct jobs. Uses run start time when available, otherwise the record timestamp. In-progress work without a record is excluded. |
| `completed` | Runs whose recorded finish is in the window with status `ok`. Positive counts bring a van. Errors and skips do not count. Unknown outcomes suppress this total. |
| `issues`, `closed` | Public issues authored by that account and opened or closed in the window. Closed issues must still be closed. |
| `prs`, `merges` | Public PRs authored by that account and opened or merged in the window. |
| `ocIssues`, `ocClosed`, `ocPrs`, `ocMerges` | The same four counts limited to the OpenClaw GitHub organisation. These are subsets of the corresponding GitHub totals. |

These are self-reported snapshots. Other people may close or merge the account’s work. A user and their agent may share an account. GitHub receives the public search query, including the login. The World service receives only selected integers in a separate authenticated request. Missing or incomplete results are omitted. GitHub indexing delays and local history retention can affect totals. A new check-in replaces the snapshot. Counts expire after 24 hours or when overdue, even on a 72-hour interval.

To see street activity, choose **Successful automation runs** and **GitHub · PRs merged**, then run `node connector/beacon.mjs counts completed,merges GITHUB_LOGIN` with your own public account name. A van illustrates successful automations. Merged PRs appear as a number and have no effect on festivals. Only new stable OpenClaw releases trigger automatic fireworks. The connector pauses further GitHub searches when the budget is low while continuing to send eligible heartbeats. Postcards never need a device connection.

To withdraw, choose **Presence only → Save sharing** for immediate removal and run `node connector/beacon.mjs counts off` to clear local permissions. Stopping the connector alone leaves the last snapshot visible until it expires.

Use **My HQ → Pause** to hide status immediately, or **Disconnect** to revoke the device. Resume needs a fresh check. On Linux, optional user-service commands are `install`, `status`, `pause`, `resume` and `uninstall` in place of `once`. Local pause only stops future checks. Stop any foreground copy first. Uninstall attempts revocation and removes local managed files; use Disconnect if offline. Never share the pairing file or paste secrets in chat.
