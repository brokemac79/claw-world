"""Real-date boundaries in the standalone Snow Day file; synthetic dates only."""
import os
import re
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

src = Path(sys.argv[1] if len(sys.argv) > 1 else 'screens/Claw-World-Snow-Day.html').resolve()
errors = []


def open_week(browser, now, width=1280, zone='Europe/London', running=False):
    p = browser.new_page(offline=True, accept_downloads=True, reduced_motion='reduce', timezone_id=zone,
                         viewport=dict(width=width, height=720 if width > 500 else 568), has_touch=width < 500)
    p.set_default_timeout(6000)
    p.route(re.compile('^https?://'), lambda r: r.abort())
    p.on('request', lambda r: errors.append('network') if r.url.startswith(('http:', 'https:')) else None)
    p.on('pageerror', lambda e: errors.append(str(e)[:120]))
    p.on('console', lambda m: errors.append('console') if m.type == 'error' else None)
    p.add_init_script("""window.copies=[]
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{copies.push(s)}}})""")
    if running:
        p.clock.install(time=now)
    else:
        p.clock.set_fixed_time(now)
    p.goto(src.as_uri())
    p.locator('#enter-week').press('Enter')
    return p


def blocked(p):
    expect(p.locator('#week-downloads a')).to_have_count(0)
    expect(p.locator('#week-copy')).to_be_disabled()
    expect(p.locator('#week-share')).to_be_hidden()
    expect(p.locator('#work-brief')).to_have_text('')


def file(p, i):
    with p.expect_download() as dl:
        p.locator('#week-downloads a').nth(i).click()
    return dl.value.suggested_filename, dl.value.path().read_text(encoding='utf8')


def shot(p, label):
    assert p.locator('.book-scroll').evaluate('s=>s.scrollWidth<=s.clientWidth+1')
    assert p.locator('#week-forward').evaluate('s=>s.scrollWidth<=s.clientWidth+1')
    if os.getenv('SNOW_CAPTURE'):
        p.screenshot(path=Path('screens') / (label + '.png'))


def friday(browser, width):
    p = open_week(browser, '2027-01-08T21:15:00Z', width)
    q = p.locator
    # The example must still replay after its dates; distinguish the files even after rename.
    for i in range(2):
        name, data = file(p, i)
        assert name.startswith('Example-') and data.count('SUMMARY:Example - ')==4
        assert data.count('UID:example-snow-')==4
    expect(q('#work-brief')).to_contain_text('Fictional example')
    q('#plan-release').click()
    q('.week-line').first.press('Enter')
    assert 'Fictional example' in file(p, 0)[1]
    assert 'SUMMARY:Example - ' in file(p, 1)[1]
    q('#plan-regular').click()
    q('#week-reset').click()
    expect(q('#week-start')).to_have_value('2027-01-08')
    expect(q('.wd').first).to_contain_text('15:10')
    expect(q('.wd input:checked')).to_have_count(5)
    blocked(p)
    next_day = q('#week-forward button')
    expect(next_day).to_contain_text('Mon 11 Jan')
    expect(next_day).to_be_focused()
    expect(next_day).to_be_in_viewport(ratio=1)
    shot(p, 'friday-'+str(width))
    if width < 500:
        next_day.tap()
    else:
        next_day.press('Enter')
    expect(q('#week-title')).to_be_focused()
    expect(q('#week-start')).to_have_value('2027-01-11')
    expect(q('#week-out')).to_contain_text('5 days fit')
    name, data = file(p, 1)
    assert 'Example' not in name + data and data.count('BEGIN:VEVENT') == 5
    assert 'DTSTART:20270111T143000' in data and 'DTSTART:20270115T143000' in data
    q('#week-reset').click()
    q('.wd input[type=text]').nth(1).fill('14:10-15:00')
    q('.wd input[type=time]').nth(1).fill('16:00')
    expect(next_day).to_contain_text('Skip Fri')
    next_day.press('Enter')
    expect(q('#week-start')).to_have_value('2027-01-08')
    expect(q('.wd input[type=time]').nth(1)).to_have_value('16:00')
    expect(q('.wd input[type=text]').nth(1)).to_have_value('14:10-15:00')
    work = file(p, 1)[1]
    assert work.count('BEGIN:VEVENT') == 4 and 'DTSTART:20270111T134000' in work and '20270108T' not in work
    p.close()
    print('PASS', width, 'historic example, explicit Monday, custom dates kept, separate files', flush=True)


def late(browser):
    p = open_week(browser, '2027-01-08T14:31:30Z', 390)
    q = p.locator
    q('#week-reset').click()
    blocked(p)
    day = q('.wd').first
    choices = day.locator('.window-choice')
    expect(choices).to_have_count(1)
    expect(choices).to_contain_text('Finish later · +2 min')
    expect(choices).to_contain_text('14:32–15:02')
    choices.evaluate('s=>s.scrollIntoView({block:"center"})')
    shot(p, 'late')
    p.clock.set_fixed_time('2027-01-08T14:32:00Z')
    choices.press('Enter')
    blocked(p)
    expect(choices).to_contain_text('14:33–15:03')
    choices.press('Enter')
    assert 'DTSTART:20270108T143300' in file(p, 1)[1]
    q('#week-summary').press('Enter')
    p.clock.set_fixed_time('2027-01-08T14:33:00Z')
    q('#week-copy').evaluate('s=>s.click()')
    blocked(p)
    assert p.evaluate('copies.length') == 0
    expect(day.locator('.window-undo')).to_be_visible()
    day.locator('.window-undo').click()
    q('#week-buffer').fill('37')
    blocked(p)
    expect(day).to_contain_text('Pickup buffer starts at 14:33')
    expect(choices).to_have_count(0)
    p.close()
    print('PASS elapsed minutes, stale proposed and accepted changes, copy expiry, buffer start', flush=True)


