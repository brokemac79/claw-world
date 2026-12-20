"""Root production dependencies + Playwright. Only fictional inputs; no server."""
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright


def generate(folder):
    module = Path(__file__).resolve().parents[1] / 'scripts/week-page.mjs'
    env = {k: os.environ[k] for k in ('PATH', 'SystemRoot', 'TMPDIR', 'TMP', 'TEMP') if k in os.environ}
    subprocess.run(['node', '--input-type=module', '-e', """
        import {writeFile} from 'node:fs/promises'
        const {weekPage} = await import(process.argv[1])
        const pending = weekPage()
        if (!(pending instanceof Promise)) throw Error('Expected an asynchronous builder')
        const html = await pending
        if (typeof html !== 'string') throw Error('Expected HTML')
        await writeFile('My week.html', html)
    """, module.as_uri()], check=True, cwd=folder, env=env, timeout=30)
    path = folder / 'My week.html'
    assert list(folder.iterdir()) == [path]
    data = path.read_bytes()
    assert len(data) < 1_000_000
    html = data.decode()
    for notice in ('MIT License', 'SIL OPEN FONT LICENSE', 'Mozilla Public License Version 2.0', 'ical.js-2.2.1.tgz'):
        assert notice in html
    assert not any(word in html for word in ('SNOW_ASSETS', 'city.webp', 'data:video/', 'filmedGrants', 'private-day.json'))
    policy = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', html)[1]
    for directive in ("default-src 'none'", "connect-src 'none'", "base-uri 'none'", "form-action 'none'", "worker-src blob:"):
        assert directive in policy.split('; ')
    scripts = re.findall(r'<script>(.*?)</script>', html, re.S)
    assert len(scripts) == 1
    digest = base64.b64encode(hashlib.sha256(scripts[0].encode()).digest()).decode()
    assert "script-src 'sha256-" + digest + "'" in policy.split('; ')
    print(len(data), 'bytes · foreign cwd, single file, licences and script hash OK')
    return path


def upload(name, data):
    return dict(name=name, mimeType='application/json' if name.endswith('.json') else 'text/calendar', buffer=data)


def busy(name, day, start, end):
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:fictional-' + name,
             'SUMMARY:NEVER-COPY', 'LOCATION:NEVER-COPY', f'DTSTART:202701{day}T{start}00Z',
             f'DTEND:202701{day}T{end}00Z', 'END:VEVENT', 'END:VCALENDAR', '']
    return upload(name + '.ics', '\r\n'.join(lines).encode())


