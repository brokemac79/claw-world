"""Fictional plans in a real private HQ and in the disconnected 17-room showroom."""
import argparse
from pathlib import Path
import os, socket, subprocess, shutil
from isolated import node_env
from playwright.sync_api import sync_playwright, expect
from datetime import datetime, timezone

parser = argparse.ArgumentParser()
parser.add_argument('--planner', type=Path, default=Path('screens/Claw-World-Snow-Day.html'))
args = parser.parse_args()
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
        planner = browser.new_page(offline=True, accept_downloads=True, timezone_id='America/New_York')
        planner.on('pageerror', lambda e: errors.append(e.stack))
        planner.route('http**/*', lambda r: (errors.append(r.request.url), r.abort()))
        planner.clock.set_fixed_time('2026-12-17T10:00:00Z')
        planner.goto(args.planner.resolve().as_uri())
        planner.locator('#enter-week').click()
        planner.locator('#week-start').fill('2026-12-18')
        planner.locator('#week-walk').fill('17')
        planner.locator('.wd input[type=time]').nth(1).fill('14:35')
        def download(side):
            with planner.expect_download() as dl:
                planner.locator('#week-downloads a[data-week-side=' + side + ']').click()
            assert dl.value.suggested_filename == 'Claw-World-' + side + '-2026-12-18.ics'
            data = dl.value.path().read_bytes()
            assert data.count(b'BEGIN:VEVENT') == 5
            return data
        weekly, work = download('home'), download('work')
        planner.locator('.wd input[type=time]').nth(1).fill('14:07')
        underway = download('home')
        planner.locator('.wd input[type=time]').nth(1).fill('13:48')
        returned = download('home')
        planner.close()
        page = browser.new_page(viewport=dict(width=1280, height=840), has_touch=True, reduced_motion="reduce",
                                timezone_id="America/New_York")
        page.set_default_timeout(12000)
        page.on("pageerror", lambda e: errors.append(e.stack))
        page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
        now = int(datetime(2026, 12, 21, 19, 9, tzinfo=timezone.utc).timestamp() * 1000)
        page.clock.set_fixed_time('2026-12-21T19:09:00Z')
        jobs = [dict(id='fixture-' + str(i), name=name, next=now+step*60000)
                for i,(name,step) in enumerate([('Staging tests',9),('Summary',22),('Guides',43),
                                               ('Tuesday dispatch',1504),('At return',1538)])]
        runs = [dict(id='test',job='fixture-0',name='Staging tests',result='error',end=now-180000)]
        state = dict(time=now, serverTime=now, ok=True, jobs=jobs, runs=runs)
        checking = False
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
            elif checking:
                errors.append('unexpected request after opening Away: ' + path)
                route.abort()
            else:
                route.continue_()
        page.add_init_script("""window.storageWrites=0
          for (const k of ['setItem','removeItem','clear']) {
            const fn = Storage.prototype[k]
            Storage.prototype[k] = function(...args) { window.storageWrites++; return fn.apply(this,args) }
          }
          for (const k of ['indexedDB','caches'])
            Object.defineProperty(window,k,{get(){window.storageWrites++;throw Error('No storage')}})
        """)
        page.route("**/*", guard)
        page.goto(origin + "/atelier#away")
        panel = page.locator('.away-panel')
        expect(panel).to_contain_text("Staging tests failed last time.")
        start = page.get_by_label('Leaving', exact=True)
        end = page.get_by_label('Back by', exact=True)
        expect(panel.locator('.away-job')).to_have_count(1)
        expect(panel).to_contain_text("America/New_York")
        storage = "JSON.stringify([localStorage,sessionStorage,storageWrites,document.cookie,location.href])"
        saved = page.evaluate(storage)
        checking = True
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
        remember = panel.get_by_role('button', name='Remember starts')
        trip = panel.locator('.away-trip')
        def pin():
            remember.click()
            expect(trip.get_by_text('Still due', exact=True)).to_have_count(2)
        day = panel.get_by_role("combobox")
        clear = panel.get_by_role("button", name="Clear", exact=True)
        def empty():
            expect(trip).to_be_empty()
            expect(day).to_have_count(0)
            expect(start).to_have_value('')
            expect(end).to_have_value('')
            expect(panel.locator('.away-summary,.away-job')).to_have_count(0)

        def today():
            choose(weekly)
            expect(day).to_have_value('1')
            expect(day.locator('option:checked')).to_contain_text('Today')
            expect(day.locator('option').first).to_have_js_property('disabled', True)
            expect(start).to_have_value('2026-12-21T14:18')
            expect(end).to_have_value('2026-12-21T14:52')
            expect(panel).to_contain_text('2 jobs due')
            expect(panel).to_contain_text('Only the next start')
            expect(panel).not_to_contain_text('Guides')
            expect(panel.locator('input[type=file]')).to_have_value('')

        def tuesday():
            expect(start).to_have_value('2026-12-22T15:13')
            expect(end).to_have_value('2026-12-22T15:47')
            expect(panel).to_contain_text('1 job due')
            expect(panel).to_contain_text('Tuesday dispatch')
            expect(panel).not_to_contain_text('Staging tests')
            expect(panel).not_to_contain_text('At return')

        page.keyboard.press('Escape')
        page.keyboard.press('/')
        page.keyboard.type('away')
        page.get_by_role("option", name="While I’m away").click()
        page.set_viewport_size(dict(width=1280, height=720))
        today()
        expect(day).to_be_focused()
        page.keyboard.press('ArrowUp')
        expect(day).to_have_value('1')
        page.locator('#drawer').screenshot(path='screens/away-week.png')
        page.keyboard.press('ArrowDown')
        tuesday()
        page.keyboard.press('ArrowDown')
        expect(start).to_have_value('2026-12-23T15:13')
        expect(panel).to_contain_text('No known starts')
        expect(panel).to_contain_text('Only the next start')
        page.keyboard.press('Shift+Tab')
        expect(clear).to_be_focused()
        page.keyboard.press('Enter')
        empty()
        expect(panel.get_by_text("Use home.ics", exact=True)).to_be_focused()

        for w in (390, 320):
            page.set_viewport_size(dict(width=w, height=690))
            today()
            day.select_option('2')
            tuesday()
            assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+1 && document.documentElement.scrollWidth<=innerWidth")
            page.locator('#drawer').screenshot(path=f'screens/away-week-{w}.png')
            expect(panel.locator('.away-job').first).to_be_in_viewport()
            assert panel.locator('.away-job time').evaluate('t => t.scrollHeight < 25')
            clear.tap()
            empty()

        choose(home.replace(b'20261221', b'20201221'))
        expect(panel).to_contain_text('too old')
        empty()
        choose(underway)
        expect(panel).to_contain_text('1 job due · 1 recorded finish')
        expect(panel).to_contain_text('Up to 100 recent runs from the last 24 hours')
        expect(panel).to_contain_text('Delivery is separate')
        choose(returned)
        expect(day.locator('option:checked')).to_contain_text('Next')
        tuesday()
        day.select_option('1')
        expect(panel).to_contain_text('0 recorded finishes')
        expect(panel).not_to_contain_text('jobs due')
        expect(panel).to_contain_text('last 24 hours')

        today()
        pin()
        expect(trip).to_contain_text('unlabelled hosts')
        day.select_option('2')
        expect(trip).to_be_empty()
        day.select_option('1')
        expect(trip).to_be_empty()
        pin()
        today()  # even replacing with the identical file drops the snapshot
        expect(trip).to_be_empty()
        pin()
        clear.click()
        empty()
        for bad, why in [(work, 'Work'), (weekly.replace(b'snow-home-', b'snow-work-', 1), 'mixed'),
                         (weekly.replace(b'20261222', b'20261221'), 'Invalid'),
                         (weekly[:-18], 'Invalid'), (weekly * 2, 'Invalid'),
                         (weekly.replace(b'202612', b'202012'), 'too old')]:
            today()
            pin()
            choose(bad)
            expect(panel).to_contain_text(why)
            empty()
        today()
        pin()
        panel.get_by_role("button", name="Edit times").click()
        expect(start).to_be_focused()
        start.fill('2026-12-21T14:30')
        expect(trip).to_be_empty()
        expect(day).to_have_count(0)
        expect(panel).to_contain_text('1 job due')
        today()
        pin()
        panel.get_by_text('Next 15 min', exact=True).click()
        expect(trip).to_be_empty()
        expect(day).to_have_count(0)
        expect(start).to_have_value('2026-12-21T14:09')
        today()
        pin()
        # Hold a file read open. No old results during replacement; a late
        # completion cannot restore a selection that has since been cleared.
        page.evaluate("""() => {
          const read = File.prototype.text
          File.prototype.text = function () {
            File.prototype.text = read
            return new Promise(resolve => { window.finishRead = () => resolve(read.call(this)) })
          }
        }""")
        choose(weekly)
        expect(panel).to_contain_text('Checking Home')
        empty()
        clear.click()
        page.evaluate('finishRead()')
        expect(panel).to_contain_text('Home times cleared')
        empty()
        today()
        pin()
        page.keyboard.press('Escape')
        expect(panel).to_have_count(0)
        page.keyboard.press('/')
        page.keyboard.type('away')
        page.get_by_role("option", name="While I’m away").click()
        expect(day).to_have_count(0)
        expect(trip).to_be_empty()
        expect(start).to_have_value('2026-12-21T14:09')
        choose(home + b'URL:https://example.org')
        expect(start).to_have_value('')
        expect(panel.locator('.away-job')).to_have_count(0)
        choose(home)
        expect(start).to_have_value("2026-12-21T14:18")
        panel.get_by_text("Last hour",exact=True).click()
        expect(panel).to_contain_text("1 recorded finish")
        today()
        pin()
        state['time'] = state['serverTime'] = now + (1440 + 43) * 60000
        expect(panel).to_contain_text('too old', timeout=12000)
        empty()
        choose(weekly)
        expect(day.locator('option:checked')).to_contain_text('Today')
        tuesday()
        state['offline'] = True
        expect(panel).to_contain_text("No fresh schedule reading", timeout=12000)
        expect(panel.locator('.away-job')).to_have_count(0)
        page.keyboard.press("Escape")
        expect(panel).to_have_count(0)
        assert page.evaluate(storage) == saved
        page.close()

        page = browser.new_page(viewport=dict(width=1280, height=800), reduced_motion="reduce")
        page.on("pageerror", lambda e: errors.append(e.stack))
        page.route("http**/*", lambda route: (errors.append(route.request.url), route.abort()))
        page.goto(Path("screens/Claw-World.html").resolve().as_uri()+"#away")
        panel = page.locator(".away-panel")
        expect(panel).to_contain_text("11 jobs due")
        expect(panel).to_contain_text("Release build failed last time.")
        expect(panel.locator('input[type=file],select')).to_have_count(0)
        expect(panel).not_to_contain_text('Use home.ics')
        expect(panel).not_to_contain_text('Remember starts')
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
        print("Away · Home and Work planner exports, weekly keyboard, clearing, local pickup file, time boundaries, old feed, 3 widths, as-of results, showroom and room navigation OK")
finally:
    proc.terminate()
    proc.wait(timeout=5)
