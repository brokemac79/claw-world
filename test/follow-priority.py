"""Two identical-looking failures swap priority while Activity stays open."""
import os
import shutil
import socket
import subprocess

from isolated import node_env
from playwright.sync_api import expect, sync_playwright

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = str(sock.getsockname()[1])
origin = "http://127.0.0.1:" + port
server = subprocess.Popen([shutil.which("node"), "test/fixture-hq.mjs"],
                          env=node_env(PORT=port), stdout=subprocess.PIPE)
try:
    assert server.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                     args=["--disable-webgl"])
        page = browser.new_page(reduced_motion="reduce", timezone_id="UTC")
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        # All finishes and both readings round to the same displayed minute.
        start = 1797493510000
        jobs = [dict(id=k, name="Digest") for k in ("a", "b")]

        def run(job, offset, result="error"):
            return dict(id=str(offset), job=job, name="Digest", end=start + offset,
                        result=result, delivery="not-delivered")

        runs = [run("a", -3000), run("b", -8000)]
        now = start

        def local(route):
            req = route.request
            if req.method != "GET" or not req.url.startswith(origin + "/") or "?" in req.url:
                errors.append("Unexpected request")
                route.abort()
            elif req.url == origin + "/state":
                route.fulfill(json=dict(time=now, serverTime=now, ok=True, jobs=jobs, runs=runs,
                                        activity=dict(time=now, staff=[])))
            else:
                route.continue_()

        page.route("**/*", local)
        page.goto(origin + "/atelier#attention")
        page.get_by_role("button", name="Activity", exact=True).click()
        expect(page.locator("#title")).to_have_text("Repairs")
        pin = page.locator(".room-signal strong")
        expect(pin).to_have_text("Digest · 1 of 2")
        button = page.get_by_role("button", name="Follow this schedule")
        button.focus()
        before = page.locator("#panel").inner_text()

        # B becomes first. A still qualifies, so validating a stale A handler won't help.
        # Wait for the refreshed snapshot to paint, not just for HTTP headers.
        page.evaluate("""() => {
          const observer = new MutationObserver(() => {
            observer.disconnect()
            window.refreshed = true
          })
          observer.observe(document.querySelector('#priority'), {childList:true})
        }""")
        with page.expect_response(origin + "/state", timeout=18000):
            jobs.reverse()
            runs.insert(0, run("b", 3000))
            now += 6000
        page.wait_for_function("() => window.refreshed")
        expect(button).to_be_focused()
        assert page.locator("#panel").inner_text() == before
        page.keyboard.press("Enter")
        strip = page.locator(".follow-strip")
        expect(strip.locator("strong").first).to_have_text("Digest · 1 of 2")

        runs.insert(0, run("b", 9000, "ok"))
        now += 6000
        expect(page.locator("#priority")).to_contain_text("1 failed", timeout=18000)
        expect(strip).to_contain_text("Later run passed")
        expect(strip).to_contain_text("Not delivered")
        assert not errors, errors
        browser.close()
        print("Follow used the refreshed failure, not the identical-looking previous one")
finally:
    server.terminate()
    server.wait(timeout=10)
