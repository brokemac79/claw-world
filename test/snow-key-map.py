"""After building Snow Day or Play: python3 test/snow-key-map.py [portable.html].
No server, OpenShell or model. The local-mode checks intercept every request.
"""
from pathlib import Path
import json
import os
import subprocess
import sys

from playwright.sync_api import expect, sync_playwright

screens = Path('screens')
src = Path(sys.argv[1]) if len(sys.argv) > 1 else screens / 'Claw-World-Play.html'
if len(sys.argv) == 1 and not src.exists():
    src = screens / 'Claw-World-Snow-Day.html'
rows = json.loads(Path('snow-day/runs/sweep.json').read_bytes())
errors = []


def shot(page, name):
    if os.getenv('SNOW_CAPTURE'):
        page.screenshot(path=screens / ('keys-' + name + '.png'))


def make(browser, w=1280, h=720):
    p = browser.new_page(viewport=dict(width=w, height=h), reduced_motion='reduce',
                         has_touch=w <= 520, offline=True, service_workers='block')
    p.set_default_timeout(5000)
    p.on('pageerror', lambda e: errors.append(str(e)[:160]))
    p.on('console', lambda m: errors.append(m.text[:120]) if m.type == 'error' else None)
    return p


def recorded(page, mask):
    q = page.locator
    row = rows[mask]
    button = q('#key-windows [aria-pressed=true]')
    expect(button).to_have_attribute('data-trial', str(mask))
    expect(button).to_have_attribute('tabindex', '0')
    expect(q('#key-windows [tabindex="0"]')).to_have_count(1)
    expect(button).to_have_text(f'{mask+1:02}')
    assert row['result'] in button.get_attribute('aria-label')
    assert q('#grants [aria-pressed=true]').evaluate_all('a=>a.reduce((m,b)=>m|+b.dataset.bit,0)') == mask
    expect(q('#achieved')).to_have_text('Just enough access' if mask == 3 else
        'File saved, too much access' if row['result'] == 'written' else 'No file created')
    expect(q('#key-source')).to_have_text(f'Recorded trial {mask+1:02}')
    log = q('#key-log').text_content()
    assert log.startswith(f"Recorded trial {mask+1} of 32 · {row['result']}\n")
    assert '\n'.join(row['linesOfProof']) in log
    assert json.dumps(row['checks'], indent=2) in log
    assert (row['sha256'] in log) if 'sha256' in row else ('SHA-256' not in log)


