"""Storage blocked on first read, re-enabled, or damaged. No owner data."""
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


def check(browser, demo):
    page = browser.new_page(offline=demo, reduced_motion='reduce',
                            viewport=dict(width=390 if demo else 1280, height=844))
    errors = []
    page.set_default_timeout(35000)
    page.on('pageerror', lambda e: errors.append(e.stack))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)

    def guard(route):
        req = route.request
        url = req.url.split('#')[0]
        if req.method == 'GET' and (url == portable if demo else
                                   url.startswith(origin + '/') and '?' not in url and
                                   not url.endswith(('/discover', '/design', '/history'))):
            return route.continue_()
        errors.append(req.method + ' ' + url[:80])
        route.abort()

    page.route('**/*', guard)
    # Exercise both a denied getter and a rejected getItem. Make a pre-existing
    # layout readable after startup. Even then this tab must stay isolated.
    page.add_init_script("""
      const key = location.protocol === 'file:' ? 'atelier:sample:v1' : 'atelier:local:v1'
      const original = window.localStorage
      original.setItem(key, 'unseen layout')
      original.setItem(key + ':house', 'unseen house')
      let blocked = true, writes = 0
      const block = () => {throw new DOMException('Access denied', 'SecurityError')}
      if (location.protocol === 'file:') {
        Object.defineProperty(window, 'localStorage', {get: () => blocked ? block() : original})
      } else {
        const get = Storage.prototype.getItem
        Storage.prototype.getItem = function(k) {return blocked ? block() : get.call(this, k)}
      }
      for (const method of ['setItem','removeItem','clear']) {
        const op = Storage.prototype[method]
        Storage.prototype[method] = function(...args) {writes++; return op.apply(this, args)}
      }
      window.restoreAccess = () => {blocked = false}
      window.unchanged = () => writes === 0 && original.length === 2 &&
        original.getItem(key) === 'unseen layout' && original.getItem(key + ':house') === 'unseen house'
    """)
    url = portable if demo else origin + '/atelier#shift'
    page.goto(url)
    root = page.locator('#panorama')
    expect(root).to_have_attribute('data-ready', 'yes', timeout=90000)
    expect(root.locator('.vista.illustrated')).to_have_count(int(flat))
    expect(root.locator('.window:visible')).to_have_count(17)
    expect(page.locator('#mode')).to_contain_text('Simulated' if demo else 'Private')
    expect(page.locator('#mode')).to_contain_text('Until reload')
    page.evaluate('restoreAccess()')
    for w, h in [(320, 568), (390, 844), (667, 375), (1280, 720)]:
        page.set_viewport_size(dict(width=w, height=h))
        for control in ['#mode', '#editor', '#priority']:
            expect(page.locator(control)).to_be_in_viewport(ratio=1)
        assert root.evaluate('r=>r.scrollWidth<=r.clientWidth+1')
        if w == 320:
            page.screenshot(path=screens / ('temporary-' + ('demo' if demo else 'private') + '.png'))
    page.locator('#editor').click()
    expect(page.locator('#notice')).to_contain_text('Changes disappear on reload')
    expect(page.locator('#privacy')).not_to_contain_text('Layout saved')
    page.locator('#design').click()
    sheet = page.locator('#folio')
    expect(sheet).to_contain_text('UNTIL RELOAD')
    sheet.get_by_text('Review rooms & links →').click()
    expect(sheet).to_contain_text('Changes disappear on reload')
    sheet.get_by_text('Accept & link 11' if demo else 'Accept without links', exact=True).click()
    expect(page.locator('#accepted')).to_contain_text('Temporary design')
    assert page.evaluate('unchanged()')
    page.locator('#revert').click()
    expect(page.locator('#accepted')).to_be_hidden()
    assert page.evaluate('unchanged()')
    page.reload()
    expect(root).to_have_attribute('data-ready', 'yes', timeout=90000)
    expect(root.locator('.window:visible')).to_have_count(17)
    page.evaluate('restoreAccess()')
    assert page.evaluate('unchanged()')
    assert not errors, errors
    page.close()
    print('PASS blocked storage, original HQ, temporary design, undo and reload',
          'portable' if demo else 'private fixture')


def damaged(browser):
    page = browser.new_page(offline=True, reduced_motion='reduce')
    page.add_init_script("localStorage.setItem('atelier:sample:v1', '{invalid')")
    page.goto(portable)
    expect(page.locator('#notice')).to_contain_text('Saved layout unreadable')
    expect(page.locator('#panorama')).to_be_hidden()
    page.locator('#design').click()
    expect(page.locator('#folio')).to_be_hidden()
    assert page.evaluate("localStorage.getItem('atelier:sample:v1')") == '{invalid'
    page.close()
    print('PASS readable but malformed layout preserved')


proc = subprocess.Popen([shutil.which('node'), 'test/fixture-hq.mjs'],
                        env=node_env(PORT=port), stdout=subprocess.PIPE)
try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                     args=['--disable-webgl' if flat else '--enable-unsafe-swiftshader'])
        check(browser, True)
        check(browser, False)
        damaged(browser)
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
