# Claw World private planner

This package runs locally with Node 24+. It includes prebuilt pages. Local Git inputs need no npm install, GitHub login or separate Claw World checkout. The full city lives at https://github.com/brokemac79/claw-world.

## One prompt for your OpenClaw

> Use Claw-World-Desk.zip to make an offline draft from the last commit in this project. Extract it to a new private folder outside my checkout. Follow its AGENTS.md. Pickup tomorrow at 14:30, 20 minutes each way. Finish the review by 15:00. Send me the private file link and leave the decision to me.

Use an appropriate local date and times. Git needs local history. The draft is a snapshot. It contains your timing and category counts. Keep the file private.

## Instructions for OpenClaw

Run from the extracted folder alongside this file. Never install packages, move the output into the project, change a Git checkout, deploy, send messages or open a calendar. Use a trusted, single-user computer. Keep private paths and links on that computer. Never put a credential in a message.

For an **offline draft**, resolve the requested Git project to its absolute root. Ask only if the target is unclear. Pass the requested local date and timings, replacing the example values.

```sh
node scripts/snow-launch.mjs --draft "/absolute/path/to/project" --date 2026-12-23 --pickup 14:35 --walk 17 --earliest 09:00 --deadline 15:12
```

The command validates Git, the date, times and revision. Read the last line of output. Verify the exact HTML file there and return that exact private link. It is under **this kit’s screens folder**. Do not look for it in the target checkout. Stop here. The owner can change the duration, add busy times, review the plan and choose downloads. This path is offline and does not run a model or OpenShell.

## Recheck an approved plan

Use the original four files, kept together in a separate folder. Run `node scripts/verify-snow.mjs "/path/to/folder" --checkout "/path/to/checkout" --brief`. For an explicit PR request only, replace the checkout option and its value with `--pr "https://github.com/OWNER/REPO/pull/NUMBER"` using existing gh access. Run this command once. Return its single line for a match (exit 0) or changed scope (exit 2). If unavailable (exit 1) say “Could not verify” and stop. No other tools, file reads, paths in replies or retries. A new commit requires a fresh plan even if the estimate stayed the same. This checks committed scope once. Verify the PR identity, current schedule and tests separately. Never upload the files or return private details.

## Optional live requests

Use only the mode the owner requests. Check prerequisites by adding `--check` first. Stop on failure and report the missing requirement. Never install a model or switch to an offline run on someone’s behalf.

- For a **live private plan**, use `--today` instead of `--draft` with the same project and timing options. Present the original private link on this computer. It expires in one hour. The owner enters meeting times and decides on approval in the browser. Ctrl+C stops the server.
- For a **live plan for a GitHub pull request**, replace `--today "/absolute/path/to/project"` with `--pr "https://github.com/OWNER/REPO/pull/NUMBER"` using the owner's exact link and existing gh access. The link can appear in shell history. Use open GitHub.com PRs with 1–500 files, including drafts. Only PR metadata and changed paths are fetched. Work receives counts and review rules. Recheck and approve any changes. Never request credentials, download code or post to GitHub.
- For a **fresh permission report**, run `node scripts/snow-launch.mjs --audit` with fictional inputs. Add `--live` only to include all three OpenClaw trials. Check the result with `node scripts/verify-snow.mjs "/absolute/path/to/report.html"` before returning it. Verification checks contents and cannot authenticate their origin.

All live modes require Docker running Linux containers with Landlock, curl and tar. The first build downloads the pinned runtime and agent dependencies. Each agent run also requires Ollama running locally with qwen3.5:9b. The host and local model are trusted. Docker denies external networking to the guest. A dedicated relay carries model requests. For a private plan, Home reads the timing and route details. Work reads only the work categories and review rules. The local scheduler finds the slot. No test or release is run.