def puzzle(browser, w, h):
    p = make(browser, w, h)
    q = p.locator
    p.on('request', lambda r: errors.append('unexpected network') if r.url.startswith('http') else None)
    p.goto(src.resolve().as_uri())
    for selector in ['#trigger', '#investigate', '#inspect-lock', '[data-view=four]']:
        q(selector).click()
    expect(q('#four-verdict')).to_have_text('Reminder blocked')
    q('#view-four [data-goto=keys]').click()
    expect(q('#key-map')).to_be_hidden()
    expect(q('#key-fix')).to_be_hidden()
    assert 'Same file as five' not in q('#view-keys').inner_text()
    q('#grants [data-bit="1"]').press('Space')
    q('#reveal-keys').press('Enter')
    expect(q('#key-map')).to_be_visible()
    recorded(p, 1)
    expect(q('#key-run')).to_be_hidden()
    expect(q('#key-windows button')).to_have_count(32)
    for kind, total in [('blocked', 24), ('excess', 7), ('ideal', 1)]:
        expect(q(f'#key-windows [data-kind={kind}]')).to_have_count(total)
    assert q('.book-scroll').evaluate('s=>s.scrollWidth<=s.clientWidth+1'), w
    # Check every orthogonal neighbour using rendered geometry, not DOM order.
    cells = q('#key-windows button').evaluate_all("""buttons=>buttons.map(b=>{
      const {x,y,width,height}=b.getBoundingClientRect()
      return [Math.round(x),Math.round(y),width,height,+b.dataset.trial]
    })""")
    grid = {(x, y): mask for x, y, width, height, mask in cells if width >= 40 and height >= 44}
    assert sorted(grid.values()) == list(range(32)), (w, cells)
    xs, ys = sorted({x for x, _ in grid}), sorted({y for _, y in grid})
    for i, x in enumerate(xs):
        for j, y in enumerate(ys):
            for m, n in [(i-1, j), (i, j-1)]:
                if m >= 0 and n >= 0:
                    assert bin(grid[x, y] ^ grid[xs[m], ys[n]]).count('1') == 1
    q('#reveal-keys').focus()
    p.keyboard.press('Tab')
    expect(q('[data-trial="1"]')).to_be_focused()
    up = 'ArrowLeft' if w <= 520 else 'ArrowUp'
    p.keyboard.press(up)
    recorded(p, 3)
    expect(q('#key-delta')).to_contain_text('Added write')
    p.keyboard.press('ArrowDown' if w <= 520 else 'ArrowRight')
    recorded(p, 7)
    expect(q('#key-delta')).to_contain_text('Home folder')
    q('#show-checks').click()
    expect(q('#key-log')).to_be_visible()
    for mask in (range(32) if w in (1280, 320) else [0, 2, 3, 31]):
        window = q(f'[data-trial="{mask}"]')
        if w <= 520:
            window.tap()
        else:
            window.click()
        recorded(p, mask)
    shot(p, f'full-{w}')
    if w <= 910:
        q('#key-jump').click()
        expect(q('#grants button').first).to_be_focused()
        expect(q('#achieved')).to_be_in_viewport()
        shot(p, f'controls-{w}')
        q('#key-back').click()
        expect(q('[data-trial="31"]')).to_be_focused()
        expect(q('[data-trial="31"]')).to_be_in_viewport(ratio=1)
    q('#show-checks').click()
    q('#full-keys').click()
    for mask in [27, 19, 3]:
        q('#key-fix').press('Enter')
        recorded(p, mask)
    expect(q('#key-fix')).to_be_hidden()
    expect(q('#show-checks')).to_be_focused()
    q('#reset-keys').click()
    for mask in [1, 3]:
        q('#key-fix').click()
        recorded(p, mask)
    last = 3
    for i in range(32 if w == 1280 else 4):
        mask = 3 ^ i ^ (i >> 1)
        if i:
            q(f'#grants [data-bit="{mask ^ last}"]').press('Space')
        recorded(p, mask)
        last = mask
    q('#reveal-keys').click()
    expect(q('#key-map')).to_be_hidden()
    expect(q('#key-fix')).to_be_hidden()
    q('#reveal-keys').click()
    recorded(p, last)
    q('[data-view=audit]').click()
    expect(q('#grid .deny').first).to_be_visible()
    p.keyboard.press('Escape')
    q('#inspect-lock').click()
    q('[data-view=keys]').click()
    expect(q('#key-map')).to_be_hidden()
    p.keyboard.press('Escape')
    q('#find-gap').click()
    q('#approve').click()
    expect(q('#save-plan')).to_be_visible()
    p.close()
    assert not errors, errors
    print('PASS', w, h, 'geometry, puzzle, replay, log, arrows, fixes and story')


