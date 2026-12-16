# V9 · Living HQ review

**Start here:** run `node hq/preview.mjs` from the repository root, then open
<http://127.0.0.1:18818/> in a fresh browser profile. This is the standalone
fictional showroom, not a connection to an installation. Keep any existing
layout in your normal browser: the new starter **does not migrate it**.

## First morning · 1280 × 720

[Landing](fresh.png) · [Night Shift](night.png) · [Highlights](highlights.png) · [Failures only](replay.png)

These four captures come directly from the same clean first visit in
`test/showroom.py`, not the single-room fixture. No stored room data, setup,
injected responses or renamed rooms. The landing page shows the rolling
fictional snapshot; the separate training film is fixed to 12–13 Dec 2026 UTC.

1. Find the build fault in Engineering on Ground. Click **Replay last night**.
   The summary has **11 finished, 1 failed, 9 delivered**. A delivery receipt
   does not establish an external outcome.
2. All 11 finishes have direct job routes: research digest → Research (3),
   release build → Engineering (3), energy forecast → Home (1), knowledge
   index → Library (1), weather brief → Weather (2), build status → Project Office (1).
3. **Watch highlights** plays nine runs. On this shift the final cue arrives
   after 41.8 seconds of programmed playback (≈42s), excluding pauses, loading
   and browser stalls. The last frame holds. With reduced motion the film
   starts paused; use Play or the arrow keys on the timeline.
4. Choose **Summary → Failures only**. Check the recording at 07:43, then
   the failed run and separate Not delivered receipt at 07:49. Scrub backwards:
   the outcome disappears. **View finish** on the summary jumps straight to
   the latest failure. **Open room** leaves playback and opens the current room
   by instance, not name. Escape returns without changing the layout.
5. [320px summary](morning-mobile.png) · [320px direct jump](finish-mobile.png).
   [Archive ticket](archive.png) is from the deliberately incomplete saved
   layout in `test/night.py`: only Engineering is connected. No fallback
   binding is invented for the knowledge index.

## A street to leave running

[Building](street.png) · [Quiet view](quiet.png) · [Saved Robot house](building.png) · [390px directory](house-mobile.png)

Compare with Classic's fictional HQ: the copper roofline, lit cutaways,
service deck and pavement are the visual references, not a flat wall of
status squares. The sign sits above the bays. Select a storey using either
wing or the text directory. Try **House & resident** for Claw, Ant or Robot.
The showroom defaults to Night, private HQ to Local; saved choices win.
Quiet view keeps accessible room text and exits with Escape or Leave quiet view.

The exterior and film programme share one local, text-free sheet of 39
designs. It illustrates the base design, not custom furniture or an agent's
presence. Status, names and fault symbols are drawn separately at runtime.
No private input, preview status or receipt is baked into the art. To rebuild
only the sheet from the project's geometry, run `python3 scripts/window-art.py`
with the same test dependencies. Rebuild after changing catalogue order.
The street canvas is capped at 5 MP and repaints on state/light changes, not
animation frames. The tram is a separate CSS transform; reduced motion parks it.
Rooms and replay share the existing 3D renderer. If a frame takes over 300 ms
to render or the cue timer falls more than 400 ms behind, timed playback can
use the text-free base designs to keep pace. Pausing, seeking and reaching
the final cue still request the interactive 3D room.

## Regression paths

* [Assignment](assignment.png) · [Editable preview](connections.png). Confirm
  connections together or skip duplicates individually. Strong matches lead
  on Ground. A slow snapshot delays approval rather than connecting by name.
* [Kettle House](visitor-v9.png). Opt-in localhost exhibition, not a change to
  World registration. See the [room kit](../ROOMS.md).

## Reproduce

Node 24, from the repository root: `npm ci --ignore-scripts` and
`npm --prefix hq ci --ignore-scripts`, then `npm test` and `git diff --check`.
Use Python Playwright and set CHROMIUM to the local executable. Snap Chromium
may need TMPDIR under its writable common folder. Run the browser checks
individually (use `python` in place of `python3` on Windows if needed):

```sh
python3 test/showroom.py
python3 test/night.py
python3 test/building.py
python3 test/v9.py
python3 test/exhibit.py
python3 test/hq.py
python3 test/atelier-live.py
```

Each starts and stops a fictional loopback process. For the eighth check,
start `node hq/preview.mjs` separately, run `python3 test/atelier.py`, then
stop the preview with Ctrl+C. That test selects Personal Assistant explicitly
before editing, then renders all 39 rooms. Captures go to ignored screens/.
No installed OpenClaw, deployment or external account required.
