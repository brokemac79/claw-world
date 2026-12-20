"""Offline Chromium, fictional weeks only. Build both views with root dependencies."""
import os
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from playwright.sync_api import expect, sync_playwright


def build(folder):
    root = Path(__file__).resolve().parents[1]
    env = {k: os.environ[k] for k in ('PATH', 'SystemRoot', 'TMPDIR', 'TMP', 'TEMP') if k in os.environ}
    subprocess.run(['node', '--input-type=module', '-e', """
        import {writeFile} from 'node:fs/promises'
        import {join} from 'node:path'
        import {weekPage} from './scripts/week-page.mjs'
        import {snowPage} from './scripts/snow.mjs'
        await writeFile(join(process.argv[1], 'week.html'), await weekPage())
        await writeFile(join(process.argv[1], 'shared.html'), await snowPage({preview:true, showroom:''}))
    """, str(folder)], check=True, cwd=root, env=env, timeout=60)


def run(browser, path, width):
    p = browser.new_page(viewport=dict(width=width, height=720), offline=True, reduced_motion='reduce',
                         timezone_id='Europe/London', accept_downloads=True)
    errors = []
    p.on('pageerror', lambda e: errors.append('page error'))
    p.on('request', lambda r: errors.append('network') if r.url.startswith(('http:', 'https:')) else None)
    p.set_default_timeout(5000)
    p.clock.set_fixed_time('2027-01-04T09:00:00Z')
    p.goto(path.as_uri())
    q = p.locator
    if path.stem == 'shared':
        q('#enter-week').click()
        q('#week-reset').click()
    p.evaluate('document.fonts.ready')
    trips = q('#week-trips')
    links = q('#week-downloads a')
    days = q('.wd input[type=checkbox]')
    pickup = q('.wd input[type=time]').first
    meetings = q('.wd input[type=text]').first

    def check(values, budget):
        expect(trips).to_be_visible()
        expect(trips.locator('thead th')).to_have_text(['Planned', 'Total', 'In work hours'])
        expect(trips.locator('tbody tr > *')).to_have_text(values)
        expect(q('.week-legend strong:visible')).to_have_text(budget)
        expect(links).to_have_count(2)
        assert q('.week-board').evaluate("""board => board.getBoundingClientRect().right <= innerWidth &&
            [...board.querySelectorAll('td, th, .week-legend, .week-legend strong')].every(el =>
              el.scrollWidth <= el.clientWidth + 1) && board.scrollWidth <= board.clientWidth + 1""")

    def no_plan():
        expect(trips).to_be_hidden()
        expect(trips.locator('tbody')).to_be_empty()
        expect(q('.week-legend strong')).to_have_count(0)
        expect(links).to_have_count(0)

    check(['5 pickups', '3h 20m', '0m'], ['2h 30m', '0m', '27h 30m'])
    assert trips.evaluate("el=>el.getBoundingClientRect().bottom<=innerHeight")
    q('#week-buffer').fill('25')
    check(['5 pickups', '3h 20m', '0m', 'Buffer', '2h 5m', '1h 15m'],
          ['2h 30m', '1h 15m', '0m', '26h 15m'])
    # Only 20 min of Monday's trip and 25 min of its buffer are inside.
    pickup.fill('15:00')
    check(['5 pickups', '3h 20m', '20m', 'Buffer', '2h 5m', '1h 25m'],
          ['2h 30m', '1h 45m', '0m', '25h 45m'])
    for i in range(1, 5):
        days.nth(i).uncheck()
    meetings.fill('09:00-10:00, 09:30-10:30')
    check(['1 pickup', '40m', '20m', 'Buffer', '25m', '25m'], ['30m', '45m', '1h 30m', '3h 15m'])
    for i in (0, 1):
        with p.expect_download() as dl:
            links.nth(i).press('Enter')
        data = dl.value.path().read_bytes()
        assert data.count(b'BEGIN:VEVENT') == 1
        if i == 0:
            assert b'DTSTART:20270104T141500' in data and b'DTEND:20270104T152000' in data
        else:
            assert b'pickup' not in data.lower() and b'buffer' not in data.lower()
    expect(q('#work-brief')).not_to_contain_text('pickup')
    for conflict in ('14:20-14:25', '15:10-15:20', '09:00-14:15'):
        meetings.fill(conflict)
        no_plan()
    meetings.fill('')
    q('#week-buffer').fill('0')
    pickup.fill('09:00')
    # An 08:40 departure is already past on the fixture clock.
    no_plan()
    expect(q('.fit').first).to_contain_text('That time has passed')
    q('#week-start').fill('2027-01-11')
    check(['1 pickup', '40m', '20m'], ['30m', '20m', '0m', '5h 10m'])
    pickup.fill('09:20')
    check(['1 pickup', '40m', '40m'], ['30m', '40m', '0m', '4h 50m'])
    days.first.uncheck()
    no_plan()
    days.first.check()
    q('#plan-release').click()
    no_plan()
    q('#release-protect').uncheck()
    q('.week-line').first.click()
    expect(links).to_have_count(2)
    expect(trips).to_be_hidden()
    expect(trips.locator('tbody')).to_be_empty()
    q('#plan-regular').click()
    check(['1 pickup', '40m', '40m'], ['30m', '40m', '0m', '4h 50m'])
    q('#week-ics').set_input_files(dict(name='bad.ics', mimeType='text/calendar', buffer=b'bad'))
    expect(q('#week-out')).to_contain_text('Export paused')
    no_plan()
    assert not errors, errors
    p.context.close()
    print('PASS', path.stem, width, 'trip totals, partial overlap, buffer, busy union, failures, exports')


with TemporaryDirectory() as tmp, sync_playwright() as pw:
    folder = Path(tmp)
    build(folder)
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    for name in ['week.html', 'shared.html']:
        for width in [320, 1280]:
            run(browser, folder / name, width)
    browser.close()
