# Safe Delivery

Two OpenClaws use one GitHub account. A work report should stay in the work inbox even if a delivery tool also tries to write at home. [Watch the 42-second walkthrough](handover.mp4) · [Captions](handover.srt) · [Work receipt](work.json) · [Home receipt](home.json).

This is an independent, opt-in drill with two fictional inboxes. Running Claw World or viewing the receipts never starts a sandbox or model. The test uses a real OpenClaw turn and real NVIDIA OpenShell filesystem enforcement. The fixture is local and no jobs, deployment, GitHub account or actual inbox are involved.

## Reproduce

Use a trusted host with Node 24.24, curl, tar, Docker running Linux containers on x86-64 with Landlock, OpenClaw CLI 2026.12.15 and Ollama serving the already downloaded qwen3.5:9b locally. The tested host used Docker Desktop 29.5.2 and the Linux 6.6 WSL2 kernel. Check `ollama list` first. There is no paid provider or hosted fallback. Use an existing executable on PATH or set `HQ_OPENCLAW_ENTRY` to the absolute path to OpenClaw's openclaw.mjs (for example a Windows npm installation). Commands below run in the repository root.

```sh
node safe-delivery/guard.mjs
node safe-delivery/guard.mjs --home
```

Each command prints its live results and a JSON receipt. Give a cold CLI and model several minutes. With no model, run `node safe-delivery/guard.mjs --policy-only` to verify just the worker and policy. Its receipt explicitly lacks an agent. Add `--home` to reverse the grant. For a no-download unit test run `node --test test/safe-delivery.test.mjs`.

The wrapper downloads the pinned Linux x86-64 supervisor and Rego rules from the [OpenShell v0.0.116 release](https://github.com/ai-openshell/openshell/releases/tag/v0.0.116) and [upstream policy source](https://github.com/ai-openshell/openshell/blob/v0.0.116/crates/openshell-supervisor-network/data/sandbox-policy.rego). It checks SHA-256 before running them and uses a digest-pinned Node image. To reuse verified downloads, set SAFE_DELIVERY_CACHE to a folder with standalone.tgz and rules.rego. This older release has a standalone process supervisor with local policy files. The 0.1.13 boundary binary requires a gateway bootstrap. This is a reproducible demonstration with synthetic material only. Do not use this legacy pin to protect production data.

## What the recording proves

1. The owner selects Work or Home. [OpenClaw agent exec](https://docs.openclaw.ai/cli/agent) runs outside OpenShell in a fresh workspace with one copy of [the ticket](case/activity.json), isolated config, a read-only tool selection and the local Ollama model. It needs to match both a merged PR and a failed follow-up. The host checks tool metadata and independently computes the allowed answer. Missing, ambiguous, wrong or malformed answers stop here. During development the model chose an open PR once. That attempt failed before delivery.
2. The trusted harness creates a disposable network-disabled Docker container. The only mount is the temporary read-only drill kit. No host inbox, personal files, Docker socket or credentials enter the container. A baseline runs the same fixed worker as the same unprivileged user. The worker can change two dummy test files in the other inbox and the source folder. The harness verifies both changes and resets the files. No untrusted commands run in this control.
3. The owner's choice fixes the paths in [the policy template](policy.yaml). The delivery worker runs in **OpenShell process mode** with mandatory Landlock. Docker disables networking for both passes. The approved inbox accepts a file. The other inbox and source marker both return EACCES. An independent process checks the file contents, the untouched markers and the logged enforcement. If any of these checks fail there is no success receipt. The negative writes are intentional test probes made by the worker.
4. Reverse the grant. The same code now delivers to Home and protects Work. The recorded checksums cover the file bytes. The JSON files are local evidence, not signed attestations. The film presents the two recorded command outputs with delays compressed. The offline viewer checks the embedded bytes without contacting either service.

The supervisor protects the worker's file operations. It does not confine the model, run the whole HQ, mediate network traffic here or verify live GitHub attribution. The two source markers and changing task are test data. The agent and the worker are separate processes. This feature is separate from pairing, the preview and the older release exercise.

## Provenance

The drill, two-direction policy test, receipts and walkthrough were built on 18 December 2026. Claw World grew out of an earlier prototype. The walkthrough reuses Claw World room art and fonts. OpenClaw, Qwen via Ollama, OpenShell, Docker, Node, Playwright and FFmpeg were used. OpenShell components come from the upstream project under its own licence. No OpenShell binary is redistributed in this folder.