def pending(browser, mode):
    # Bundle the real local UI but fulfil the document and drill in Playwright.
    page = subprocess.check_output(['node', '--input-type=module', '-e',
        "import {snowPage} from './scripts/snow.mjs';process.stdout.write(await snowPage({preview:true," + mode + ":true}))"])
    p = make(browser)
    q = p.locator
    calls = []
    origin = 'http://127.0.0.1/'

    def handle(route):
        request = route.request
        if request.url == origin and request.method == 'GET':
            route.fulfill(body=page, content_type='text/html')
        elif request.url == origin + 'drill' and request.method == 'POST':
            calls.append(route)
        else:
            errors.append('unexpected request')
            route.abort()

    p.route('**/*', handle)
    p.goto(origin + '#fixture')
    if mode == 'keysOnly':
        q('#enter-lab').click()
        q('#reveal-keys').click()
        q('[data-trial="7"]').click()
        assert not calls
        with p.expect_request('**/drill'):
            q('#try-local').click()
        assert calls[0].request.post_data_json == {'op': 'keys', 'mask': 7}
    else:
        q('#enter-week').click()
        with p.expect_request('**/drill'):
            q('#four-run').click()
        q('[data-view=keys]').click()
        q('#reveal-keys').click()
        expect(q('#key-run')).to_be_hidden()
    expect(q('#key-windows button:disabled')).to_have_count(32)
    expect(q('#grants button:disabled')).to_have_count(5)
    for key in ['full-keys', 'reset-keys', 'key-fix', 'try-local']:
        expect(q('#' + key)).to_be_disabled()
    p.evaluate("""()=>{for(const b of document.querySelectorAll('#key-windows button,#grants button,#key-fix'))
      b.dispatchEvent(new MouseEvent('click'))}""")
    recorded(p, 7 if mode == 'keysOnly' else 0)
    assert len(calls) == 1
    if mode == 'keysOnly':
        row = dict(rows[7], linesOfProof=['fixture-only marker'])
        calls[0].fulfill(json=row)
        expect(q('#trial-info')).to_contain_text('Tested here')
        expect(q('#key-log')).to_contain_text('fixture-only marker')
        expect(q('#key-source')).to_contain_text('Local test')
        q('#reveal-keys').click()
        q('#reveal-keys').click()
        expect(q('#key-log')).to_contain_text('fixture-only marker')
        q('[data-trial="7"]').click()
        recorded(p, 7)
        assert 'fixture-only marker' not in q('#key-log').inner_text()
        q('#key-fix').click()
        recorded(p, 3)
        assert len(calls) == 1
        with p.expect_request('**/drill'):
            q('#try-local').click()
        calls[1].fulfill(json=row)  # mismatch must not replace evidence
        expect(q('#trial-info')).to_contain_text('No verified local test')
        recorded(p, 3)
        assert len(calls) == 2
    else:
        calls[0].fulfill(json=json.loads(Path('snow-day/runs/four-files.json').read_bytes()))
        expect(q('#four-status')).to_contain_text('Local run verified')
        q('[data-trial="31"]').click()
        recorded(p, 31)
        assert len(calls) == 1
        q('[data-view=four]').click()
        for again in [False, True]:
            if again:
                q('[data-scope=minimal]').click()
            source = 'Recorded test' if again else 'Your local run'
            previous = 'recorded example' if again else 'previous local run'
            scope = 'minimal' if again else 'files'
            original = json.loads(Path('snow-day/runs/four-'+scope+'.json').read_bytes())
            bad = json.loads(json.dumps(original))
            bad['agent']['answer']['minutes'] = 10
            with p.expect_request('**/drill'):
                q('#four-run').click()
            calls[-1].fulfill(json=bad)
            expect(q('#four-status')).to_contain_text('No new result')
            expect(q('#four-status')).to_contain_text(previous)
            expect(q('#four-source')).to_contain_text(source)
            expect(q('#four-run')).to_be_enabled()
            with p.expect_download() as saved:
                q('#four-save').click()
            assert json.loads(saved.value.path().read_bytes()) == original
            with p.expect_request('**/drill'):
                q('#four-run').click()
            if again:
                original['agent']['tools'] = {'unresolvedError': {'toolName': 'read'}, **original['agent']['tools']}
            calls[-1].fulfill(json=original)
            expect(q('#four-status')).to_contain_text('Local run verified')
            expect(q('#four-source')).to_contain_text('Your local run')
            if again:
                expect(q('#four-proof')).to_contain_text('unresolved read')
                with p.expect_download() as saved:
                    q('#four-save').click()
                assert json.loads(saved.value.path().read_bytes()) == original
        assert len(calls) == 5
    expect(q('#key-windows button:disabled')).to_have_count(0)
    p.close()
    assert not errors, errors
    print('PASS intercepted', mode, 'pending lock, source identity and request count')


with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=['--disable-webgl'])
    for size in [(1280, 720), (320, 480), (390, 844), (740, 360), (950, 820)]:
        puzzle(b, *size)
    pending(b, 'keysOnly')
    pending(b, 'live')
    b.close()
