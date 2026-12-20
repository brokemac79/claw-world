# Where did this schedule go?

In private personal HQ, open **Why these rooms?** using the header or **Find** (also on phones).

- **Browse by room** groups direct connections by their current visible room. The group with the most uncertain titles comes first. Expand a group to see its schedules, including possible topics where clues disagree.
- Type part of a schedule title or room name. A single result shows its destinations immediately. If several match, choose a row first. Namesakes show their position and, where available, their next scheduled time. If still unsure, cancel.
- Choose a destination to move that one link in this browser. **Undo move** restores its original position while the confirmation is open. **Cancel** before choosing changes nothing. The original **Review schedules** picker is still available.
- Only existing visible rooms are destinations. Use **Edit HQ** for a new room or to change shared connections. Hidden connections count when checking whether a move is safe. If another tab saved first, reload rather than overwriting its changes.

First open uses schedule titles, not instructions, payloads, activity, identity or credentials. One recognised topic suggests a room. No clear topic or competing topics means **Automation**, not a guess. For example, “Rail cancellations” suggests Travel Desk; “Calendar and payroll” stays general. A title clue is not proof of what the schedule does.

A saved design wins on reload. The setup brief describes the initial proposal, with a direct schedule count per room, not the owner's edited layout. The existing limit of 100 proposed links, duplicate-ID exclusions and incomplete-reading safeguards still apply. Nothing here changes a job, enables a feed, assigns account-wide GitHub work to a profile or sends a title or search term elsewhere.

## Reproduce with fictional data

With locked HQ dependencies and Playwright Chromium available, from the repository root:

```sh
node --test test/personal*.test.mjs
python3 test/personal-choices.py
python3 test/personal-choices.py --webgl
```

For a paired comparison, add `--baseline <clean-prior-checkout> --trials 5` to the illustrated run. Both checkouts need the existing locked HQ packages. Both use the same fictional CLI and 29 schedules. Measure from **Why these rooms?** already open to the saved move of “Juniper check” to Post Office. Verify the entire resulting layout against that build's initial layout with only that one change. Desktop uses actual keyboard presses, giving the original picker its known option numbers. Phone uses touch and text entry; the old native selections use Playwright's select action, not measured physical taps. Timings measure automation, not reading or decision time.
