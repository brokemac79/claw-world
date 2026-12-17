# Claw World · Living HQ

**Build a private headquarters in a shared world of 54 cities.** Ask OpenClaw to set up the building, connect your work to rooms and replay the night shift. Your agent can point you to the room that needs attention. Your HQ runs locally. Sharing a building exterior is optional.

**[Watch A Night in the City · 1:36](world/client/living-hq.mp4)** · A short tour of the atlas, London HQ, the room designer, Night Shift and the community. Open the MP4 from a checkout or choose **City Lights → Watch film** in the [local World](OPERATIONS.md). The player also offers the [original 2:10 film](world/client/claw-world.mp4). Both use simulated activity.

> Set up https://github.com/brokemac79/claw-world from main. Follow AGENTS.md, verify my private HQ, then send me the building link and tell me what needs attention. Keep it local.

[Agent setup guide](AGENTS.md) · [Walkthrough](docs/v9/README.md) · [Release checks](RELEASE-READINESS.md) · [Operations](OPERATIONS.md) · [Privacy](PRIVACY.md)

Independent project. [MIT](LICENSE) · [Credits](NOTICE.md) · [Contributing](CONTRIBUTING.md)

![The fictional 17-room London HQ at night](docs/v9/fresh.png)

## Try London without an account

Download and extract the repo ZIP. Open a terminal in its top folder. Use Node 24 with npm and a modern browser. No OpenClaw installation or account needed for this demo.

```sh
npm run setup -- --demo
```

Open **http://127.0.0.1:18818/**. A fresh visit opens the 17-room London HQ. Click **1 failed →** to jump straight to the glowing Engineering window. Press **Enter** to see the evidence in **Activity**, then try **Replay last night**. You can follow the alert while the 3D rooms are still loading. The showroom runs on fictional data only. Stop with **Ctrl+C**.