def exercise(browser, path, width):
    p = browser.new_page(offline=True, accept_downloads=True, timezone_id='Europe/London',
                         viewport=dict(width=width, height=720), reduced_motion='reduce')
    p.set_default_timeout(6000)
    errors, downloads, workers = [], [], []
    p.on('pageerror', lambda _: errors.append('page error'))
    p.on('console', lambda m: errors.append('console error') if m.type == 'error' else None)
    p.on('request', lambda r: errors.append('unexpected request') if r.url != path.as_uri() else None)
    p.route(re.compile('^https?:'), lambda r: r.abort())
    p.on('worker', lambda w: workers.append(w.url.startswith('blob:')))
    p.on('download', lambda d: downloads.append(d))
    p.add_init_script("""window.writes = 0
        for (const [obj, key] of [[Storage.prototype, 'setItem'], [indexedDB, 'open'], [navigator.clipboard, 'writeText']])
          if (obj) obj[key] = () => { window.writes++; throw Error('Unexpected write') }
    """)
    p.clock.set_fixed_time('2027-01-04T09:00:00Z')
    p.goto(path.as_uri())
    q = p.locator
    press = p.keyboard.press

    def fits():
        assert p.evaluate("""document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll('button, input, a, .week-board, .wd, .week-set-sheet')]
              .every(el => !el.clientWidth || el.getBoundingClientRect().right <= innerWidth + 1)""")

    def download(el):
        n = len(downloads)
        with p.expect_download() as result:
            el.press('Enter')
        data = result.value.path().read_bytes()
        assert len(downloads) == n + 1 and b'NEVER-COPY' not in data
        return data

    def choose(button, files):
        with p.expect_file_chooser() as picker:
            q(button).press('Enter')
        picker.value.set_files(files)

    expect(q('h1')).to_have_text('Plan my week')
    expect(q('dialog, iframe, video, nav, #enter-week, #ask-day, [data-files], script[src]')).to_have_count(0)
    expect(q('#week-start')).to_have_value('2027-01-04')
    expect(q('#week-kind')).to_contain_text('Your week')
    expect(q('#week-practice, #practice-welcome')).to_have_count(0)
    expect(q('h2#week-title')).to_be_visible()
    expect(q('#away-hint')).to_contain_text('While I’m away')
    expect(q('.week-line')).to_have_count(5)
    p.evaluate('document.fonts.ready')
    fits()
    press('Tab')
    expect(q('#week-edit')).to_be_focused()
    assert q('#week-edit').evaluate("el=>getComputedStyle(el).outlineStyle!='none'")
    press('Enter')
    expect(q('#week-start')).to_be_focused()
    q('#week-start').fill('2027-01-11')
    work = busy('Work', 11, '1420', '1500')
    home = busy('Home', 11, '1400', '1440')
    choose('#week-load', work)
    choose('#home-load', home)
    for side in ('week', 'home'):
        expect(q('#' + side + '-feedback')).to_contain_text('1 busy block')
    assert workers == [True, True]
    expect(q('#week-overlap')).to_contain_text('counted once')
    expect(q('.wd .fit').first).to_contain_text('Work 13:30–14:00')
    assert 'NEVER-COPY' not in q('main').text_content()
    assert not downloads
    links = q('#week-downloads a')
    first = [download(links.nth(i)) for i in (0, 1)]
    for data, side, other, start in [(first[0], b'home', b'work', b'1510'), (first[1], b'work', b'home', b'1330')]:
        assert data.count(b'BEGIN:VEVENT') == data.count(b'UID:snow-' + side) == 5
        assert b'UID:snow-' + other not in data and b'DTSTART:20270111T' + start + b'00' in data
    assert b'pickup' not in first[1].lower() and b'release' not in first[0].lower()

    q('#week-routine summary').press('Enter')
    routine = upload('routine.json', download(q('#routine-save')))
    assert json.loads(routine['buffer']) == dict(version=1, earliest=540, deadline=900, walk=20,
                                                length=30, buffer=0, monToFri=[930]*5)
    q('#routine-cancel').press('Enter')
    pickup = q('.wd input[type=time]').first
    pickup.fill('16:00')
    q('#week-changes summary').press('Enter')
    changes = q('#week-changes a')
    expect(changes).to_have_count(1)
    correction = download(changes.first)
    assert b'Home' in correction and b'15:10' in correction and b'15:40' in correction and b'Work' not in correction
    fits()
    pickup.fill('14:20')
    expect(links).to_have_count(0)
    expect(changes).to_have_count(0)
    expect(q('.wd .fit').first).to_contain_text('Pickup overlaps')
    expect(q('.window-choice')).to_have_count(0)
    fits()
    choose('#home-load', upload('bad.ics', b'not a calendar'))
    expect(q('#home-feedback')).to_contain_text('Previous times removed')
    expect(q('#week-out')).to_contain_text('Export paused')
    expect(links).to_have_count(0)

    choose('#week-open-set', [routine, work, upload('Home.ics', work['buffer'])])
    expect(q('#week-set-status')).to_contain_text('Duplicate export')
    apply = q('#week-set-apply')
    expect(apply).to_be_hidden()
    press('Escape')
    expect(q('#week-open-set')).to_be_focused()
    expect(pickup).to_have_value('14:20')
    choose('#week-open-set', [routine, home, work])
    expect(q('#week-set-status')).to_contain_text('All selected days fit')
    expect(q('#week-set-days strong')).to_have_count(5)
    expect(q('.week-set-sheet h2')).to_be_focused()
    expect(pickup).to_have_value('14:20')
    fits()
    apply.press('Enter')
    expect(links.first).to_be_focused()
    assert len(downloads) == 4
    assert [download(links.nth(i)) for i in (0, 1)] == first
    q('#week-start').fill('2027-01-18')
    expect(links).to_have_count(0)
    expect(q('#week-out')).to_contain_text('Export paused')
    q('#week-reset').press('Enter')
    q('#plan-release').press('Enter')
    for i, kind in enumerate(('regression', 'copy', 'migration')):
        q('#release-case').select_option(str(i))
        expect(links).to_have_count(0)
        q('.week-line').first.press('Enter')
        expect(q('#work-brief')).to_contain_text(kind + ' check')
        expect(q('#away-hint')).to_be_hidden()
        fits()
    assert b'migration' in download(links.first)
    event = download(links.last)
    assert event.count(b'BEGIN:VEVENT') == 1 and b'pickup' not in event.lower()
    q('#week-first').fill('08:30')
    expect(links).to_have_count(0)
    assert len(downloads) == 8 and all(workers)
    assert p.evaluate('!writes && !localStorage.length && !sessionStorage.length')
    p.clock.set_fixed_time('2027-01-08T19:00:00Z')
    p.reload()
    expect(q('#week-first')).to_have_value('09:00')
    expect(q('#week-changes')).to_be_hidden()
    expect(links).to_have_count(0)
    forward = q('#week-forward button')
    expect(forward).to_be_in_viewport()
    forward.press('Enter')
    expect(q('#week-start')).to_have_value('2027-01-11')
    expect(links).to_have_count(2)
    p.clock.set_fixed_time('2027-01-09T10:00:00Z')
    p.reload()
    expect(q('#week-start')).to_have_value('2027-01-09')
    expect(q('.week-line').first).to_contain_text('Mon 11')
    fits()
    assert not errors and len(downloads) == 8, errors
    p.context.close()
    print('PASS', width, 'keyboard, imports, isolation, routine, changes, conflict, duplicate, revision, no network')


with TemporaryDirectory(prefix='Week test ') as tmp, sync_playwright() as pw:
    page = generate(Path(tmp))
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    for width in (320, 1280):
        exercise(browser, page, width)
    browser.close()
