"""Offline fictional weeks; optionally compare actual calendar files against a prior build."""
import argparse
from datetime import datetime
import os
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--baseline', type=Path)
parser.add_argument('--html', type=Path, default=Path('screens/Claw-World-Snow-Day.html'))
args = parser.parse_args()
marker = 'PRIVATE-MEETING-419'
errors = []


def start(path, width=1280, zone='Europe/London'):
    page = browser.new_page(offline=True, accept_downloads=True, has_touch=width < 500,
                            viewport=dict(width=width, height=640 if width < 500 else 720),
                            timezone_id=zone, reduced_motion='reduce')
    page.clock.set_fixed_time('2027-01-04T08:00:00Z')
    page.set_default_timeout(6000)
    page.route(re.compile('^https?://'), lambda r: r.abort())
    page.on('request', lambda r: errors.append('network') if r.url.startswith(('http:', 'https:')) else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:80]) if m.type == 'error' or marker in m.text else None)
    page.add_init_script("""window.storageReads=0
      for (const k of ['localStorage','sessionStorage','indexedDB'])
        Object.defineProperty(window,k,{get(){window.storageReads++;throw Error('No storage')}})""")
    page.goto(path.resolve().as_uri())
    page.locator('#enter-week').click()
    page.locator('#week-start').fill('2027-01-11')
    return page


def finish(p):
    assert not p.evaluate('storageReads')
    assert not errors, errors
    assert marker not in p.locator('#view-week').inner_text()
    p.context.close()


def download(p, selector, action='click'):
    with p.expect_download() as dl:
        if action == 'key':
            p.keyboard.press('Enter')
        else:
            getattr(p.locator(selector), action)()
    content = dl.value.path().read_text(encoding='utf8')
    assert marker not in content and marker not in dl.value.suggested_filename
    return content


def full(p, side):
    return download(p, '#week-downloads a[download*="-' + side + '-"]')


def slots(text):
    pairs = re.findall(r'DTSTART:(\d{8})T(\d{4})00\s+DTEND:\1T(\d{4})00', text)
    assert len(pairs) == text.count('BEGIN:VEVENT') > 0
    return {datetime.strptime(d, '%Y%m%d').date().isoformat(): a[:2]+':'+a[2:]+'–'+b[:2]+':'+b[2:]
            for d, a, b in pairs}


def actions(before, after):
    a, b = slots(before), slots(after)
    return [date+'  '+('Add '+b[date] if date not in a else 'Remove '+a[date] if date not in b
                       else a[date]+' → '+b[date]) for date in sorted(set(a) | set(b)) if a.get(date) != b.get(date)]


def measure(path, old, second):
    p = start(path)
    q = p.locator
    use = q('#week-grid input[type=checkbox]')
    if second:
        use.nth(1).uncheck()
    expect(q('#week-changes')).to_be_hidden()
    before = {s: full(p, s) for s in ('home', 'work')}
    if second:
        use.nth(1).check()
        q('.wd input[type=time]').nth(3).fill('14:30')
    else:
        q('.wd input[type=text]').first.fill('14:30-14:55')
        q('.wd input[type=time]').nth(1).fill('15:55')
        q('.wd input[type=text]').nth(2).fill('09:00-09:20')
        use.last.uncheck()
    actual = {}
    if not old:
        q('#week-changes summary').click()
        expect(q('.week-delta')).to_have_count(5)
        if second:
            expect(q('.week-delta').nth(1)).to_contain_text('Add')
        else:
            expect(q('.week-delta').nth(2)).to_contain_text('Event times unchanged')
            expect(q('.week-delta').nth(2)).to_contain_text('Busy added 09:00–09:20')
            expect(q('.week-delta').last).to_contain_text('Off')
        for side in before:
            text = download(p, '#week-changes a[download*="-'+side+'-"]')
            assert 'VEVENT' not in text and '09:20' not in text and '14:55' not in text
            assert not re.search('pickup|home|school' if side == 'work' else 'work|release', text, re.I)
            actual[side] = [line for line in text.splitlines() if line.startswith('2027-')]
    after = {s: full(p, s) for s in before}
    expected = {s: actions(before[s], after[s]) for s in before}
    if not old:
        assert actual == expected, (actual, expected)
        expect(q('#week-changes a')).to_have_count(0)
        expect(q('#week-changes summary')).to_contain_text('Event times unchanged')
    finish(p)
    return before, after, expected


