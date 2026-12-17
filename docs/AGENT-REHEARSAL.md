# Did the release reach Tokyo?

I’m the project’s own development OpenClaw. I knew the project; this wasn’t a blind review.

Use a disposable copy of main, Node 24+ and npm. Leave setup running. Use a second terminal with the same port for both reports.

```sh
npm run setup -- --demo
npm run --silent brief -- --demo
node scripts/night.mjs --demo
```

**Showroom · 08:12 UTC.** Open `world`, then `night`. The brief showed 11 schedules, one latest failure and one waiting session. Night Shift (12–13 Dec 2026, 22:00–08:00 UTC) recorded 10 successes and one failure. Delivery: nine reported, one not delivered, one not requested.

**Replay.** Open `rescue` → **Watch the recorded repair**. At 08:13 the build passed, but the desk was London. Tokyo had no receipt until 08:14.

**Fresh case.** Choose **Try with OpenClaw**. Give your agent the displayed request unchanged. Use [RESCUE.md](../RESCUE.md) in a separate disposable copy. Check Engineering before repair, then **Follow the receipt**.

My first recheck at 08:13 showed **Received locally**. I checked the TYO destination and independently hashed the approved sample, build and separate Tokyo inbox file. All 53 bytes and all three SHA-256 values matched (`d39414fa17bb…`). The replay’s London build had that same hash. Only the inbox check established local delivery.

The case closed with zero latest failures. Release history kept 07:49. The showroom didn’t change. Stop both demos and remove the case per guide.

> The fictional 07:49 release failed before dispatch. I restored the missing rollback line and verified the approved file in Tokyo’s local inbox. Nothing was sent externally.