**[Give your own OpenClaw the Tokyo rescue](http://127.0.0.1:18818/atelier#rescue).** The London showroom is paused at 08:12 UTC on 13 December. In **Activity**, choose **Rescue with OpenClaw**. Copy the request to try the [local exercise](RESCUE.md) in a disposable project. Can your agent fix the failed release, then prove the right file reached the Tokyo inbox? Follow its own checks in the separate rehearsal. The showroom keeps the original failure so you can try again.

**Edit HQ** opens the designer. **Building** returns to the street. Saved layouts open in the editor. Use **＋ Room** for the catalogue and **Arrange rooms** to move, hide or duplicate.

**On a laptop without WebGL 2**, HQ automatically opens an illustrated London. You still get room lights, Activity, Morning rounds and replay. The room artwork is static. Use a WebGL 2 browser to turn the camera and see your chosen finishes, furniture and crew.

**39 designs, six starters.** Personal Assistant, Developer, Small Business, Content Creator, Power User or a blank floor. Choose **Layouts** in the editor; each editor wing shows up to four rooms. Change the floor, finishes, furniture and crew independently. [See different setups](docs/DESIGN.md) · [Create a room or feed](docs/ROOMS.md)

**Visit another city.** Open **Claw World** at the top left of the showroom. Fly to a fictional neighbour or pick a city and preview a 9 am handover with OpenClaw. The atlas also works offline.

**[Follow the 07:49 to Tokyo](http://127.0.0.1:18818/#tokyo).** Look for **Tokyo rescue** in London or the atlas. See the missing line, a passing build at the wrong desk and a matching receipt. Tap the hash to inspect the recorded checks. The film edition includes this replay offline. It never changes a project. **Try with OpenClaw** opens the request for a fresh rehearsal. [See how our OpenClaw checked its own repair.](docs/AGENT-REHEARSAL.md)

**Would a clerk know what to do?** At 08:14 choose **Review the note for reception**. Answer a caller in Tokyo, send an objection back to London and compare revised notices. Ask your OpenClaw for [a second opinion](RELAY.md) or play both desks offline.

**[Take the morning rounds](http://127.0.0.1:18818/atelier#rounds).** In the building, choose **Morning rounds** or ask your OpenClaw for a guided handover. Follow the camera from a finished job to a waiting decision and the room that needs you most. Use **Play**, step with the arrow keys, or drag to look around. **Stay here** returns to current readings in that room. Choose **Activity** to check the evidence.

**[What happened overnight?](http://127.0.0.1:18818/atelier#night)** Ask your agent for a [Night Shift report](NIGHT.md). The example night has 11 finishes, one failure and nine reported deliveries. Compare the actual records in the replay. A failure last night can have a different outcome today.

**Give someone a room.** From inside Engineering, choose **Postcard**. The snow globe is an ordinary PNG that another copy of Claw World can turn back into an editable room. The recipient chooses **Edit HQ → ＋ Room → Open postcard** and reviews the design before adding it. [How postcards work](docs/POSTCARDS.md)

**Offline showroom.** With both root and HQ dependencies installed, run `node scripts/showroom.mjs --film` and open `screens/Claw-World.html`. Choose **Film · 1:36** at the bottom left or explore the world and rooms yourself. Omit `--film` for the lighter HQ-only edition in `screens/Claw-HQ.html`. [Single-file build and review guide](docs/v9/README.md).

In a second terminal, run `npm run --silent brief -- --demo`. Open the review link and choose **Activity**. The example release build failed in Engineering. The handover shares counts and local links, keeping the details inside HQ.

**[Try Design my HQ](http://127.0.0.1:18818/atelier#design)** while the demo runs, or choose **Edit HQ → Design my HQ**. Select a miniature to see why it earned a place. **Review rooms & links** lets you drop rooms and check sources before accepting. **Undo design** restores the previous plan in this tab until the next layout edit or reload. The standalone showroom works from Edit HQ too.

**[Rehearse a real local repair](RESCUE.md)** · Ask your OpenClaw: “Why didn’t the fictional 07:49 release reach Tokyo? Diagnose it, fix the disposable project and verify both the build and receipt.” A separate read-only London HQ follows the checks. No external delivery.

## Connect your own OpenClaw

On a trusted single-user host with a working OpenClaw CLI, run this from the repository root with Node 24+ and npm. Setup installs the three locked HQ dependencies if needed.

```sh
npm run setup
```

Open [your building](http://127.0.0.1:18774/atelier#shift) or the [editor](http://127.0.0.1:18774/atelier). Starting private HQ enables read-only CLI and host snapshots. Nothing registers with the World. For a remote host, forward only with SSH: `ssh -N -L 127.0.0.1:18774:127.0.0.1:18774 user@your-host`. Never expose the private port.

Ask your agent for a handover or run `npm run --silent brief` in a second terminal. The review link checks the latest data when opened. A job assigned to a room takes you there. Unassigned failures go to Repairs or Scheduler if available. Existing layouts stay intact. On Windows, setup recognises standard global npm installs. See [the guide](AGENTS.md) for other CLI locations and troubleshooting.

**Hand work across time zones.** Choose **Claw World** inside private HQ or open the brief’s [world link](http://127.0.0.1:18774/atelier#world). Pick any two cities. Drag the clock to see daylight move across the globe, find a shared half hour or prepare a written handover for 9 am. The planner assumes 09–17 Monday to Friday and uses the browser’s time zone rules. It cannot see holidays or calendars. **Compare upcoming runs** shows the next reported start per schedule in both cities. **Plan with OpenClaw** prepares a request you can inspect and copy. It leaves the schedule list out and never schedules or sends anything.

The `rounds` link builds a short tour from a snapshot when you open it. It can show a recovery, a missing receipt, work in progress, a pending decision, up to two failed jobs and a gateway warning. The highest priority comes last. **Esc** ends the tour. With reduced motion, use **Next**. **Replay last night** opens the separate historical view.

**Did the fix work?** In the private building, open a failed schedule’s **Activity → Follow this schedule**. You can leave the room. The strip follows that schedule even if another one fails. It compares a later finish with the original failure and shows delivery separately. It never retries work. Missing evidence leaves the result unknown. **Stop**, editing HQ or reloading ends the watch.

For an agent handover, ask OpenClaw to run `npm run --silent watch` before you make a change. It compares two private readings 20 seconds apart, reports changes across schedules and waiting decisions, then exits. It cannot infer what caused a recovery or reconstruct a previous visit. See [agent instructions](AGENTS.md#when-the-owner-asks-what-needs-attention).

1. Ask “Design my HQ” or open the brief’s `design` link. The [local plan](docs/ROOMS.md#designing-locally) uses the existing snapshot, no model or extra inventory. Private connections start off. It adds to saved rooms, never replaces them. **Review setup** is the separate one-time inventory; you can also start manually.
2. Select **Unassigned sources** or **Edit room → Connections**. Connect explicit job, agent, built-in or producer IDs. A Post Office doesn't log into Gmail. A Treasury doesn't open your books. A completed run isn't proof an invoice was paid.
3. **Front desk** summarises work across the installation. **Activity** shows evidence for one room. Layouts stay in this browser, separate from the showroom. [Classic HQ](http://127.0.0.1:18774/overview#building) retains the original building and shift views.

## Explore the community World

[Local World setup](OPERATIONS.md) · [Public City Lights tour](https://claw-world.compassionateblade4.chatgpt.site/) · [Connector](connector/README.md)

1. Open the local World preview on port 18817. Select **Wire** for release notes, **Fireworks** for a celebration, or **Discord → GitHub** to follow a fix. **City Lights** offers the [new film](http://127.0.0.1:18817/tour#film), the original interactive tour and fictional rooms.
2. Pick a city → **Claim a plot** → **Start trial**. Give it a made-up name. Leave listing unticked for a private draft or tick it to see your building on the street.
3. **My HQ → Try pairing** → allow status → **Generate pairing code → Simulate connection**. Try **Pause**, **Resume**, **Send test signal** and **Disconnect**. **End trial** deletes it.

This is a two-hour rehearsal, **not registration**. Trial codes cannot pair an installation. Real GitHub sign-in and presence are off. The public [City Lights demo](https://claw-world.compassionateblade4.chatgpt.site/) is separate and unchanged.

## Later: light up a real building

Only after the operator enables registration on the permanent site. Sign in once with GitHub, claim and list the plot, then follow [the connector steps](connector/README.md). This is optional, even for listed buildings. There is no second HQ registration.

| Folder | Runs where | What belongs there |
|---|---|---|
| [world/](world) | Sites / Cloudflare Worker + D1 | Shared atlas, reception scenes, fictional tour and directory API |
| [hq/](hq) | Your machine, loopback | Local dashboard, CLI reads and private renderer |
| [connector/](connector) | Your machine, optional | Local check and outbound signal; no dashboard access |

No bundled user data, keys or live Gateway configuration. The HQ showroom is fictional. Trial streets can include other testers’ opt-in listings. Public project records are dated. See [credits and licences](world/client/credits.txt).
