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

Opening a link in the same tab while you have a panel open? Finish reviewing your work first. When you close the last panel, HQ opens the most recent requested view. A different address cancels the waiting link. You still decide whether to save a room plan or copy a request.

## Recent runs

Ask OpenClaw “Show me today’s runs” or choose **Find → Recent runs**. The brief’s `recent` link opens the most recent available finish. This uses up to 100 runs from the ordinary reading, within the 24 hours ending at that reading. There can be gaps. No extra history query, installation or archive is needed.

In [fictional London](http://127.0.0.1:18818/atelier#recent), the day continues past 08:00. Open the **All rooms** menu and choose **Release build** under **Schedules**. Press **←** twice, then **Play**. The same schedule completed at 23:50 and 02:06 before failing at 07:49. Other windows continue to show what was known at each instant. Choose **Visit room → Activity** for the evidence.

In private HQ the same view follows your current room assignments. You can also use **Find**, choose a failure and press **Rewind this schedule**. A schedule with no room can still be traced. Names and identifiers stay out of the link. **Summary** shows the frozen reading. Close it and reopen Recent runs for a new reading.

## Rewind HQ

The night command returns two local links when it finds finishes. Give the owner `rewind` when they ask to see what went wrong. It opens at the latest recorded failure, or the first finish if none failed. The link carries no schedule name, identifier or time. The browser checks its own window and layout, so a later visit may show a different result.

For a full summary, open the `night` link. Choose **Rewind HQ** there to start at the first recorded finish. Press **Play** or use the arrow keys to visit each instant. A lit outline shows the rooms linked to that finish. Run outcome and reported delivery have separate labels.

**Try this in London.** Press **End** to see the 07:49 failure. Click Engineering on the building or select it under **Trace a room**. Tap **←** once. At 02:06 that same schedule completed and reported delivery. Tap **→** and watch the room change. **Visit room** leaves the replay and takes you into the 08:12 showroom. Choose **Activity** to compare those finishes or ask OpenClaw about them.

![The 02:06 release selected in Engineering on the original London building](docs/v9/rewind.png)

In private HQ, **Open live room** switches to the room’s current reading. Choose **Activity** to pin the selected finish above the rest of the room. A later run must belong to that exact schedule. A same-named neighbour’s success cannot prove recovery. If the reading is incomplete or inconclusive, check the delivery line separately and treat recovery as unknown. Duplicate rooms show their building location even when only one has a recorded finish.

**All rooms** restores the complete timeline at the selected instant. **Summary** or **Esc** returns to the same archive. If you arrived through the film, closing that summary returns to the paused film.

- Rewind reuses the open archive. No extra history request, job action or saved playback position. Normal HQ sampling continues.
- Each room shows its latest recorded finish up to the selected instant. The gaps on the slider count events, not elapsed minutes. Room assignments are the ones you have today.
- Several jobs finishing together share one marker. If their results disagree in a shared room, it shows **Mixed finishes**. A partial archive stays labelled **Partial**.
- A finish without a visible destination stays on the full timeline. Hidden rooms stay hidden. An empty night or an unreadable layout offers no building replay.

### Answer from the single JSON line

- Give the dates, zone, coverage and recorded finishes. Say **so far** if `window.inProgress`. `night` is the fixed local Night Shift link for the UI, not a frozen report.
- `counts.total` counts finishes by run ID, not schedules. Execution splits into `succeeded`, `failed`, `skipped`, `unknown`. Independently, `counts.delivery` splits **all** finishes into `reported`, `notDelivered`, `notRequested`, `unknown`. Don't infer which outcomes went together, receipt, cause or recovery.
- `currentPriority` comes from the separate private brief check, not overnight history. Null is not an all-clear. Never present a historical failure as still outstanding.
- Exit **0**: `ledger-reported-complete` means the ledger flagged its scan complete, not proof of gap-free records. On `partial`, quote only the available records, even for zero. HQ can already have filtered or merged records.
- Exit **1**: `unverified`; check mode and PORT. Exit **2**: `stale` or `unavailable`; null counts mean unknown. Check HQ and try again later. Conflicting copies, malformed history, redirects, over 8 MiB or a 12-second history timeout cannot supply counts.

Private windows use Node's local time, 22:00 through 08:00 inclusive, capped at the ledger reading. Endpoints show minute precision and their own UTC offsets; DST can change the duration. A browser in another zone can show a different night. HQ caches history for two minutes; the command rejects future readings, age over 150 seconds and cached readings across either boundary.
