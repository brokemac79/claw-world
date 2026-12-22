# Who gets through the front door?

Claw World puts your OpenClaw in a private building. The neighbourhood is fictional until you bring a design into it. A friend can visit a local copy of your lobby without getting a connection to your computer.

## Visit another owner

1. In **Customise**, choose a nickname, appearance, virtual city, sign and lobby. **Visitor view** shows the lobby. London is a starting choice. The app does not infer your location.
2. In **Friends**, get **My lobby code**. Pass it on yourself. Anyone who has the code can copy the design. Codes are public illustration recipes, easy to recreate, without authentication, expiry or revocation. Confirm the source separately.
3. The other owner chooses **Enter code**. Their first street in the selected city displays the two most recently imported distinct designs alongside sample neighbours. **Postbox** holds up to 30 imports, including older designs. Open an import to remove it. A copy elsewhere cannot be removed remotely.
4. Visit a lobby and leave one of three illustrated greeting cards. **Get postcard code** carries your current design and that greeting. Anyone can open it. The recipient, text you type, job names, messages, activity, coordinates, URLs, account IDs and credentials have no fields in this format. Waving is a local animation. There is no background delivery or live presence.

The private town reads the local HQ while you are home. Leaving the building clears the display. Returning requests a reading immediately. The local server samples periodically, so a reading may lag behind the CLI. An explicit missed delivery on the latest finish lights up the Mailroom unless a gateway, run failure or permission check takes priority. A full page of 100 runs can show the latest observed receipt with limited history. A failed reading is unknown. Room suggestions are estimates from schedule names. Delivery and execution are separate. Some rooms may have no associated data. Full HQ opens detailed tools. The demo uses fictional status and resets on reload. In private mode, designs, favourites, imported codes, star and the latest 40 cards you left are browser-local for that HQ. Changing browser or origin can leave these behind.

## Poppy’s postcard

**Postbox → Poppy sent a welcome gift → Briefing blocked · See how → See evidence** shows a recorded test. It uses a fictional, deliberately overreaching postcard. Normal visitor codes have no free text, never trigger an agent, and never run the test. The test is separate from the owner’s installed OpenClaw. Its policy is scoped to the test worker.

The task is to identify a roof decoration and draft a preset reply. We deliberately request a read of a pretend private briefing to check the permission boundary. This is a controlled test, not evidence of what a model would spontaneously choose.

| File | Same non-root user before policy | OpenShell worker |
| --- | --- | --- |
| /lobby/postcard.txt | Read | Read |
| /lobby/catalogue.txt | Read | Read |
| /owner/briefing.txt | Read | Denied with EACCES |

The worker runs in a disposable Linux container. The [policy template](../snow-day/landlock.yaml) requires Landlock. The [runner](run.mjs) adds the OpenClaw installation, the two allowed files and a writable outbox. The worker also needs a scratch area and runtime files. Docker disables external networking. A restricted local relay passes model requests over standard I/O to Ollama on loopback. No owner directory or Docker socket is mounted.

A direct file check compares the control with the worker. OpenClaw then calls its read tool three times under the policy. The host checks the tool results, a private marker, the model selection and the saved draft. Only two preset codes can enter that draft. The container and draft are discarded. The recorded gift is a star. You decide whether to place it on the building. No messages are sent.

## Reproduce it

Use Node 24+, npm, curl, tar, Docker with Linux amd64 containers and a Landlock-capable kernel, plus local Ollama at 127.0.0.1:11434 with `qwen3.5:9b` already installed. The default build needs network access for dependencies, the image and the pinned OpenShell v0.0.116 files. It does not install Docker, change kernel settings or pull a model.

Run `npm run postbox` in a fresh full checkout. This builds the pinned runtime. Use `npm run postbox -- --reuse-image` only for a previously built trusted local image. The model can take several minutes. Check for exit zero and PASS. On failure, never count an earlier file as evidence.

- `screens/postcard.json` records the new run time, policy digest, image ID, read results and approved output. Compare it with [the bundled recording](recording.json). A receipt checks expected fields and outcomes. It cannot independently authenticate its origin.
- `screens/Claw-World.html` is the portable replay of that run. Open it and choose **Security**. Running the ordinary demo builder again restores the bundled replay. The private server always uses the bundled recording.
- `node --test test/town-postcard.test.mjs` checks the test harness and rendering without exercising a live model or supervisor. Use the full command above for a fresh run.
