"""Use the actual loopback server with synthetic CLI and a changing feed file."""

import json, os, shutil, socket, subprocess, tempfile, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)
    cli = folder / "openclaw"
    cli.write_text("""#!/bin/sh
case "$1 $2" in
 "cron list") echo '{"jobs":[{"id":"a","name":"Test mail","state":{}}]}' ;;
 "cron runs") echo '{"entries":[]}' ;;
 "agents list") echo '[{"id":"a"}]' ;;
 "skills list") echo '{"skills":[{"name":"gmail","eligible":true}]}' ;;
 "gateway call") echo '{"sessions":[]}' ;;
 *) echo '{"ok":true}' ;;
esac
""")
    cli.chmod(0o700)
    feed = folder / "feeds.json"

    def emit(state):
        now = int(time.time() * 1000)
        record = dict(id="check", label="Test batch", state=state, at=now)
        feed.write_text(
            json.dumps(
                [
                    dict(
                        version=1,
                        name="Test sorting",
                        source="demo",
                        observed=now,
                        events=[record],
                    )
                ]
            )
        )

    emit("running")
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = "http://127.0.0.1:" + str(port)
    proc = subprocess.Popen(
        [shutil.which("node"), "hq/server.mjs"],
        env=dict(PORT=str(port), HQ_FEEDS=str(feed), PATH=tmp, HOME=tmp),
        stdout=subprocess.PIPE,
    )
    try:
        assert proc.stdout.readline()
        with sync_playwright() as pw:
            b = pw.chromium.launch(
                executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                args=["--enable-unsafe-swiftshader"],
            )
            a = b.new_page(viewport=dict(width=520, height=900))
            errors = []
            a.on("pageerror", lambda e: errors.append(str(e)))
            a.on(
                "response", lambda r: errors.append(r.url) if r.status >= 400 else None
            )

            def guard(r):
                if r.request.url.startswith(url + "/"):
                    r.continue_()
                else:
                    errors.append(r.request.url)
                    r.abort()

            a.route("**/*", guard)
            a.goto(url + "/atelier")
            a.locator("#design").click()
            a.get_by_text("Inspect once · local rules").click()
            expect(a.locator("#panel")).to_contain_text("Post Office", timeout=18000)
            a.locator("#close").click()
            a.get_by_role("button", name="Enter Post Office").click()
            a.get_by_text("Edit room", exact=True).click()
            a.get_by_label("Test sorting").check()
            a.get_by_text("Done", exact=True).click()
            expect(a.locator(".detail .state")).to_have_text("Running")
            expect(a.locator(".detail canvas.lit")).to_have_count(1, timeout=25000)
            canvas = a.locator(".detail canvas")
            # The rollers/payload are on the right of the room, away from the crew.
            pixels = 'el=>el.getContext("2d").getImageData(el.width*.58,el.height*.48,el.width*.16,el.height*.12).data.reduce((n,v)=>n+v,0)'
            first = canvas.evaluate(pixels)
            a.wait_for_timeout(600)
            assert first != canvas.evaluate(pixels)
            emit("completed")
            expect(a.locator(".detail .state")).to_have_text("Completed", timeout=28000)
            a.get_by_text("Activity", exact=True).click()
            expect(a.locator("#panel")).to_contain_text("Test batch")
            assert not errors, errors
            b.close()
            print(
                "Local inventory consent, source assignment, animation and completion: OK"
            )
    finally:
        proc.terminate()
        proc.wait()