def import_work(p, start, end):
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:'+marker, 'SUMMARY:'+marker,
             'DTSTART:20270111T'+start+'00Z', 'DTEND:20270111T'+end+'00Z', 'END:VEVENT', 'END:VCALENDAR', '']
    p.locator('#week-ics').set_input_files(dict(name=marker+'.ics', mimeType='text/calendar',
                                               buffer='\r\n'.join(lines).encode()))
    expect(p.locator('#week-feedback')).to_contain_text('1 busy block')


def edges(width):
    p = start(args.html, width)
    q = p.locator
    changes = q('#week-changes')
    summary = q('#week-changes summary')
    meeting = q('.wd input[type=text]').first
    pickup = q('.wd input[type=time]').first
    use = q('.wd input[type=checkbox]').first
    expect(changes).to_be_hidden()
    expect(q('#week-see-changes')).to_be_hidden()
    anchor = q('#week-downloads a').first
    anchor.evaluate("a=>a.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,cancelable:true}))")
    expect(changes).to_be_hidden()
    import_work(p, '1000', '1100')
    work = full(p, 'work')
    expect(changes).to_be_visible()
    summary.click()
    expect(changes).to_contain_text('Home not requested')
    expect(summary).to_contain_text('Home preview only')
    pickup.fill('15:45')
    expect(changes).to_contain_text('Home preview')
    expect(q('#week-changes a')).to_have_count(0)
    home = full(p, 'home')
    import_work(p, '1000', '1030')
    expect(changes).to_contain_text('Busy removed 10:30–11:00')
    expect(changes).to_contain_text('Event times unchanged')
    meeting.fill('10:15-11:00')
    expect(changes).not_to_contain_text('Busy removed')
    assert full(p, 'work') == work and full(p, 'home') == home
    meeting.fill('14:30-15:00')
    expect(summary).to_contain_text('1 review moved')
    expect(q('#week-changes a')).to_have_count(1)
    assert full(p, 'home') == home
    expect(changes).to_contain_text('Work review · 14:30–15:00 → 14:00–14:30')
    meeting.fill('15:30-15:40')
    expect(changes).to_contain_text('Needs attention')
    expect(q('#week-changes a')).to_have_count(0)
    expect(q('#week-downloads a')).to_have_count(0)
    expect(changes).not_to_contain_text('Remove 15:')
    q('.week-delta').first.click()
    assert p.evaluate("document.activeElement.closest('.wd')!==null")
    meeting.fill('invalid')
    expect(changes).to_contain_text('Needs attention')
    meeting.fill('10:15-11:00')
    expect(changes).not_to_contain_text('Needs attention')
    expect(q('#week-changes a')).to_have_count(0)
    use.uncheck()
    expect(changes).to_contain_text('Remove 15:25–16:05')
    use.check()
    meeting.fill('14:30-15:00')
    q('#week-ics').set_input_files(dict(name='bad.ics', mimeType='text/calendar', buffer=b'bad'))
    expect(q('#week-out')).to_contain_text('Export paused')
    expect(changes).to_contain_text('Comparison paused')
    expect(q('.week-delta')).to_have_count(0)
    expect(q('#week-changes a')).to_have_count(0)
    q('#week-remove').click()
    expect(changes).to_contain_text('Previous busy times cleared')
    expect(changes).not_to_contain_text('10:30')
    q('#plan-release').click()
    expect(changes).to_be_hidden()
    q('#plan-regular').click()
    expect(changes).to_be_visible()
    q('#week-start').fill('2027-01-18')
    expect(changes).to_be_hidden()
    q('#week-start').fill('2027-01-11')
    expect(changes).to_be_hidden()
    full(p, 'work')
    q('#week-reset').click()
    expect(changes).to_be_hidden()
    finish(p)


