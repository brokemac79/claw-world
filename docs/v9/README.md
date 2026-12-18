# V9 · London, inside HQ

![The 17-room fictional London headquarters at 1280 × 720](fresh.png)

## Open the showroom

Use Node 24. WebGL 2 adds the 3D street, camera and custom interiors. Browsers
without WebGL 2 open an illustrated HQ with the same room navigation, readings,
Morning rounds, replay and Activity. From the repo root, install the locked
dependencies once if needed.

```sh
npm ci --ignore-scripts
npm --prefix hq ci --ignore-scripts
```

* **Local preview:** `node hq/preview.mjs`, then <http://127.0.0.1:18818/>.
  Stop with Ctrl+C.
* **Standalone Windows showroom:** `node scripts/showroom.mjs`, then open
  **screens/Claw-HQ.html** in Chrome or Edge. Copy just that file, not a
  screenshot, server or folder. No installation or network is needed on the
  viewing machine. The build embeds the application, Three.js, fonts,
  licensed artwork and licences, not a layout, server state or CLI. It uses
  a hashed script and `connect-src 'none'`. Rebuild after changing the source.
  Browser support for persistence on file URLs varies; use the preview for
  a stable editing origin.
* **Standalone showroom with the film.** Run `node scripts/showroom.mjs --film`
  and open **screens/Claw-World.html**. Choose **Film · 1:36** at the bottom
  left of the building to watch *A Night in the City*. Close the film to
  explore London HQ. The **Claw World** menu opens the interactive atlas.
  For accounts and shared streets, see the [local World guide](../../OPERATIONS.md).

### A morning in another city

