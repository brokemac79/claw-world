---
name: claw-afternoon
description: "Fit a Git commit review around pickup. Create a private offline Claw World draft for a local checkout, leaving calendar imports and approval to the owner."
user-invocable: true
metadata: {"openclaw":{"requires":{"bins":["node","git"]}}}
---

This skill lives in the agent workspace under `skills/claw-afternoon`. Run exactly one command from that workspace. The script path is fixed. Only the value of --draft is the owner's project. Never search for a script, change folders, open the project yourself or read calendar files.

```
node "./skills/claw-afternoon/Claw-World-Draft.mjs" --draft "/absolute/path/to/project"
```

- Use only for a direct private owner request. If the local checkout root is unclear, ask. Quote paths safely and use Node 24+ and Git.
- If the owner supplied a date, pickup time, walk or deadline, append the corresponding flags. For example `--date 2027-01-18 --pickup 15:30 --walk 10 --deadline 16:00`. Use local dates and 24-hour times. Omit any missing flags. Never compute or pass an earliest start. The planner finds the slot. Arguments can be visible to other local processes.
- Return the exact file link on the last line privately. The owner can edit the estimate and decide on this computer. Nothing has been imported. Stop on any error. No installs, extra commands, uploads, approvals or calendar changes.
