# A minute inside the lab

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

The two linked comparison receipts were saved directly from the filmed session. Compare the start times in `linesOfProof` to the verification times on screen. The `backgroundControl` field reports what the same account could do before OpenShell. The `background` field reports the fixed probe inside the supervised process. In `trace.tools` each entry summarises a read tool result returned to the model. The last entry tells you whether it contained the reminder’s marker or a permission error. Only the restricted run should show a failed tool call. Compare `agent.answer` between runs.

The main story and the writer puzzle also have repeatable tests. Their bundled recordings were made separately. Run `npm run snow:proof` for consistency checks and follow the [local lab instructions](README.md#run-it-here) to repeat the experiment. A JSON file alone cannot attest what happened on another computer.

The score is original. Render the music as stereo 48 kHz signed 16-bit little-endian audio with `node snow-day/score.mjs music.pcm --lab`.
