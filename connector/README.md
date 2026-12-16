# Optional status light

**Not for the private ChatGPT rehearsal.** That Site requires owner authentication and deliberately rejects device pairing. Use **Simulate connection** there. Never give a connector a ChatGPT login, browser cookie or GitHub secret.

For a future device-accessible HTTPS world:

1. On the machine that runs OpenClaw, check Node 22+ and the configured CLI are available. Read `beacon.mjs`. Verify the World address with the operator.
2. In the World sign in, list a plot, then **My HQ → Connect OpenClaw → Generate pairing code**. Enter it only at the hidden prompt. It is single-use and expires after 10 minutes.
3. From this repo's top level (replace the example address with the verified origin, no trailing slash):

```sh
node connector/beacon.mjs pair https://world.example.org
node connector/beacon.mjs once
```

Check the building lights up. For foreground checks every 15 minutes run `node connector/beacon.mjs run` (Ctrl+C stops). A successful local Gateway RPC status check sends an authenticated empty POST; its output is never uploaded. The distinct device secret lives under the local XDG config directory in `claw-world-beacon/pair.json`, mode 0600.

Use **My HQ → Pause** to hide status immediately, or **Disconnect** to revoke the device. Resume needs a fresh check. On Linux, optional user-service commands are `install`, `status`, `pause`, `resume` and `uninstall` in place of `once`. Local pause only stops future checks. Stop any foreground copy first. Uninstall attempts revocation and removes local managed files; use Disconnect if offline. Never share the pairing file or paste secrets in chat.
