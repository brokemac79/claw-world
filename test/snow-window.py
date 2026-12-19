"""Exercise the packaged weekly choices offline, never a personal calendar."""
from pathlib import Path
import os
import re
import sys

from playwright.sync_api import expect, sync_playwright

src = Path(sys.argv[1] if len(sys.argv) > 1 else 'screens/Claw-World-Snow-Day.html').resolve()
marker = 'Hidden-Meeting-327'
errors = []


def calendar(*times):
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0']
    for i, (start, end) in enumerate(times):
        lines.extend(['BEGIN:VEVENT', f'UID:{marker}-{i}', 'SUMMARY:' + marker, 'LOCATION:' + marker,
                      'ATTENDEE:mailto:owner@example.invalid', f'DTSTART:20270104T{start}00Z',
                      f'DTEND:20270104T{end}00Z', 'END:VEVENT'])
    return dict(name=marker + '.ics', mimeType='text/calendar',
                buffer='\r\n'.join(lines + ['END:VCALENDAR', '']).encode())


def page(browser, w, h):
    p = browser.new_page(offline=True, accept_downloads=True, timezone_id='Europe/London',
                         reduced_motion='reduce', viewport=dict(width=w, height=h), has_touch=w < 500)
    p.set_default_timeout(7000)
    p.on('pageerror', lambda e: errors.append(str(e)[:100]))
    p.on('request', lambda r: errors.append('network') if r.url.startswith(('http:', 'https:')) else None)
    p.on('console', lambda m: errors.append('console') if m.type == 'error' or marker in m.text else None)
    p.route(re.compile('^https?://'), lambda r: r.abort())
    p.add_init_script("""window.copies=[]
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{copies.push(s)}}})""")
    p.clock.set_fixed_time('2026-12-18T08:00:00Z')
    p.goto(src.as_uri())
    p.locator('#enter-week').press('Enter')
    return p


def blocked(p):
    expect(p.locator('#week-downloads a')).to_have_count(0)
    expect(p.locator('#week-share')).to_be_hidden()
    expect(p.locator('#work-brief')).to_have_text('')


def download(p, i):
    with p.expect_download() as dl:
        p.locator('#week-downloads a').nth(i).click()
    text = dl.value.path().read_text(encoding='utf8')
    assert marker not in text and 'example.invalid' not in text
    return text


def bounds(p):
    assert p.locator('.book-scroll').evaluate('s=>s.scrollWidth<=s.clientWidth+1')
    assert p.locator('#view-week').evaluate("""s=>[...s.querySelectorAll('button, .window-problem, .window-ask')]
        .every(e=>e.scrollWidth<=e.clientWidth+1)""")
    assert p.evaluate("""()=>{const a=document.activeElement.getBoundingClientRect(),
        b=document.querySelector('.book-scroll').getBoundingClientRect()
        return a.top>=b.top-1 && a.bottom<=b.bottom+1}""")


def sample(browser, w, h):
    p = page(browser, w, h)
    q = p.locator
    mon, tue, wed = [q('.wd').nth(i) for i in range(3)]
    expect(q('.window-choice')).to_have_count(0)
    q('#week-first').fill('13:45')
    expect(q('#week-kind')).to_contain_text('Fictional')
    blocked(p)
    q('.week-line').first.press('Enter')
    early = mon.locator('.window-choice').first
    expect(early).to_be_focused()
    expect(early).to_contain_text('13:45–15:00 → 13:40–15:00')
    expect(early).to_contain_text('+5 min')
    expect(mon).to_contain_text('13:45–14:10 (25 min)')
    expect(mon.locator('.window-choice').last).to_contain_text('+20 min')
    other = tue.inner_text()
    bounds(p)
    if w < 500:
        early.tap()
    else:
        p.keyboard.press('Enter')
    expect(mon.locator('.window-undo')).to_be_focused()
    expect(mon).to_contain_text('Work 13:40–14:10')
    expect(q('#week-first')).to_have_value('13:45')
    expect(q('#week-by')).to_have_value('15:00')
    assert other == tue.inner_text()
    blocked(p)
    bounds(p)
    q('#week-review').press('Enter')
    late = wed.locator('.window-choice').first
    expect(late).to_be_focused()
    expect(late).to_contain_text('Finish later · +30 min')
    expect(wed.locator('.window-choice').last).to_contain_text('Start earlier · +45 min')
    bounds(p)
    p.keyboard.press('Space')
    expect(q('#week-totals')).to_contain_text('5h 35m checked')
    expect(q('#week-downloads a')).to_have_count(2)
    assert q('#week-downloads a').first.get_attribute('download').startswith('Example-')
    work = download(p, 1)
    assert 'DTSTART:20261221T134000' in work and 'DTEND:20261223T153000' in work
    assert 'DTSTART:20261222T143000' in work and '20261225' not in work
    assert 'due by 15:00' not in q('#work-brief').inner_text()
    mon.locator('.window-undo').press('Enter')
    expect(early).to_be_focused()
    blocked(p)
    expect(wed).to_contain_text('Work 15:00–15:30')
    expect(wed.locator('.window-undo')).to_have_count(1)
    q('#week-start').fill('2027-01-04')
    expect(q('#week-kind')).to_contain_text('Your week')
    expect(wed.locator('input[type=text]')).to_have_value('')
    expect(q('.window-undo')).to_have_count(0)
    expect(q('.wd input:checked')).to_have_count(5)
    expect(q('.wd input[type=time]').first).to_have_value('15:30')
    p.close()
    print('PASS', w, h, 'two separate recoveries, costs, example, undo, files, focus', flush=True)


