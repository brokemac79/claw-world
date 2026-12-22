# Security

Use the private service only on a trusted, single-user computer. Loopback and browser origin checks do not protect against local users or processes. Never proxy or publish it. Use an SSH local forward for a remote machine, keeping the same port. The optional agent connector runs separately and has no reason to read the dashboard.

Send a private report to the repository owner via GitHub private vulnerability reporting if enabled, or a trusted private contact channel. Do not open public issues containing exploit details, real personal data or secrets. Reproduce with fictional fixtures. Disconnect a compromised connector, revoke its pairing and rotate exposed credentials through the provider.

[Data boundaries](PRIVACY.md) · [Operator checklist](OPERATIONS.md)

## Local experiment image

Snow Day, Postbox and The Last Teddy share [one Docker build](snow-day/runtime/Dockerfile) for fresh experiments. The browser demo replays recordings. Private HQ uses your installed OpenClaw CLI.

The r2 image uses npm only in the build stage. The offline workers use OpenClaw's read tool and need no package installer. A [local package with no exports or executable](snow-day/runtime/no-installer/package.json) replaces OpenClaw's dependency on npm so its bundled installer libraries never enter the guest. The runtime lockfile also pins the file matcher and HTML parsers. This is a dedicated experiment image, unsuitable for installing plugins or running a general gateway.

Rebuild older cached images from the current source. Use the [workshop instructions](teddy/README.md) for a new run. Keep the image IDs in prior recordings intact.

Check all three lockfiles when reviewing dependencies. Run `npm audit --package-lock-only --ignore-scripts` in the repository root, `hq` and `snow-day/runtime`. These checks cover npm advisories. Review the base image and your host CLI separately.
