"""Real file round trips in fresh offline contexts. Synthetic dates and busy times."""
from pathlib import Path
import json
import os
import re
import shutil
import sys
import tempfile

from playwright.sync_api import expect, sync_playwright

src = Path(sys.argv[1] if len(sys.argv) > 1 else 'screens/Claw-World-Snow-Day.html').resolve()
errors = []
private = 'Synthetic-PRIVATE-871'
settings = dict(version=1, earliest=825, deadline=900, walk=17, buffer=8, length=35,
                monToFri=[910, 920, 870, None, 950])


def open_page(browser, path, width, zone='Europe/London', personal=False):
    p = browser.new_page(offline=True, timezone_id=zone, accept_downloads=True, has_touch=width < 500,
                         viewport=dict(width=width, height=720 if width > 500 else 568), reduced_motion='reduce')
    p.set_default_timeout(6000)
    p.clock.set_fixed_time('2026-12-01T08:00:00Z')
    p.on('request', lambda r: errors.append('network') if r.url.startswith(('https:', 'http:')) else None)
    p.route(re.compile('^https?://'), lambda r: r.abort())
    p.on('pageerror', lambda e: errors.append(str(e)[:100]))
    p.on('console', lambda m: errors.append('console') if m.type == 'error' or private in m.text else None)
    p.add_init_script("""for(const name of ['localStorage','sessionStorage','indexedDB'])
        Object.defineProperty(window,name,{get(){throw Error('storage access')}})""")
    p.goto(path.as_uri())
    if not personal:
        p.locator('#enter-week').press('Enter')
    return p


def shot(p, name):
    assert p.locator('.book-scroll').evaluate('s=>s.scrollWidth<=s.clientWidth+1')
    assert p.locator('#week-routine').evaluate("""s=>[s,...s.querySelectorAll('button, input, #routine-days')]
        .every(e=>e.scrollWidth<=e.clientWidth+1)""")
    if os.getenv('SNOW_CAPTURE'):
        p.screenshot(path=Path('screens') / ('routine-' + name + '.png'))


def busy(q):
    data = '\r\n'.join(['BEGIN:VCALENDAR', 'VERSION:2.0', 'BEGIN:VEVENT', 'UID:' + private,
                       'SUMMARY:' + private, 'DTSTART:20261230T120000Z', 'DURATION:PT15M',
                       'END:VEVENT', 'END:VCALENDAR', ''])
    for side in ['week', 'home']:
        q('#' + side + '-ics').set_input_files(dict(name=private+'.ics', mimeType='text/calendar', buffer=data.encode()))
        expect(q('#' + side + '-feedback')).to_contain_text('1 busy block')


def state(p):
    return p.evaluate("""()=>[...document.querySelectorAll('#week-fields input:not(#week-routine input)')]
        .map(e=>[e.value,e.checked]).concat(
          ['week-feedback','home-feedback','week-out','work-brief','week-grid'].map(k=>document.getElementById(k).textContent),
          [...document.querySelectorAll('#week-downloads a')].map(a=>a.href))""")


