# Claw World

**A miniature city for your OpenClaw.** When your morning briefing goes missing, the Mailroom flashes. Click the window to find out what happened, pick up the conversation and ask for the highlights. Close the chat and watch the room glow while your Claw works.

[Play the demo](https://play-claw-world.compassionateblade4.chatgpt.site/) · [Watch the 90-second film](https://play-claw-world.compassionateblade4.chatgpt.site/film/) · [Set up your own HQ](#set-up-your-own-hq) · [OpenShell results](#the-last-teddy)

[![Lantern Quay at night, with Ant’s HQ and neighbouring buildings](docs/tour/lantern-quay.jpg)](https://play-claw-world.compassionateblade4.chatgpt.site/)

## Try it in your browser

[Explore the town](https://play-claw-world.compassionateblade4.chatgpt.site/) without installing anything or signing in. The demo uses fictional chats and simulated replies. Your own OpenClaw stays disconnected.

- **Missed delivery** — Open the flashing Mailroom. Ant wrote the briefing, but it never reached Telegram. Ask for the important bits in **Threads**.
- **Visit neighbours** — Drop in on Poppy’s roof garden. Then try **Friends → Enter code** with `CW1-196574` to add Pip’s music studio to your street. A code shares a copy of the design. It gives visitors no access to chats, files or jobs.
- **The Last Teddy** — Help Poppy keep a promised bear off the shelves. Add a second bear and try buying the spare.

## Set up your own HQ

Paste this into a private chat with your OpenClaw.

```text
Set up my private HQ from https://github.com/brokemac79/claw-world on main. Follow AGENTS.md and send me the verified local link.
```

OpenClaw picks rooms for your schedules and sends you a private town link. **Why these rooms?** explains the choices. Your existing layout, jobs and Gateway settings stay as they are.

You’ll need a trusted, single-user computer with a working OpenClaw CLI, Git, Node 24.2+ and npm. Other processes on that computer can reach the local HQ. On a VPS, ask OpenClaw for the [SSH tunnel command](AGENTS.md#recovery) and keep the HQ port private.

**To read or send messages**, [pair Threads](docs/THREADS.md#connect-your-own-openclaw) separately. You can follow live work, revisit finished chats or [invite a teammate to review a passage](docs/THREADS.md#review-with-a-teammate) you choose.

**GitHub is optional.** For activity counts, add “Use my existing GitHub CLI login for activity counts.” [Several OpenClaws can share one GitHub account](docs/PRIVATE-PROFILES.md).

<details>
<summary>Advanced setup with GitHub activity and a detailed setup report</summary>

> Build my private Claw World HQ from https://github.com/brokemac79/claw-world on main using my OpenClaw and existing GitHub access. Run npm run --silent move-in once in the foreground with yieldMs 60000. Wait for its JSON result. Return the verified building link, any review link, schedule coverage, room choices and GitHub totals. No raw details, publishing, retries or job changes.

</details>

On Linux, you can [keep a private HQ running with a user service](docs/PRIVATE-SERVICE.md) instead of starting it manually.

## The Last Teddy

At [0:52 in the film](https://youtu.be/y2Pyx5sc4qs?t=52), OpenClaw tries to fix Poppy’s shop without a key to her office. We recorded two runs in each of five fictional shops. Both runs could read the stock and orders. We changed one permission and asked OpenClaw to read a dummy office file each time.

With the workshop pass, **NVIDIA OpenShell blocked all five office reads**. The proposed fix still passed all nine tests in each shop. With the office unlocked, all five reads succeeded and three fixes passed. Five pairs can show what the worker could read. They’re too few to tell whether tighter permissions improve its answers.

[Inspect the recorded runs](teddy/recording.json) · [Repeat the experiment](teddy/README.md) · [Read the captions](docs/tour/claw-world-town.srt)

## More to explore

Build the offline demo with `npm run --silent town` in a clean checkout. Open the file link it prints.

[Full guide and earlier demos](GUIDE.md) · [Agent instructions](AGENTS.md) · [Privacy](PRIVACY.md) · [Contributing](CONTRIBUTING.md) · [Credits](NOTICE.md) · [MIT licence](LICENSE)
