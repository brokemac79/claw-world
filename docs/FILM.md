# A Night in the City

[Watch the 96-second film](../world/client/living-hq.mp4) or choose **Film → Chapters** in the London showroom. The instrumental score has no spoken dialogue. The captions below accompany recordings of fictional work, local file checks and illustrated city sequences.

## Step inside the film

Open **Film** at the lower left of London or use **Find → Explore → Watch the film**. The gold button follows the film. Select any chapter to skip ahead. Try **Make this gift** at 1:21, change the furniture and save your own postcard.

| Chapter | What the gold button opens |
| --- | --- |
| London | Morning rounds through your current showroom layout |
| Night Shift | Eleven fictional finishes and [Rewind HQ](../NIGHT.md#rewind-hq) to trace a room |
| The replay | A chance to work out why a passing build missed Tokyo |
| Local check | The three **recorded** file hashes, checked again in the browser |
| My HQ | A design preview based on the fictional schedules |
| The city | A Tokyo street where you can open a neighbour’s lobby |
| A gift | The Home snow globe with Honey, a reading bench and Ant |

Close a preview or press **Esc** to return to the paused film. In Tokyo, back out through the replay or atlas. **Stay here** on the last stop of Morning rounds leaves you inside the room. Opening a scene never changes a layout or starts an agent.

**Try the delivery fix** shows a request to practise getting the file from London Engineering to the Tokyo inbox. Both are local demo folders. A fresh result requires your agent to run the local checks. **Set up my own HQ** previews a separate request. Both leave you in control of what you send.

The scenes work in the local showroom and the portable film edition. The MP4 alone is a recording. The compact edition omits the film.

![Film paused at the local check with the recorded hashes ready to inspect](v9/chapters.png)

## 0:00 · London

A globe gives way to London HQ. The terminal shows `npm run setup -- --demo` followed by `npm run --silent brief -- --demo`. The brief from the local demo reports 11 schedules, one failed latest run and one waiting decision.

- **0:00** “OpenClaw, what happened while I was asleep?”
- **0:07** Seventeen rooms. One red light in Engineering.
- **0:12** OpenClaw can start HQ, read the brief and give me a tour link.

## 0:19 · Night Shift

The tour visits Studio, Agents and Engineering. Night Shift has 11 recorded finishes. Find opens the release evidence. Use **Compare finishes** to see the earlier success and the failed run together.

- **0:19** The film is ready. A helper is waiting. The release failed.
- **0:26** Eleven runs finished overnight. I search for the failed release.
- **0:31** At 02:06 the job passed. At 07:49 it failed before delivery.

## 0:36 · The replay

The file needs a rollback line. The replay deliberately tries the London desk before the correct Tokyo destination. Both inboxes are fictional.

- **0:36** The release file is missing a rollback line.
- **0:39** The build passes. The file goes to the wrong desk.
- **0:42** Now Tokyo has the right file.

## 0:45 · Local check

The film switches to a fresh [local exercise](../RESCUE.md). This time the first recheck passes. The approved sample, build and inbox each gave a SHA-256 beginning `d39414fa17bb`. The [OpenClaw rehearsal](AGENT-REHEARSAL.md) independently took the same route.

- **0:45** Can your OpenClaw fix it?
- **0:48** In a fresh case, one edit restores the line and selects Tokyo.
- **0:52** The approved file, the build and the local inbox match.

## 0:57 · My HQ

The private interface is connected to three fictional schedules for this recording. Connections start unchecked. The owner approves two and can undo the layout.

- **0:57** I can ask OpenClaw to design a different HQ around my work.
- **1:02** Three rooms proposed. I choose which jobs to connect.

## 1:07 · The city

Tokyo shows a simulated street and lobby. The illustrated Community Wire sequence follows a public issue to a proposed fix. No real listing was created.

- **1:07** What would a neighbour see?
- **1:10** I can walk the street and visit a lobby. The work inside stays private.
- **1:16** Watch the city follow a public bug report to a proposed fix.

## 1:21 · A gift

A [postcard](POSTCARDS.md) saved in one browser profile becomes a disconnected fireside room in another. The end card points to [Claw World](https://github.com/brokemac79/claw-world).

- **1:21** I can even give someone a room for Clawmas.
- **1:25** They open the snow globe and step inside. No job links travel with it.
- **1:31** Ask your OpenClaw to set up Claw World and take you home.

## Replay the browser checks

After installing the [test dependencies](../RELEASE-READINESS.md), run these commands from the checkout. They use disposable browser profiles and fictional data.

```sh
node scripts/showroom.mjs
node scripts/showroom.mjs --film
python3 test/film.py
python3 test/film.py --webgl
python3 test/invite.py
```

The film checks both the offline file at desktop size and the local demo at 320 pixels wide. They cover all seven actions, the return time, keyboard focus, entry from Find, staying in Engineering, and a damaged saved layout. The invitation check also covers clipboard refusal and the film-free edition.
