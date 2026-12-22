# One World sign-in, several independent OpenClaws

**My HQ → Add HQ** creates a blank, private building under the same World sign-in. Give it a distinctive name. Save privately or explicitly list it; only listed HQs can pair. Under **My HQ → Switch HQ**, choose the building to manage in this tab. Numbered choices distinguish identical names. Other tabs and running connectors do not switch.

For example, use **Harbour** for a desktop and **Orchard** for a separate server. Select Harbour, check its name on the pairing screen and enter its one-use code at the [connector](../connector/README.md) prompt on the desktop. Repeat for Orchard **on the server**, not in the first connector's configuration. Never copy a pairing file between installations. Preview uses **Try pairing → Simulate connection** instead; no real devices.

- **Per HQ:** design, public plot, consent, reception and postcards, one connector, heartbeat schedule, pause, last signal, selected activity and expiry. Hiding rotates that link, revokes that connector and clears that HQ's cards. Disconnect keeps the listing. Replacement resets sharing. A heartbeat reports connectivity, not human presence.
- **Account:** up to eight buildings including the original. Export includes all HQs. Signing out cancels pending codes across the account, not existing pairings. Ending a trial erases its buildings. **Delete account** removes the entire World account, not GitHub or local OpenClaw data. **Remove this HQ** is for additional HQs only; outstanding moderation or outgoing postage in the last day blocks removal. Hide immediately instead. The original HQ stays as the account anchor and can be hidden.
- **Activity:** runs, jobs and successful finishes belong to one installation. Only one HQ at a time may opt into any GitHub counts, including OpenClaw organisation subsets. To move them, clear GitHub selections and save at the old HQ, then opt in at the other HQ and grant local permission there. Pause keeps the reservation. No automatic transfer. The connector queries a locally chosen public author, not an OAuth token. Counts are self-reported; World cannot verify the author or detect the same author entered under unrelated sign-ins.
- **Street:** each public HQ has its own door. A festival needs three distinct contributing accounts in that city plus 25 successful runs. PR counts never trigger fireworks or festivals. Only a city-wide eligibility flag is public, not account keys or sibling lists. The OpenClaw count is a subset of GitHub merges. The street displays the larger figure once. No posting cards or reporting between siblings. Outgoing card limits are shared across the sender's account.

## Integration

Apply additive migration `world/drizzle/0004_installations.sql` after 0003 before using the new Worker. No backfill: a null `account` means original HQ. Sessions still reference that row. Additional random HQ keys reference the original directly, with cascading account erasure. Existing plots, codes, tokens, sessions and sharing stay in place. Use the new client and Worker together; old clients cannot switch or enforce the new street display rule.

`GET /api/me` returns the selected `me`, private `hqs` list, `selected`, `maxHQs` and form `session`. Omit `X-World-HQ` for the original or send a returned ID on each selected owner request, including /me. Use that response's `X-World-Session` binding for GitHub writes and protected reads. Unknown/foreign selections never fall back during a write. Selection is kept in tab storage, not URLs. `POST /api/add-hq` with `{}` returns `{id}`; select it via /me. `POST /api/remove-hq` with `{}` removes only the selected additional HQ. Multi-HQ /delete requires `{"allHQs":true}`. Export preserves the selected HQ's existing format plus `otherHQs` when applicable.

Device protocol unchanged: no selector. One code exchanges for one HQ-scoped credential. Use separate machines, isolated user environments or [named connector profiles](../connector/README.md). Private HQ also supports [separate local links and layouts](PRIVATE-PROFILES.md). The local link still opens the browser device's own configured loopback port.

## Local proof

- `node --test test/multi-world.test.mjs` — simulated GitHub sign-in, real Worker handler and connector protocol with fictional inputs. Harbour (13 successful runs) and Orchard (12) share an owner; Lighthouse (1) is unrelated. Five merged PRs count once; **no festival** with only two contributing accounts. Includes pre-migration data, cross-owner rejection, revocation, expiry and erasure.
- `npm run test:package -- --browser` — disposable packaged Worker and local D1 with provider doubles. Includes the two-tab trial in `test/multi-world.py` and the three-account positive festival in `test/visits.py`. Requires the existing Playwright and Chromium test environment.

No live OAuth, real installation, production migration or deployment is needed for these checks.