Choose **Claw World → Explore the atlas** at the top left of the demo HQ, or open the
[local atlas](http://127.0.0.1:18818/atelier#world) while the demo is running.
Pick one of 54 destinations. Drag to rotate the globe, or use the city selector
and previous and next buttons. Choose **Next 9 am there** to see the same
instant on both clocks. The globe shows approximate daylight. The clocks
use your device's time and time zone database, including daylight saving.
London is the starting point. The page never requests a location.

* **Visit Tokyo** takes you down to a street. Select a tower or choose a
  neighbour from the list. Each lobby is fictional. **Atlas** returns to the
  globe. **Demo HQ** takes you back inside your building. In the full offline tour, **Start Here** returns to the home page.
* **Plan with OpenClaw** creates a plain text request for a simulated
  handover. Read it, copy it if you want and paste it into your own agent.
  The page never sends anything or creates a schedule. An agent needs access
  to the project to run the brief. The page does not read the brief itself.
* **Escape** returns one level. Motion can be paused and the atlas respects
  the browser's reduced motion setting.

To repeat the browser check, build with `--film` and run `python test/voyage.py`
with Playwright and Chromium. This tests the local server and the standalone file.
Run `node --test test/voyage.test.mjs` for the clock checks.

Use a **fresh browser profile** to see the first visit. A saved layout
opens in the editor as before: choose **Building** to see *that* layout.
Do not reset someone’s HQ to test the demo. Neither path requires an account,
a live installation, World services or a capability scan.

### Follow the release from Engineering to Tokyo

London and Tokyo are fictional teams with two folders on one computer. London should send the release notes to Tokyo. At 08:13 a successful job writes the file to the wrong folder. At 08:14 the correct inbox contains the exact approved file.

Choose **1 failed run · 4 rooms** on the street and open **Activity** in Engineering. All four windows point to the same release.
The [original run](release-390.png) stopped at 07:49 UTC. Choose **Rescue
with OpenClaw**. You can copy a [fresh rehearsal request](../../RESCUE.md)
into your own agent chat or [watch three recorded checks](tokyo-390.png)
in the film edition. The replay works offline. A fresh case records its
own checks and may take [a different route](../AGENT-REHEARSAL.md).

At 08:14 in the replay, choose **Review the note for reception** to
try the [two-desk exercise](../../RELAY.md). Even a perfect file can
leave a busy clerk guessing. [This example ends in agreement](second-opinion.png).
You can also leave an objection open.

To try your own work, choose **Film → Set up my own HQ** or use the
same option on a successful rehearsal receipt. You can [preview the
request](setup-390.png) and choose what to see first. The fictional
showroom stays disconnected. Only send the request to your own OpenClaw
in a private chat if you want it to start or reuse a private HQ.

## Compare the actual scenes

Open the images at native size. The first column of images shows the
original World tour’s London → Inside HQ view. The second shows the
local showroom and the lighter, offline HQ file. Both use reduced motion.

| Viewport | World original | V9 showroom |
| --- | --- | --- |
| 1897 × 912 | [Inside HQ](original-1897.png) | [Arrival](london-1897.png) · [Offline file](offline-1897.png) |
| 1280 × 720 | [Inside HQ](original-1280.png) | [Arrival](fresh.png) · [Quiet view](quiet.png) |
| 390 × 844 | [Inside HQ](original-390.png) | [Arrival](london-390.png) · [Floor](london-phone-floor.png) · [Room](london-phone-room.png) |

The district is the actual [night.js](../../hq/loft/night.js) Three.js scene.
The Atelier and Classic share the projection pass in
[campus.js](../../hq/loft/campus.js), not their source matching. The 17
miniatures use real room geometry, crew and lighting, aligned in the district’s
depth buffer. The glass bays, stepped copper roof, rooftop sign, dish, streets,
trees, vehicles and lamp pools are part of the scene. The World client is
unchanged. Without its tour footer the district gets about 66 more vertical
pixels on desktop. No side panel. On a phone the whole tower stays in frame;
use the floor keys rather than trying to read miniature window labels.
[Landscape floor](london-landscape.png) reflows on rotation.

In tall portrait windows, look past the roof to see the clock tower,
the wheel, the Shard and light on the Thames. The skyline is scenery.
It never reads your location or represents a time, weather report or job.
With the film edition built, run `python test/skyline.py` to check the
portrait moon, rotate between phone and desktop, orbit the building and
return from the editor. Use `python test/invite.py` for the request
preview, `python test/desks.py` for the two desks and `python test/rescue.py`
for a disposable local repair.

1. Drag the street to orbit. Tap a bay or choose **R / 1 / G / B** for the
   roof, first floor, headquarters or basement. Choose **G** for the
   [eight-room floor](london-floor.png), then [Engineering](london-room.png).
   Drag the room. **Activity** shows the evidence; **Edit room** switches to
   the editor. The room’s name and state are available as text.
2. Use the rail, wheel, **+**, **−**, **Escape** or **0**. The floor name
   backs out one level from a room; **Building** or **0** goes straight out.
   **Quiet view** hides controls; **Leave quiet view** or Escape restores them.
3. **Edit HQ** opens the familiar floor editor, connections, room catalogue
   and front desk. Use **Building** or the Claw HQ wordmark to return. The
   older [Street model](street.png) remains a separate editor option for
   decorative house and resident settings. It is not the 3D arrival.
4. Rename a room, save, reload, then choose **Building**. Its identity, floor,
   sources, furniture and crew follow the saved instance. Hidden rooms are
   excluded. Unused slots are glass, not extra rooms. Large layouts continue
   via **Wing**. Private HQ keeps its own starter and existing consent flow.
   Scenery and residents are decorative, never evidence of availability.

The header and replay are available while the street and rooms load. One
district canvas shares the scene across rooms, caps the backing buffer at
about 2.12 MP and yields between batches. Software WebGL can take several
seconds to furnish all windows. On Linux Chromium with software WebGL here,
all 17 were ready in about 17–19 seconds at 1897 × 912; that is not time to
first paint or a Windows benchmark. Hidden tabs and open dialogs suspend drawing;
reduced motion redraws on changes rather than looping the street.

## Find a room or action

![The local finder showing a failed release, a waiting room and shortcuts in the fictional HQ](finder.png)

Tap the magnifying glass on the room count, floor or room status. In the editor use **Find** at the Front desk. From either view, press **/**, **Ctrl K** or **⌘ K**. Type a few letters, use **↑** and **↓** to move, **Enter** to open or **Escape** to cancel. In a dialog, text field, quiet view or guided round, use its own controls first.

The list holds its position while HQ polls. It shows the reading time and checks the latest local snapshot when opening a failure. A single job can light four windows in London. **All** shows its failure once at the top. Open it for that schedule’s evidence, even if a different issue leads the room. The **Visit** button opens the room itself.

- **Rooms** searches across wings by name, type, floor and directly linked work. Two rooms can share a name. Use their floor, wing and position to tell them apart.
- **Explore** lets you jump to Morning rounds, Night Shift or Postcard studio. The showroom has a fictional journey and private HQ has a handover clock. Choose **Arrange rooms** to edit hidden rooms.
- **Unassigned** finds sources without a direct connection to a visible room. It flags connections to hidden rooms. Choosing one highlights the entry at the Front desk. You decide whether to connect it.

Queries stay in this dialog. The app doesn't put them in a URL, save them as history or send them to OpenClaw. With the portable film edition built, run `python test/finder.py` and repeat with `--no-webgl`. The tests exercise duplicate names, keyboard controls, snapshots, cross-wing travel, unassigned sources and layout preservation. `node --test test/finder.test.mjs` includes a 100-room layout.

## Compare finishes

In Engineering, open **Activity → Run history → Compare finishes**.
Or press **/** on the street and open the failed schedule. Tap a time to see
the room at that finish. Each button keeps the delivery report beside the
run result, so a later success with no delivery is easy to spot.

In the [showroom comparison](compare-390.png), the release passed at 02:06 UTC
and delivery was reported. At 07:49 it failed and delivery was missing.
**Back to evidence** returns to the same drawer. Preview **Ask OpenClaw**
to see the comparison without names, identifiers or times.

Private HQ uses only the selected finishes already visible for that schedule.
The comparison stays frozen while HQ polls. Reopen it to see updated evidence.
There is no extra history request. The button needs at least two distinct
finishes and a known recent result. Conflicting records disable it. Long
failure streaks show the first and last failure, with the count in Activity.
The room uses today's layout. These records cannot explain what caused a change.

## Morning review

To test the illustrated experience in Chromium, build both standalone editions,
then run `python test/illustrated.py`. The showroom, handover, incidents, design,
rounds, postcard, rescue and Tokyo Python tests also accept `--no-webgl`.
Use `python scripts/window-art.py --prints` to regenerate neutral room artwork
from the 3D models in a WebGL 2 browser.

[Summary](night.png) · [Highlights](highlights.png) · [Failures only](replay.png)
· [320px summary](morning-mobile.png) · [320px failure](finish-mobile.png)

These captures come from the same clean first visit as the laptop landing
in `test/showroom.py`. No injected layout, renamed room or mocked response.
The 08:12 UTC showroom includes the eleven finishes from the night of
12–13 December 2026 plus seven newer finishes. All three release runs
belong to the night. The Tokyo checks happen later in a separate rehearsal.

1. **Replay last night** shows **11 finished, 1 failed, 9 delivered**.
   Direct job routes: Research (3), Engineering (3), Home energy forecast →
   Home (1), knowledge index → Library (1), Weather (2) and build status →
   Comms (1). Broad feeds such as Scheduler, Delivery and Repairs do not
   multiply those totals. A receipt is not proof of a business outcome.
2. **Watch highlights** shows nine runs, 18 cues. The displayed ≈42s is
   the programmed time to the final cue (41.8s), excluding pauses and browser
   stalls. Reduced motion starts paused. On slow graphics stacks the timed
   film can use the text-free room miniatures; seeking, pausing and the final
   frame still request the interactive 3D room. The offline Chromium check
   measured 41.82s from the first to the last cue.
3. **Summary → Failures only**: 07:43 is a recorded start. The failed run
   and separate Not delivered receipt appear only at 07:49. Scrub back to
   hide them. **View finish** jumps to that failure. **Open room** leaves
   replay for the current Engineering instance in the editor. Escape instead
   returns to the previous view, without saving a layout.
4. [Archive ticket](archive.png) is from the deliberately incomplete saved
   layout in `test/night.py`, not the clean demo. Only Engineering is linked.
   There is no invented mapping for the knowledge index.

[Assignment](assignment.png) · [Editable connections](connections.png) ·
[Optional visitor exhibit](visitor-v9.png) · [Room and adapter contract](../ROOMS.md).
The localhost exhibition is separate from the offline file and World.

## Reproduce

After both dependency installs, run `npm test` and `git diff --check`.
For browser checks use Python Playwright, set CHROMIUM to a local executable
and run these **individually** from the repository root (use `python` instead
of `python3` on Windows if needed). Snap Chromium may require TMPDIR under
its writable common folder. Outputs go to ignored `screens/`.

```sh
python3 test/london-reference.py
python3 test/landmark.py
node scripts/showroom.mjs
python3 test/landmark.py --offline --watch
python3 test/private-building.py
python3 test/showroom.py
python3 test/night.py
python3 test/building.py
python3 test/v9.py
python3 test/exhibit.py
python3 test/hq.py
python3 test/atelier-live.py
```

The reference serves only the local World client at `tour.html#hq` and
answers the unrelated wire request with empty JSON. Landmark checks a fresh
WebGL scene, navigation, orbit, return, activity, replay and a saved rename.
The file variant disables networking and permits only the requested HTML;
`--watch` also measures uninterrupted replay, without seeking. Private
building uses a stubbed CLI, no discovery, and a synthetic V8 layout with
duplicates, a hidden room and an upper wing. The other checks use loopback
fixtures, not installed services. For the catalogue regression start
`node hq/preview.mjs` separately, run `python3 test/atelier.py`, then stop
the preview. It selects Personal Assistant explicitly, edits it and renders
all 39 designs.
