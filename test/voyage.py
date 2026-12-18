"""Round trip through the showroom with a network policy that excludes private data."""
import os
from pathlib import Path
import shutil
import socket
import subprocess

from isolated import node_env
from playwright.sync_api import sync_playwright, expect

out = Path('screens/voyage')
out.mkdir(parents=True, exist_ok=True)
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
origin = f'http://127.0.0.1:{port}/'
proc = subprocess.Popen([shutil.which("node"), "hq/preview.mjs"],
                        env=node_env(PORT=str(port)), stdout=subprocess.PIPE)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM", "/snap/bin/chromium"),
                                     args=["--enable-unsafe-swiftshader"])
        for case, url, width, height in [
            ('offline', Path("screens/Claw-World.html").resolve().as_uri(), 1440, 810),
            ('local', origin, 390, 844),
        ]:
            page = browser.new_page(viewport=dict(width=width, height=height),
                                    reduced_motion='reduce' if case == 'offline' else 'no-preference')
            page.set_default_timeout(25000)
            errors = []
            page.on("pageerror", lambda e: errors.append(e.stack))
            page.on("response", lambda r: errors.append(r.url) if r.status >= 400 else None)
            page.on('console', lambda m: print('error', m.text[:140]) if m.type == 'error' else None)

            def guard(route):
                req = route.request
                if req.method == "GET" and (req.url == url or case == 'local' and req.url.startswith(origin)
                                            and req.url[len(origin):].split('/')[0] in
                                            ('voyage', 'world', 'atelier', 'loft', 'dm.woff2', 'space.woff2',
                                             'three.module.min.js', 'three.core.min.js')):
                    route.continue_()
                else:
                    errors.append(req.url[:96])
                    route.abort()

            page.route('**/*', guard)
            page.goto(url)
            expect(page.locator('#panorama[data-ready=yes]')).to_be_visible(timeout=90000)
            page.screenshot(path=out / (case+'-hq.jpg'))
            if case == 'local':
                page.goto(url+'#world')
            else:
                page.get_by_role("button", name="Claw World menu").click()
                page.get_by_role("button", name="Explore the atlas").click()
            atlas = page.locator('.voyage')
            expect(atlas).to_be_visible()
            picker = atlas.get_by_label('Destination city')
            expect(picker.locator('option')).to_have_count(54)
            expect(picker).to_have_value('6')
            if case == 'local':
                pause = atlas.locator('.vw-pause')
                pause.click()
                expect(pause).to_have_attribute('aria-pressed', 'true')
                pause.click()
            page.wait_for_timeout(460)
            page.screenshot(path=out / (case+'-globe.jpg'))
            atlas.get_by_text('Next 9 am there', exact=True).click()
            expect(atlas.locator('.vw-times strong').last).to_have_text('09:00')
            atlas.get_by_text('Plan with OpenClaw', exact=True).click()
            prompt = atlas.locator('textarea').input_value()
            assert 'Asia/Tokyo' in prompt and '09:00' in prompt and 'Do not schedule' in prompt
            page.screenshot(path=out / (case+'-plan.jpg'))
            page.keyboard.press('Escape')
            expect(picker).to_be_visible()
            atlas.locator('.vw-fly').click()
            expect(atlas.locator('.vw-door canvas')).to_be_visible()
            expect(atlas.locator('.vw-who')).to_have_text('Luna Lab')
            atlas.get_by_label('Next neighbour').click()
            expect(atlas.locator('.vw-who')).to_have_text('Red Kite')
            page.wait_for_timeout(330)
            page.screenshot(path=out / (case+'-street.jpg'))
            page.keyboard.press('Escape')
            picker.select_option('17')
            expect(atlas.locator('.vw-sentence')).to_contain_text("Bengaluru")
            expect(atlas.locator('.vw-times strong').last).to_have_text('09:00')
            for w, h in [(320, 568), (390, 844), (780, 360), (1024, 768), (1280, 720)]:
                page.set_viewport_size(dict(width=w, height=h))
                page.wait_for_timeout(120)
                assert page.evaluate('''() => [...document.querySelectorAll('.voyage[open],.vw-console')]
                    .every(el => el.scrollWidth <= el.clientWidth + 1)'''), (w, h)
                if w == 320:
                    page.screenshot(path=out / (case+'-small.jpg'))
            page.keyboard.press('Escape')
            expect(atlas).to_be_hidden()
            expect(page).to_have_url(url)
            expect(page.locator('.window:visible')).to_have_count(17)
            assert page.evaluate("localStorage.length === 0")
            page.get_by_label('Zoom to Headquarters').click()
            page.locator('.window[data-room=engineering]').click()
            expect(page.locator('.rail .reading')).to_have_text('Engineering · Error')
            assert not errors, errors
            print(case, 'PASS globe, street, clocks, privacy, return')
            page.close()
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
