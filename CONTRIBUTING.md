# Contributing

Start with [a blueprint and a synthetic feed](docs/ROOMS.md). No server plugin or account required. Please use small PRs with a screenshot from the **showroom**, the source semantics, a disconnected example and tests. Do not paste private work, chats, credentials, raw CLI output or screenshots of a real installation.

* Node 24: run `npm ci --ignore-scripts`, `npm --prefix hq ci --ignore-scripts`, `npm test` and `git diff --check`.
* With the showroom running, use `python3 test/atelier.py` (Python Playwright, Chromium; set CHROMIUM if needed). The test replaces showroom layouts in an isolated browser. For the World tests and deployment split see [Operations](OPERATIONS.md).
* Preserve reduced motion, keyboard use and narrow screens. Check 320px and 1440px and keep fixtures separate from the private feed. Avoid external libraries and network calls for room designs.
* A new built-in model needs a catalogue entry and an original procedure in hq/atelier/workshop.js. This requires human code review, unlike local JSON customisation. Review event semantics and any change to the World packaging boundary separately. Never bundle hq/ into the Worker.
* By contributing original work you agree to its inclusion under [MIT](LICENSE). Include third-party provenance and licence notices. Don't attach user data to bugs; see [security](SECURITY.md).

Run `python3 test/atelier-live.py` for a synthetic CLI and changing-feed test. For a built-in art change only, start the isolated showroom and run `HQ_THUMBS=1 python3 test/atelier.py`. It regenerates catalogue pictures from the fictional edition, not from a private HQ. Inspect the results before inclusion.