def create(browser, width, dest):
    p = open_page(browser, src, width)
    q = p.locator
    q('#week-routine summary').press('Enter')
    expect(q('#routine-save')).to_be_hidden()
    expect(q('#routine-status')).to_contain_text('Fictional')
    q('#routine-cancel').press('Enter')
    q('#week-start').fill('2026-12-30')
    for key, val in [('first','13:45'), ('buffer','8'), ('walk','17'), ('size','35')]:
        q('#week-'+key).fill(val)
    for i, clock in enumerate(['14:30', None, '15:50', '15:10', '15:20']):
        day = q('.wd').nth(i)
        if clock:
            day.locator('input[type=time]').fill(clock)
        else:
            day.locator('input[type=checkbox]').uncheck()
    q('.wd input[type=text]').nth(3).fill('13:55-14:01')
    busy(q)
    q('.wd').first.locator('.window-choice').first.press('Enter')
    expect(q('.window-undo')).to_have_count(1)
    expect(q('#week-downloads a')).to_have_count(2)
    baseline = state(p)
    q('#week-routine summary').press('Enter')
    expect(q('#routine-status')).to_contain_text('usual')
    with p.expect_download() as dl:
        q('#routine-save').press('Enter')
    assert 'private' in dl.value.suggested_filename.lower()
    dl.value.save_as(dest)
    raw = dest.read_bytes()
    assert len(raw) < 512 and json.loads(raw) == settings
    assert all(x not in raw for x in (private.encode(), b'2026', b'2027', b'13:55', b'14:01'))
    # An in-tab preview must not change the input snapshot, approvals or URLs.
    q('#routine-date').fill('2027-01-08')
    expect(q('#routine-apply')).to_be_visible()
    q('#routine-cancel').press('Enter')
    expect(q('#week-routine summary')).to_be_focused()
    assert state(p) == baseline
    q('#week-routine summary').press('Enter')
    with p.expect_file_chooser() as chooser:
        q('#routine-load').press('Enter')
    chooser.value.set_files(dest)
    expect(q('#routine-status')).to_contain_text('File preview')
    # A queued details toggle can arrive after a quick reopen and load.
    q('#week-routine').dispatch_event('toggle')
    expect(q('#routine-status')).to_contain_text('File preview')
    q('#routine-date').fill('2027-01-08')
    expect(q('#routine-warning')).to_contain_text('typed meetings')
    q('#routine-cancel').press('Enter')
    assert state(p) == baseline
    q('#week-routine summary').press('Enter')
    q('#routine-date').fill('2027-01-08')
    q('#routine-apply').press('Enter')
    # Old calendars must not be silently counted as current or empty.
    for side in ['week','home']:
        expect(q('#'+side+'-feedback')).to_contain_text('New week')
        expect(q('#week-downloads a')).to_have_count(0)
        q('#'+side+'-remove').press('Enter')
    expect(q('.window-undo')).to_have_count(0)
    assert q('.wd input[type=text]').evaluate_all('els=>els.every(e=>!e.value)')
    expect(q('#work-brief')).to_have_text('')
    p.close()


def replay(browser, width, dest, copy):
    p = open_page(browser, copy, width)
    q = p.locator
    q('#week-routine summary').press('Enter')
    q('#routine-file').set_input_files(dest)
    expect(q('#routine-status')).to_contain_text('File preview')
    expect(q('#routine-date')).to_have_value('')
    expect(q('#routine-apply')).to_be_hidden()
    expect(q('#routine-save')).to_be_hidden()
    expect(q('#routine-file')).to_have_value('')
    q('#routine-date').fill('2026-12-31')
    expect(q('#routine-days div')).to_have_text(['Thu, 31 Dec 2026Off', 'Fri, 1 Jan 202715:50',
        'Mon, 4 Jan 202715:10', 'Tue, 5 Jan 202715:20', re.compile('Wed, 6 Jan 202714:30')])
    q('#routine-date').fill('2027-01-08')
    expect(q('#week-kind')).to_contain_text('Fictional')
    q('#routine-days').evaluate('e=>e.scrollIntoView({block:"center"})')
    shot(p, str(width))
    if width < 500:
        q('#routine-apply').tap()
    else:
        q('#routine-apply').press('Enter')
    expect(q('#week-title')).to_be_focused()
    expect(q('#week-intro')).to_contain_text('Import current calendars')
    expect(q('#week-kind')).to_contain_text('Your week')
    expect(q('#week-start')).to_have_value('2027-01-08')
    assert q('.wd').evaluate_all("""rows=>rows.map(r=>r.querySelector('input').checked?
        r.querySelector('[type=time]').value:null)""") == ['15:50', '15:10', '15:20', '14:30', None]
    assert q('.wd input[type=text]').evaluate_all('els=>els.every(e=>!e.value)')
    expect(q('#week-downloads a')).to_have_count(0)
    expect(q('#week-first')).to_have_value('13:45')
    q('.wd').nth(3).locator('.window-choice').first.press('Enter')
    with p.expect_download() as dl:
        q('#week-downloads a').first.click()
    data = dl.value.path().read_text(encoding='utf8')
    assert data.count('BEGIN:VEVENT') == 4 and 'Example' not in data and '20270114T' not in data
    assert 'DTSTART:20270113T140500' in data and 'DTEND:20270113T144700' in data
    p.close()
    print('PASS', width, 'private file, same-tab reuse, cancel, fresh copy, weekday alignment, imported constraints', flush=True)


