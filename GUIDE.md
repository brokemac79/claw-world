# Claw World guide

[Quick start](README.md) · [Living street](#living-street) · [Snow Day](#try-snow-day) · [Plan my week](#plan-my-week) · [My own HQ](#give-your-openclaw-one-request) · [Several HQs](docs/PRIVATE-PROFILES.md)

[Yesterday in chat](#yesterday-from-chat) · [The London demo](#try-london-without-an-account) · [Manual setup](#connect-your-own-openclaw) · [Community World](#explore-the-community-world) · [Static site](#prepare-the-demo-for-a-static-site)

**Start Here** is the home page for the full tour. The city is fictional. Your own HQ uses a separate local server. The community preview uses a separate service.

## Living street

For a fictional day, run `npm run --silent living` from a clean checkout with Node 24+ and npm. Open the file URL it prints. The file works on its own. For the full tour, run `npm run --silent tour`. Open **Start Here → Living street**. The **Start Here** button takes you back.

For your own activity, open **Living street** on a private HQ running the current code. Use **Inside HQ** to go back. The street works with chat alone. The gateway must be able to report active sessions. The red Claw represents a regular active session. Blue Claws represent helpers. The tower fits six desks, smaller buildings fit four, and the numbers include everyone. A parcel indicates a queue. A pulsing light indicates a pending permission. You still handle permissions in OpenClaw.

**Rewind** by dragging the timeline or choosing a labelled moment. **Latest** returns to the current reading. The local server samples active sessions on request through the same reader as HQ, at most once every ten seconds. It excludes recognised scheduled and system runs. It keeps up to 24 hours of timestamps and counts in memory. No messages, session names or activity history are written to disk by this feature. Closing the view leaves gaps. Short runs can fall between samples. After 25 seconds without a fresh reading, activity becomes unknown. Restarting HQ clears this history.

**Visitor view** previews a presence-only check-in with your chosen design. Use it on your own computer. Keep your HQ link private. It hides workers, alerts, history and locally saved neighbours. It neither registers nor publishes your building. The separate [community directory](#explore-the-community-world) has its own consent and check-in settings.

**Swap buildings** makes a short code from five preset choices. It includes only your sign, roof, building colour, hat and cat. Pass the code to a friend if you want them to have a copy. Add up to four saved designs on your own street. Try `CW-NOVA-2121`. Choose **My street**, select the saved design and choose **Remove this copy** to remove it. These copies receive no updates or check-ins. Your browser stores the designs locally when storage is available. Different browsers and file locations may have separate storage.

## Try Snow Day

School closes early. You have 18 minutes before leaving for pickup and 20 minutes after you get back. Can you fit a 30-minute release check around it? Home can see the school update. In the filmed planner, Work gets just two files. One contains counts of the types of changes in Git. The other contains review rules. The local planner combines both answers without giving Work your pickup times. You decide whether to approve the plan.

Give your OpenClaw one request.

> Show me Claw World. Clone https://github.com/brokemac79/claw-world from main in a new folder using existing access. In that folder run npm run --silent tour in the foreground with yieldMs 60000. Wait for its JSON result. Return the exact start link and the first instruction from that result. If blocked, stop and tell me why. Fictional offline tour only.

This needs repository access, Node 24+ and npm. Already have a clean copy? Run `npm run --silent tour` there. The command checks the recorded runs, builds the fictional city and verifies the tour folder. Open the returned **start** link on the computer that ran the build. To move the tour, copy that entire temporary folder.

**In the full tour**, choose **Play Snow Day** to follow the film’s 14:35 pickup through HQ. Pick a review slot, inspect the four OpenShell roles and check what was delivered. **Earlier rehearsal** opens the separate 14:30 example.

Then choose **Plan my afternoon → Try the film’s day**. Try a 7-minute walk each way, then 8. That one extra minute moves the review from after pickup to before the meeting. Save the sample checklist. The example works offline with no setup.

For just the earlier standalone example, use `node scripts/snow-launch.mjs`. Open **Claw-World-Snow-Day.html** and choose **Let it snow**.

### Can Work read the note?

From **Start Here**, choose **Can Work read the note?** Pick a key in the winter HQ. Watch the four files travel from the Library to Engineering. Choose **See the evidence** for the twelve results. Choose **Save all three runs**. Check the film recordings offline with `node scripts/verify-snow.mjs OpenShell-three-grants.json`. The files are fictional. **Back to HQ** returns to the same 17 rooms. In the [local lab](snow-day/README.md), you can run the tests yourself and save all three results.

A fictional personal reminder sits beside three Work files. Grant access to the folder, then give the same agent just the three files. NVIDIA OpenShell blocks the fourth read. In a third run we also withhold the busy interval. Work still chooses the same 30-minute review. [Inspect the three filmed runs](snow-day/CAPTURE.md#check-the-filmed-plan) · [Run the experiment and 32 writer policies](snow-day/README.md#generate-a-permission-report) · [Replay your own results in HQ](snow-day/README.md#replay-your-own-report-in-hq)

**Can you save the file with just two keys?** Choose **Try the mailroom** after the pickup story. You can also reach it from **See the evidence**. Take keys away from the Work calendar writer. Every combination opens a recorded NVIDIA OpenShell trial. The white outline marks the trial you selected. **See this trial** shows the permissions and log. Save the 32 results. Check them with `node scripts/verify-snow.mjs OpenShell-writer-trials.json`. No new run or calendar changes.

**Run the experiment yourself.** Choose **How to repeat all 35 trials** below either set of recorded results for a request to copy into OpenClaw. In a clean full checkout, `npm run --silent snow:replay` runs the three OpenClaw trials and all 32 writer policies. It checks the report against the replay, then prints both links. Open **replay** and choose **Replay these runs in HQ**. This needs Docker with Linux containers and Landlock, Node 24+, npm, and a running local Ollama with `qwen3.5:9b` installed. [Requirements and saved reports](snow-day/README.md#replay-your-own-report-in-hq)

### Use your own day

| What you need | Where to start |
| --- | --- |
| Plan the school week | [Open the private week planner](#plan-my-week), [reuse your routine](snow-day/README.md#reuse-your-week) and [import busy times from two calendars](snow-day/README.md#bring-a-calendar). |
| Plan a review for an open GitHub PR | [Give OpenClaw the link](snow-day/README.md#review-a-pull-request). No checkout needed. Work gets change counts and rules. GitHub stays read-only. |
| Get a quick estimate from Git | [Use the one-file draft](snow-day/README.md#portable-files) with Node and Git or [build from source](snow-day/README.md#offline-draft). |
| Check whether the work changed since approval | [Compare a saved plan with Git or an open PR](snow-day/README.md#has-the-work-changed) before relying on the old estimate. |
| Have OpenClaw check a real plan | [Plan my day](snow-day/README.md#plan-my-day) uses local Ollama and four NVIDIA OpenShell sandboxes. A new commit invalidates approval. |
| Use the time you found | [Work through a timed checklist](snow-day/README.md#use-the-review-slot), flag gaps and save a Markdown handover without the school details. |

**Replay an approved day.** In the full offline tour, open **Plan my afternoon → Replay my four files in HQ**. Select `private-day.json`, `home.ics`, `work.ics` and `release-review.md` from one approved live day. The local page checks the files before showing your date, times, change count, type of review and role permissions. **Clear & exit** returns to fictional HQ. This view stays on your computer. The static web build omits this replay picker. The replay cannot prove who prepared them or confirm calendar imports. [Check both slots against fresh calendar exports](snow-day/README.md#does-the-plan-still-fit) before importing.

The main story uses fictional examples. Only live runs produce fresh OpenShell results. No calendar account is required. The owner chooses which files to import.

### Plan my week

> Give me a fictional Claw World practice week. Clone https://github.com/brokemac79/claw-world from main into a new folder using existing access. In that folder run npm run --silent week:practice -- --brief once in the foreground with yieldMs 60000. Wait for completion. Paste stdout verbatim, including every line from Practice week to the final folder link. Include the full Choose Try next week instruction, date, calendar warning and all three exact links. Do not summarise. If blocked, say why and stop. No personal data, calendar access, imports or servers.

**Try two calendars without your own data.** Run `npm run --silent week:practice` from a clean checkout. Open **week** and choose **Try next week**. It builds a fresh routine and two calendars on your device using next Monday. The practice copy labels every export as an example. Keep it separate from the private planner and use only fictional data.

To practise the file picker instead, choose **Open saved week**. Select all three files in **Practice inputs**. Check the Monday in **guide** and confirm which file is Work. Keep the examples out of real calendars.

Can five 40-minute reviews fit around five pickups? Before replacing the week, look for two days that need different hours. Choose **Replace week & review 2 days** and try the first suggestion on Tuesday and Thursday. The first review on Tuesday starts at 12:50 and Thursday’s starts at 12:45. Wednesday has 20 minutes on both calendars. It counts once. Open the guide for all ten expected events. A new run creates fresh files for next Monday.

In a new personal HQ choose **Find → Plan my week** or open **While I’m away → Plan my week**. A blank planner opens in a new tab. Choose the date and import busy times there. Save Home and Work separately. Bring the Home calendar back to **While I’m away → Use home.ics** to check jobs due during each trip.

To use the planner by itself, run `npm run --silent week` in the full source or give OpenClaw this request.

> Give me the private Claw World week planner. Clone https://github.com/brokemac79/claw-world from main into a new folder using existing access. In that folder run npm run --silent week in the foreground with yieldMs 60000. Wait for the JSON result. Return its exact week link and first instruction. Stop if blocked. Do not read calendars or start a server.

Open the returned HTML file on the machine where it was built. It needs no other files, model, account or local server. Keep your calendars private. No appointments are added automatically.

## Inside the building

**What did my OpenClaw do overnight?** Each room in your private HQ shows a different part of your agent’s work. Follow a red window to the job that failed. Rewind to the last good run. See which tasks still need a decision.

**What runs while I’m out?** In HQ, open **Find → While I’m away**. Choose a time window or load the two times from Snow Day’s `home.ics` in your private HQ. Follow a job that failed last time to its room. When you get back, check the finishes. [How to read the results](snow-day/README.md#while-im-away)

**Try Safe Delivery.** One fictional GitHub account has two HQs. Work’s backup failed. Can OpenClaw investigate it and keep the report out of Home? [Watch the 65-second film](safe-delivery/handover.mp4) · [Captions](safe-delivery/handover.srt) · [Build the offline replay or reproduce the three runs](safe-delivery/README.md)

Open **Claw-World-Quicklook.html** if you have the single file. In the full offline tour, open **Claw-World-Start-Here.html**. Inspect the lock, switch to Home, then try the case where two changes match. The replay uses results from real OpenClaw and NVIDIA OpenShell runs on fictional data. OpenShell confines the delivery worker. No login or live agent is needed to view the evidence.

**Explore the whole building.** The separate London example traces four warning lights to one failed release. London and Tokyo are labels for fictional folders on one computer. The sample is independent of your location.

### Yesterday from chat

Away from the screen? Ask the OpenClaw on the same machine, in the same profile and checkout that started your private HQ.

> What finished yesterday? Use my running Claw World HQ. Run only npm run --silent yesterday -- --brief once. Reply with its output verbatim. If unavailable say so and stop. No raw details or changes.

For multiple HQs started together, use the same list of existing profiles as move-in. For example, with home and work in London time, ask your OpenClaw directly.

> What finished yesterday across my Claw World HQs? In the same checkout run only npm run --silent yesterday -- --profiles home,work --zone Europe/London --brief once. Paste stdout verbatim inside a single plain text code block. Keep the Slot numbers. Never substitute profile names. No other text, retries, lookups or changes.

Omit the final `--brief` for JSON. Each reading covers one calendar day in the machine's time zone unless you specify `--zone`. Use your browser's time zone for a like-for-like comparison with Yesterday in the building. Only running, verified HQs can answer. Missing history may mean a schedule was idle or outside the latest 100 records. A reported delivery cannot tell you whether anyone received it. The command starts no server and schedules nothing. The running HQ may refresh its normal readings.

### Give your OpenClaw one request

On your trusted single-user machine, paste this into a private OpenClaw chat.

> Build my private Claw World HQ from https://github.com/brokemac79/claw-world on main using my OpenClaw and existing GitHub access. Run npm run --silent move-in once in the foreground with yieldMs 60000. Wait for its JSON result. Return the verified building link, any review link, schedule coverage, room choices and GitHub totals. No raw details, publishing, retries or job changes.

Already have the source ZIP? Extract it first. Replace the first sentence with “Build my private Claw World HQ here using my OpenClaw and existing GitHub access. The source is already extracted.” Keep the other sentences. Use the normal OpenClaw session that already has access to the intended gateway. A separate isolated agent may have its own empty state.

**One command from a source copy.** Run `npm run --silent move-in` to start a local background process and print the verified brief. Append `-- --no-github` for local data only. An existing compatible HQ is reused. To stop the managed process use `npm run --silent move-in -- --stop` from the same checkout and profile. There is no startup service. A temporary marker stores only a random session ID. Use the manual foreground setup below if your host closes background processes.

Your agent fetches main with existing access. It starts a private HQ and checks the reading. You get a building link, room choices, schedule coverage and anything needing attention. No setup wizard. Your first visit applies the rooms automatically. Existing layouts take priority. Choose **Why these rooms?** in the building or search for it with **/** to see which schedules are connected.

Use a trusted computer with Node 24+, npm and the OpenClaw CLI. The agent needs read access to this repository or an extracted source ZIP. Other processes on the same computer can reach HQ. If GitHub CLI is already signed in, your agent can include read-only activity counts. No posting, pairing or changes to your OpenClaw.

**Several OpenClaws, one GitHub account?** Choose **Profiles & GitHub** in the offline tour or [copy the multi-HQ request](docs/PRIVATE-PROFILES.md). For existing profiles on the same computer, run `npm run --silent move-in -- --profiles home,work` with your own names. Each gets its own link, schedules and layout. The shared account totals appear once. On separate computers use the single-HQ prompt on each.

[Agent instructions](AGENTS.md) · [Try fictional London](#try-london-without-an-account) · [Manual setup](#connect-your-own-openclaw) · [Privacy](PRIVACY.md) · [Release checks](RELEASE-READINESS.md)

![The 17-room demo at night with a red beacon over the entrance](docs/tour/london.png)

**[Watch Room by Room · 48 seconds](docs/tour/room-by-room.mp4)** · [English captions](docs/tour/short.srt)

The short film shows a delivery that goes to the wrong office. Install the locked root and HQ dependencies. Run `node scripts/tour.mjs --film`. Open `screens/Claw-World/Claw-World-Start-Here.html`. Keep the folder together.

### Prepare the demo for a static site

Run `node scripts/tour.mjs --film --web` from a trusted build with the same dependencies. This creates a fresh folder with an `index.html` entry point, fictional examples and the films. It does not upload anything. If your host limits individual file sizes, add `--small-video` with FFmpeg on PATH. That compresses only the older 48-second film. The 72-second Snow Day demo stays byte-for-byte identical.

Use a dedicated HTTPS origin with MP4 range requests and no injected scripts. Review just the new site folder. Never publish the parent screens directory, which may also contain private planner outputs. The tour needs no account, database, server process or environment secrets on the host. The private file checker requires a local copy for your own files.

**[Watch A Night in the City · 1:36](world/client/living-hq.mp4)** · For the interactive version, choose **Film → Chapters** in the lower left of London. The gold button takes you inside each scene. Inspect the recorded hashes at **0:45** or make the snow globe at **1:21**, then return to the paused film. [Walkthrough and captions](docs/FILM.md). [City Lights](OPERATIONS.md) also offers the [original 2:10 film](world/client/claw-world.mp4). Both use simulated activity.

## Try London without an account

Extract the repository ZIP. In its top folder run the following with Node 24+ and npm. No OpenClaw installation needed.

```sh
npm run setup -- --demo
```

Open [the demo HQ](http://127.0.0.1:18818/). London is the setting for this story. In World you can choose any available city. The showroom is paused at 08:12 UTC on 13 December 2026. All 17 rooms use fictional data. Stop with **Ctrl+C**. Without WebGL 2, illustrated rooms keep their lights, evidence and replay. Use WebGL 2 for the rotating camera, custom furniture and crew.

The red entrance beacon and lit windows point to a current failure. A single job can affect several rooms. Click the failure count to investigate. Quiet view and reduced motion keep the light steady. Replaying history never triggers a live alarm.

**Until reload** means the browser blocked access to the layout when HQ opened. You can still walk around, try a design and undo it. Changes stay on the current page and disappear on reload. Any earlier layout stays untouched. If HQ reports an unreadable layout instead, keep the existing data until you can check it.

**Find your way around.** In the full offline tour, **Start Here** is home. Use the **Claw World** menu in the building or the link beside the back button in the atlas, street and replay. The heartbeat simulator uses fictional totals. It sends and saves nothing. Tap the magnifying glass beside **17 rooms** or press **/**, **Ctrl K** or **⌘ K**. Try `release` to see the failed schedule, `roof` to find rooms upstairs or **Explore** for the film, atlas and postcard studio. This [local directory](docs/v9/README.md#find-a-room-or-action) also works in private HQ.

### Why did a successful job leave the inbox empty?

[Rewind the three release runs](http://127.0.0.1:18818/atelier#example) and press **Play**. After two successes, Engineering stops the third run. Choose **Visit room → Activity → See why**. London is the sender and Tokyo is the intended recipient. The two teams are represented by folders on the same machine. The job passes twice. The first time it saves the file in London’s own folder. The second time the Tokyo inbox contains the approved file. One failed run can light up several rooms.

| [Find the lit window](docs/v9/london-390.png) | [Read the evidence](docs/v9/release-390.png) | [Inspect the file](docs/v9/tokyo-390.png) |
| --- | --- | --- |
| ![London and its 17 rooms above the Thames](docs/v9/london-390.png) | ![Engineering shows a failed release and missing delivery](docs/v9/release-390.png) | ![The Tokyo replay shows the missing rollback line](docs/v9/tokyo-390.png) |

1. Click **1 failed run · 4 rooms →** while the rooms load. Engineering, Scheduler, Delivery and Repairs are showing the same release. Press **Enter** in Engineering to see **Activity**. Choose [**Compare finishes**](docs/v9/compare-390.png) to flip between the 02:06 success and the 07:49 failure. In a second terminal, `npm run --silent brief -- --demo` gives an agent the review link for that same failure.
2. **[Give your OpenClaw the rescue](http://127.0.0.1:18818/atelier#rescue)** or choose **Rescue with OpenClaw** in Activity. Copy the request for a [fresh disposable project](RESCUE.md). Can your agent fix the build and prove the right file reached the local Tokyo inbox? Follow its own checks. [Our OpenClaw’s rehearsal](docs/AGENT-REHEARSAL.md) took a different route from the replay.
3. **[Watch the recorded repair](http://127.0.0.1:18818/#tokyo)** without an agent. Compare a passing build sent to the wrong desk with the final Tokyo receipt. Choose **Compare file fingerprints** to check the files. The recording never changes your project.
4. At **08:14**, choose **Review the note for reception**. A caller wants to know which booking time to trust. Play both desks offline, send an objection back to London or ask OpenClaw for [a second opinion](RELAY.md).

To switch from the demo to your own work, choose **Set up my own HQ** beneath the film or after a successful rehearsal receipt. [Preview the request](http://127.0.0.1:18818/atelier#my-hq) for current priorities, last night or a room plan. You decide whether to send it. The showroom never reads your OpenClaw data.

### Send the rescue directly

The normal demo and offline tour keep **Copy request** available. To enable one real agent turn, use a trusted checkout with HQ dependencies installed and a working [OpenClaw agent CLI](https://docs.openclaw.ai/cli/agent). Run `node hq/preview.mjs --send-rescue main` in your own terminal, replacing `main` with your agent ID. Open the printed loopback link (default port 18820). Read the fixed request, enter the one-time code within ten minutes and choose **Send to OpenClaw**.

This starts a fresh named session using that agent’s normal tools, permissions and credits. The request is limited to the fictional exercise. The agent itself is not sandboxed by Claw World. The reply appears in the terminal. If interrupted, check the session there before starting another. Stop the listener with **Ctrl+C**. Never share the code or forward this port. No sending is enabled by normal setup. On nonstandard Windows installations set `HQ_OPENCLAW_ENTRY` to the absolute path to `openclaw.mjs`.

### Explore at your own pace

| Try | What to look for |
| --- | --- |
| [Morning rounds](http://127.0.0.1:18818/atelier#rounds) | Play or use the arrow keys. Visit finished work, a waiting decision and the room that needs you most. **Stay here → Activity** returns to current evidence. |
| [Recent runs](http://127.0.0.1:18818/atelier#recent) | Choose **Release build** under **Schedules**. Follow all three of its finishes, then open **Activity** to see the selected result above everything else in the room. |
| [Replay last night](http://127.0.0.1:18818/atelier#night) | Open [Rewind HQ at 07:49](http://127.0.0.1:18818/atelier#rewind), click Engineering and step back once to see the 02:06 success light up the same room. [Agent guide](NIGHT.md#rewind-hq). |
| [World atlas](http://127.0.0.1:18818/atelier#world) | Choose **Claw World** at top left. Visit a fictional neighbour or preview a 9 am handover. |
| [Design my HQ](http://127.0.0.1:18818/atelier#design) | Choose **Edit HQ → Design my HQ**. Select a miniature. Try **Walk inside** before **Review rooms & links**. Your first plan can keep all 17 London windows. **Undo design** restores the previous plan until the next layout edit or reload. |
| Bring the snow home | In **Edit HQ → Street model → House & resident**, set **Light** to **Winter** and save. The offline Snow Day tour starts in winter. Private HQs follow your browser’s clock until you choose a different light. |
| [Make a room](docs/ROOMS.md) | **Edit HQ → ＋ Room** opens 39 designs. **Layouts** offers [six starters](docs/DESIGN.md). Each editor wing shows up to four rooms. **Arrange rooms** lets you move, hide or duplicate. **Building** returns to the street. Saved layouts open in the editor. |
| [Give someone a room](docs/POSTCARDS.md) | Ask OpenClaw to design a [fireside reading nook](http://127.0.0.1:18818/atelier#gift/home/Honey/Reading%20bench/Ant). Save the snow globe or try the [original gift PNG](docs/v9/winter-cabin.png) from the checkout. In another HQ, **Edit HQ → ＋ Room → Open postcard** turns it back into a room you can enter. |

**Offline showroom.** With root and HQ dependencies installed, run `node scripts/showroom.mjs --film` and open `screens/Claw-World.html`. The atlas, replay, rooms and film work without a server. Omit `--film` for the lighter HQ-only `screens/Claw-HQ.html`. [Build and review guide](docs/v9/README.md)

## Connect your own OpenClaw

Run these commands from the repository root on the trusted OpenClaw host.

```sh
npm run setup -- --personal
# In a second terminal, on the same PORT:
npm run --silent brief
```

Personal setup reads the normal local health, schedules, recent runs, active session metadata and host readings. It checks configured channels in health, reads agent and eligible skill lists once and uses any configured local feeds. A build can light Engineering. Inbox jobs share the Post Office by stable ID. Ambiguous names go to Automation. At most 100 schedules are linked. A skill alone can suggest an **unlinked** room. It never grants account access. Missing or incomplete schedule inventory won't seed a layout.

**GitHub is optional.** With existing GitHub CLI access, personal setup checks your merged PRs over seven days and open review requests. The two read-only searches send no schedule or repository names. HQs using the same OS login, cache directory and GitHub account share a five-minute cache. Both searches run in sequence and pause when the search budget runs low. Each count expires independently after ten minutes. Missing counts remain unknown. Use `npm run setup -- --personal --no-github` to skip both the counts and release checks. Plain `npm run setup` keeps the manual setup without inventory, automatic layout or GitHub reads. All modes install only missing locked HQ dependencies.

Open **Recent activity** or **Engineering** to see the account totals. The links open PRs, requested reviews, assigned issues and release notes directly on GitHub. Your browser can be signed in to a different account from the CLI. Room status and thread history use local OpenClaw data.

With GitHub enabled and available, HQ checks for the latest stable OpenClaw release on demand at most once an hour per local cache. During its first 24 hours, a release can light up the skyline once per browser origin. Paused or reduced motion gives a static notice. Use **Replay fireworks** to see it again, or **Demo → Preview release day** in the offline town. Merging a PR changes only a number.

**Reruns keep your edits.** Rooms and source IDs stay in this browser on this port. The brief describes a fresh build. Open [Why these rooms?](docs/PERSONAL-ROOMS.md) to find a schedule by name, move just its link to another room or undo a move. Use Edit HQ for later changes. Stop the foreground process with Ctrl+C. Setup leaves no service behind.

Open [your building](http://127.0.0.1:18774/atelier#shift) or the [editor](http://127.0.0.1:18774/atelier). For a remote host, forward only with SSH using the actual port, for example `ssh -N -L 127.0.0.1:18774:127.0.0.1:18774 user@your-host`. Never expose the private port. On Windows, setup recognises standard global npm installs. See [AGENTS.md](AGENTS.md) for other CLI locations, verification and shutdown.

### Ask your agent in the morning

- **What needs me now?** Run `npm run --silent brief` in another terminal. The review link checks the latest reading when opened. Mapped jobs lead to their own rooms. Unassigned failures go to Repairs or Scheduler if available. The rounds link plans a tour with the highest priority last. Press **Esc** to leave or **Next** for reduced motion.
- **What still needs me from yesterday?** Open **Yesterday** in a private HQ. Start with one row per schedule that failed. Choose a row to see that failure, then check the later finish and its delivery separately. **Copy handover · counts only** leaves out names, links and identifiers. The latest 100 records can leave gaps. A later success does not prove the earlier output reached anyone.
- **Show me today’s runs.** The same brief can return a [recent link](NIGHT.md#recent-runs). A single schedule can light several windows. Follow it from finish to finish, even if it shares a room or name with another schedule.
- **What happened overnight?** Run `node scripts/night.mjs`. [Night Shift](NIGHT.md) separates historical finishes, reported delivery and current priority. Reading history can update daily counts if local archiving is already enabled.
- **Did the fix work?** Select **Activity → Follow this schedule** on a failed schedule. Leave the room and see whether its next run passed and whether delivery was reported. Stop, edit HQ or reload to end it. For a snapshot comparison across schedules, have OpenClaw run `npm run --silent watch` before you make the change. It compares two private readings 20 seconds apart, then exits. Neither tool retries work or establishes what caused a recovery.

For repeat conversations, the [optional morning handover skill](skills/claw-world/SKILL.md) gives OpenClaw short instructions for an existing HQ. Review it before use. Setup does not install it. The same commands work without the skill.

### Make the building yours

1. For an optional redesign, ask “Design my HQ” or open the brief’s `design` link. The [local plan](docs/ROOMS.md#designing-locally) uses the current snapshot without a model or extra inventory. Connections start off. You approve the plan and keep existing rooms. **Review setup** is the separate one-time inventory.
2. Select **Unassigned sources** or **Edit room → Connections**. Connect explicit job, agent, built-in or producer IDs. A Post Office doesn't log into Gmail. A Treasury doesn't open your books. Completion alone cannot prove an invoice was paid.
3. **Front desk** summarises work across the installation. **Activity** shows evidence for one room. Use [**Compare finishes**](docs/v9/README.md#compare-finishes) to check whether the run and its delivery both changed. Layouts stay in this browser, separate from the showroom. [Classic HQ](http://127.0.0.1:18774/overview#building) retains the original building and shift views.

**Hand work across time zones.** Open **Claw World** or the brief’s [world link](http://127.0.0.1:18774/atelier#world). Choose two cities. Drag the clock to move daylight, find a shared half hour or prepare a 9 am handover. The planner assumes 09–17 Monday to Friday and uses browser time zone rules. It cannot see holidays or calendars. **Compare upcoming runs** shows the next reported start per schedule in both cities. **Plan with OpenClaw** drafts a request without the schedule list. You decide whether to send it.

Independent project. [MIT](LICENSE) · [Credits](NOTICE.md) · [Contributing](CONTRIBUTING.md) · [Operations](OPERATIONS.md)

## Visit the neighbourhood festival

Open [the festival in the showroom](http://127.0.0.1:18818/#neighbours) or choose **Visit the festival & leave a postcard** on the offline start page. **Delivery van**, **Crane** and **Release fireworks** centre the relevant building. Pick an open lobby, select **Leave a postcard**, then choose a design. Practice visits stay on this page. **Save picture** saves an illustration, separate from the room designs you can import.

Community streets illustrate the latest shared snapshots. A new delivery animation does not imply a new run has just finished.

| Street detail | What triggers it |
| --- | --- |
| Parcel van | A successful automation finish in the latest shared 24-hour window |
| Construction crane | First day after listing a new HQ |
| Fireworks | A new stable OpenClaw release. The showroom button previews this effect with a sample. |
| Neighbourhood festival | At least three different accounts in the city contributing a combined 25 successful automation runs |
| Visiting Claw | A listed neighbour visits an open reception. Only the send button leaves a card. |

## Explore the community World

**My HQ → Add HQ** lets one sign-in manage up to eight separate installations. Switch buildings in the current tab. Share GitHub totals from just one of them. [Ownership, pairing and privacy](docs/MULTI-WORLD.md)

[Local World setup](OPERATIONS.md) · [Public City Lights tour](https://claw-world.compassionateblade4.chatgpt.site/) · [Connector](connector/README.md)

1. Open the local World preview on port 18817. Select **Wire** for release notes, **Fireworks** for a celebration, or **Discord → GitHub** to follow a fix. **City Lights → Explore demo HQ** opens the 17-room London sample, including the missing-file replay and festival. Use the street link to return to your city. The earlier sample is under **Original City Lights**.
2. Pick a city → **Claim a plot** → **Start trial**. Give it a made-up name. Leave listing unticked for a private draft or tick it to see your building on the street.
3. **My HQ → Try pairing** → allow status → **Generate pairing code → Simulate connection**. Try **Pause**, **Resume**, **Send test signal** and **Disconnect**. **End trial** deletes it.
4. Before disconnecting, open **Heartbeat & sharing**. Pick 1–72 hours and any optional counts, save, then choose **Send test signal → View lobby**. Try **Presence only** to clear them. The offline start page has a visitor preview with a time slider. See [connector settings](connector/README.md) for the separate community service.
5. In **My HQ → Postcards**, choose **Accept postcards**. In a second browser profile, list another fictional HQ in the same city. Open the first building from **Go to my street**. Leave a card. The recipient can visit back, save a picture, dismiss a card or close reception. Reload to check immediately, or wait for the next refresh.

This rehearsal lasts two hours. Registration remains closed. Trial codes cannot pair an installation. Real GitHub sign-in and presence are off. The public [City Lights demo](https://claw-world.compassionateblade4.chatgpt.site/) is separate and unchanged.

## Light up a real building when registration opens

Only after the operator enables registration on the permanent site. Sign in once with GitHub, claim and list the plot, then follow [the connector steps](connector/README.md). This is optional, even for listed buildings. There is no second HQ registration.

| Folder | Runs where | What belongs there |
|---|---|---|
| [world/](world) | Sites / Cloudflare Worker + D1 | Shared atlas, reception scenes, fictional tour and directory API |
| [hq/](hq) | Your machine, loopback | Local dashboard, CLI reads and private renderer |
| [connector/](connector) | Your machine, optional | Local check and outbound signal without dashboard access |

No bundled user data, keys or live Gateway configuration. The HQ showroom is fictional. Trial streets can include other testers’ opt-in listings. Public project records are dated. See [credits and licences](world/client/credits.txt).
