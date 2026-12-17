# What happened overnight?

With HQ already running, use the same local `PORT` as setup (default 18774 private, 18818 demo):

```sh
node scripts/night.mjs
node scripts/night.mjs --demo
```

Use **one** matching command. Demo verifies the showroom and uses the fictional UTC training night, never private state or history. Private mode verifies HQ, then reads its existing history once. Normal HQ sampling can run. **If HQ has `HQ_ARCHIVE_DIR` set, reading history can update its daily aggregates.** The command itself starts no service, runs no CLI and saves nothing.

In the demo, **Night Shift** contains eleven finishes. Open **Release build**
from the magnifying glass on the street and choose **Compare finishes**.
The prior success and the failure are the same 02:06 and 07:49 UTC runs
you can watch in the replay. The 08:12 showroom includes seven more
finishes after the night ended. None of them is a new release.

### Answer from the single JSON line

- Give the dates, zone, coverage and recorded finishes. Say **so far** if `window.inProgress`. `night` is the fixed local Night Shift link for the UI, not a frozen report.
- `counts.total` counts finishes by run ID, not schedules. Execution splits into `succeeded`, `failed`, `skipped`, `unknown`. Independently, `counts.delivery` splits **all** finishes into `reported`, `notDelivered`, `notRequested`, `unknown`. Don't infer which outcomes went together, receipt, cause or recovery.
- `currentPriority` comes from the separate private brief check, not overnight history. Null is not an all-clear. Never present a historical failure as still outstanding.
- Exit **0**: `ledger-reported-complete` means the ledger flagged its scan complete, not proof of gap-free records. On `partial`, quote only the available records, even for zero. HQ can already have filtered or merged records.
- Exit **1**: `unverified`; check mode and PORT. Exit **2**: `stale` or `unavailable`; null counts mean unknown. Check HQ and try again later. Conflicting copies, malformed history, redirects, over 8 MiB or a 12-second history timeout cannot supply counts.

Private windows use Node's local time, 22:00 through 08:00 inclusive, capped at the ledger reading. Endpoints show minute precision and their own UTC offsets; DST can change the duration. A browser in another zone can show a different night. HQ caches history for two minutes; the command rejects future readings, age over 150 seconds and cached readings across either boundary.
