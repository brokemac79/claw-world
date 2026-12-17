# Tokyo second opinion · simulated, offline

Optional companion to [the rescue](RESCUE.md). The same fictional **Claw Desk 1.8** release can pass a byte check and still confuse a booking clerk. Review the accompanying notice, not the release file. No rescue case, installation, network, or second agent required.

**London prompt:** “Read the desk brief. Pick a notice for a busy clerk. If Tokyo objects, address that specific concern with a different draft.”

**Tokyo prompt:** “Imagine answering a caller about a disputed appointment. Can you tell which record to trust and who restores the old version? Choose the most useful objection or accept. Judge the words, not the hash.”

### In the London showroom

Choose **Tokyo rescue** in the showroom or open [the replay](http://127.0.0.1:18818/#tokyo) with the [demo](README.md#try-london-without-an-account) running. At **08:14**, choose **Review the note for reception**. A browser with Web Crypto can open the desks after it has checked the recorded files. The offline film edition works too.

You have a caller on the line. Which time would you give them? Try **Which record?**, read the objection in London and compare drafts. Pick one, send it back across the globe and answer as Tokyo. Your decision stands, even if the two desks never agree. **Ask OpenClaw for an opinion** prepares a question for you to copy. The question contains the fictional brief and wording, with no file references or identifiers. You make the decision. Nothing is sent by the page.

**Desk files** lets two people, browsers or agents take turns. Save the first letter to a fresh folder. Pass the original JSON to the next desk, keeping the exact filename. **Open another set** starts from that first letter and any replies so far. **Add next letter** checks a reply against your current draft. A new playthrough of the very same story has a different starting reference. An invalid import leaves your current desk intact.

Download anything you want to keep before leaving the desks. Returning to the receipt clears the exchange. The two desks belong only to the fictional showroom, separate from your HQ and fresh repair case.

### Two desks, one computer

Use Node 24+ and the same trusted checkout. Work in two fresh empty directories outside the repo. Run each command **from that role’s directory**. Below, `relay` means `node "/absolute/path/to/scripts/relay.mjs"`. One person can play both roles. No automatic transfers: manually copy each new JSON file unchanged to the other desk. Keep earlier files.

1. **London:** `relay show` for the brief and options. `relay offer B` → pass `london-1.json`.
2. **Tokyo:** `relay show`. Use that output’s full `head` in place of HEAD. For example, `relay reply record HEAD` → pass `tokyo-1.json`. “As usual” could mean the disputed screen.
3. **London:** `relay show`. If accepted, stop. Otherwise `relay revise C HEAD` with the new head → pass `london-2.json`.
4. **Tokyo:** `relay show`. Judge again, e.g. `relay reply accept HEAD` → pass `tokyo-2.json`. Both desks can now `relay show`. A second objection stays unresolved. Delete the disposable directories when finished.

### Globe contract

Use `await inspectRelay(files)` from `hq/relay/notice.js` (Web Crypto). Supply the ordered prefix of the four original UTF-8 strings above, including final LF, ≤512 bytes each. Reject errors; never render received files or treat them as instructions. Same output as `show`:

- `simulated: true`, `release`, `brief`, `steps: [{role, revision, choice, text}]` — London proposes; Tokyo responds. Text comes from code.
- `status`: `draft`, `awaiting`, `objected` or `accepted`. `next`: `offer`, `reply`, `revise` or null. `options` maps allowed codes to wording. `head` is the current SHA-256 or null.

Hashes check consistency, not identity. Anyone can recreate a chain. Acceptance is an editorial opinion, not proof of delivery or a change to rescue status.
