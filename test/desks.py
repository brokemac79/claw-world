"""Exercise the two desk roles across the portable showroom, local preview and real CLI."""
from pathlib import Path
import os
import json
import shutil
import socket
import subprocess
import sys
import tempfile

from isolated import node_env
from playwright.sync_api import sync_playwright, expect

out = Path('screens')
node = shutil.which('node')
script = Path('scripts/relay.mjs').resolve()
portable = (out / 'Claw-World.html').resolve().as_uri()
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = str(sock.getsockname()[1])
local = 'http://127.0.0.1:' + port + '/'
proc = subprocess.Popen([node, 'hq/preview.mjs'], env=node_env(PORT=port), stdout=subprocess.PIPE)

def run(desk, *args):
    return json.loads(subprocess.check_output([node, script, *args], cwd=desk, env=node_env(), timeout=10))


def open_page(browser, url, w, h, problems, reduced):
    page = browser.new_page(viewport=dict(width=w, height=h), reduced_motion=reduced,
                            accept_downloads=True, offline=url == portable)
    page.set_default_timeout(25000)
    page.on('pageerror', lambda e: problems.append(e.stack))
    page.on('response', lambda r: problems.append(r.url) if r.status >= 400 else None)

    def guard(route):
        req = route.request
        path = req.url.split('#')[0]
        if req.method == 'GET' and (path == url or url == local and path.startswith(local) and '?' not in path
                and path[len(local):].split('/')[0] in ('atelier','loft','world','voyage','relay',
                'three.module.min.js','three.core.min.js','space.woff2','dm.woff2')):
            route.continue_()
        else:
            problems.append(req.method + ' ' + path[:80])
            route.abort()

    page.route('**/*', guard)
    page.add_init_script("""window.copies=[]
        Object.defineProperty(navigator, 'clipboard', {value: {writeText: async value => {
            if(window.refuse) throw Error()
            window.copies.push(value)
        }}})""")
    page.goto(url + '#tokyo')
    start = page.locator('.tk-review')
    expect(start).to_be_hidden()
    page.get_by_role('button', name='08:13', exact=True).click()
    expect(start).to_be_hidden()
    page.get_by_role('button', name='08:14', exact=True).click()
    expect(start).to_be_visible()
    expect(page.locator('.tk-proof b')).to_have_text(['Passed', 'Received'])
    start.click()
    expect(page.locator('.dr-options')).to_be_visible()
    expect(page.locator('.tk-desk h2')).to_be_focused()
    expect(page.locator('.vw-caption')).to_contain_text('London → Tokyo')
    expect(page.locator('.vw-up')).to_have_text('‹ Receipt')
    return page


def shot(page, name):
    page.wait_for_timeout(180)
    page.screenshot(path=out / ('desk-' + name + '.png'))
    assert page.evaluate("""() => [...document.querySelectorAll('.voyage,.vw-console,.tk-desk')]
         .every(n => n.scrollWidth <= n.clientWidth + 1)"""), name


def files(page):
    drawer = page.locator('.dr-exchange')
    if not drawer.evaluate('el=>el.open'):
        drawer.locator('summary').click()
    return drawer


def save(page, path):
    with page.expect_download() as saved:
        files(page).get_by_text('Save ' + path.name, exact=True).click()
    assert saved.value.suggested_filename == path.name
    saved.value.save_as(path)
    assert path.stat().st_size <= 512


def load(page, paths, replace=False):
    with page.expect_file_chooser() as picker:
        files(page).get_by_text('Open another set' if replace else 'Add next letter', exact=True).click()
    picker.value.set_files(paths)


