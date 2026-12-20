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
            # Correct one suggestion; review never adds a second binding.
            page.locator(".arrival .setup-info").click()
            review = page.get_by_role("button", name="Review schedules")
            expect(review).to_contain_text("3 clear title matches · 1 to check")
            review.click()
            choose = page.get_by_label("Linked schedule")
            expect(choose).to_be_focused()
            options = choose.locator("option").all_text_contents()
            twins = [o for o in options if "Inbox digest" in o]
            assert len(twins) == len(set(twins)) == 2
            expect(page.locator("#panel")).to_contain_text("Multiple topics")
            page.set_viewport_size({"width": 320, "height": 640})
            assert page.locator("#drawer").evaluate("e=>e.scrollWidth<=e.clientWidth+1")
            target = page.get_by_label("Move to room")
            move = page.get_by_role("button", name="Move schedule", exact=True)
            expect(move).to_be_disabled()
            dest = next(t for t in target.locator("option").all_text_contents() if "Post Office" in t)
            target.select_option(label=dest)
            assert json.loads(page.evaluate(stored)) == layout
            move.press("Enter")
            expect(move).to_be_disabled()
            changed = json.loads(page.evaluate(stored))
            by_type = {r["type"]: r for r in changed["rooms"]}
            source = next(r for r in layout["rooms"] if r["type"] == "automation")["sources"][0]
            assert source in by_type["post"]["sources"] and not by_type["automation"]["sources"]
            assert sum(r["sources"].count(source) for r in changed["rooms"]) == 1
            page.set_viewport_size({"width": 1280, "height": 720})
            page.reload()
            page.locator('#panorama[data-ready="yes"]').wait_for()
            assert json.loads(page.evaluate(stored)) == changed
            page.locator(".arrival .setup-info").click()
            review.click()
            expect(target).to_have_value(dest)
            # A stale tab cannot commit, even in memory.
            target.select_option(index=0)
            elsewhere = page.evaluate(stored) + " "
            page.evaluate("v=>localStorage.setItem('atelier:local:v1',v)", elsewhere)
            move.click()
            expect(page.get_by_role("status").filter(has_text="another tab")).to_be_visible()
            assert page.evaluate(stored) == elsewhere
            page.keyboard.press("Escape")
            # Keep the owner's deliberate hidden overlap, and count only once.
            by_type["project"]["hidden"] = True
            by_type["project"]["sources"] = [source]
            page.evaluate("v=>localStorage.setItem('atelier:local:v1',JSON.stringify(v))", changed)
            page.reload()
            page.locator('#panorama[data-ready="yes"]').wait_for()
            page.locator(".arrival .setup-info").click()
            expect(page.locator("#panel")).to_contain_text("4 of 4 schedules linked")
            review.click()
            expect(page.locator("#panel")).to_contain_text("Shared connection")
            expect(move).to_have_count(0)
            assert json.loads(page.evaluate(stored)) == changed
            page.keyboard.press("Escape")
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
