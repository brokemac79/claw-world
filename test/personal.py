"""Private one-prompt handover, local synthetic fixtures only. Add --webgl for 3D."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import expect, sync_playwright
import json
import os
import shutil
import socket
import subprocess
import sys

with TemporaryDirectory() as directory, sync_playwright() as pw:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = str(sock.getsockname()[1])
    entry = Path(directory, "cli.mjs")
    entry.write_text("process.exit(1)")
    env = dict(PATH=directory, HOME=directory, PORT=port, HQ_OPENCLAW_ENTRY=str(entry),
               TRACE=str(Path(directory, "trace")))
    if "SystemRoot" in os.environ:
        env["SystemRoot"] = os.environ["SystemRoot"]
    origin = "http://127.0.0.1:" + port
    browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
        args=["--enable-unsafe-swiftshader" if "--webgl" in sys.argv else "--disable-webgl"])
    page = browser.new_page(reduced_motion="reduce")
    page.set_default_timeout(60000)
    errors = []
    initial = [True]

    def local(route):
        req = route.request
        if req.url == origin + "/state" and initial:
            initial.pop()
            # The first read after an idle spell starts the real sampler.
            return route.fulfill(json={"time": 1, "ok": True, "personal": {"mode": "github"},
                                       "jobs": [], "runs": []})
        if req.method == "GET" and req.url.startswith(origin + "/"):
            return route.continue_()
        errors.append(req.url)
        route.abort()

    page.route("**/*", local)
    page.on("pageerror", lambda err: errors.append(err.message))
    stored = "localStorage.getItem('atelier:local:v1')"
    for restart in (False, True):
        cmd = [shutil.which("node"), "--import", Path("test/personal-fixture.mjs").resolve().as_uri(),
               "scripts/setup.mjs", "--personal"]
        proc = subprocess.Popen(cmd, env=env, stdout=subprocess.PIPE, text=True)
        try:
            assert proc.stdout.readline().startswith("Local HQ:")
            ready = proc.stdout.readline()
            assert ready.startswith("HQ ready "), ready
            report = json.loads(ready.removeprefix("HQ ready "))
            if restart:
                page.goto(report["review"])
                expect(page.locator(".rail .reading")).to_contain_text("Shipyard · Error", timeout=60000)
                assert page.evaluate(stored) == edited
                page.evaluate("localStorage.setItem('atelier:local:v1','bad layout')")
                page.reload()
                expect(page.locator("#notice")).to_contain_text("unreadable")
                assert page.evaluate(stored) == "bad layout"
                continue
            page.goto(report["building"])
            page.locator('#panorama[data-ready="yes"]').wait_for()
            if "--webgl" in sys.argv:
                assert page.locator(".vista canvas").first.evaluate("c=>!!c.getContext('webgl2')")
            layout = json.loads(page.evaluate(stored))
            assert [r["name"] for r in layout["rooms"]] == [r["name"] for r in report["personal"]["rooms"]]
            expect(page.locator(".rail .reading")).to_have_text(str(len(layout["rooms"])) + " rooms")
            expect(page.locator("#welcome")).to_be_hidden()
            page.goto(report["review"])
            expect(page.locator(".rail .reading")).to_have_text("Engineering · Error", timeout=60000)
            page.get_by_role("button", name="Activity", exact=True).click()
            expect(page.locator("#panel")).to_contain_text("PRs merged in 7 days: 4")
            expect(page.locator("#panel")).to_contain_text("Open review requests: 2")
            expect(page.locator(".room-signal")).to_contain_text("not delivered")
            page.get_by_role("button", name="Edit connections").click()
            name = page.get_by_label("Room name", exact=True)
            name.fill("Shipyard")
            name.press("Tab")
            page.locator("#panel .check", has_text="GitHub · PRs merged").locator("input").uncheck()
            edited = page.evaluate(stored)
            assert "Shipyard" in edited and "feed:claw-world-github" not in edited
            assert "feed:claw-world-reviews" in edited
            page.goto("about:blank")
        finally:
            proc.terminate()
            proc.wait(timeout=10)
    browser.close()
    assert not errors, errors
    print("Personal HQ: automatic layout, attention, GitHub, owner edits after restart, damaged layout OK")
