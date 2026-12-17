"""Exercise private cross-city planning without an installed CLI or any World API."""
import os
from pathlib import Path
import shutil
import socket
import subprocess
import sys
from datetime import datetime, timezone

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
        page = browser.new_page(viewport=dict(width=1440, height=850), reduced_motion="reduce")
        page.set_default_timeout(30000)
        errors, paths = [], []
        page.on("pageerror", lambda e: errors.append(e.stack))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        page.on('console', lambda m: print('error', m.text[:160]) if m.type == 'error' else None)
        for path in ("/world/client/sim.js", "/world/client/city.js", "/world/client/lanterns.js",
                     "/voyage/voyage.js", "/voyage/tokyo.js", "/api/me", "/world/client/index.js",
                     "/world/client/atlas.js?name=private", "/rescue", "/hq/server.mjs"):
            assert page.request.get(origin + path).status == 403, path
        assert page.request.get(origin + '/voyage/globe.js',
                                headers={'Origin': 'https://example.org'}).status == 403
        now = int(datetime(2026, 12, 17, 12, 11, tzinfo=timezone.utc).timestamp() * 1000)
        jobs = [dict(id='job-' + str(i), name='Private Fixture', next=now+step)
                for i, step in enumerate([3600000, 3604000, 7200000, -45000, 96000000])]
        state = dict(time=now, serverTime=now, ok=True, jobs=jobs, runs=[])

        def guard(route):
            req = route.request
            path = req.url[len(origin):]
            paths.append(path)
            if req.method != "GET" or not req.url.startswith(origin + "/") or "?" in path or any(
                part in path for part in ("/discover", "/design", "/ledger", "/api/", "Fixture", "job-")
            ):
                errors.append(req.url)
                route.abort()
            elif path == "/state":
                route.fulfill(json=state)
            else:
                route.continue_()

        page.route("**/*", guard)
        page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {
            value:{writeText: async v => {if(!window.allow) throw Error(); window.copied=v}}})""")
        page.goto(origin + "/atelier#shift")
        expect(page.locator('#panorama[data-ready=yes]')).to_be_visible(timeout=90000)
        assert not any(p.startswith("/world/") for p in paths)
        initial = page.evaluate("JSON.stringify(localStorage)")
        trigger = page.get_by_role("button", name="Claw World · Plan a handover")
        trigger.click()
        ui = page.locator(".hc")
        expect(ui).to_be_visible()
        expect(ui.locator(".vw-badge")).to_have_text("Private · Local clock")
        first, last = ui.get_by_label('From city'), ui.get_by_label('To city')
        expect(last.locator("option")).to_have_count(54)
        expect(ui.locator(".vw-times strong")).to_have_text(["14:00", "09:00"])
        expect(ui.locator(".vw-sentence")).to_contain_text("Next shared")
        assert 'Private Fixture' not in ui.inner_html()
        ui.locator("summary").click()
        rows = ui.locator(".hc-list")
        expect(rows.locator("div")).to_have_count(3)
        expect(rows.locator("div").nth(1).locator("span")).to_have_text(["Thu 13:11", "Thu 08:11", "2"])
        page.wait_for_timeout(350)
        page.screenshot(path="screens/clock-desktop.png")
        ui.locator("summary").click()
        expect(rows).to_be_empty()
        last.select_option("6")
        expect(ui.locator(".vw-sentence")).to_contain_text("No overlap")
        expect(ui.locator(".vw-times strong")).to_have_text(["00:00", "09:00"])
        slider = ui.get_by_role("slider")
        slider.press("ArrowRight")
        expect(ui.locator(".vw-times strong")).to_have_text(["00:30", "09:30"])
        ui.locator(".hc-swap").click()
        expect(first).to_have_value("6")
        expect(last).to_have_value("0")
        ui.get_by_text("Next 9 am there").click()
        expect(ui.locator(".vw-times strong")).to_have_text(["18:00", "09:00"])
        last.select_option("17")
        first.select_option("0")
        ui.locator(".hc-ask").click()
        prompt = ui.locator("textarea").input_value()
        assert "Asia/Kolkata" in prompt and "London" in prompt and "npm run --silent brief" in prompt
        assert not any(s in prompt for s in ("Fixture", "job-", "13:11", "14:11", "--demo", origin))
        ui.locator(".vw-copy").click()
        expect(ui.locator(".vw-request .vw-note")).to_contain_text("Text selected")
        assert page.evaluate("getSelection().toString()") == prompt
        page.evaluate("window.allow = true")
        ui.locator(".vw-copy").click()
        assert page.evaluate("window.copied") == prompt
        page.keyboard.press("Escape")
        expect(ui.locator(".hc-ask")).to_be_focused()
        for w, h in [(320, 568), (390, 844), (667, 375), (780, 360), (1024, 768), (1280, 720)]:
            page.set_viewport_size(dict(width=w, height=h))
            page.wait_for_timeout(180)
            assert page.evaluate("""() => [...document.querySelectorAll('.hc,.vw-console')]
                .every(el => el.scrollWidth <= el.clientWidth + 1)"""), (w, h)
            if w == 390:
                page.screenshot(path='screens/clock-phone.png')
        first.select_option("4")
        last.select_option("4")
        expect(ui.locator(".vw-sentence")).to_contain_text("Next shared")
        page.emulate_media(reduced_motion="no-preference")
        ui.locator(".vw-pause").click()
        expect(ui.locator(".vw-pause")).to_have_attribute("aria-pressed", "true")
        ui.locator(".vw-pause").click()
        ui.locator("summary").click()
        state.update(offline=True, serverTime=now + 90000)
        expect(rows).to_have_text("No fresh schedule reading.", timeout=14000)
        state.update(offline=False, time=now+30*3600000, serverTime=now+30*3600000)
        expect(ui.locator(".hc-ask")).to_be_disabled(timeout=14000)
        ui.get_by_text("Find overlap").click()
        expect(ui.locator(".hc-ask")).to_be_enabled()
        expect(rows).to_contain_text("No upcoming times")
        page.keyboard.press("Escape")
        expect(ui).to_be_hidden()
        expect(trigger).to_be_focused()
        assert page.evaluate("JSON.stringify(localStorage)") == initial
        page.goto(origin + "/atelier#world")
        expect(ui).to_be_visible()
        ui.locator(".vw-up").click()
        expect(page).to_have_url(origin + "/atelier")
        expect(page.locator("#panorama")).to_be_visible()
        expect(page.locator("#panorama .window:visible")).to_have_count(17, timeout=60000)
        assert not errors, errors
        print("PASS local-only atlas, private schedule totals, no raw data, 54 cities, time travel, stale feed, clipboard, direct link and return")
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
