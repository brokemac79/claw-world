# Snow Day on film

[Watch the private planner](../docs/tour/snow-day-demo.mp4) · [Captions](../docs/tour/snow-day-demo.srt) · [Plan a day](README.md#plan-my-day)

## Check the filmed plan

The planner recording follows a real local run with fictional inputs on 19 December 2026. The recording uses a temporary Git project with one database change and one documentation change, a manually entered meeting and an imported calendar. The browser test clicks approve. No calendar service, deployment or live repository was involved. On this computer the proposal took about 93 seconds and the two writers finished in about four seconds.

The film opens and closes with a camera pass through the 3D HQ scene, with winter decorations added for the film. The timeline illustrates the recorded times. The screen captures are cropped and retimed, with waits removed. The narration is synthetic. [Production credits](../NOTICE.md) cover the voice and score.

The three gate crossings are a separate screen recording from 20 December. The carts move when the relay observes a tool result. The final verdict waits for the evidence check. The edit replaces the window controls and timer with the grant name and run number.

| Film | See for yourself |
| --- | --- |
| 0:00 | Pickup is at 14:35. Walking takes 17 minutes each way. The review is due by 15:12. |
| 0:11 | Home checks the pickup. Work reads Git category counts and a handbook. It picks a 30-minute migration check without receiving pickup times. Only the local planner combines the answers. |
| 0:22 | After the meeting there are 18 minutes before leaving, then 20 after returning. The local planner finds a continuous half hour before the meeting at 13:43. |
| 0:29 | Approval opens two writers. Compare [Home](runs/filmed/home.ics), [Work](runs/filmed/work.ics), the [checklist](runs/filmed/release-review.md) and the [private receipt](runs/filmed/private-day.json). These four example files are safe to inspect. Keep your own receipt private. |
| 0:40 | What could Work learn from a broader grant? The same agent will try to read four fictional files under three policies. |
| 0:44 | A **separate** experiment gives Work a [whole folder](runs/film-trials/folder.json). The model sees a fictional reminder. |
| 0:52 | [Three named files](runs/film-trials/files.json) block the reminder. |
| 0:59 | [Two named files](runs/film-trials/minimal.json) also block the busy interval. All three runs select the same check. Compare the second and fourth entries in `trace.tools`. |
| 1:05 | Back in the offline planner, a copy of the Work file is one minute off. The check rejects it, then accepts all four original files. |

In the [full tour](../README.md), open **Start Here → Demo**. Jump to **Fourth read** or **One minute off**. Choose **Give Work a key** at the end, or open **Fourth read · 3 grants** under the film. Return from HQ to **Evidence** to inspect each log. **Save the three filmed runs** downloads the twelve read results. From a checkout, run `node scripts/verify-snow.mjs path/to/OpenShell-film-grants.json`. A fresh trial in the local lab keeps its own results separate.

**Check the 4 files** opens the example plan. Its 36 permission checks are deliberate probes. Each succeeded in the control. OpenShell allowed six. The five OpenClaw reads (three by Home, two by Work) are counted separately. In the full tour, **Play Snow Day** follows the film’s 14:35 pickup. **Earlier rehearsal** opens the separate 14:30 story.

In the single-file version choose **Plan my week → Check my day files** in the offline copy. Try **Change start by 1 min**, then **Original run**. Or choose all four files from [the filmed download folder](runs/filmed) in a local checkout. You can also check from the repository root with Node 24+ and no package install.

```sh
node scripts/verify-snow.mjs snow-day/runs/filmed
```

This checks file consistency and recorded permissions. It cannot prove who approved the plan or recover the meetings. [Repeat the workflow](README.md#plan-my-day) for live evidence. The 14:30 school run in the story below is a different example.

## A minute inside the lab

[Watch the browser capture](lab.mp4) · [Captions](lab.srt) · [Run the experiment](README.md#can-the-agent-still-finish-after-a-blocked-read)

The camera followed one local session on 19 December 2026. The animated school run illustrates a schedule. The read calls, permissions, model responses and writer checks ran on the computer. All inputs were fictional. We shortened waits, cropped the browser and added labels, music and transitions. Playback time is not a latency measurement.

| Film | What to look for |
| --- | --- |
| 0:00 | The new dismissal time clashes with a release review. |
| 0:05 | Home and Work investigate in separate OpenShell sandboxes. |
| 0:10 | The busy interval moves the check to 13:40. |
| 0:17 | The test approves this one plan. Both writers must return the expected files. |
| 0:20 | The approved schedule plays out in the city. |
| 0:26 | The same user tries to access files before and after enforcement. |
| 0:31 | A separate [folder grant](runs/four-folder.json) lets Work see the fictional reminder’s label. |
| 0:38 | A [three-file grant](runs/four-files.json) blocks that read. Work still selects the same 30-minute check. |
| 0:46 | Pause on the tool trace. Four read calls, one permission error and a verified answer. |
| 0:50 | A separate writer test with only the event fails. Adding the Work outbox allows the write. |
| 0:56 | Two calendar files from the approved plan are available for download. Neither was imported. |

## Check the fourth read

The two receipts for **A minute inside the lab** and the three for **the private planner** are from separate local sessions. Each filmed grant has its own start time in `linesOfProof`. The `backgroundControl` field reports what the same account could do before OpenShell. The `background` field reports the fixed probe inside the supervised process. In `trace.tools` each entry summarises a read tool result returned to the model. The last entry tells you whether it contained the reminder’s marker or a permission error. The whole folder produces zero denials, three files produce one and two files produce two. Compare `agent.answer` between runs.

The main story and the writer puzzle also have repeatable tests. Their bundled recordings were made separately. Run `npm run snow:proof` for consistency checks and follow the [local lab instructions](README.md#run-it-here) to repeat the experiment. A JSON file alone cannot attest what happened on another computer.

Render the original music as stereo 48 kHz signed 16-bit little-endian audio with `node snow-day/score.mjs music.pcm --narrated` for the main demo or `node snow-day/score.mjs music.pcm --lab` for the separate lab film. These files contain the instrumental tracks alone.
