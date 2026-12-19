"""Fictional plans in a real private HQ and in the disconnected 17-room showroom."""
from pathlib import Path
import os, socket, subprocess, shutil
from isolated import node_env
from playwright.sync_api import sync_playwright, expect
from datetime import datetime, timezone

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
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                     args=["--disable-webgl"])
        errors = []
        page = browser.new_page(viewport=dict(width=1280, height=840), reduced_motion="reduce",
                                timezone_id="America/New_York")
        page.set_default_timeout(12000)
        page.on("pageerror", lambda e: errors.append(e.stack))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        now = int(datetime(2026, 12, 21, 19, 9, tzinfo=timezone.utc).timestamp() * 1000)
        jobs = [dict(id='fixture-' + str(i), name=name, next=now+step*60000)
                for i,(name,step) in enumerate([('Staging tests',9),('Summary',22),('Guides',43)])]
        runs = [dict(id='test',job='fixture-0',name='Staging tests',result='error',end=now-180000)]
        state = dict(time=now, serverTime=now, ok=True, jobs=jobs, runs=runs)
        def guard(route):
            req = route.request
            path = req.url[len(origin):]
            if req.method != "GET" or not req.url.startswith(origin + "/") or "?" in path or any(
                x in path for x in ("/discover","/design","/ledger","/api/","fixture-","pickup","home.ics","2026")
            ):
                errors.append(req.url)
                route.abort()
            elif path == "/state":
                route.fulfill(json=state)
            else:
                route.continue_()
        page.route("**/*", guard)
        page.goto(origin + "/atelier#away")
        panel = page.locator('.away-panel')
        expect(panel).to_contain_text("Staging tests failed last time.")
        start = page.get_by_label('Leaving', exact=True)
        end = page.get_by_label('Back by', exact=True)
        expect(panel.locator('.away-job')).to_have_count(1)
        expect(panel).to_contain_text("America/New_York")
        saved = page.evaluate("JSON.stringify(localStorage)")
        home = subprocess.check_output([shutil.which('node'), '--input-type=module', '-e',
            "import {calendar} from './snow-day/plan.mjs';process.stdout.write(calendar('20261221',{start:'14:18',end:'14:52'},'home'))"])
        def choose(content):
            with page.expect_file_chooser() as pick:
                panel.get_by_text("Use home.ics",exact=True).click()
            pick.value.set_files(dict(name="home.ics",mimeType="text/calendar",buffer=content))
        choose(home)
        expect(start).to_have_value("2026-12-21T14:18")
        expect(end).to_have_value("2026-12-21T14:52")
        expect(panel.locator('.away-job')).to_have_count(2)
        expect(panel).not_to_contain_text('Guides')
        page.locator('#drawer').screenshot(path='screens/away-private.png')
        for w in (320, 390, 720):
            page.set_viewport_size(dict(width=w,height=760))
            assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1")
            if w == 390:
                page.locator('#drawer').screenshot(path='screens/away-mobile.png')
        choose(home + b'URL:https://example.org')
        expect(start).to_have_value('')
        expect(panel.locator('.away-job')).to_have_count(0)
        choose(home)
        expect(start).to_have_value("2026-12-21T14:18")
        panel.get_by_text("Last hour",exact=True).click()
        expect(panel).to_contain_text("1 recorded finish")
        state['offline'] = True
        expect(panel).to_contain_text("No fresh schedule reading")
        expect(panel.locator('.away-job')).to_have_count(0)
        page.keyboard.press("Escape")
        expect(panel).to_have_count(0)
        assert page.evaluate("JSON.stringify(localStorage)") == saved
        page.close()

        page = browser.new_page(viewport=dict(width=1280, height=800), reduced_motion="reduce")
        page.on("pageerror", lambda e: errors.append(e.stack))
        page.route("http**/*", lambda route: (errors.append(route.request.url), route.abort()))
        page.goto(Path("screens/Claw-World.html").resolve().as_uri()+"#away")
        panel = page.locator(".away-panel")
        expect(panel).to_contain_text("11 jobs due")
        expect(panel).to_contain_text("Release build failed last time.")
        expect(panel.locator('input[type=file]')).to_have_count(0)
        page.screenshot(path='screens/away-showroom.png')
        panel.get_by_role("button", name="Check Engineering").click()
        expect(page.locator(".rail .reading")).to_have_text("Engineering · Error", timeout=45000)
        page.keyboard.press("/")
        page.keyboard.type('pickup')
        page.get_by_role("option",name="While I’m away").click()
        expect(panel).to_contain_text('Release build')
        page.keyboard.press("Escape")
        assert not errors,errors
        browser.close()
        print("Away · local pickup file, time boundaries, old feed, 3 widths, as-of results, showroom and room navigation OK")
finally:
    proc.terminate()
    proc.wait(timeout=5)