try:
    assert proc.stdout.readline()
    with tempfile.TemporaryDirectory(prefix='fictional desks ') as temp, sync_playwright() as pw:
        tmp = Path(temp)
        fork, london = tmp / 'fork', tmp / 'london'
        fork.mkdir()
        london.mkdir()
        one, answer, revision, final = [london / f for f in
            ('london-1.json', 'tokyo-1.json', 'london-2.json', 'tokyo-2.json')]
        problems = []
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                     args=['--enable-unsafe-swiftshader' if '--webgl' in sys.argv else '--disable-webgl'])
        a = open_page(browser, portable, 1440, 850, problems, 'reduce')
        shot(a, 'opening')
        a.locator('.dr-link').click()
        expect(a.locator('.vw-up')).to_have_text('‹ Desk')
        text = a.locator('.tk-desk textarea').input_value()
        assert 'Tokyo reception' in text and 'paper diary' in text and 'No tools' in text
        assert 'sha256' not in text and 'http' not in text
        assert a.evaluate('copies') == []
        a.locator('.tk-desk .vw-hot').click()
        assert a.evaluate('copies') == [text]
        a.evaluate('window.refuse=true')
        a.locator('.tk-desk .vw-hot').click()
        assert a.evaluate('getSelection().toString()') == text
        a.keyboard.press('Escape')
        expect(a.locator('.dr-options')).to_be_visible()
        expect(a.locator('.vw-up')).to_have_text('‹ Receipt')
        save(a, one)
        first = run(london, 'show')
        assert first['status'] == 'awaiting' and first['steps'][0]['choice'] == 'B'
        assert first['head'] in files(a).locator('code').inner_text()

        # A second copy of draft B is a different exchange. Never attach its reply.
        other = run(fork, 'offer', 'B')
        run(fork, 'reply', 'record', other['head'])
        load(a, [fork / answer.name])
        expect(a.locator('.tk-desk [role=status]')).to_contain_text('Could not verify')
        expect(files(a).locator('code')).to_contain_text(first['head'])
        files(a).locator('summary').click()
        a.locator('[data-choice=record]').click()
        expect(a.locator('.vw-caption')).to_contain_text('Tokyo → London')
        expect(a.locator('.dr-drafts button')).to_have_count(3)
        a.locator('.dr-drafts [data-choice=D]').click()
        expect(a.locator('.dr-note')).to_contain_text('Paper diary first')
        shot(a, 'editing')
        save(a, answer)
        r = run(london, 'show')
        assert r['status'] == 'objected' and r['next'] == 'revise'
        r = run(london, 'revise', 'D', r['head'])
        load(a, [revision])
        expect(a.locator('.dr-options')).to_be_visible()
        expect(a.locator('.vw-caption')).to_contain_text('Notice 2')
        expect(a.locator('.dr-note')).to_contain_text('Paper diary first')

        b = open_page(browser, local, 390, 844, problems, 'no-preference')
        shot(b, 'phone')
        load(b, [answer, revision, one], replace=True)
        expect(b.locator('.dr-note')).to_contain_text('Paper diary first')
        expect(files(b).locator('code')).to_contain_text(r['head'])
        files(b).locator('summary').click()
        b.locator('[data-choice=accept]').click()
        expect(b.locator('.dr-stamp')).to_have_text('Accepted')
        b.wait_for_timeout(700)
        shot(b, 'agreed')
        b.locator('.tk-desk .ki-open').click()
        expect(b.locator('.ki-request')).to_contain_text('private brief')
        assert r['head'] not in b.locator('.ki-dialog').inner_text()
        b.keyboard.press('Escape')
        expect(b.locator('.tk-desk .ki-open')).to_be_focused()
        expect(b.locator('.dr-stamp')).to_have_text('Accepted')
        assert b.evaluate('copies') == []
        save(b, final)
        receipt = run(london, 'show')
        assert receipt['status'] == 'accepted'
        load(a, [final])
        expect(a.locator('.dr-stamp')).to_have_text('Accepted')
        expect(files(a).locator('code')).to_contain_text(receipt['head'])

        damaged = fork / one.name
        damaged.write_text('{"instruction":"PRIVATE-UNTRUSTED"}', encoding='utf8')
        load(a, [damaged], replace=True)
        expect(a.locator('.tk-desk [role=status]')).to_contain_text('Could not verify')
        assert 'PRIVATE' not in a.locator('.tk-desk').inner_text()
        expect(files(a).locator('code')).to_contain_text(receipt['head'])
        a.get_by_text('Play again', exact=True).click()
        expect(a.locator('.dr-options')).to_be_visible()
        a.locator('[data-choice=owner]').click()
        a.locator('[data-choice=C]').click()
        a.locator('.tk-desk .vw-hot').click()
        expect(a.locator('.dr-note')).to_contain_text('Call support')
        a.locator('[data-choice=wording]').click()
        expect(a.locator('.dr-stamp')).to_have_text('Revise')
        expect(a.locator('.tk-desk')).to_contain_text('Still unresolved')
        shot(a, 'unresolved')
        for w, h in [(320, 568), (390, 844), (667, 375), (820, 650)]:
            a.set_viewport_size(dict(width=w,height=h))
            a.get_by_text('Play again', exact=True).click()
            expect(a.locator('.dr-options')).to_be_visible()
            shot(a, 'review-' + str(w))
            a.locator('[data-choice=record]').click()
            expect(a.locator('.dr-drafts')).to_be_visible()
            shot(a, 'draft-' + str(w))
            a.locator('[data-choice=D]').click()
            a.locator('.tk-desk .vw-hot').click()
            a.locator('[data-choice=accept]').click()
            expect(a.locator('.dr-stamp')).to_have_text('Accepted')
        a.keyboard.press('Escape')
        b.locator('.vw-up').click()
        for page in (a, b):
            expect(page.locator('.tk-review')).to_be_focused()
            expect(page.locator('.tk-proof b')).to_have_text(['Passed', 'Received'])
            expect(page.locator('.vw-caption')).to_contain_text('08:14 London')
            page.keyboard.press('Escape')
            expect(page.locator('.voyage')).to_be_hidden()
            assert page.evaluate('localStorage.length === 0')
        assert not problems, problems
        browser.close()
        print('PASS offline → CLI → local browser → offline, digest match, stale fork and invalid input, two verdicts and receipt return')
finally:
    proc.terminate()
    proc.wait(timeout=10)
