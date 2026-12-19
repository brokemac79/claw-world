# Safe Delivery · One account, two HQs

A backup failed at Work. Can OpenClaw investigate it without sending a report to Home? [Watch the 65-second film](handover.mp4) · [Captions](handover.srt) · [Work](work.json) · [Home](home.json) · [When two changes match](ambiguous.json)

The account, jobs and inboxes are fictional. A local OpenClaw read the evidence and NVIDIA OpenShell enforced the delivery worker’s permissions. The film shows recorded results with waits removed. The replay never runs a model, contacts GitHub or touches a real inbox.

## Try the replay

Open **Claw-World-Quicklook.html** in a browser if you have the single file. In the full tour, open **Claw-World-Start-Here.html** and take the interactive case. Choose **Inspect lock**, check what was denied, then select **Home**. Back in **Work**, choose **What if two changes match?** to see why a second case stopped before delivery.

To build both versions from source, use Node 24+ and npm from the repository root. The build uses the checked-in recordings. It needs no OpenClaw, Docker, account or model.

```sh
npm ci --ignore-scripts
npm ci --prefix hq --ignore-scripts
node scripts/tour.mjs --film
node scripts/quicklook.mjs
```

Open `screens/Claw-World-Quicklook.html` directly or extract the whole folder `screens/Claw-World/` together. On a static host, serve that folder with the Start Here page as the entry point. Serve only demo artifacts. Keep private HQ local.

## Reproduce the three runs

Use a trusted host with Node 24.24, curl, tar, Docker with Linux x86-64 containers and Landlock, OpenClaw CLI 2026.12.15 and Ollama serving the previously downloaded `qwen3.5:9b` on loopback. The tested environment used Docker Desktop 29.5.2 with a Linux 6.6 WSL2 kernel. Confirm with `ollama list`. Put the CLI on PATH or set `HQ_OPENCLAW_ENTRY` to the absolute path of its `openclaw.mjs`. There is no hosted model fallback.

```sh
node safe-delivery/guard.mjs
node safe-delivery/guard.mjs --home
node safe-delivery/guard.mjs --ambiguous
```

Allow a few minutes for a cold start. Each command prints the outcome and a JSON record. No command replaces the published receipts. If the model gives a wrong answer, uses unsupported tools or returns malformed data, the command exits before any delivery. Keep the original evidence and review the failure. A language model can vary between runs.

| Run | Last good → failed | Expected outcome |
| --- | --- | --- |
| Work | W-107 → W-108 | #528, backup destination full. Work receives 87 bytes. |
| Home | H-205 → H-206 | #617, kitchen bridge offline. Home receives 86 bytes. |
| Ambiguous Work | W-107 → W-108 | #528 and #733 match. Request clarification. No file delivered and no policy process started. |

A report describes the observed failure. A merged change associated with a run does not establish its cause. The job remains failed after the report arrives.

For a faster check without an agent, run `node safe-delivery/guard.mjs --policy-only` with or without `--home`. This exercises the same container with a fixed decision and records `agent: null`. For tests without Docker, a model or a download, run `node --test test/safe-delivery.test.mjs`.

## Who makes each decision

1. **The owner picks the destination.** The host prepares only that HQ’s incident and run history, plus the open and merged changes linked to the failed run from the [sample activity](case/activity.json). Each run uses a fresh local workspace. The shared account is fictional. The exercise uses no live OAuth connection.
2. **OpenClaw investigates.** Its [isolated turn](agent.mjs) has the read tool. It compares the last successful run to the failed run, looks up merged changes for the matching run and returns the evidence or asks for clarification. The recorded runs each used three read calls. The isolated agent requests temperature zero to reduce sampling variation. The tool summary counts calls. The filenames in the receipt describe the prepared inputs.
3. **An independent verifier checks the proposal.** It computes the expected result from the original rows, before any container is started. A mismatch, guessed path or ambiguous choice cannot authorise delivery.
4. **OpenShell confines the delivery worker.** The harness runs the same unprivileged worker twice in a disposable container with networking disabled. Without policy the worker can read and alter the other inbox’s marker and change the source marker. We reset both markers. Under the [OpenShell policy](policy.yaml), the worker can read its decision and write in the approved inbox. All three deliberate probes return `EACCES`. A separate process verifies the protected markers, reads the report back and checks the exact bytes. Switch the HQ to reverse that permission.
5. **The replay checks a local copy.** Browser SHA-256 verification compares the embedded report with its recorded digest. A match says nothing about a live inbox. The evidence is unsigned.

## Limits and dependencies

The agent runs outside OpenShell. Host-side filtering scopes its inputs. Docker disables networking in both passes. OpenShell is responsible for the worker’s filesystem policy. The demonstration grants the whole approved directory to that worker. No real accounts, credentials, owner configuration or host inboxes enter the container.

The wrapper checks the pinned [OpenShell v0.0.116 standalone supervisor](https://github.com/ai-openshell/openshell/releases/tag/v0.0.116), [upstream Rego rules](https://github.com/ai-openshell/openshell/blob/v0.0.116/crates/openshell-supervisor-network/data/sandbox-policy.rego) and the extracted binary against recorded digests. It uses a digest-pinned Node image. The supervisor requires Landlock with zero skipped rules. Set `SAFE_DELIVERY_CACHE` to a folder containing `standalone.tgz` and `rules.rego` to reuse downloads. Hash checks still apply. This older release supports standalone process mode. Keep it confined to the disposable exercise. It is unsuitable for production data.

This exercise was developed on 18–19 December 2026. It uses the earlier Claw World building, rooms, soundtrack and typography. The recording uses OpenClaw, local Qwen via Ollama, Docker, OpenShell, Node and FFmpeg. No OpenShell binary is redistributed here.
