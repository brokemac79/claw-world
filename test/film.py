"""Drop into all seven fictional movie chapters locally and without a network."""
from pathlib import Path
import os
import shutil
import socket
import subprocess
import sys

from isolated import node_env
from playwright.sync_api import expect, sync_playwright

screens = Path('screens')
portable = (screens / 'Claw-World.html').resolve().as_uri()
with socket.socket() as s:
    s.bind(('127.0.0.1', 0))
    port = str(s.getsockname()[1])
origin = 'http://127.0.0.1:' + port + '/'
proc = subprocess.Popen([shutil.which('node'), 'hq/preview.mjs'],
                        env=node_env(PORT=port), stdout=subprocess.PIPE)


def check(browser, url):
    errors = []
    local = url == origin
    page = browser.new_page(viewport=dict(width=320 if local else 1440, height=568 if local else 860),
                            reduced_motion='reduce', offline=not local)
    page.on('pageerror', lambda e: errors.append(e.stack))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.set_default_timeout(30000)

    def guard(route):
        req = route.request
        path = req.url.split('#')[0]
        if req.method == 'GET' and (path == url or
                local and path.startswith(origin) and '?' not in path and path[len(origin):].split('/')[0]
                in ('atelier', 'world', 'voyage', 'loft', 'three.module.min.js', 'three.core.min.js',
                    'dm.woff2', 'space.woff2', 'living-hq.mp4')):
            route.continue_()
        else:
            errors.append(req.method + ' ' + path[:72])
            route.abort()

    page.route('**/*', guard)
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',
        {value:{writeText:()=>{throw Error("Unexpected clipboard access")}}})""")
    page.goto(url)
    ready = page.locator('#panorama[data-ready=yes]')
    expect(ready).to_be_visible(timeout=90000)
    expect(page.locator('.vista.illustrated')).to_have_count(int('--webgl' not in sys.argv))
    if '--webgl' in sys.argv:
        assert page.locator('.vista canvas').evaluate("c => !!c.getContext('webgl2')")
    key = page.locator('.film-key')
    cinema = page.locator('.cinema')
    video = cinema.locator('video')
    video.evaluate("v => v.muted = true")
    chapters = cinema.locator('.ki-chapters')
    step = cinema.locator('.ki-scene')
    paper = page.locator('.voyage')
    key.click()
    expect(video).to_have_js_property('duration', 96, timeout=20000)
    video.evaluate("v => v.pause()")

    def seek(t, name):
        chapters.select_option(value=str(t))
        expect(step).to_contain_text(name)
        expect(video).to_have_js_property('seeking', False, timeout=20000)
        expect(step).to_be_in_viewport(ratio=1)
        expect(chapters).to_be_in_viewport(ratio=1)
        expect(cinema.locator('.ki-exit')).to_be_in_viewport(ratio=1)
        assert cinema.evaluate("d=>d.scrollWidth <= d.clientWidth + 1")

    def back(t):
        expect(cinema).to_be_visible()
        expect(step).to_be_focused(timeout=10000)
        expect(video).to_have_js_property('paused', True)
        assert abs(video.evaluate('v => v.currentTime') - t) < .02
        assert page.url == url
        assert page.evaluate('localStorage.length + sessionStorage.length') == 0
        assert page.locator('dialog[open]').count() == 1

    seek(0, 'Morning rounds')
    step.press("Enter")
    expect(cinema).to_be_hidden()
    expect(page.locator('.rounds-story')).to_contain_text('11 schedules')
    page.keyboard.press('ArrowRight')
    expect(page.locator('.rounds-story')).to_contain_text('Studio')
    page.keyboard.press('Escape')
    back(0)
    seek(19.2, 'Replay last night')
    step.click()
    night = page.locator('#night')
    expect(night.locator('.tally strong')).to_have_text(['11','1','9'])
    night.get_by_text('Back to film', exact=True).click()
    back(19.2)
    seek(36, 'Check the inbox')
    step.click()
    expect(paper.locator('.tk-proof b')).to_have_text(['Failed','No receipt'])
    expect(paper.locator('.vw-up')).to_have_text('‹ Film')
    paper.locator('.vw-up').click()
    back(36)
    seek(45.6, 'Recorded hashes')
    page.screenshot(path=screens / ('chapters-phone.png' if local else 'chapters.png'))
    step.press('Space')
    expect(paper.locator('.tk-detail')).to_be_visible()
    expect(paper.locator('.tk-result')).to_contain_text('Your browser rechecked')
    proof = paper.locator('.tk-detail dd').all_text_contents()
    assert len(proof) == 3 and len(set(proof)) == 1 and len(proof[0]) == 64
    page.keyboard.press('Escape')
    expect(paper.locator('.tk-proof b')).to_have_text(['Passed','Received'])
    page.keyboard.press('Escape')
    back(45.6)
    seek(57.6, 'Design my HQ')
    step.click()
    plan = page.locator('#folio')
    expect(plan.locator('.model-room')).to_have_count(12)
    plan.get_by_role('button', name='Walk inside →').click()
    preview = plan.locator('.plan-walk')
    expect(preview).to_have_attribute('data-ready', 'yes', timeout=90000)
    expect(preview.locator('.window')).to_have_count(12)
    expect(page.locator('#panorama .window')).to_have_count(17)
    expect(page.locator('#panorama .vista canvas')).to_have_count(1)
    page.keyboard.press('Escape')
    expect(preview).to_have_count(0)
    plan.get_by_role('button', name='Close preview').click()
    back(57.6)
    seek(67.2, 'Visit Tokyo')
    step.click()
    expect(paper.locator('.vw-street h2')).to_have_text('Tokyo')
    expect(paper.locator('.vw-door')).to_be_visible()
    page.keyboard.press('Escape')
    expect(paper.locator('.vw-atlas')).to_be_visible()
    page.keyboard.press('Escape')
    back(67.2)
    seek(81.6, 'Make this gift')
    step.click()
    gift = page.locator('.gift.studio')
    expect(gift).to_be_visible()
    expect(gift.locator('select')).to_have_count(4)
    assert gift.locator('select').evaluate_all('xs=>xs.map(s=>s.value)') == [
        'home','Honey','Reading bench','Ant']
    expect(gift.locator('a[download]')).to_have_attribute('download','Claw-World-home.png',timeout=50000)
    page.keyboard.press('Escape')
    back(81.6)
    video.evaluate("v => { v.currentTime = 35.77; return v.play() }")
    expect(step).to_contain_text("Check the inbox")
    step.click()
    expect(paper.locator('.tk-missing')).to_be_visible()
    expect(video).to_have_js_property('paused', True)
    instant = video.evaluate("v => v.currentTime")
    page.keyboard.press("Escape")
    back(instant)
    seek(19.2, 'Replay last night')
    step.click()
    night.locator('.jump').click()
    night.locator('.location button').click()
    expect(cinema).to_be_hidden()
    expect(page.locator('.detail h2')).to_have_text('Engineering')
    expect(video).to_have_js_property('paused', True)
    # Enter from Find inside the editor, then stay with the problem room.
    def from_editor():
        page.keyboard.press("Control+k")
        finder = page.locator(".finder")
        finder.get_by_text("Explore", exact=True).click()
        finder.get_by_text("Watch the film", exact=True).click()
        expect(cinema).to_be_visible()
        video.evaluate("v => v.pause()")
        chapters.select_option(value='0')
    from_editor()
    step.click()
    expect(page.locator('.rounds-story')).to_contain_text('11 schedules', timeout=60000)
    for _ in range(3):
        page.keyboard.press('ArrowRight')
    expect(page.locator('.rounds-story')).to_contain_text("Engineering")
    page.get_by_role("button", name="Stay here").click()
    expect(cinema).to_be_hidden()
    expect(page.locator('.rail .reading')).to_contain_text("Engineering · Error", timeout=30000)
    # A damaged demo layout must survive every scene, including the designer.
    if local:
        page.evaluate("localStorage.setItem('atelier:sample:v1', 'damaged')")
        page.reload()
        expect(page.locator("#find")).to_be_visible()
        from_editor()
        expect(step).to_be_disabled()
        seek(57.6, "Layout unavailable")
        expect(step).to_be_disabled()
        seek(36, 'Check the inbox')
        expect(step).to_be_enabled()
        step.click()
        expect(paper.locator('.tk-proof b')).to_have_text(['Failed','No receipt'])
        assert page.evaluate("localStorage.getItem('atelier:sample:v1')") == 'damaged'
    assert not errors, errors
    print('Seven chapters, return, focus, accurate receipts, no storage, room handoff OK',
          'local' if local else 'portable')
    page.close()


try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
            args=['--enable-unsafe-swiftshader' if '--webgl' in sys.argv else '--disable-webgl'])
        check(browser, portable)
        check(browser, origin)
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
