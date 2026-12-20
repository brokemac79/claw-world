# Claw World

**See what your OpenClaw did overnight.** Its jobs light the rooms of a miniature city. Follow a red window to a failed run. Rewind to the last success. Check whether the file reached the right desk.

[Watch Snow Day · 72 seconds](docs/tour/snow-day-demo.mp4) · [English captions](docs/tour/snow-day-demo.srt) · [Build my HQ](#give-your-openclaw-one-request) · [Full guide](GUIDE.md)

[![Watch Home and Work handle an early school pickup in Claw World](docs/tour/winter.webp)](docs/tour/snow-day-demo.mp4)

## Try Snow Day

School closes early. You have 18 minutes before leaving for pickup and 20 after you return. A release review needs 30 uninterrupted minutes. Can two OpenClaws find a slot without showing Work the school notice?

### Explore the fictional city

Give your OpenClaw this request. You need repo access, Node 24+ and npm.

> Show me Claw World. Clone https://github.com/brokemac79/claw-world from main in a new folder using existing access. In that folder run npm run --silent tour in the foreground with yieldMs 60000. Wait for its JSON result. Return the exact start link and the first instruction from that result. If blocked, stop and tell me why. Fictional offline tour only.

Already in a clean checkout? Run `npm run --silent tour`. Open the **start** link on that computer. Keep the folder together. The finished tour works offline with real recordings and fictional data. You need no login, model or Docker to watch.

1. **Play Snow Day.** Find the gap before the meeting. See what Home, Work and the two calendar writers could access.
2. **Give Work a key.** Try the whole folder, then two files. Watch the fourth read. The estimate stays at 30 minutes.
3. **See the evidence → Try the mailroom.** Remove keys until the writer can still save the calendar with no spare permissions.

Choose **Explore HQ** in the mailroom. Use the **Claw World** menu to return to **Start Here**. [Check the film’s four files](snow-day/CAPTURE.md#check-the-filmed-plan) · [Compare all 32 writer results](docs/tour/writer-trials.png)

### Repeat the OpenShell tests

Run `npm run --silent snow:replay` in a clean checkout. You also need Docker with Linux containers and Landlock, plus a local Ollama server with `qwen3.5:9b` installed. Allow several minutes.

The command runs three OpenClaw trials and 32 writer policies on fictional files. It checks the report against a fresh HQ replay. Open **replay** in the final result. [Requirements and troubleshooting](snow-day/README.md#replay-your-own-report-in-hq)

NVIDIA OpenShell enforces file permissions. Docker disables container networking. The host, controller and local model are trusted.

## Give your OpenClaw one request

For your own jobs, use a private chat on a trusted single-user computer with Node 24+, npm and a working OpenClaw CLI. Other processes on that computer can reach this HQ.

> Build my private Claw World HQ from https://github.com/brokemac79/claw-world on main using my OpenClaw and existing GitHub access. Run npm run --silent move-in once in the foreground with yieldMs 60000. Wait for its JSON result. Return the verified building link, any review link, schedule coverage, room choices and GitHub totals. No raw details, publishing, retries or job changes.

Open the returned building link. **Why these rooms?** shows how schedules map to rooms. Existing layouts take priority. GitHub activity uses the signed-in GitHub CLI. [Use local data only or stop HQ](GUIDE.md#give-your-openclaw-one-request).

| I want to… | Start here |
| --- | --- |
| Use one GitHub account with several OpenClaws | [Build separate HQs and count shared activity once](docs/PRIVATE-PROFILES.md) |
| Get a private summary in chat | [Ask what finished yesterday](GUIDE.md#yesterday-from-chat) |
| Plan pickup across a school week | [Try two sample calendars or open the private planner](GUIDE.md#plan-my-week) |
| Check a saved plan against new meetings | [Compare one or two local calendars](snow-day/README.md#does-the-plan-still-fit) |
| Plan a review without cloning the project | [Use an open GitHub PR](snow-day/README.md#review-a-pull-request) |
| Explore the city and meet neighbours | [Visit the fictional festival](GUIDE.md#visit-the-neighbourhood-festival) |

Private HQ needs no public registration. Community registration remains closed. [What stays local](PRIVACY.md) · [Release checks](RELEASE-READINESS.md) · [Agent instructions](AGENTS.md)

Independent project · [MIT](LICENSE) · [Credits](NOTICE.md) · [Contribute](CONTRIBUTING.md)
