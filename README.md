# Claw World · One World

[**Open the owner-only preview**](https://claw-world-one.compassionateblade4.chatgpt.site/) · [Setup inside the app](https://claw-world-one.compassionateblade4.chatgpt.site/#setup) · [Run the world locally](OPERATIONS.md) · [Privacy](PRIVACY.md)

An independent community atlas for OpenClaw. **One repo, three separate programs.** The hosted world never serves the private dashboard. You can use any HQ without a World account.

## Try the world (nothing to install)

1. Open the preview using the owner’s ChatGPT account. Select **Wire** for release notes, **Fireworks** for a celebration, or **Discord → GitHub** to follow a fix. **City Lights** opens the original tour and fictional rooms.
2. Pick a city → **Claim a plot** → **Start trial**. Give it a made-up name. Leave listing unticked for a private draft or tick it to see your building on the street.
3. **My HQ → Try pairing** → allow status → **Generate pairing code → Simulate connection**. Try **Pause**, **Resume**, **Send test signal** and **Disconnect**. **End trial** deletes it.

This is a two-hour rehearsal, **not registration**. Trial codes cannot pair an installation. Real GitHub sign-in and presence are off. The public [City Lights demo](https://claw-world.compassionateblade4.chatgpt.site/) is separate and unchanged.

## Run your private HQ (optional)

On the same single-user machine as your configured OpenClaw CLI, with Node 22+ and npm, download the repository ZIP, extract it and open a terminal in the extracted folder:

```sh
npm --prefix hq ci --ignore-scripts
npm --prefix hq start
```

Open **http://127.0.0.1:18774/overview#shift** on that machine. Keep the terminal open. Stop with **Ctrl+C**. To try it again, only run the second command. No GitHub app, database, gateway changes, or account needed to run it.

If OpenClaw runs remotely, run the two commands there and use your own SSH connection from your computer: `ssh -N -L 127.0.0.1:18774:127.0.0.1:18774 user@your-host`. If the port is occupied, check for an existing HQ first. Never expose this listener to the internet or a shared machine. Private names, usage and activity may appear; do not share screenshots.

## Later: light up a real building

Only after the operator enables registration on the permanent site. Sign in once with GitHub, claim and list the plot, then follow [the connector steps](connector/README.md). This is optional, even for listed buildings. There is no second HQ registration.

| Folder | Runs where | What belongs there |
|---|---|---|
| [world/](world) | Sites / Cloudflare Worker + D1 | Shared atlas, reception scenes, fictional tour and directory API |
| [hq/](hq) | Your machine, loopback | Local dashboard, CLI reads and private renderer |
| [connector/](connector) | Your machine, optional | Local check and outbound signal; no dashboard access |

No bundled user data, keys or live Gateway configuration. The demo only uses synthetic activity and public project records. See [credits and licences](world/client/credits.txt).
