"""Follow a private schedule using only regular polls to a changing fixture."""
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
import time

from isolated import node_env
from playwright.sync_api import sync_playwright, expect

Path("screens").mkdir(exist_ok=True)
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = str(sock.getsockname()[1])
origin = "http://127.0.0.1:" + port
proc = subprocess.Popen([shutil.which("node"), "test/fixture-hq.mjs"],
                        env=node_env(PORT=port), stdout=subprocess.PIPE)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
            args=["--disable-webgl" if "--no-webgl" in sys.argv else "--enable-unsafe-swiftshader"],
        )
        page = browser.new_page(viewport=dict(width=1280, height=720), reduced_motion="reduce")
        page.set_default_timeout(60000)
        errors, reads = [], []
        page.on("pageerror", lambda e: errors.append(str(e)))
        t = int(time.time() * 1000)
        jobs = [dict(id=key, name="Fictional morning brief") for key in ("one", "two")]
        failure = dict(id="first", job="one", name=jobs[0]["name"], result="error",
                       delivery="delivered", end=t-15000)
        second = {**failure, "job":"two", "id":"other", "end":t+400}
        later = {**failure, "id":"next", "result":"ok", "delivery":"not-delivered", "end":t+900}
        state = dict(ok=True, time=t, serverTime=t, jobs=jobs, runs=[failure],
                     activity=dict(time=t, staff=[]))

        def guard(route):
            req = route.request
            if req.method != "GET" or not req.url.startswith(origin + "/") or "?" in req.url or any(
                part in req.url for part in ("/discover", "/design", "Fictional", "morning", "/ledger")
            ):
                errors.append("unexpected request")
                route.abort()
            elif req.url == origin + "/state":
                reads.append(time.monotonic())
                route.fulfill(json=state)
            else:
                route.continue_()

        def advance(runs, available=True):
            state.update(time=state["time"] + 10000, serverTime=state["serverTime"] + 10000,
                         offline=not available, runs=runs)
            state["activity"]["time"] = state["serverTime"]
            with page.expect_response(origin + "/state", timeout=18000):
                page.wait_for_timeout(25)

        def capture(name):
            page.screenshot(path="screens/follow-" + name + ".png")
            assert page.evaluate("""document.documentElement.scrollWidth <= innerWidth + 1 &&
                document.documentElement.scrollHeight <= innerHeight + 1""")
            expect(strip).to_be_in_viewport(ratio=1)

        page.route("**/*", guard)
        page.goto(origin + "/atelier#attention")
        ready = page.locator("#panorama[data-ready=yes]")
        ready.wait_for()
        activity = page.get_by_role("button", name="Activity", exact=True)
        activity.click()
        offer = page.get_by_role("button", name="Follow this schedule", exact=True)
        expect(offer).to_be_visible()
        page.screenshot(path="screens/follow-start.png")
        offer.click()
        strip = page.locator(".follow-strip")
        expect(strip).to_contain_text("Waiting for a later run")
        expect(strip).to_contain_text("Fictional morning brief · 1 of 2")
        capture("waiting")
        advance([second, failure])
        expect(page.locator("#priority")).to_contain_text("2 failed")
        expect(strip).to_contain_text("Waiting for a later run")
        advance([second, later])
        expect(strip).to_contain_text("No reliable comparison")
        expect(strip).not_to_contain_text("Fictional morning brief")
        advance([later, second, failure])
        expect(strip).to_contain_text("Later run passed")
        expect(strip).to_contain_text("Fictional morning brief · 1 of 2")
        expect(strip).to_contain_text("Not delivered")
        expect(page.locator("#priority")).to_contain_text("1 failed")
        expect(page.locator(".rail .reading")).to_contain_text("Repairs · Error")
        capture("passed")
        for width, height in [(320, 568), (667, 375), (390, 844)]:
            page.set_viewport_size(dict(width=width, height=height))
            capture(str(width))
        activity.click()
        expect(page.locator("#panel .follow-note")).to_contain_text("Not delivered")
        page.keyboard.press("Escape")
        advance([], False)
        expect(strip).to_contain_text("No reliable comparison")
        expect(strip).not_to_contain_text("passed")
        expect(strip).not_to_contain_text("Fictional morning brief")
        page.get_by_role("button", name="Stop following this schedule").click()
        expect(strip).to_have_count(0)
        advance([second, failure])
        activity.click()
        offer.click()
        expect(strip).to_be_visible()
        page.get_by_role("button", name="Edit HQ", exact=True).click()
        expect(strip).to_have_count(0)
        assert page.evaluate("localStorage.length===0")
        assert all(b-a > 5 for a,b in zip(reads,reads[1:])), reads
        assert not errors, errors
        print("Followed exact schedule through another failure, lost evidence, recovery, missing receipt, stale feed and stop")
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
