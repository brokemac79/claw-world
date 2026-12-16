# V9 · Living HQ review

All screenshots below use fictional sources. No deployments or invitations.

* [Assignment](assignment.png) · [Editable preview](connections.png). Confirm connections together, skip duplicates individually. Strong matches lead on Ground, extra rooms and broad feeds are optional. Existing owners keep their layout. A slow local snapshot delays approval rather than connecting by name.
* [Morning summary](night.png) · [Failed release replay](replay.png) · [Unassigned run](archive.png). Scheduled finishes only, separate delivery facts. Sample times UTC; private times browser-local. The screenshot uses a fictional Engineering room named Test forge. Choose Developer in the showroom to put the 07:49 release in Engineering.
* [Building](building.png) · [Phone](house-mobile.png). Select Building for the street elevation, House & resident for appearance, and Quiet view for a second monitor. Room text stays in the accessible directory.
* [Kettle House](visitor-v9.png). Opt-in localhost exhibition, not a change to World registration. See [room kit](../ROOMS.md).

## Reproduce

Node 24, clean checkout, install from the repo root with `npm ci --ignore-scripts`, `npm --prefix hq ci --ignore-scripts`. Run `npm test` and `git diff --check`. Python Playwright tests use Chromium; set CHROMIUM to a local executable. Snap Chromium may need TMPDIR under its writable common folder.

Run `python3 test/v9.py`, `python3 test/night.py`, `python3 test/building.py`, `python3 test/exhibit.py`, `python3 test/hq.py` and `python3 test/atelier-live.py`. Each starts and stops its own fictional loopback process. For the legacy 39-room pass, start `npm --prefix hq run demo`, then `python3 test/atelier.py`, then stop with Ctrl+C. Ordinary captures go to ignored screens/. No installed OpenClaw required.