def real_dates(browser):
    p = page(browser, 390, 844)
    q = p.locator
    q('#week-start').fill('2027-01-04')
    q('#week-buffer').fill('10')
    mon = q('.wd').first
    mon.locator('input[type=time]').fill('14:30')
    manual = mon.locator('input[type=text]')
    manual.fill('13:00-13:40')
    home = download(p, 0)
    work = download(p, 1)
    q('#week-ics').set_input_files(calendar(('0900', '1200')))
    expect(q('#week-feedback')).to_contain_text('1 busy block')
    q('#home-ics').set_input_files(calendar(('0842', '0910'), ('1159', '1300')))
    expect(q('#home-feedback')).to_contain_text('2 busy blocks')
    blocked(p)
    expect(mon).to_contain_text('13:40–14:00 (20 min)')
    offers = mon.locator('.window-choice')
    expect(offers.first).to_contain_text('Finish later · +20 min')
    expect(offers.last).to_contain_text('Start earlier · +48 min')
    offers.first.evaluate('el=>{window.old=el}')
    manual.fill('13:00-13:40,15:15-15:37')
    p.evaluate('old.click()')
    blocked(p)
    expect(offers.first).to_contain_text('08:12–15:00')
    expect(offers.last).to_contain_text('+67 min')
    offers.first.evaluate("el=>{document.querySelector('#week-size').value='31';el.click()}")
    blocked(p)
    expect(offers.first).to_contain_text('+49 min')
    q('#week-size').fill('30')
    offers.first.press('Enter')
    assert download(p, 0) == home
    now = download(p, 1)
    assert now.split('END:VEVENT')[1:] == work.split('END:VEVENT')[1:]
    assert 'DTSTART:20270104T081200' in now and 'DTEND:20270104T084200' in now
    expect(q('#week-totals')).to_contain_text('30h 48m')
    expect(q('#week-buffer')).to_have_value('10')
    expect(manual).to_have_value('13:00-13:40,15:15-15:37')
    q('#week-summary').press('Enter')
    q('#week-copy').press('Enter')
    brief = p.evaluate('copies.pop()')
    assert '08:12–08:42' in brief
    assert not re.search('pickup|home|school|buffer|13:40|14:50|Hidden-', brief + now, re.I)
    undo = q('.window-undo')
    undo.evaluate('el=>{window.oldUndo=el}')
    q('.wd input[type=text]').nth(1).fill('12:00-12:15')
    p.evaluate('oldUndo.click()')
    expect(undo).to_have_count(1)
    # No input event: even a previously valid file link must refuse this edit.
    assert q('#week-downloads a').last.evaluate("""el=>{
        document.querySelector('#week-buffer').value='11'
        const event=new MouseEvent('click',{cancelable:true})
        el.dispatchEvent(event);return event.defaultPrevented}""")
    blocked(p)
    expect(undo).to_have_count(0)
    offers.first.click()
    q('#home-ics').set_input_files(calendar(('1355', '1415')))
    expect(q('#home-feedback')).to_contain_text('Replaced')
    blocked(p)
    expect(undo).to_have_count(0)
    expect(offers).to_have_count(0)
    expect(mon).to_contain_text('Breathing room overlaps 13:55–14:15 busy block at 13:59–14:10')
    expect(mon).to_contain_text('Pickup overlaps the 13:55–14:15 busy block at 14:10–14:15')
    assert marker not in q('#casebook').inner_html()
    q('#week-review').press('Enter')
    ask = mon.locator('.window-ask')
    expect(ask.locator('summary')).to_be_focused()
    p.keyboard.press('Enter')
    copy = ask.locator('button')
    copy.press('Enter')
    request = p.evaluate('copies.pop()')
    assert request == ask.locator('div').inner_text()
    assert not re.search('home|pickup|school|walk|buffer|calendar|Hidden|@|[0-9]', request, re.I)
    p.evaluate("()=>{navigator.clipboard.writeText=async()=>{throw Error('Denied')}}")
    copy.press('Enter')
    expect(ask.locator('div')).to_be_focused()
    assert p.evaluate('getSelection().toString()') == request
    p.evaluate("()=>{navigator.clipboard.writeText=()=>new Promise((_,reject)=>{window.deny=reject})}")
    copy.press('Enter')
    q('#week-example').click()
    p.evaluate('deny()')
    assert p.evaluate('getSelection().toString()') == ''
    expect(q('.window-ask')).to_have_count(0)
    expect(q('#home-feedback')).to_have_text('')
    q('#plan-release').click()
    q('#release-protect').uncheck()
    manual.fill('00:00-23:59')
    expect(mon).to_contain_text('No full check fits')
    expect(offers).to_have_count(0)
    expect(ask.locator('summary')).to_be_visible()
    blocked(p)
    q('.week-line').nth(1).press('Enter')
    single = download(p, 1)
    assert single.count('BEGIN:VEVENT') == 1 and 'DTSTART:20261222' in single
    manual.fill('09:00-15:00')
    blocked(p)
    offers.first.press('Enter')
    blocked(p)  # still requires explicit selection in single-release mode
    q('.week-line').first.press('Enter')
    expect(q('#week-downloads a')).to_have_count(2)
    q('#plan-regular').click()
    expect(undo).to_have_count(0)
    blocked(p)
    p.close()
    print('PASS imports, buffers, exact files, stale actions, privacy, clipboard denial, no fit, single release')


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=['--disable-webgl'])
    for width, height in [(1280, 720), (390, 844), (320, 480)]:
        sample(browser, width, height)
    real_dates(browser)
    browser.close()
    assert not errors, errors
