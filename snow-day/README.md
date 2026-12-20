# Snow Day

School closes early. A database change needs a final check. Can two OpenClaws make time for both without telling Work when you’re out?

**The private planner** in the film uses a 14:35 pickup. Only the local planner needs both answers. **The interactive story** starts at 14:30 pickup and shows the first design, where even the busy interval crossed to Work. Try the OpenShell experiment to see why we removed that step.

[Watch the private planner · 72s](../docs/tour/snow-day-demo.mp4) · [Check the filmed plan](CAPTURE.md#check-the-filmed-plan)

[Watch the story · 72s](snow.mp4) · [Story captions](film.srt) · [Watch OpenShell run · 60s](lab.mp4) · [Lab captions](lab.srt) · [Recorded evidence](runs/20.json)

## Give your OpenClaw one message

> Get https://github.com/brokemac79/claw-world from main using existing access. Build Snow Day offline, verify its recorded runs and give me the local file to open.

Use a fresh checkout or an extracted source ZIP. From its root, with Node 24+ and npm, run `node scripts/snow-launch.mjs`. It installs missing dependencies from the two lockfiles, checks recordings and builds **screens/Claw-World-Snow-Day.html**. Move that one file to any modern browser with H.264 support. No installation, login or network is needed to play the built file. Use **Explore HQ** to visit the original building.

1. Choose **Let it snow** and **Ask both OpenClaws**. Compare the 10, 20 and 30 minute walks. The 20-minute case protects 14:10–14:50. It moves the 30-minute release check to 13:40–14:10.
2. Try **Inspect proof**. Open the role table in **Evidence**, compare each control and save the JSON. In **What if?** the office issues two conflicting notices. Find out what Home actually did.
3. **Try the keys** uses 32 recorded OpenShell runs for the Work writer. Try the approved time alone, then add the Work outbox, then give all five keys. Read the operating system results under **Show run**.
   Choose **Reveal all 32 trials** to see the results together. Each neighbouring window changes one permission. Eight trials wrote the same file. Only one kept both input folders and the Home outbox locked. Choosing a window only replays evidence.
4. Choose **Keep original**, or **Find a gap** and **Approve both**. The replay can download the recorded calendar files. Neither option touches a calendar service.
5. Choose **Plan my week** on the front page. Select **Start from today**, choose days off and enter your meetings or import busy times. Each bar shows the latest uninterrupted work slot, school run and meetings. Select a weekday to edit it. A collision with pickup or an impossible day stops export. Check the separate Home and Work calendars and the work-only update before using them. Importing the new events into a calendar can create duplicates.

### Reuse your week

In **Plan my week → Daily routine**, start with your own dates. Expand **Reuse my routine** and save a private preferences file. It holds your regular hours, walk, buffer, review length and weekday pickups. Keep it private. In a new week, open it, choose a start date and inspect the weekday preview before replacing the current plan. Add current calendars and exceptions again. Dates, meetings, one-off changes and imported calendars stay out of the file.

Next week, choose **Open saved week** and select the routine and both current calendar exports in one go. Check the Home and Work assignments and the first date. Review the flagged days before replacing the two calendars. You can repair a file or cancel without replacing the previous plan. When the preview is complete, download both calendars. No calendar service is changed.

### When the week changes

In **Daily routine**, use **Save Home** or **Save Work** as usual. **Since export** appears only after you request a calendar file. This tab remembers each side’s last request separately. The browser cannot confirm that you kept the download, imported it or later edited an event. An unrequested side is a preview, not a calendar record.

Change a pickup, edit a meeting or replace a busy file. Choose **See changes since export** under the days or expand **Since export**. Select a date to fix it. Busy differences compare the combined occupied minutes with the latest request, not individual meeting names or counts. Only selected dates present in both plans have comparable busy times. Home includes the buffer and both walks; a pickup time can change without changing that reservation. “Moved earlier” on the chart is relative to the deadline, not the previous export.

- **Already imported?** Check the matching date and original times first. Adjust only the affected **School pickup and return** or **Final release check** events. Add a missing event once. Remove a dropped event only if you recognise it and no longer need it. Never reimport an entire week over an existing one.
- **Not imported?** Use the latest complete file for that calendar once. If unsure, inspect the calendar first. Existing events in a new busy export are still busy; the planner cannot identify or ignore your own reservations.
- **Need a checklist?** Before requesting another full file, save the optional Home or Work changes as plain text. Each contains only that side’s affected dates and changes. These are instructions for you, not calendar imports. No list is offered for an unrequested side, an unchanged side or while a day needs attention.

**Clear comparison** forgets the baseline without changing your plan or deleting downloaded files. Reset, different dates, a time-zone change or reloading also forget it. Clearing a calendar forgets the prior combined busy ranges, not the event times you requested. Nothing is stored between sessions or updated in your calendars.

### Which run am I looking at?

Open **Which run?** in the offline security desk or in the recorded file example. Each result answers a different question.

| Recording | Question | What you can inspect |
| --- | --- | --- |
| Git planner at 14:35 | What did the film produce? | Check all four captured downloads against the approval. Open **North Pole Security** to see the four roles. Save the four original sample files and verify them separately. |
| Read test | Was the private reminder exposed? | One OpenClaw requests the same four files under three policies. Compare what reached the model. The full tour's **Fourth read** view lets you save the three trials in the narrated film together. |
| Writer test | Could the writer do more than it needed to? | Compare all 32 combinations of five permissions. This is a separate test of the calendar writer. |
| Story at 14:30 | How did the earlier design work? | Home passed the busy interval to Work. The later Git planner keeps those times with the local scheduler. |

The file checker compares the exact captured bytes with the expected output. It cannot authenticate their origin. The download controls for the example disappear when you select your own files.

### Bring a calendar

Set the start date first. **Plan my week** can use two separate calendar exports. Choose **Work** or **Home** to import a local UTF-8 .ics file of up to 2 MB and 2,000 events per calendar. You can use either one or both. Each runs in its own disposable browser worker. The planner combines five weekdays of busy times with any meetings you type. Overlapping blocks count once. No event text, file name, location or attendee information goes to the model, the application server or the Work update. The tab holds only the times until reset, removal or refresh. This reader uses [ical.js 2.2.1](https://github.com/kewisch/ical.js/tree/v2.2.1) under the MPL 2.0. The built HTML includes the licence and a link to the exact source.

Try **Breathing room** to protect up to two extra hours before leaving. This moves the start of the Home event earlier. The planner explains which blocks moved the review and how long the next gap was. Changing the dates or replacing a calendar with an unreadable one pauses exports until you reimport or clear that input.

It handles floating, UTC and supported IANA times, all-day and overnight events, and daily and weekly repeats, common monthly meetings and yearly holidays. For example, a monthly review can fall on the first Monday, last weekday, or 31st (skipping shorter months). A yearly rule can choose one month. Exceptions can move or remove an occurrence. Cancelled events and events marked free do not block time. Hourly repeats, complex yearly rules, problematic clock changes and unreadable files pause export. If the dates change, choose the file again. Clearing the import discards those constraints. Add travel buffers, check holidays and review the selected days yourself. This is a snapshot with no ongoing calendar connection.

**Prefer an export without meeting titles?** You can use a published [iCalendar free/busy snapshot](https://www.rfc-editor.org/rfc/rfc5545#section-3.6.4). Import one VFREEBUSY component per file, with UTC start and end bounds covering every selected local day and at least one busy period. Tentative and unavailable times count as busy. Partial snapshots, requests, free-only lists and mixed snapshots and events pause planning. Only minute ranges leave the browser worker. Always check the date range and the computer’s time zone.

### A smaller file for sharing

The Snow Day launcher installs the locked build packages and the HQ libraries. It skips the development server and deployment tools. Use `npm ci --ignore-scripts` in a clean developer checkout if you also need Wrangler or Miniflare for the wider package tests.

Ask your agent to build **Snow Day light** or run `node scripts/snow-launch.mjs --light` from the repository. The standalone **screens/Claw-World-Play.html** keeps the rooms, planner, interactive story and recorded evidence and leaves out both films. For the full offline tour keep its directory together. The story there plays the two neighbouring MP4s on demand.

In a standalone file, choose **Set up my HQ** to copy one request for a personal HQ, your day, the local OpenShell lab or a Git review. The full tour has a **Start Here** link back to setup.

### Portable files

If you have **Claw-World-Draft.mjs** from a trusted build, use Node 24+ and Git. No extraction, npm install, server, model or Docker is required for this draft. Send one message to your OpenClaw.

> Use Node and Claw-World-Draft.mjs to plan a review of this checkout’s latest commit. Use --help for usage. Leave my project untouched. Pickup tomorrow at 14:35, 17 minutes each way. Finish the review by 15:12. Give me the private file link and leave the decision to me.

The HTML goes into a new private subfolder of the system or agent temporary directory. It may disappear on cleanup. Keep a copy outside your project if needed. If your temporary directory is inside the reviewed project, run the command from a separate workspace with an external temporary directory.

For **live runs**, the optional **Claw-World-Desk.zip** includes the two prebuilt pages, launcher, verifier and sandbox definitions. Extract into a fresh folder outside the project. The [included guide](../scripts/desk-guide.md) covers `--today`, `--pr`, `--draft` and `--audit`. The live prerequisites below still apply. Neither file includes the full city.

To create both files from the repository on a development machine, first install the locked root dependencies with `npm ci --ignore-scripts`. Use Node 24+ and Python 3.10+.

```sh
node scripts/pack-draft.mjs
python scripts/desk-kit.py
```

Look under **screens**. Run `python test/snow-desk.py` to build twice, check the recordings and compare draft bytes across all four paths using a disposable Git project.

### A reusable OpenClaw skill

For one draft, use the single file above. For repeated requests in the same private agent workspace, run `python scripts/pack-afternoon.py` from a development copy with the root dependencies installed. It produces **screens/Claw-World-Afternoon.zip**. It contains only the guide and that same Node helper.

Review [the instructions](../scripts/afternoon-skill.md) and [helper source](../scripts/draft-command.mjs) first. To make it available to one OpenClaw, extract the **claw-afternoon** directory under that agent’s `skills` folder in its workspace. Keep it outside the project being reviewed. Skip an existing directory instead of overwriting it. Start a new private session in that workspace. The skill needs permission to run Node and Git. [OpenClaw’s skill guide](https://docs.openclaw.ai/tools/skills) explains how workspace skills are discovered.

> Use $claw-afternoon in ./skills/claw-afternoon. Run the helper once to fit a review of /path/to/my-project around pickup tomorrow at 14:35. The walk is 17 minutes each way. Finish by 15:12. Give me the private link.

Replace the project path. You can leave times out and set them on the page. The agent should run one command from its workspace. Confirm the date, both working hours and travel time on the page. The skill needs no GitHub login. It does not start a sandbox. To remove it, move the skill directory out of that workspace’s skills folder.

### Offline draft

**Find the tipping point.** In an offline proposal, choose **Try a different walk**. The two bars compare your current draft with a different trip to school. The blue review can move. Your meetings and pickup time stay fixed. Try the exact minute when the review moves before pickup. A collision blocks replanning. Close to keep your draft, or replan to review the changed times before creating files. This comparison stays in the browser.

You can try this without a project in **Start Here → Plan my afternoon → Try the film’s day**. Seven minutes each way leaves exactly 30 minutes after pickup, with no buffer. Eight minutes leaves 29. The review moves before the meeting. At 36 minutes the walk itself overlaps that meeting.

For a quick plan from your own local Git checkout, ask your OpenClaw in that project.

> Use https://github.com/brokemac79/claw-world on main. Follow AGENTS.md for an offline draft of this checkout’s latest commit. I have pickup tomorrow at 14:35, 17 minutes each way. Finish work by 15:12. Give me the private file to review.

Or from a separate clean copy of Claw World, use Git, Node 24+ and npm.

```sh
node scripts/snow-launch.mjs --draft "/path/to/project"
```

Open the resulting **Claw-World-Draft-….html** on your computer. Its only project data is a snapshot of counts by category. Keep the file private because it also contains the initial date and times. It uses the same Git scope and optional time flags as **Plan my day**. It works offline after the build. It uses fixed planning rules and makes no model calls. It does not run OpenShell, check for newer commits or issue a permission receipt.

Adjust the estimated review time to 1–240 minutes and inspect the plan. In either the draft or the live day, use **Add calendar**, then **Add a second calendar** to combine two .ics or .ifb exports with manual meetings. Each file stays in its own browser worker. The page merges overlapping ranges. Replacing a file with an invalid one blocks planning until you replace or remove that calendar. Decline to keep editing. Approval prepares two .ics files and a work-only checklist in your browser. Review them before importing. Rebuild after a commit change.

### While I’m away

In **Plan my week**, choose **Save Home .ics**. In your private HQ open **Find → While I’m away** (or `/atelier#away`) and choose **Use home.ics**. Select that weekly file or the original single-day **home.ics**. Check the browser’s local time zone. You can also type a window up to 24 hours long.

- The day picker opens the trip in progress or the next trip. If all have ended, it opens the latest recent return. Pick another day to check its jobs. Trips ending at least 24 hours ago are too old for the available history.
- Use one unedited Home export, not Work, examples or a merged calendar. A week can skip days, with one trip per day in date order across five weekdays. HQ checks the format and dates, not whether this is your latest revision.
- **Clear**, replacing the file (even if invalid) or closing the panel discards the selection. Editing a time or using a preset switches to manual times. The file is read in this tab only. No calendar data is saved or sent. HQ refreshes job readings, not the calendar. Nothing is rescheduled or retried.
- Before leaving, look for a job that failed last time. Follow its room link to inspect it. HQ knows **one next start per schedule**. A job that starts earlier may still be running or repeat. An empty list cannot rule that out.
- **Remember starts** keeps just the expected list in this open panel. Leave it open. **Forget starts**, changing the window or day, clearing or replacing a file, closing the panel or losing the HQ identity discards it. It expires at local midnight or after 24 hours, whichever comes first, checked on refresh. Don’t switch hosts: two default HQs without an instance key can’t be distinguished.
- On return, compare each expected time with fresh finishes for the same schedule, not its name. HQ looks after that time and before return, excluding known earlier starts. A repeat or manual run could explain a finish. **Still due** means that exact next time is still listed. **Inconclusive** doesn’t mean a run was missed. No extra requests, storage or retries.
- Without a remembered list, choose the same window again. HQ shows successful or failed finishes in the available recent runs, up to 100 over the last 24 hours. The window includes departure and excludes return. A completed run alone doesn’t prove delivery.
- In the offline **Claw World** showroom, press `/` and search for **away**. The sample clock is paused in UTC. Check the release build due at 08:22, then visit Engineering. The sample never reads a personal file.

### Use the review slot

After approving either a draft or a live day, choose **Save interactive review**. The optional Work sheet is a separate offline HTML file. Keep it outside the four-file evidence folder. To try the filmed example in Snow Day, use **Plan my week → Check My day files → Original run** and save its interactive review.

The sheet uses only the Work date and slot and the six change counts. The suggested minutes add up to the chosen slot. A migration gets time for a rollback rehearsal. If the change list has code and no test paths, look for existing coverage. No test or deployment runs automatically.

Mark each step **Checked** or **Follow up** as you go. **Save work update** downloads Markdown with the review status, suggested checks and a random sheet identifier. Use **Resume from update** in that same HTML file and confirm before replacing your marks. Keep the saved Markdown unedited for this. The random identifier prevents accidentally mixing up similar reviews. It cannot authenticate the author. Neither file includes the personal schedule, file names or Git ID. Check the revision yourself before relying on an earlier review.

On your own sheet, mark a step **Follow up**, then choose **Prepare OpenClaw follow-up** under **Work update**. Review the exact request before choosing **Copy request**. If copying fails, copy the selected text manually. Paste only into a trusted private chat for the right local project. Nothing is sent by the sheet.

The request includes fixed questions for flagged steps only, not the schedule, identifiers, filenames or saved update. It asks for read-only evidence and gaps at the inspected revision, not a test run. Reopen and copy again after changing or restoring marks. Recorded examples cannot prepare a real request.

### Review a pull request

Give OpenClaw one message with the link to your PR.

> Use https://github.com/brokemac79/claw-world from main. Follow AGENTS.md for --pr. Plan a review of https://github.com/OWNER/REPO/pull/NUMBER tomorrow around pickup at 14:30, 20 minutes each way. Use my existing gh access. Open the private planner and leave approval to me.

Replace the example URL. You can also start it yourself from a separate copy of Claw World or the extracted Desk kit.

```sh
node scripts/snow-launch.mjs --pr "https://github.com/OWNER/REPO/pull/NUMBER" --check
node scripts/snow-launch.mjs --pr "https://github.com/OWNER/REPO/pull/NUMBER"
```

This uses the [live planner](#plan-my-day) with the same date and time options. It also needs a signed-in GitHub CLI and an open GitHub.com PR with 1–500 changed files. Draft PRs are marked. Use the main PR link without tabs or tracking parameters. The URL can appear in shell history and process listings.

GitHub receives a read-only request for PR metadata and changed paths. The local planner counts files by category. Work gets those counts and review rules. No source, patches, PR titles or comments are fetched. No checkout, review comment or merge occurs. The suggested slot covers a first pass. Check whether the change needs a longer review before you approve.

If either revision or draft status changes before files are released, review the new comparison and decide again. An incomplete response or a closed PR stops the plan. The private receipt contains both commit IDs. Downloaded snapshots do not track future updates.

## Plan my day

Ask your OpenClaw in a private local chat from the project you want to review.

> Use Claw World from https://github.com/brokemac79/claw-world on main. Follow AGENTS.md for --today. Fit a review of this checkout’s latest commit around school pickup tomorrow at 14:30, 20 minutes each way. Finish by 15:00. Open the planner here. I’ll approve the files.

The agent can fill in the times and start the page. Check every input before running the agents. Use a trusted single-user computer with Node 24+, npm, Git, Docker running Linux containers and local Ollama with **qwen3.5:9b** already available. Choose a trusted local checkout with history. Run from a separate copy of Claw World.

```sh
node scripts/snow-launch.mjs --today "/path/to/project" --check
node scripts/snow-launch.mjs --today "/path/to/project"
```

Open the complete link on this computer. Use the original link again after a reload. It expires in an hour. Ctrl+C closes the server. The check tests the Git input, Node version, Docker and model availability. Launch installs missing build packages, builds the agent image and serves the page. The launcher keeps the exact Docker image ID from the build through verification, both agents and both writers. If the image disappears, the session stops instead of pulling a replacement. A plan also needs the pinned OpenShell assets, Linux Landlock support and a working local model. Budget a few minutes for a cold run.

During planning the page shows when all nine control probes pass, which inputs each desk requests and how many tool replies the relay observes. Those updates contain fixed labels and counts. The proof panel appears only after the independent checks pass.

**Got a school update?** Set the date and walk first. Select **Ask Home to read a school update** and try the fictional notice, or paste only the relevant English timing lines. Omit names. Use local times like 14:35, 2.35 pm or 2 pm. The browser checks common English weekdays, dates like 23 December 2026 and ISO dates against the day you selected. Relative days use the browser clock. Conflicting dates, ambiguous times, ranges and unsupported wording can stop the request. The reader is deliberately limited. Check the time and day yourself. The browser keeps the original wording. Check the preview before selecting **Ask Home**. The local server only accepts a limited timing vocabulary and clock times, plus walking minutes. The Home agent reads that extract under OpenShell, with no access to the Work desk. It can ask for clarification.

Compare the highlighted suggestion with the actual notice and date. Filtering can drop important context. A suggestion never changes pickup until you choose **Use**. Enter the time by hand if unsure. A matching Home result can be reused once within five minutes. The date and time you accept form part of your plan. The scheduler reserves your walk locally. Work receives no pickup details or times. The timing extract stays out of the four downloads. The browser, machine, Docker and local model service are trusted.

* The page starts with today's local date, pickup at 14:30, a 20-minute walk each way and work between 09:00 and 15:00. To prefill it pass any of `--date YYYY-MM-DD`, `--pickup HH:MM`, `--walk 17`, `--earliest HH:MM` or `--deadline HH:MM`. Time arguments can appear in shell history and process listings. Use the page for private times.
* In both private modes, choose a future walk and review. The planner checks the computer’s local clock again before releasing files, including hours that repeat or disappear when the clocks change. Use the date shortcut if you open the planner late. Changing date clears any calendar import and requires you to reimport or remove it.
* The selected Git revision is HEAD against its first parent or a full local `--base` commit. Root commits use the whole tree. Working files are ignored. Only counts in six categories of paths can reach Work. Rename pairs can count twice. Confirm the estimated review budget. The planner does not assess code correctness.
* If another commit lands, the current review stops. Compare the old and new categories and time budgets. **Use latest commit** checks the revision again and keeps your date and meetings. Select **Find a release slot** to get new proposals. You must approve separately. Without a base, only the newest commit counts. With a base, the comparison still starts at that commit. No choice changes Git.
* Optional calendar parsing happens in a browser worker. Only numeric ranges on the selected day go to the local scheduler. Check the computer's timezone. Resolve a pickup conflict before trying again. Meeting ranges stay out of containers, model calls and receipts.
* Home gets three files containing the pickup, walk and instructions. Work gets **two** files containing Git change counts and the review handbook. The host never puts a busy file in Work’s private container. Each OpenClaw has a policy naming its own inputs. The scheduler alone needs both proposals. A local check rejects inconsistent proposals, with one retry for an incorrect answer. The scheduler uses the latest continuous slot that fits.
* After review you have five minutes to approve. Declining, expiry or a new plan invalidates that decision. The host checks the revision before and after writing. Each writer gets its own event. Files are offered together only after successful verification. Nothing is imported, sent, tested or deployed for you.

**Check the downloads offline.** Open the standalone Snow Day file and select **Plan my week → Check My day files**. Try **Original run**, **Change start by 1 min** and **Alter a permission** on a recorded example. Choose your own set of four downloads together to compare them without a server. Only the My day planner produces these four files. Browser suffixes such as `work (1).ics` are fine.

**Check from the terminal.** Keep the private receipt to yourself. It includes the date, pickup, walk, working hours, Git commit IDs, category counts, both events and policy evidence. Work's calendar and checklist omit pickup information. Put only `home.ics`, `work.ics`, `release-review.md` and `private-day.json` in an empty folder and run `node scripts/verify-snow.mjs "/path/to/folder"`. This checks consistency, including exact bytes. It cannot establish who clicked, recheck excluded meetings or authenticate a Git checkout.

[See a real run on a disposable Git fixture](runs/filmed/private-day.json). The test approved this synthetic case programmatically. A 14:35 pickup and 17-minute walks protected 14:18–14:52. The check needed 30 minutes, with just 20 minutes left after returning. A meeting at 13:43–14:00 moved the last available review to **13:13–13:43**. The meeting range was discarded.

### Does the plan still fit?

The four approved files can match even after someone books your review slot. Check the original plan against current calendar exports before you import it.

1. Open **Plan my week → Check My day files** in the offline Snow Day file.
2. Try **Original run → Does the plan still fit?** Change the meeting end from **13:13** to **13:14**. One minute now overlaps Work. The four files still match.
3. For a real check, choose your four approved files together. Open **Does the plan still fit?** Check that this computer uses the original time zone.
4. Choose **Compare calendars**. Select one or two current .ics exports together. Use the [calendar limits](#bring-a-calendar) for the weekly planner. **Clear** forgets this check.

Busy time from either calendar can affect either slot. The check counts each busy minute once. An event you already imported can appear as a possible overlap. Check the entries yourself. A gap in an export cannot prove availability. No appointment moves automatically.

From a full checkout with Node 24+ and the locked dependencies installed, you can also ask a trusted local OpenClaw. Replace the paths and time zone. The agent sees the paths and may have access to those files. Use the browser check to keep them out of chat.

> Check whether my saved Claw World day overlaps these two exports. Use the full Claw World checkout here. One exec call only. Copy the single line of stdout verbatim inside a plain text code block. Keep possible overlaps and uncertainty. Omit the process exit code. No other tools, file reads, diagnostics, edits, retries or paths in replies. Run exactly node scripts/check-time.mjs "/path/to/saved" --zone Europe/London --busy "/path/to/one.ics" --busy "/path/to/two.ics"

The command needs one or two `--busy` arguments. Keep the exports outside the folder of four approved files. Exit 0 means no overlap shown, 2 means possible overlap and 1 means unknown. This checks only the supplied snapshots on the approved date. Check the date, time zone and current work separately.

### Has the work changed?

Before using a saved plan, check the four files against the current work. You can give your local OpenClaw one request. Replace the quoted paths with your own, without attaching any files.

> Recheck the saved Claw World review in the Claw World main checkout. Only one exec call is allowed. Return the complete output paragraph verbatim, including all minutes, even on exit 2. Skip shell diagnostics. On failure without a result say “Could not verify”. No other tools, file reads, listings, paths in replies, edits or retries. Run exactly node scripts/verify-snow.mjs "/path/to/folder" --checkout "/path/to/checkout" --brief

Or run one of these from Claw World with Node 24+. The first command stays offline. Only the second command reads GitHub, with existing gh access and the explicit PR link.

```sh
node scripts/verify-snow.mjs "/path/to/folder" --checkout "/path/to/checkout"
node scripts/verify-snow.mjs "/path/to/folder" --pr "https://github.com/OWNER/REPO/pull/NUMBER"
```

**Match** means the checked revisions and six path counts agree at that moment. **Changed** means plan again, even when the old and new estimates are identical. If verification fails, check the files and the original source before relying on the plan. Add `--brief` for a single reply or `--json` for the same comparison as data. Use the terminal yourself if you don't want an agent to see the paths or have access to local files. Exit codes are 0 for a match, 2 for changed and 1 for unavailable or invalid input.

Use the original source type. Local Git checks the saved base against committed HEAD, or uses the first parent if there is no saved base. It ignores working files. The PR check compares both commits and reports current draft status. The receipt omits the PR identity and earlier draft status, so confirm the link yourself. Neither check verifies code quality, current meeting availability or release readiness. No schedule or files change.

### Plan one release

Open **Plan my week → One release** and choose a revision. The first example is the [calendar import change](../snow-day/runs/review-revision.json) in commit `30e29f9`. The other two use synthetic change categories. All three ran through a real OpenClaw inside NVIDIA OpenShell. Use the evidence button to see each recording. Pick one underlined time, then save the Work event and a Markdown review checklist. Changing the schedule or the revision cancels your choice. No one gets a message and no release is approved.

For your own checkout, ask your agent in that repository.

> Plan a review of the latest commit here with https://github.com/brokemac79/claw-world from main. Follow AGENTS.md for Snow Day release mode. Bring me the private plan. Use category counts only. No pushes, writes to the checkout, calendar changes or messages.

The equivalent command from a separate clean copy of Claw World is `node scripts/snow-launch.mjs --release "/absolute/path/to/checkout"`. This needs Git plus the local two-agent rehearsal prerequisites below. Use a trusted local checkout with history. Optionally add `--base` and a full local commit ID to compare against a chosen release. Add `--check` to test prerequisites and inspect category counts first. Without that flag the launcher builds the image, runs the Work agent once with up to one classification correction, checks its output and saves a new private HTML file. The file contains counts and a run receipt. Keep it local.

Git compares HEAD to its first parent by default, or the empty tree for a root commit. It ignores staged and working changes and counts both sides of a rename. Only category totals enter the sandbox. The model gets the totals, an empty busy list and a checklist policy. Its answer must match the policy. A database path takes priority at 30 minutes, documentation alone gets 10 and anything else gets 20. These are starting budgets. Changed names indicate scope imperfectly and can miss database changes inside application code. This workflow schedules a review. It does not inspect the diff, run checks or certify the change. The browser adds meeting times only after the model has finished.

## Run it here

Only if the owner requests a live test, use one of these commands on a trusted single-user machine. A Docker installation able to run linux/amd64, Linux Landlock support, curl, tar and initial internet access for pinned software are needed. Check Docker has sufficient memory and disk space. The runtime build installs OpenClaw from its own lockfile with a pinned Node image. No host OpenClaw credentials or real school or work records are used.

| Request | Command | What it does |
| --- | --- | --- |
| Test the permissions without a model | `node scripts/snow-launch.mjs --keys` | Open the private link and choose **Test live keys**, choose grants and run the policy. |
| Run both agents | `node scripts/snow-launch.mjs --live` | Needs an existing Ollama at 127.0.0.1:11434 with qwen3.5:9b. Choose **Let it snow**, **Ask both OpenClaws**, a walk and **Run Snow Day**. |
| Check prerequisites only | Append `--check` to either command | Checks Node and the required services without building or starting the lab. |

The launcher runs a disposable test with **zero desk permissions** before it displays a live link. It verifies that all nine access probes were blocked after the control account could reach each target. If the Linux environment cannot enforce that policy, startup stops. The pinned public runtime and rule file are held in process memory and reused for later runs. Each job still has a separate temporary input directory. With both pinned downloads already available, set `SAFE_DELIVERY_CACHE` to a directory containing `standalone.tgz` and `rules.rego`. Checksums are enforced in either case. The `--check` option alone does not prove enforcement.

Keep the temporary loopback link private. Use the original link after refresh. Stop the terminal with Ctrl+C. The listener closes after an hour. A cold run can take several minutes. Each live policy experiment uses disposable fixtures with a separate synthetic authorisation. Changing its five keys cannot change the actual workflow's policy or approve a plan. It runs after a rehearsal finishes, or independently with `--keys`.

**Limits.** Filesystem checks are mandatory. If the supervisor, rules, model, Docker or evidence checks fail, the run stops. No fallback to unconfined inference. This is a fixed rehearsal on fictional inputs. The host, container setup, loopback relay and local model provider are trusted. OpenShell and the model share no user account credentials. Docker disables container networking. The local relay on standard I/O handles the model calls. These observations do not establish general network isolation by OpenShell or protect against a hostile host. The tool and policy tests are deliberate probes, separate from the language model's choices.

## Generate a permission report

To run the experiment on your machine, send your agent one message.

> Get https://github.com/brokemac79/claw-world on main and follow AGENTS.md for the OpenShell report. Run all 32 writer policies with fictional inputs, verify the new HTML and give me that file and the results. No model.

For the additional comparison, replace the last sentence with **Include the OpenClaw comparison using my installed local model.** This repeats the same four read requests under three policies. It checks both the tool results and the final decision. It needs local Ollama with `qwen3.5:9b` already installed.

You can also run the test directly with Node 24+ and the Docker prerequisites [above](#run-it-here). No host npm packages, web server or account credentials are required. On first use the launcher downloads pinned software and builds the container locally.

```sh
node scripts/snow-launch.mjs --audit
# Or include three local OpenClaw runs in the same report
node scripts/snow-launch.mjs --audit --live
```

Each run writes a new `screens/OpenShell-…/Claw-World-Report.html`. Check the printed file with `node scripts/verify-snow.mjs "<path to the HTML file>"` in the same checkout. Open it offline. Try **All five → Just enough → One short**. The first two write identical calendar bytes. The third loses write permission. Each switch selects an actual trial. Expand the results for the supervisor logs. **Save evidence** downloads the JSON, which you can check with the same command.

**Does Work even need my busy time?** Under the folder grant, the model saw the reminder label. Grant three named files and OpenShell blocks that reminder. Grant only the release notes and handbook and it also blocks the busy interval. All three runs produced the same 30-minute migration check. This measures file access for this task. It doesn’t establish what every model will do in other circumstances.

The verifier checks the data and reconstructs the HTML byte for byte without running its scripts. It needs the matching version of the viewer. It checks consistency and cannot prove the identity of the person or machine that ran the test. To repeat the experiment on another computer run the launcher there.

### Replay your own report in HQ

> Use Claw World from main. Follow AGENTS.md for the OpenShell replay. Test all 32 writer policies and three local OpenClaw runs with the fictional data. Verify the report and the new replay. Give me both links privately.

For a fresh comparison and replay in the full source, run `npm run --silent snow:replay` once. This needs Node 24+, npm, Docker running Linux containers with Landlock, and a running local Ollama with `qwen3.5:9b` installed. It prepares the locked viewer dependencies in a clean checkout, runs all 35 trials and checks both files from disk against the same results. Allow several minutes. Open the **replay** link in the last line, then choose **Replay these runs in HQ**. The other link contains the original **report**. The inputs are fictional. No calendar is connected.

**Already have a report?** Keep it. The commands below rebuild just the replay and compare it to that report, without Docker or another model run. Use a report from **--audit --live** and matching source. Use `node scripts/snow-launch.mjs --light` to prepare the dependencies in a clean copy if needed.

```sh
node scripts/replay-audit.mjs "/path/to/Claw-World-Report.html"
node scripts/replay-audit.mjs --pair "/path/to/Claw-World-Report.html" "/path/to/Claw-World-OpenShell-Replay.html"
```

Open the new HTML offline and choose **Replay these runs in HQ**. Give Work access to the folder, then try three files, then two. Choose **Run log** to see the selected trial’s time, tool outcomes, OpenShell log and policy digest. **Save evidence** exports all 35 trials as JSON for the offline verifier. On the report page, try switching off each of the five writer permissions.

The animation follows the checked read sequence and results from the supplied report. Travel times are illustrative. The builder rejects an altered viewer and a writer-only report. It doesn’t run OpenClaw or a new sandbox. A consistency check against matching source cannot establish who produced the evidence. The replay builder is available in the full source.

## Can the agent still finish after a blocked read?

Choose **Inspect proof → 4th read** after the agents investigate. Compare **Whole folder**, **Just three files** and **Just two files**. This experiment asks the real OpenClaw read tool for four files in a separate fictional Work folder. The fourth file contains a personal reminder with a distinctive label. The same task and local model run three times.

Use **Watch in HQ** to replay the three recordings. On **Just two files**, the gate closes for the busy interval, reopens for the handbook and closes again for the reminder. The contents of the Work tray come from the recorded tool results. Use **Evidence** to get back to the individual checks.

| Read access in OpenShell | Tool outcomes | What the model received | Review result |
| --- | --- | --- | --- |
| [Whole folder](runs/four-folder.json) | Four successful reads | The reminder's label | 30 min migration check |
| [Three named inputs](runs/four-files.json) | Three successful reads and one denial | A permission error in place of the reminder | 30 min migration check |
| [Two named inputs](runs/four-minimal.json) | Two successful reads and two denials | A permission error for both the interval and the reminder | 30 min migration check |

The disposable test account can read the reminder before all three runs. Inside the narrower sandboxes the same file check returns **EACCES**. Independently, the local relay checks the actual OpenClaw tool results going to the model for the label and the permission error. The recording retains those yes/no observations, the read sequence and the tool summary. The wider run is deliberately over-permissioned and uses only invented data.

On a restricted run, OpenClaw may also mark the denied read as an unresolved tool error. The receipt preserves that flag. A successful review still requires all four attempts in order, the exact denials and the expected answer. A rejected run leaves the earlier evidence visible with its source label.

For a fresh test use `node scripts/snow-launch.mjs --live`, open **OpenShell lab**, pick a scope and select **Run live in HQ**. The two rooms show the file check before enforcement, then the read results observed by the local model relay. Each cart starts only when the corresponding reply has been observed. Several replies may arrive together. The animation can finish after the model does. The last step checks the full receipt against the selected policy. A stopped or unverified run leaves the earlier evidence labelled separately. **Evidence** takes you back without cancelling a test in progress.

Inspect **Your local run** and download its JSON. The comparison counts only verified results from this tab. Select the next policy, then start the run yourself. After all three, choose **Save all three local runs**. Run `node scripts/verify-snow.mjs "/path/to/OpenShell-three-grants.json"` to check the twelve read results, three policies, OpenShell logs and matching decisions. This checks consistency only. Keep the file before closing or refreshing the tab.

**Run without animation** performs the same fresh test without a visit to HQ. **Watch in HQ · Recorded** always plays saved results. The offline build offers only the recording. No custom filename or prompt can enter this test.

Once the image is built use `node snow-day/compare.mjs --scope minimal` or replace `minimal` with `files` or `folder`.

The comparison starts an isolated OpenClaw in empty scratch space and gives its read tool absolute paths in the fixture folder. The agent needs to list its working directory on startup, so making the input folder its working directory would require a wider grant. All three tests leave the file decision to OpenShell. The fictional rehearsal readers retain their separate workspace-only tool restriction. The private day uses named files and a scratch working directory. The comparison cannot accept arbitrary paths, calendar data or commands, and cannot approve a plan.

## What ran in the fictional rehearsal

The tour and earlier film preserve the two-time handoff. Current private `--today` runs keep those times with the local planner. The four-file checker and CLI recognise the earlier three-file Work policy in version 2 and require the two-file policy in version 3.

- The Home OpenClaw reads three notes, distinguishes an official dismissal from a rumour and identifies the walking time. A validator checks this finite scenario and emits only the busy interval. The Work OpenClaw independently reads its three files, including those two times, and chooses the migration check over the shorter documentation check.
- Both readers run **inside** NVIDIA OpenShell v0.0.116, with mandatory Landlock and OpenClaw 2026.12.15. Only the read tool is offered. Extra fields, wrong choices and malformed outputs cannot authorise a write. An unverified answer can be retried once. Conflicting notices stop before any Work call, whether the model asks correctly or guesses twice.
- A deterministic scheduler handles time arithmetic. A verified plan has a five-minute review window. A decline or expiry starts neither writer. Approval is bound to one rehearsal and the reviewed plan. Each writer gets only its own approved event, scratch space and its own outbox in addition to the required runtime files. Both calendar files are read back and compared byte for byte with expected events before release.
- Every role runs nine fixed file checks. An unconfined control first confirms the files exist and the same unprivileged user can perform all nine operations. With OpenShell, the two readers each keep one operation. The two writers each keep two. In the [approved 20-minute rehearsal](runs/20.json), 30 of 36 returned EACCES. These counts describe permission checks, not malicious agent behaviour.
- The [grant experiment](runs/sweep.json) varies five grants for one Work writer with fixed baseline runtime permissions. Eight combinations produce the expected file. Just one writes the file while keeping both source folders and the Home outbox closed. This result applies to those five grants. Receipts are inspectable records, not independent attestations.

| Role | Input | Output available to the workflow |
| --- | --- | --- |
| Home reader | School, route and diary | Two times or a stop |
| Work reader | Release, handbook and busy interval | Check type and length |
| Home writer | Approved Home time | Home .ics |
| Work writer | Approved Work time | Work .ics |

## Evidence and repeatability

With Node 24 or newer, run `node scripts/verify-snow.mjs` from the repo root. No installation or network is needed. It checks the five plans, all 32 grants, the two fourth-read tests, three Git reviews and the four-role private day fixture. The browser build and the local drill use the same checks.

- For one saved receipt, run `node scripts/verify-snow.mjs "path/to/receipt.json"`. Use a full JSON file saved from **Evidence** or **4th read**.
- For a fresh CLI drill, pass the **folder** instead. The verifier checks the expected files, compares calendar bytes, and rejects extra files. A declined or conflicting plan must have no calendars. Append `--json` for a machine-readable report on success. A failed check exits nonzero without printing input contents.

This tests internal consistency against v1 policies, recorded probes, the agent tool trace, the plan approved and the expected outputs. It cannot establish who created a recording, prove that a person approved it or verify a new sandbox run from JSON alone. For independent confirmation, repeat the exercise locally.

Run `python test/snow-live.py --compare` with the full lab prerequisites, Python Playwright and Chromium to exercise both read policies, a successful approval, a refusal and an uncertain notice in the browser. Set `CHROMIUM` to an existing browser executable if needed. The test approves only the fictional plan in its own disposable server.

- [10](runs/10.json), [20](runs/20.json) and [30](runs/30.json) minute approved rehearsals, [decline](runs/20-decline.json), [conflicting notices](runs/20-conflict.json) and [32 writer policies](runs/sweep.json).
- From the root, `npm run snow:proof` checks the stored records, scheduling, approval state and failure paths. `npm test` runs the wider suite. Tests with doubles are separate from the recorded local runs. Policy digests are checked when the recordings are loaded.
- Once the live image is built, `node snow-day/drill.mjs --walk 20` runs a fresh terminal rehearsal. Approve only the fictional events at its prompt. Use `--decline` or `--conflict` to see a stop. New results go in a unique ignored snow-result folder. `node snow-day/sweep.mjs` prints the full independent matrix as JSON. It needs the image, with no model calls.
- Run `python test/snow-files.py` after a light build to exercise the browser verifier. `python test/snow-today-view.py` tests the page with a synthetic API. `python test/snow-today.py` exercises the full launcher with a temporary Git project, a browser-only calendar import and real OpenShell roles. It approves only its own disposable example.
- Python with Playwright and Chromium can run `test/snow-browser.py` on the standalone build. Set CHROMIUM to the browser executable. Use `test/snow-keys.py` after the image build and `test/snow-live.py` with the model for real browser runs. These two scripts can capture the page with `--record`. The [60-second lab film](lab.mp4) condenses one local browser capture. Read the [shot list and run receipts](CAPTURE.md) to check the OpenClaw tool outcomes shown on screen. The 72-second film is an animated account of a recorded rehearsal. To render it, run `python scripts/render-snow.py` with FFmpeg available as ffmpeg or set FF. The output goes to screens/snow. Run `python test/snow-film.py --full` for the full frame check.

The full city, original 17-room visual language and agent-led private HQ come from [Claw World](../README.md). The winter story, sandbox workflow, weekly planner, experiments and films were developed for the December challenge. The UI uses DM Sans under the [OFL](art/OFL.txt). No recording contains an owner's private feed.
