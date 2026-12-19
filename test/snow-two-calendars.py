"""Offline Chromium regression for the packaged planner. Only generated calendars."""
from pathlib import Path
import os
import re
import sys

from playwright.sync_api import expect, sync_playwright

src = Path(sys.argv[1] if len(sys.argv) > 1 else 'screens/Claw-World-Play.html').resolve()
marker = 'Snow-Private-2581'
errors = []


def calendar(*events):
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0']
    for i, event in enumerate(events):
        lines += ['BEGIN:VEVENT', f'UID:{marker}-{i}', 'LOCATION:' + marker, 'SUMMARY:' + marker,
                  'ATTENDEE:mailto:owner@example.invalid', *event, 'END:VEVENT']
    lines += ['END:VCALENDAR', '']
    return dict(name=marker + '.ics', mimeType='text/calendar', buffer='\r\n'.join(lines).encode())


def event(start, end, day=21):
    return [f'DTSTART:202612{day}T{start}00Z', f'DTEND:202612{day}T{end}00Z']


work = calendar(event('1000', '1100'), event('1330', '1350'), event('1430', '1500', 22))
home = calendar(event('1000', '1100'), event('1340', '1400'), event('0800', '0910', 22))
empty = calendar(event('1000', '1100', 28))
bad = calendar(event('0930', '1000') + ['RRULE:FREQ=HOURLY'])


def page(browser, delayed=False):
    p = browser.new_page(offline=True, accept_downloads=True, reduced_motion='reduce',
                         timezone_id='Europe/London', viewport=dict(width=1280, height=720))
    p.set_default_timeout(7000)
    p.on('pageerror', lambda e: errors.append(str(e)[:160]))
    p.on('request', lambda r: errors.append('network') if r.url.startswith(('http:', 'https:')) else None)
    p.route(re.compile('^https?://'), lambda r: r.abort())
    p.on('console', lambda m: errors.append('console') if m.type == 'error' or marker in m.text else None)
    p.add_init_script("""for(const key of ['localStorage','sessionStorage','indexedDB']){
      Object.defineProperty(window,key,{get(){throw Error('storage access')}})
    }""")
    if delayed:
        # Simulate a reply already queued when terminate() happens. Never retain the file.
        p.add_init_script("""window.readers=[]
          window.Worker=class {
            postMessage({dates}){this.dates=dates;readers.push(this)}
            terminate(){this.stopped=true}
            reply(blocks){this.onmessage({data:{days:this.dates.map((date,i)=>({date,blocks:i?[]:blocks}))}})}
          }""")
    p.clock.set_fixed_time('2026-12-18T08:00:00Z')
    p.goto(src.as_uri())
    p.locator('#enter-week').click()
    # These are user-entered commitments, not the example's assumptions.
    p.locator('#week-reset').click()
    p.locator('#week-start').fill('2026-12-21')
    for i in [0, 2, 4]:
        p.locator('.wd input[type=time]').nth(i).fill('14:30')
    return p


def choose(p, prefix, data, status):
    with p.expect_file_chooser() as picker:
        p.locator('#' + prefix + '-load').press('Enter')
    picker.value.set_files(data)
    expect(p.locator('#' + prefix + '-ics')).to_have_value('')
    expect(p.locator('#' + prefix + '-feedback')).to_contain_text(status)


def blocked(p):
    expect(p.locator('#week-downloads a')).to_have_count(0)
    expect(p.locator('#work-brief')).to_have_text('')
    expect(p.locator('#week-share')).to_be_hidden()
    expect(p.locator('#week-totals')).to_have_text('')


def download(p, index):
    with p.expect_download() as result:
        p.locator('#week-downloads a').nth(index).click()
    data = result.value.path().read_text(encoding='utf-8')
    assert marker not in data and 'example.invalid' not in data
    return data


def layout(p, label):
    q = p.locator
    assert q('.book-scroll').evaluate('s=>s.scrollWidth<=s.clientWidth+1'), label
    assert q('#view-week').evaluate("""s=>[...s.querySelectorAll('button, a, .week-line span, .week-legend')]
       .every(e=>e.scrollWidth<=e.clientWidth+1)"""), label
    if os.getenv('SNOW_CAPTURE'):
        p.screenshot(path=Path('screens') / (label + '.png'))


