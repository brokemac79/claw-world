"""The offline recorded case and the loopback showroom. No agent or private data."""
from pathlib import Path
import os
import shutil
import socket
import subprocess
import sys
from playwright.sync_api import sync_playwright, expect
from isolated import node_env

out = Path("screens/tokyo")
out.mkdir(exist_ok=True, parents=True)
with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = str(sock.getsockname()[1])
origin = "http://127.0.0.1:" + port + "/"
portable = Path("screens/Claw-World.html").resolve().as_uri()
proc = subprocess.Popen([shutil.which("node"), "hq/preview.mjs"],
                        env=node_env(PORT=port), stdout=subprocess.PIPE)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                     args=["--disable-webgl" if "--no-webgl" in sys.argv else "--enable-unsafe-swiftshader"])
        # On software renderers, returning to HQ can compile all room shaders.
        expect.set_options(timeout=30000)
        for mode, url, width, height in [
            ("offline", portable, 1366, 768),
            ("local", origin, 390, 844),
        ]:
            page = browser.new_page(viewport=dict(width=width, height=height),
                                    reduced_motion="reduce" if mode == "offline" else "no-preference")
            page.set_default_timeout(40000)
            errors = []
            page.on("pageerror", lambda e: errors.append(e.stack))
            page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)

            def guard(route):
                req = route.request
                base = req.url.split("#")[0]
                if req.method == "GET" and (base == url or mode == "local" and base.startswith(origin)
                        and base[len(origin):].split("/")[0] in (
                            "voyage", "world", "atelier", "loft", "dm.woff2", "space.woff2",
                            "three.module.min.js", "three.core.min.js")):
                    route.continue_()
                else:
                    errors.append(req.url[:94])
                    route.abort()

            def capture(name):
                page.wait_for_timeout(240)
                page.screenshot(path=out / (mode + "-" + name + ".png"))
                assert page.evaluate("""() => [...document.querySelectorAll('.voyage[open],.vw-console')]
                    .every(el => el.scrollWidth <= el.clientWidth + 1)"""), name

            page.route("**/*", guard)
            page.goto(url if mode == "offline" else url + "#tokyo")
            ticket = page.locator(".tokyo-key")
            if mode == "offline":
                page.locator("#panorama[data-ready=yes]").wait_for(timeout=90000)
                capture("hq")
                ticket.click()
            replay = page.locator(".vw-tokyo")
            expect(replay).to_be_visible()
            expect(replay.locator(".tk-story")).to_contain_text("Engineering")
            expect(replay.locator(".tk-missing")).to_contain_text("Rollback")
            expect(page.locator(".vw-caption")).to_contain_text("16:49 Tokyo")
            expect(page.locator(".tk-proof b")).to_have_text(["Failed", "No receipt"])
            capture("start")
            replay.locator(".tk-next").click()
            expect(replay.locator(".tk-added")).to_contain_text("Rollback")
            expect(page.locator(".tk-proof b")).to_have_text(["Passed", "No receipt"])
            expect(page.locator(".tk-bill strong")).to_contain_text("London team")
            capture("partial")
            replay.locator(".tk-next").click()
            expect(page.locator(".tk-proof b")).to_have_text(["Passed", "Received"])
            expect(page.locator(".tk-bill strong")).to_contain_text("Tokyo team")
            expect(page.locator(".vw-caption")).to_contain_text("17:14 Tokyo")
            if mode == "local":
                page.wait_for_timeout(1000)
                capture("flight")
                page.wait_for_timeout(2000)
            capture("done")
            replay.get_by_label("Compare recorded SHA-256 hashes").click()
            expect(replay.locator(".tk-result")).to_contain_text("Your browser rechecked")
            receipt = replay.locator("dd").all_text_contents()
            assert len(receipt) == 3 and len(set(receipt)) == 1 and len(receipt[0]) == 64
            capture("hashes")
            page.keyboard.press("Escape")
            replay.get_by_text("Try with OpenClaw", exact=True).click()
            request = replay.locator(".tk-request").inner_text()
            assert "RESCUE.md" in request and "No real jobs" in request and "127.0" not in request
            assert "case:" not in request and "release" in request
            capture("agent")
            # Check the exact payload and the fallback without touching the real clipboard.
            page.evaluate("""() => Object.defineProperty(navigator, "clipboard", {
                value: { writeText: async text => { window.savedRequest = text } }
            })""")
            replay.locator(".tk-copy").click()
            assert page.evaluate("window.savedRequest") == request
            page.evaluate("""() => { navigator.clipboard.writeText = async () => { throw Error() } }""")
            replay.locator(".tk-copy").click()
            expect(replay.locator(".tk-agent .vw-note")).to_contain_text("selected")
            assert page.evaluate("window.getSelection().toString()") == request
            replay.locator(".tk-agent .tk-back").click()
            replay.get_by_role("button", name="07:49").click()
            expect(page.locator(".tk-proof b")).to_have_text(["Failed", "No receipt"])
            for w, h in [(320, 568), (667, 375), (820, 650), (width, height)]:
                page.set_viewport_size(dict(width=w, height=h))
                capture(str(w))
            page.keyboard.press("Escape")
            expect(replay).to_be_hidden()
            expect(page).to_have_url(url)
            page.locator("#panorama[data-ready=yes]").wait_for(timeout=90000)
            capture("home")
            if mode == "offline":
                expect(ticket).to_be_focused()
            else:
                ticket.click()
                expect(replay).to_be_visible()
                page.keyboard.press("Escape")
                expect(ticket).to_be_focused()
            page.get_by_label("Claw World menu").click()
            page.get_by_role("button", name="Explore the atlas").click()
            page.locator(".vw-trace").click()
            expect(replay).to_be_visible()
            replay.get_by_role("button", name="08:14").click()
            replay.get_by_text("Explore Tokyo →", exact=True).click()
            expect(page.locator(".vw-street h2")).to_have_text("Tokyo", timeout=15000)
            expect(page.locator(".vw-door canvas")).to_be_visible()
            page.locator(".vw-home").click()
            expect(page.locator(".voyage")).to_be_hidden()
            assert page.evaluate("localStorage.length === 0")
            assert not errors, errors
            print(mode, "OK captured build, receipt, file checks, phone, keyboard, Tokyo and return", flush=True)
            page.close()
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