def stale(browser, dest):
    p = open_page(browser, src, 390, zone='Africa/Cairo')
    q = p.locator
    baseline = state(p)
    q('#week-routine summary').press('Enter')
    def load(data):
        q('#routine-file').set_input_files(dict(name=private+'.json', mimeType='application/json', buffer=data))
    def good():
        load(dest.read_bytes())
        expect(q('#routine-status')).to_contain_text('File preview')
    good()
    q('#routine-date').fill('2027-01-01')
    for bad in [b'x'*513, b'{}', b'\xff', json.dumps(dict(settings, extra=private)).encode()]:
        load(bad)
        expect(q('#routine-status')).to_contain_text('Not a valid')
        expect(q('#routine-apply')).to_be_hidden()
        assert private not in q('#week-routine').inner_html()
    good()
    for date in ['2026-11-30','2099-12-31']:
        q('#routine-date').fill(date)
        expect(q('#routine-apply')).to_be_hidden()
    q('#routine-date').fill('2027-01-01')
    q('#routine-apply').evaluate("e=>{document.querySelector('#routine-date').value='2027-01-05';e.click()}")
    assert state(p) == baseline
    q('#routine-date').fill('2026-12-02')
    p.clock.set_fixed_time('2026-12-02T16:00:00Z')
    q('#routine-apply').click()
    expect(q('#routine-apply')).to_be_hidden()
    assert state(p) == baseline
    load(json.dumps(dict(settings, monToFri=[910,920,870,None,40])).encode())
    expect(q('#routine-status')).to_contain_text('File preview')
    q('#routine-date').fill('2027-04-30')
    expect(q('#routine-days')).to_contain_text('clock change affects pickup')
    expect(q('#routine-apply')).to_be_hidden()
    assert state(p) == baseline
    p.evaluate("""()=>{const read=File.prototype.arrayBuffer; File.prototype.arrayBuffer=function(){
      return new Promise(ok=>{window.finish=()=>ok(read.call(this))})}}""")
    load(dest.read_bytes())
    expect(q('#routine-status')).to_contain_text('Reading locally')
    q('#week-first').fill('09:17')
    p.evaluate('finish()')
    expect(q('#routine-status')).to_contain_text('Week changed')
    expect(q('#routine-apply')).to_be_hidden()
    load(dest.read_bytes())
    expect(q('#routine-status')).to_contain_text('Reading locally')
    q('#routine-cancel').press('Enter')
    q('#plan-release').click()
    p.evaluate('finish()')
    expect(q('#week-routine')).to_be_hidden()
    q('.week-line').first.click()
    expect(q('#week-downloads a')).to_have_count(2)
    q('#plan-regular').click()
    q('#week-routine summary').press('Enter')
    expect(q('#routine-status')).to_contain_text('Fictional')
    p.close()
    print('PASS invalid input, changed date, elapsed pickup, DST, cancelled file read, release isolation', flush=True)


def revision(browser, dest, path):
    # Optional packaged --release layout using a checked-in recording as the fixture.
    p = open_page(browser, path, 390, personal=True)
    q = p.locator
    expect(q('#plan-release')).to_have_attribute('aria-pressed', 'true')
    expect(q('#week-routine')).to_be_hidden()
    q('.week-line').first.press('Enter')
    expect(q('#week-downloads a')).to_have_count(2)
    q('#plan-regular').press('Enter')
    q('#week-routine summary').press('Enter')
    q('#routine-file').set_input_files(dest)
    expect(q('#routine-status')).to_contain_text('File preview')
    q('#routine-date').fill('2027-01-08')
    q('#routine-apply').press('Enter')
    q('#plan-release').press('Enter')
    expect(q('#week-routine')).to_be_hidden()
    expect(q('#release-case')).to_have_value('0')
    expect(q('#week-size')).to_have_value('20')
    expect(q('#week-downloads a')).to_have_count(0)
    q('.week-line').first.press('Enter')
    with p.expect_download() as dl:
        q('#week-downloads a').first.click()
    brief = dl.value.path().read_text(encoding='utf8')
    assert '2027-01-08' in brief and 'regression' in brief and '15:50' not in brief
    q('#plan-regular').press('Enter')
    expect(q('#week-size')).to_have_value('35')
    p.close()
    print('PASS selected Git layout, unchanged source, fresh choice, no carried length or approval')


with tempfile.TemporaryDirectory() as temp, sync_playwright() as pw:
    copy = Path(temp) / 'Fresh Snow Day.html'
    shutil.copyfile(src, copy)
    dest = Path(temp) / 'preferences.json'
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=['--disable-webgl'])
    for width in [1280, 320]:
        create(b, width, dest)
        replay(b, width, dest, copy)
    stale(b, dest)
    if len(sys.argv)>2:
        revision(b, dest, Path(sys.argv[2]).resolve())
    b.close()
    assert not errors, errors
