"""Review a private setup request without ever starting a private instance."""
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
compact = (screens / 'Claw-HQ.html').resolve().as_uri()
with socket.socket() as s:
    s.bind(('127.0.0.1', 0))
    port = str(s.getsockname()[1])
origin = 'http://127.0.0.1:' + port + '/'
proc = subprocess.Popen([shutil.which('node'), 'hq/preview.mjs'],
                        env=node_env(PORT=port), stdout=subprocess.PIPE)


def check(browser, url):
    errors = []
    local = url == origin
    page = browser.new_page(viewport=dict(width=390 if local else 1440, height=844 if local else 860),
                            reduced_motion='reduce', offline=not local)
    page.on('pageerror', lambda e: errors.append(e.stack))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.set_default_timeout(30000)

    def guard(route):
        req = route.request
        path = req.url.split('#')[0]
        if req.method == 'GET' and (path == url or path == compact or
                local and path.startswith(origin) and '?' not in path and path[len(origin):].split('/')[0]
                in ('atelier', 'world', 'voyage', 'loft', 'three.module.min.js', 'three.core.min.js',
                    'dm.woff2', 'space.woff2', 'living-hq.mp4')):
            route.continue_()
        else:
            errors.append(req.method + ' ' + path[:72])
            route.abort()

    page.route('**/*', guard)
    page.add_init_script("""window.copies = []
        Object.defineProperty(navigator, 'clipboard', {value: {writeText: async value => {
            if (window.refuse) throw Error()
            if (window.deferCopy) await new Promise(resolve => { window.releaseCopy = resolve })
            copies.push(value)
        }}})""")
    page.goto(url + '#my-hq')
    modal = page.get_by_role('dialog', name='Your first morning in HQ')
    close = modal.get_by_role('button', name='Close setup preview')
    copy = modal.locator('.ki-copy')
    current = modal.locator('.ki-request')
    status = modal.locator('.ki-status')
    options = modal.locator('.ki-options button')
    expect(modal).to_be_visible()
    expect(close).to_be_focused()
    if not local:
        page.screenshot(path=screens / 'setup-direct.png')
    expect(status).to_contain_text('Preview only')
    expect(modal).to_contain_text('Other processes')
    expect(options).to_have_count(3)
    assert page.evaluate('copies') == []
    text = []
    for i, purpose in enumerate(['review link', 'Night Shift link', 'design link']):
        options.nth(i).click()
        expect(options.nth(i)).to_have_attribute('aria-pressed', 'true')
        assert ('daily totals' in modal.inner_text()) == (i == 1)
        prompt = current.inner_text()
        assert purpose in prompt and 'single-user' in prompt and 'loopback' in prompt
        assert 'private brief' in prompt and 'AGENTS.md' in prompt and 'No publishing' in prompt
        assert 'https://github.com/brokemac79/claw-world on main' in prompt
        assert all(x not in prompt for x in ['07:49', 'Tokyo', 'London', '127.0.0.1', 'SYNTHETIC'])
        assert page.evaluate('copies') == text
        text.append(prompt)
        copy.click()
        expect(status).to_contain_text('Copied.')
        assert page.evaluate('copies') == text
    page.evaluate('window.deferCopy = true')
    copy.click()
    options.first.click()
    page.evaluate('releaseCopy()')
    expect(status).to_contain_text('Preview only')
    page.evaluate('window.refuse = true')
    copy.click()
    expect(status).to_contain_text('Request selected')
    assert page.evaluate('getSelection().toString()') == text[0]
    page.keyboard.press('Escape')
    expect(modal).to_be_hidden()
    expect(page).to_have_url(url)
    expect(page.locator('.voyage-link')).to_be_focused()
    expect(page.locator('#panorama[data-ready=yes]')).to_be_visible(timeout=90000)
    film = page.locator('.film-key')
    film.click()
    player = page.locator('.cinema video')
    player.evaluate('v => { v.muted = true }')
    expect(player).to_have_js_property('paused', False, timeout=15000)
    expect(player).to_have_js_property('duration', 96, timeout=15000)
    chapters = page.get_by_role('combobox', name='Jump to a film chapter')
    expect(chapters.locator('option')).to_have_count(8)
    player.evaluate('v => v.pause()')
    for instant in [19.2, 36, 45.6, 57.6, 67.2, 81.6, 0]:
        chapters.select_option(value=str(instant))
        expect(player).to_have_js_property('seeking', False, timeout=15000)
        assert abs(player.evaluate('v => v.currentTime') - instant) < .01
        expect(player).to_have_js_property('paused', True)
    player.evaluate('v => v.play()')
    chapters.select_option(value="36")
    expect(player).to_have_js_property('paused', False)
    open_setup = page.locator('.ki-film .ki-open')
    practice = page.get_by_role('button', name='Try the Tokyo rescue', exact=True)
    for w, h in [(320, 568), (390, 844), (667, 375), (1024, 720), (1440, 860)]:
        page.set_viewport_size(dict(width=w, height=h))
        expect(chapters).to_be_in_viewport(ratio=1)
        expect(page.get_by_role('button', name='Close film')).to_be_in_viewport(ratio=1)
        assert page.locator('.cinema').evaluate("d => d.scrollWidth <= d.clientWidth + 1")
        expect(practice).to_be_in_viewport(ratio=1)
        expect(open_setup).to_be_in_viewport(ratio=1)
        if not local:
            page.screenshot(path=screens / ('film-actions-' + str(w) + '.png'))
        open_setup.click()
        expect(player).to_have_js_property('paused', True)
        expect(current).to_have_text(text[0])
        expect(close).to_be_focused()
        expect(status).to_contain_text('Preview only')
        assert modal.evaluate('el=>el.scrollWidth <= el.clientWidth+1')
        if h > 700:
            assert modal.evaluate('el=>el.clientHeight <= el.lastElementChild.offsetTop + el.lastElementChild.offsetHeight + 2')
        if not local:
            page.screenshot(path=screens / ('setup-film-' + str(w) + '.png'))
        copy.scroll_into_view_if_needed()
        expect(copy).to_be_in_viewport(ratio=1)
        close.click()
        expect(open_setup).to_be_focused()
        expect(player).to_have_js_property('paused', True)
    practice.click()
    expect(page.locator('.cinema')).to_be_hidden()
    expect(page.locator('.tk-copy')).to_be_focused()
    expect(page.locator('.tk-request')).to_contain_text('RESCUE.md')
    page.keyboard.press('Escape')
    expect(film).to_be_focused()
    assert page.evaluate('copies') == text + [text[-1]]
    assert page.evaluate('localStorage.length + sessionStorage.length') == 0
    if not local:
        page.goto(compact + '#my-hq')
        expect(page.locator('#panorama[data-ready=yes]')).to_be_visible(timeout=90000)
        expect(page.locator('.ki-open,.ki-dialog,.film-key')).to_have_count(0)
    assert not errors, errors
    page.close()
    print('PASS', 'local' if local else 'portable', 'private request preview, 3 choices, denied/deferred copy, film and return')
    return text


try:
    assert proc.stdout.readline()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
            args=['--enable-unsafe-swiftshader' if '--webgl' in sys.argv else '--disable-webgl'])
        assert check(browser, portable) == check(browser, origin)
        browser.close()
finally:
    proc.terminate()
    proc.wait(timeout=10)
