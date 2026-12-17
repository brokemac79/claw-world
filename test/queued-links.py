"""A same-tab handover link waits for the open view. Offline file and loopback fixtures only."""
from pathlib import Path
import os
import shutil
import socket
import subprocess
import sys

from isolated import node_env
from playwright.sync_api import expect, sync_playwright

flat = '--no-webgl' in sys.argv
screens = Path('screens')
portable = (screens / 'Claw-World.html').resolve().as_uri()
with socket.socket() as s:
    s.bind(('127.0.0.1', 0))
    port = str(s.getsockname()[1])
origin = 'http://127.0.0.1:' + port
node = shutil.which('node')


def check(browser, demo, width):
    site = portable if demo else origin + '/atelier'
    errors, history = [], []
    page = browser.new_page(offline=demo, viewport=dict(width=width, height=844),
                            reduced_motion='reduce', timezone_id='Europe/London')
    page.set_default_timeout(20000)
    page.on('pageerror', lambda exc: errors.append(exc.stack))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)

    def guard(route):
        req = route.request
        path = req.url.split('#')[0]
        if req.method == 'GET':
            if demo and path == portable:
                return route.continue_()
            if not demo and path.startswith(origin + '/') and '?' not in path:
                if path.endswith('/ledger/history'):
                    history.append(1)
                    return route.fulfill(json=dict(at=1797149520000, complete=False, runs=[
                        dict(id='one', name='Test report', job='test', end=1797145200000,
                             result='ok', delivery='delivered')]))
                if not path.endswith(('/discover', '/design')):
                    return route.continue_()
        errors.append(req.method + ' ' + path[:100])
        route.abort()

    page.route('**/*', guard)
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard',
       {value:{writeText:()=>{throw Error('Unexpected clipboard access')}}})""")
    root = page.locator('#panorama')
    drawer = page.locator('#drawer')
    plan = page.locator('#folio')
    archive = page.locator('#night')
    finder = page.locator('.finder')
    world = page.locator('.voyage' if demo else '.hc')
    cue = page.locator('.link-waiting')

    def navigate(fragment):
        page.goto(site + fragment)
        expect(page).to_have_url(site + fragment)

    def esc():
        page.keyboard.press('Escape')

    navigate('#recent')
    expect(root).to_have_attribute('data-ready', 'yes', timeout=90000)
    player = root.locator('.rewind')
    expect(player).to_be_visible(timeout=30000)
    choose = player.get_by_label('Trace a room or schedule')
    choose.select_option(label='Release build' if demo else 'GitHub nightly build')
    player.locator('.rewind-enter').click()
    root.get_by_role('button', name='Activity', exact=True).click()
    expect(drawer.locator('.rewind-evidence')).to_be_visible()
    navigate('#design')
    expect(drawer).to_be_visible()
    expect(plan).to_be_hidden()
    expect(cue).to_contain_text('Design my HQ')
    expect(cue).to_be_in_viewport(ratio=1)
    page.screenshot(path=screens / f'queued-{width}.png')
    esc()
    expect(plan.locator('.model-room')).to_have_count(12 if demo else 3)
    expect(drawer).to_be_hidden()
    print('Activity → design', width, 'demo' if demo else 'private fixture', flush=True)

    # A new link supersedes a previous request while the owner reviews a plan.
    # It must not submit, dismiss or alter the checkboxes.
    plan.get_by_text('Review rooms & links →').click()
    field = plan.locator('input').first
    field.uncheck()
    navigate('#night')
    expect(cue).to_contain_text('Night Shift')
    navigate('#world')
    expect(cue).to_contain_text('Claw World')
    expect(field).not_to_be_checked()
    expect(world).to_be_hidden()
    esc()
    expect(world).to_be_visible(timeout=20000)
    expect(archive).to_be_hidden()
    assert history == []
    if demo:
        navigate('#tokyo')
        expect(cue).to_contain_text('Tokyo rescue')
        esc()
        expect(world.locator('.tk-missing')).to_be_visible()
        expect(page).to_have_url(site + '#tokyo')
        world.locator('.vw-up').click()
    else:
        expect(world.locator('.vw-badge')).to_have_text('Private · Local clock')
        world.locator('.vw-up').click()
    expect(world).to_be_hidden()
    expect(page).to_have_url(site)

    # Finder removes its dialog immediately. Its close event is deferred.
    page.keyboard.press('/')
    expect(finder).to_be_visible()
    if not demo:
        # Hold the first archive response until a second request arrives.
        page.evaluate("""() => {
          const send = window.fetch
          const gate = new Promise(ok => window.releaseNight = ok)
          window.fetch = async (...args) => {
            const res = await send(...args)
            if (args[0] === '/ledger/history') await gate
            return res
          }
        }""")
    navigate('#night')
    expect(cue).to_contain_text('Night Shift')
    esc()
    expect(archive).to_be_visible()
    expect(archive.locator('h2')).to_have_text('Night Shift')
    if not demo:
        expect(archive).to_contain_text('Reading recorded finishes')
        navigate('#rewind')
        expect(cue).to_contain_text('Rewind HQ')
        page.evaluate('releaseNight()')
        expect(archive.locator('.tally')).to_be_visible()
        expect(cue).to_contain_text('Rewind HQ')
        expect(player).to_be_hidden()
    navigate('#recent')
    expect(cue).to_contain_text('Recent runs')
    esc()
    expect(player).to_be_visible(timeout=25000)
    expect(player).to_contain_text('Recent')
    expect(page).to_have_url(site + '#recent')
    esc()
    expect(archive.locator('h2')).to_have_text('Recent runs')
    esc()
    expect(page).to_have_url(site)
    expect(archive).to_be_hidden()

    page.keyboard.press('/')
    expect(finder).to_be_visible()
    navigate('#design')
    expect(cue).to_be_visible()
    navigate('#unrecognised')
    expect(cue).to_have_count(0)
    esc()
    expect(finder).to_have_count(0)
    if demo:
        root.locator('.film-key').click()
        film = page.locator('.cinema')
        film.locator('video').evaluate('v=>{v.muted=true;v.pause()}')
        film.locator('.ki-chapters').select_option('57.6')
        film.locator('.ki-scene').click()
        expect(plan).to_be_visible()
        navigate('#my-hq')
        expect(cue).to_contain_text('Set up my own HQ')
        esc()
        expect(film).to_be_visible()
        expect(page.locator('dialog[open]')).to_have_count(1)
        esc()
        expect(page.locator('.ki-dialog')).to_be_visible()
        esc()
    expect(page.locator('dialog[open]')).to_have_count(0)
    assert page.evaluate('localStorage.length+sessionStorage.length') == 0
    assert len(history) == (0 if demo else 1)
    assert not errors, errors
    print('PASS latest link, room choices, world, finder, night, dismissal', width, demo)
    page.close()


proc = subprocess.Popen([node, 'test/fixture-hq.mjs'], stdout=subprocess.PIPE, env=node_env(PORT=port))
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                     args=['--disable-webgl' if flat else '--enable-unsafe-swiftshader'])
        for demo in [True, False]:
            check(browser, demo, 390 if demo else 1440)
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