def expiry():
    p = start(args.html)
    q = p.locator
    stale = q('#week-downloads a').first.element_handle()
    meeting = q('.wd input[type=text]').first
    meeting.fill('13:00-13:15')
    click = "e=>e.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))"
    assert not stale.evaluate(click)
    expect(q('#week-changes')).to_be_hidden()
    full(p, 'work')
    q('#week-changes summary').click()
    q('#week-by').fill('17:00')
    checklist = q('#week-changes a').element_handle()
    # The original event expires before the new schedule. Do not advise
    # replacing it from a stale checklist, even before the next timer.
    p.clock.set_fixed_time('2027-01-11T14:30:00Z')
    assert not checklist.evaluate(click)
    expect(q('.week-delta').first).to_contain_text('Already started')
    text = download(p, '#week-changes a')
    assert '2027-01-11  Already started' in text
    assert '2027-01-11  14:30' not in text
    finish(p)
    print('PASS detached export and expiry of old event before the current slot')


def change_zone():
    p = start(args.html, zone=None)
    full(p, 'work')
    expect(p.locator('#week-changes')).to_be_visible()
    zone = 'Intl.DateTimeFormat().resolvedOptions().timeZone'
    target = 'America/New_York' if p.evaluate(zone) != 'America/New_York' else 'Asia/Tokyo'
    cdp = p.context.new_cdp_session(p)
    cdp.send('Emulation.setTimezoneOverride', {'timezoneId': target})
    assert p.evaluate(zone) == target
    p.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(p.locator('#week-changes')).to_be_hidden()
    finish(p)
    print('PASS real Chromium timezone override')


def controls(width):
    phone = width < 500
    p = start(args.html, width)
    q = p.locator
    full(p, 'home')
    full(p, 'work')
    q('.wd input[type=text]').first.fill('14:35-15:00')
    q('.wd input[type=time]').nth(1).fill('15:55')
    q('.wd input[type=checkbox]').last.uncheck()
    jump = q('#week-see-changes')
    if phone:
        jump.tap()
    else:
        # Move from the final editable day to the comparison using actual traversal.
        q('.wd input[type=text]').nth(3).focus()
        for _ in range(5):
            p.keyboard.press('Tab')
            if jump.evaluate('e=>document.activeElement===e'):
                break
        expect(jump).to_be_focused()
        p.keyboard.press('Enter')
    expect(q('#week-changes summary')).to_be_focused()
    expect(q('#week-changes summary')).to_be_in_viewport()
    assert q('.book-scroll').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    assert q('#week-changes').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    if os.getenv('SNOW_CAPTURE'):
        p.screenshot(path='screens/diff-'+str(width)+'.png')
    if phone:
        text = download(p, '#week-changes a[download*="-work-"]', 'tap')
        q('#week-changes button.under').tap()
    else:
        for _ in range(7):
            p.keyboard.press('Tab')
        expect(q('#week-changes a').last).to_be_focused()
        text = download(p, None, 'key')
        p.keyboard.press('Tab')
        expect(q('#week-changes button.under')).to_be_focused()
        p.keyboard.press('Enter')
    assert '2027-01-11  14:30–15:00 → 14:05–14:35' in text
    expect(q('#week-changes')).to_be_hidden()
    expect(q('#week-title')).to_be_focused()
    expect(q('#week-downloads a')).to_have_count(2)
    full(p, 'work')
    p.reload()
    q('#enter-week').click()
    expect(q('#week-changes')).to_be_hidden()
    finish(p)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    for case in (False, True):
        result = measure(args.html, False, case)
        if args.baseline:
            assert result == measure(args.baseline, True, case)
        print('events before, after, changed:', *[sum(len(slots(v)) for v in data.values())
              for data in result[:2]], sum(map(len, result[2].values())), flush=True)
    for width in (1280, 320):
        edges(width)
        controls(width)
        print('PASS offline, corrections, partial exports, conflict, dropped day, date, clear, controls', width)
    expiry()
    change_zone()
    browser.close()
