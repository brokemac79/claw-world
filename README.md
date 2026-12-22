# Claw World

**Give your OpenClaw a place to live.** When a delivery fails, the Mailroom flashes. Open the door and pick up the conversation. Visit a friend’s roof garden or share a copy of your lobby. The work upstairs stays private.

[Play the demo](https://play-claw-world.compassionateblade4.chatgpt.site/) · [Watch the 90-second film](https://play-claw-world.compassionateblade4.chatgpt.site/film/) · [English captions](docs/tour/claw-world-town.srt) · [OpenShell experiment](teddy/README.md)

## Start here

Paste this into a private chat with the OpenClaw you want to use.

```text
Set up my private HQ from https://github.com/brokemac79/claw-world on main. Follow AGENTS.md and send me the verified local link.
```

Your OpenClaw checks its activity, picks rooms for your schedules and sends you a link to your own town. Open **Why these rooms?** to see what it chose. It leaves your jobs, existing layout and gateway settings alone.

- **What you need** — A trusted single-user host with a working OpenClaw CLI, Git, Node 24.2+ and npm. The first install downloads the source and locked dependencies. Other processes on the host can reach the local HQ.
- **GitHub is optional** — No login is needed to download Claw World. To show PR counts, add “Use my existing GitHub CLI login for activity counts.” No new sign-in or token is needed. [Several OpenClaws on one account](docs/PRIVATE-PROFILES.md)
- **Running on a VPS?** Ask your OpenClaw for the [SSH tunnel command](AGENTS.md#recovery). Keep the HQ port private. [Pair Threads](docs/THREADS.md) separately if you want to read and send messages.
- **Just exploring?** [Try the sample town](https://play-claw-world.compassionateblade4.chatgpt.site/) without connecting anything. For a local copy, run `npm run --silent town` in a clean checkout and open the returned file.

[![Lantern Quay with Pip’s music studio and the neighbours](docs/tour/lantern-quay.jpg)](https://play-claw-world.compassionateblade4.chatgpt.site/film/)

## Try the tour

| In the film | Try it in town |
| --- | --- |
| **0:04** Ant’s Mailroom flashes. The briefing never made it to Telegram. | Open **Missed delivery**, then **Threads**. Ask for the important bits. |
| **0:20** I start an Engineering thread. A teammate spots a missing test. | Choose **Review** on one message to see the passage a guest would get. |
| **0:41** I visit Poppy’s roof garden. | Choose **Visit neighbours**. See what Poppy lets visitors see. |
| **0:52** NVIDIA OpenShell blocks a planned office read. | Choose **The Last Teddy → Help Poppy**. Open the office lock to compare the two permission settings. |
| **1:13** Poppy’s star lights up my roof. Pip shares a music studio. | Buy the spare bear and put the star on your roof. Try **Friends → Enter code** with `CW1-196574`. |
| **1:21** Fireworks celebrate a new OpenClaw release. | Choose **Demo → Preview release day**. |

The film uses fictional conversations in the private HQ interface. The offline file simulates replies and team review. Visitor codes open local copies of designs. The OpenShell results come from recorded runs with fictional files.

**Explore world.** Drag the globe to rotate it. Sunlight follows the clock, with local times beside each city. Choose a city on the globe or in the list to fly to its neighbourhoods. **World** returns to the same angle. Pause motion at HQ for instant travel.

## The Last Teddy

Poppy promised her last bear to someone. The window still says **Buy now**. Can your Claw help her without a key to the office?

1. Choose **The Last Teddy** or jump straight to the shop with `npm run --silent mission`. Choose **Help Poppy → Try the last teddy**. Restock once and buy the spare.
2. Pick **Try your own numbers**. With one bear, change reservations from one to zero. Then try two. Look for **Sold out**, **Sell one**, then **Check stock**.
3. Choose **See the evidence**. Compare what OpenClaw could read, inspect the hidden cases or copy the proposed rule for review in a thread you choose.

The green shield at **0:52** marks the recorded NVIDIA OpenShell experiment. Both workers in the featured pair could read the stock and orders. Only the worker with the broader permissions could read the dummy office file. Both proposed rules passed all nine tests for this shop. Across five pairs, all five restricted rules passed and three broad rules passed.

[Inspect all five pairs](teddy/recording.json) · [Repeat the experiment](teddy/README.md)

## Inside your HQ

**Release day.** Open **Recent activity** or **Engineering** for your account’s merged PRs and outstanding reviews. Links open GitHub in your browser. HQs on the same computer and OS login share a cache for the same GitHub account. PRs are quiet counts. A new stable OpenClaw release sets off a short fireworks display over HQ. Try **Demo → Preview release day** offline.

**Want to see what your agent is doing?** Choose **Threads** at HQ or **Room threads** inside a room. Sort by last activity, creation time or owner. Filter by room, agent or thread type. Search recent answers and review a follow-up before sending it. With the optional OpenClaw menu you can open the full chat, automations and settings in their native UI. In private HQ, run `npm run --silent threads` in your own terminal to unlock one tab. Follow an active thread and close the panel to see its window glow until the work finishes. Red alerts take priority. A teammate can comment on a passage you choose. [Pair your HQ and try a team review](docs/THREADS.md).

**Just looking?** Run `npm run --silent town` from a clean checkout with Node 24+ and npm, or tell OpenClaw “Show me the offline Claw World demo from this repo.” Open the returned file. The sample works without an account, OpenClaw, Docker or an internet connection after building. It resets on reload.

1. Open the alert. In the demo, **Missed delivery** explains why a finished summary never arrived. Only the demo has a simulated retry.
2. **Visit neighbours** and drop in on Poppy. Open **Postbox** to find her welcome gift. Check **Security** to see what happened when her postcard asked for a private briefing.
3. **Customise** your lobby. Choose **Friends → My lobby code**. Someone else can choose **Friends → Enter code** and visit a copy. Try `CW1-196574` to put Pip’s music studio on your street. No automatic sending or account linking.

[Private setup and limits](#give-your-openclaw-one-request) · [How visits work and how to rerun the NVIDIA OpenShell check](postbox/README.md)

**Only got a building link?** It still opens the detailed HQ. Ask the agent to check the full checkout and npm access with `npm run --silent town` in a clean copy. That command builds the sample. A running private HQ needs a restart to pick up a new town.

## Earlier demos and tools

### Try Living street

Paste this in OpenClaw on a computer with repo access, Node 24+ and npm.

> Show me Claw World. Use a fresh copy of https://github.com/brokemac79/claw-world on main. Run npm run --silent living and give me the file link. Use the fictional street only.

Open the file and choose **Just chatting**, then **Five helpers**. Try **Needs you** and switch to **Visitor view**. This is a fictional day that runs offline. No sign-in, GitHub activity or scheduled jobs are needed to play.

Use the paint roller to choose a sign, roof, colour, hat and street cat. **Swap buildings** lets friends put copies of their designs on each other’s streets. Try `CW-NOVA-2121`. Nobody has to share what they work on.

[Build my private HQ](#give-your-openclaw-one-request) · [What Living street can see](GUIDE.md#living-street) · [Community World](GUIDE.md#explore-the-community-world)

## Other things to try

[Build my HQ](#give-your-openclaw-one-request) · [Full guide](GUIDE.md)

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

For your own activity, use a private chat on a trusted single-user computer with Node 24+, npm and a working OpenClaw CLI. Other processes on that computer can reach this HQ.

> Build my private Claw World HQ from https://github.com/brokemac79/claw-world on main using my OpenClaw and existing GitHub access. Run npm run --silent move-in once in the foreground with yieldMs 60000. Wait for its JSON result. Return the verified building link, any review link, schedule coverage, room choices and GitHub totals. No raw details, publishing, retries or job changes.

Open the returned **town** link to see your private activity. The **building** link opens the detailed controls. **Why these rooms?** shows how schedules map to rooms. Existing layouts take priority. GitHub activity uses the signed-in GitHub CLI. [Use local data only or stop HQ](GUIDE.md#give-your-openclaw-one-request).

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