def expiry(browser):
    for release in [False, True]:
        p = open_week(browser, '2027-01-08T14:29:59.999Z')
        q = p.locator
        q('#week-reset').click()
        if release:
            q('#plan-release').click()
            q('#release-protect').uncheck()
            q('.week-line').first.press('Enter')
        expect(q('#week-downloads a')).to_have_count(2)
        # Expire synchronously, without allowing the UI timer or a focus event to run.
        for i in [0, 1]:
            p.clock.set_fixed_time('2027-01-08T14:29:59.999Z')
            q('#week-by').fill('15:01')
            q('#week-by').fill('15:00')
            if release:
                q('.week-line').first.press('Enter')
            link=q('#week-downloads a').nth(i)
            assert link.evaluate("""(a,limit)=>{
                const real=Date.now; Date.now=()=>Date.parse(limit)
                const ev=new MouseEvent('click',{cancelable:true})
                try {a.dispatchEvent(ev);return ev.defaultPrevented} finally {Date.now=real}
            }""", '2027-01-08T14:40:00Z' if release else '2027-01-08T14:30:00Z')
            blocked(p)
        p.close()
    p = open_week(browser, '2027-01-08T14:29:00Z', running=True)
    p.locator('#week-reset').click()
    expect(p.locator('#week-downloads a')).to_have_count(2)
    p.clock.fast_forward(61000)
    blocked(p)
    p.close()
    p = open_week(browser, '2027-01-08T13:55:00Z', running=True)
    q = p.locator
    q('#week-reset').click()
    q('#plan-release').click()
    q('.wd input[type=time]').first.fill('14:20')
    q('.week-line').first.press('Enter')
    assert 'DTSTART:20270108T144000' in file(p, 1)[1]
    p.clock.fast_forward(301000)
    blocked(p)
    expect(q('.week-line').first).to_have_attribute('data-state','conflict')
    q('.week-line').nth(1).press('Enter')
    assert 'DTSTART:20270111T144000' in file(p, 1)[1]
    p.close()
    # A proposal after pickup is no longer safe once the walk starts,
    # even though there's no downloadable row and Work is still in the future.
    p = open_week(browser, '2027-01-08T13:55:00Z', running=True)
    q = p.locator
    q('#week-reset').click()
    q('.wd input[type=time]').first.fill('14:20')
    q('#week-first').fill('13:55')
    q('#week-by').fill('14:30')
    offers = q('.wd').first.locator('.window-choice')
    expect(offers).to_have_count(1)
    expect(offers).to_contain_text('14:40–15:10')
    p.clock.fast_forward(301000)
    expect(offers).to_have_count(0)
    expect(q('.wd').first).to_contain_text('That time has passed')
    blocked(p)
    p.close()
    print('PASS instant expiry of all links, automatic expiry, work-only and pickup before release', flush=True)


def imported(browser):
    p = open_week(browser, '2027-01-08T20:00:00Z')
    q = p.locator
    data='\r\n'.join(['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','UID:synthetic',
                      'DTSTART:20261221T140000Z','DURATION:PT10M','END:VEVENT','END:VCALENDAR',''])
    q('.wd input[type=time]').nth(1).fill('16:30')
    q('.wd input[type=text]').nth(1).fill('10:00-11:00')
    q('#week-ics').set_input_files(dict(name='generated.ics',mimeType='text/calendar',buffer=data.encode()))
    expect(q('#week-feedback')).to_contain_text('1 busy block')
    expect(q('#week-kind')).to_contain_text('Your week')
    expect(q('.wd input[type=time]').first).to_have_value('15:30')
    expect(q('.wd input[type=text]').nth(2)).to_have_value('')
    expect(q('.wd input:checked')).to_have_count(5)
    blocked(p)
    q('#week-start').fill('2027-01-11')
    expect(q('#week-feedback')).to_contain_text('Dates changed')
    expect(q('.wd input[type=time]').nth(1)).to_have_value('16:30')
    expect(q('.wd input[type=text]').nth(1)).to_have_value('10:00-11:00')
    blocked(p)
    p.close()
    print('PASS importing never inherits fictional pickups, meetings, days off or replay permission', flush=True)


def transition(browser):
    p = open_week(browser, '2027-01-01T08:00:00Z', zone='Africa/Cairo')
    q = p.locator
    q('#week-start').fill('2027-04-30')
    q('#week-first').fill('00:00')
    q('#week-by').fill('01:15')
    day=q('.wd').first
    expect(day).to_contain_text('Clock change')
    expect(day.locator('.window-choice')).to_have_count(1)
    expect(day.locator('.window-choice')).to_contain_text('01:00–01:30')
    blocked(p)
    day.locator('.window-choice').click()
    assert 'DTSTART:20270430T010000' in file(p, 1)[1]
    day.locator('input[type=time]').fill('00:40')
    expect(day).to_contain_text('clock change affects pickup')
    blocked(p)
    day.locator('input[type=time]').fill('15:30')
    q('#week-start').fill('2027-10-28')
    q('#week-by').fill('23:50')
    expect(day).to_contain_text('Work 22:29–22:59')
    assert 'DTEND:20271028T225900' in file(p, 1)[1]
    q('#plan-release').click()
    q('#release-protect').uncheck()
    q('.week-line').first.press('Enter')
    assert 'DTSTART:20271028T223900' in file(p, 1)[1]
    p.close()
    print('PASS Cairo weekday skipped and repeated hour, pickup, rescue and work-only release', flush=True)


with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=['--disable-webgl'])
    for width in [1280, 320]:
        friday(b, width)
    late(b)
    expiry(b)
    imported(b)
    transition(b)
    b.close()
    assert not errors, errors