def routine(browser):
    p = page(browser)
    q = p.locator
    first, second = q('#week-grid .fit').first, q('#week-grid .fit').nth(1)
    manual = q('#week-grid input[type=text]').first
    expect(q('#week-buffer')).to_have_value('0')
    expect(q('#week-downloads a')).to_have_count(2)
    manual.fill('10:05-10:25, 10:50-11:10')
    choose(p, 'home', home, '3 busy blocks')
    expect(first).to_contain_text('13:10–13:40')
    choose(p, 'week', work, '3 busy blocks')
    expect(q('#week-overlap')).to_contain_text('1h 10m')
    expect(q('#week-overlap')).to_contain_text('counted once')
    expect(manual).to_have_value('10:05-10:25, 10:50-11:10')
    expect(q('#week-totals')).to_contain_text('30h checked')
    # Mon 70 + 30, Tue 10 (clipped) + 30. Three 40-minute pickups inside work hours.
    expect(q('.week-legend strong')).to_have_text(['2h 30m', '2h', '2h 20m', '23h 10m'])
    expect(q('.week-line').first).to_contain_text('1h 30m earlier')
    expect(q('.week-line').first.locator('.week-busy')).to_have_count(2)
    expect(first).to_contain_text('13:00–13:30')
    expect(first).to_contain_text('Longest gap from 13:30 to 15:00: 10 min')
    expect(second).to_contain_text('14:00–14:30')
    expect(q('.fit').nth(3)).to_contain_text('Ends at the 15:00 deadline')
    first.locator('summary').press('Enter')
    expect(first).to_contain_text('Work · 10:00–11:00, 13:30–13:50')
    expect(first).to_contain_text('Home · 10:00–11:00, 13:40–14:00')
    assert marker not in q('#casebook').inner_html() and 'example.invalid' not in q('#casebook').inner_html()
    for width, height in [(1280, 720), (960, 800), (740, 360), (390, 844), (320, 480)]:
        p.set_viewport_size(dict(width=width, height=height))
        q('.book-scroll').evaluate('el=>el.scrollTop=0')
        layout(p, f'week-{width}')
        q('.week-line').first.press('Enter')
        expect(q('#week-grid input[type=time]').first).to_be_focused()
        if width <= 930:
            q('#week-return').press('Enter')
            expect(q('#week-title')).to_be_focused()
            q('#week-edit').press('Enter')
            expect(q('#week-start')).to_be_focused()
        q('#week-load').evaluate('el=>el.scrollIntoView({block:"center"})')
        layout(p, f'imports-{width}')
    q('#week-buffer').fill('10')
    expect(first).to_contain_text('Home 14:00–14:50')
    expect(q('.week-legend strong')).to_have_text(['2h 30m', '2h 30m', '2h 20m', '22h 40m'])
    h, w = download(p, 0), download(p, 1)
    assert h.count('BEGIN:VEVENT') == w.count('BEGIN:VEVENT') == 5
    assert 'DTSTART:20261221T140000' in h and 'DTEND:20261221T145000' in h and 'release' not in h
    assert 'DTSTART:20261221T130000' in w and 'pickup' not in w and 'T140000' not in w.split('END:VEVENT')[0]
    q('#week-buffer').fill('11')
    blocked(p)
    expect(first).to_contain_text('Breathing room overlaps')
    q('.week-line').first.evaluate('el=>el.scrollIntoView({block:"center"})')
    layout(p, 'buffer-clash')
    q('#home-remove').press('Enter')
    expect(q('#home-feedback')).to_contain_text('Home cleared')
    expect(q('#week-feedback')).to_contain_text('3 busy blocks')
    expect(first).to_contain_text('Work 13:00–13:30')
    expect(second).to_contain_text('Breathing room overlaps 14:30–15:00')
    blocked(p)
    q('#week-buffer').fill('10')
    expect(q('#week-downloads a')).to_have_count(2)
    for value in ('-1', '121', '1.5'):
        q('#week-buffer').fill(value)
        expect(q('#week-out')).to_contain_text('whole minutes')
        blocked(p)
    q('#week-buffer').fill('0')
    choose(p, 'week', empty, 'Replaced')
    expect(q('#week-feedback')).to_contain_text('No busy blocks')
    expect(first).to_contain_text('13:40–14:10')
    q('#week-buffer').fill('15')
    expect(first).to_contain_text('13:25–13:55')
    expect(first).to_contain_text('Leave at 14:10')
    assert not errors, errors
    p.close()
    print('PASS Work, Home, union, manual, clipping, gaps, buffer, real downloads, five layouts and keyboard')


def recovery(browser):
    p = page(browser)
    q = p.locator
    choose(p, 'week', work, '3 busy blocks')
    choose(p, 'home', work, '3 busy blocks')
    expect(q('.week-legend strong').nth(2)).to_have_text('1h 50m')
    q('#week-remove').click()
    expect(q('.week-legend strong').nth(2)).to_have_text('1h 50m')
    expect(q('#home-feedback')).to_contain_text('3 busy blocks')
    choose(p, 'week', work, '3 busy blocks')
    choose(p, 'home', home, 'Replaced')
    choose(p, 'home', bad, 'repeat pattern')
    expect(q('#home-feedback')).to_contain_text('Previous times removed')
    blocked(p)
    q('#week-remove').click()
    blocked(p)
    choose(p, 'home', calendar(['DTSTART;VALUE=DATE:20261221']), '1 busy block')
    expect(q('.fit').first).to_contain_text('Pickup overlaps the 00:00–24:00')
    blocked(p)
    q('#week-grid input[type=checkbox]').first.uncheck()
    expect(q('#week-out')).to_contain_text('4 days fit')
    choose(p, 'week', work, '3 busy blocks')
    expect(q('#week-out')).to_contain_text('4 days fit')
    q('#week-grid input[type=checkbox]').first.check()
    blocked(p)
    q('#plan-release').press('Enter')
    expect(q('.week-line').first).to_have_attribute('data-state', 'conflict')
    q('.week-line').nth(1).press('Enter')
    assert 'No checks have run' in download(p, 0)
    assert download(p, 1).count('BEGIN:VEVENT') == 1
    q('#release-protect').uncheck()
    expect(q('#week-buffer')).to_be_disabled()
    blocked(p)
    q('.week-line').nth(1).press('Enter')
    expect(q('#week-downloads a')).to_have_count(2)
    q('#week-start').fill('2026-12-28')
    for key in ('week', 'home'):
        expect(q('#' + key + '-feedback')).to_contain_text('Dates changed')
    q('#week-start').fill('2026-12-21')
    blocked(p)
    choose(p, 'week', work, '3 busy blocks')
    blocked(p)
    q('#home-remove').click()
    q('#plan-regular').click()
    expect(q('#week-downloads a')).to_have_count(2)
    long = '09:00-09:10, ' * 20 + '14:15-14:20'
    q('#week-grid input[type=text]').first.fill(long)
    expect(q('.fit').first).to_contain_text('Pickup overlaps')
    blocked(p)
    assert not errors, errors
    p.close()
    print('PASS failed replacement, all day, opt-out, release-only, date invalidation, long manual entry')


def race(browser):
    p = page(browser, delayed=True)
    q = p.locator
    choose(p, 'week', work, 'Reading')
    choose(p, 'home', home, 'Reading')
    choose(p, 'week', empty, 'Reading')
    blocked(p)
    p.evaluate('readers[2].reply([]); readers[0].reply([[0,1440]])')
    blocked(p)
    p.evaluate('readers[1].reply([[810,840]])')
    expect(q('.fit').first).to_contain_text('13:00–13:30')
    choose(p, 'home', home, 'Reading')
    q('#home-remove').click()
    p.evaluate('readers[3].reply([[0,1440]])')
    expect(q('.fit').first).to_contain_text('13:40–14:10')
    choose(p, 'week', work, 'Reading')
    p.evaluate('readers[4].reply([[100,101,102]])')
    expect(q('#week-feedback')).to_contain_text('Incomplete')
    blocked(p)
    choose(p, 'week', work, 'Reading')
    q('#week-start').fill('2026-12-22')
    p.evaluate('readers[5].reply([])')
    expect(q('#week-feedback')).to_contain_text('Dates changed')
    blocked(p)
    assert p.evaluate('readers.every(w=>w.stopped)')
    assert not errors, errors
    p.close()
    print('PASS parallel readers, stale completion after replace, clear and date change, invalid output')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    routine(browser)
    recovery(browser)
    race(browser)
    browser.close()
