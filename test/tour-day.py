"""Exercise the 72-second film → editable sample → actual saved checklist, offline."""
from pathlib import Path
import json
import os
import re
from playwright.sync_api import expect, sync_playwright

folder = Path('screens/Claw-World').resolve()
start = (folder / 'Claw-World-Start-Here.html').as_uri()
sample = folder / 'Claw-World-Film-Day.html'
out = Path('screens/review-tour')
out.mkdir(exist_ok=True, parents=True)
filmed = Path('snow-day/runs/filmed')
receipt = json.loads((filmed / 'private-day.json').read_text(encoding='utf8'))
original = (filmed / 'release-review.md').read_text(encoding='utf8')
html = sample.read_text(encoding='utf8')
assert "connect-src 'none'" in html and 'DRAFT_INPUT' not in html
assert all(s not in html for s in (receipt['head'], receipt['approval'], 'MINT-SCARF-27'))
assert not any(p.suffix.lower() not in {'.html','.png','.mp4','.srt','.txt'} for p in folder.iterdir())


def exercise(browser, w, h):
    mobile = w < 500
    p = browser.new_page(viewport=dict(width=w, height=h), has_touch=mobile,
                         offline=True, reduced_motion='reduce', accept_downloads=True,
                         timezone_id='Europe/London' if mobile else 'America/New_York')
    p.set_default_timeout(7000)
    errors, saved = [], []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text[:150]) if m.type == 'error' else None)
    p.on('request', lambda r: errors.append(r.url[:70]) if r.url.startswith(('http:', 'https:')) else None)
    p.route(re.compile('^https?:'), lambda route: route.abort())
    p.on('download', lambda d: saved.append(d.suggested_filename))
    # The film must stay usable years later without replacing the browser clock.
    p.clock.set_fixed_time('2032-01-15T15:45:00Z')
    q = p.locator
    key = p.keyboard.press

    def activate(selector):
        if mobile:
            q(selector).tap()
        else:
            q(selector).press('Enter')

    def shot(tag):
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        expect(q('#waiting')).to_be_hidden()
        assert not q('.proof:visible').count()
        p.screenshot(path=out/f'film-day-{w}-{tag}.png')

    def slot(first, last):
        expect(q('#timeline .work b')).to_have_text(first+' – '+last)
        expect(q('#whyTitle')).to_have_text('Why '+first+'?')
        expect(q('#links a')).to_have_count(0)
        expect(q('#approve')).to_be_enabled()

    def save():
        count = len(saved)
        # Find and Prepare can land at the same pixel on a phone. A second
        # tap inside the OS double-tap interval is intentionally not consent.
        if mobile:
            p.wait_for_timeout(650)
        activate('#approve')
        expect(q('#links a')).to_have_count(1)
        expect(q('#work-card')).to_be_hidden()
        assert len(saved) == count
        with p.expect_download() as event:
            activate('#links a')
        download = event.value
        assert download.suggested_filename == 'sample-release-review.md'
        text = download.path().read_text(encoding='utf8')
        assert all(s not in text for s in ('10:10','14:35','pickup', 'OpenShell', receipt['head']))
        assert 'No checks have run.' in text
        return text

    p.goto(start)
    activate('#demo')
    video = q('video')
    expect(video).to_have_js_property('duration',72)
    video.evaluate('v=>{v.currentTime=71;return v.play()}')
    expect(video).to_have_js_property('ended', True)
    activate('#finish a')
    expect(p).to_have_url(start+'#afternoon')
    expect(q('#afternoon')).to_be_focused()
    expect(q('#film-day')).to_be_in_viewport(ratio=1)
    assert all(t in q('#draft').inner_text() for t in ('Claw-World-Draft.mjs','brokemac79/claw-world',
               'main','existing access','outside my project','AGENTS.md','--draft'))
    key('Tab')
    expect(q('#film-day')).to_be_focused()
    activate('#film-day')
    expect(p).to_have_url(sample.as_uri())
    assert p.evaluate('new Date().getFullYear()') == 2032
    assert p.evaluate('window.dayDesk.offline') is True
    expect(q('#draftNote')).to_contain_text('Film sample')
    expect(q('#draftNote')).to_contain_text('No agents or OpenShell enforcement')
    expect(q('#review h2')).to_be_focused()
    expect(q('#decline')).to_be_in_viewport(ratio=1)
    expect(q('#timeline .home b')).to_have_text('14:18 – 14:52')
    expect(q('#why')).to_contain_text('13:43–14:00')
    expect(q('#summary')).to_have_text('1 × database · 1 × documentation')
    slot('13:13','13:43')
    shot('first')
    key('Tab')
    expect(q('#decline')).to_be_focused()
    activate('#compare-walk')
    expect(q('#trip-exit')).to_be_focused()
    expect(q('#apply-trip')).to_be_disabled()
    assert q('#trip-limits button').evaluate_all('bs=>bs.map(b=>b.value)') == ['7','8','36']
    activate('#trip-limits [value="7"]')
    expect(q('#trip-result')).to_have_text('14:42–15:12 · After pickup')
    expect(q('#trip-note')).to_contain_text('14:28–14:42')
    expect(q('#apply-trip')).to_be_enabled()
    assert q('#walk-test').evaluate('e=>e.scrollWidth<=e.clientWidth')
    shot('seven')
    q('#trip-time').press('ArrowRight')
    expect(q('#trip-result')).to_have_text('13:13–13:43 · Before pickup')
    expect(q('#trip-note')).to_contain_text('14:27–14:43')
    activate('#trip-limits [value="36"]')
    expect(q('#apply-trip')).to_be_disabled()
    expect(q('#trip-note')).to_contain_text('overlaps')
    shot('collision')
    key('Escape')
    expect(q('#compare-walk')).to_be_focused()
    slot('13:13','13:43')
    expect(q('#walk')).to_have_value('17')
    assert saved == []
    assert save() == original
    shot('saved')
    activate('#restart')
    expect(q('#links a')).to_have_count(0)
    expect(q('#date')).to_have_attribute('readonly','')
    expect(q('#choose')).to_be_hidden()
    expect(q('#calendar')).to_be_disabled()
    expect(q('#chooseExtra')).to_be_hidden()
    expect(q('#extraCalendar')).to_be_disabled()
    for name, value in receipt['settings'].items():
        expect(q('#'+name)).to_have_value(str(value))
    expect(q('#length')).to_have_value('30')
    expect(q('#meetings')).to_have_value('10:10-10:45, 13:43-14:00')
    q('#walk').fill('5')
    activate('#find')
    slot('14:42','15:12')
    expect(q('#timeline .home b')).to_have_text('14:30 – 14:40')
    shot('walk')
    assert save() == original.replace('13:13–13:43','14:42–15:12')
    p.reload()
    slot('13:13','13:43')
    activate('#decline')
    expect(q('#edit h2')).to_be_focused()
    q('#meetings').fill('14:20-14:45')
    activate('#find')
    expect(q('#error')).to_contain_text('overlaps')
    expect(q('#approve')).to_be_hidden()
    expect(q('#links a')).to_have_count(0)
    q('#meetings').fill('10:10-10:45, 13:35-14:00')
    shot('edit')
    activate('#find')
    slot('13:05','13:35')
    assert save() == original.replace('13:13–13:43','13:05–13:35')
    assert len(saved) == 3
    p.reload()
    activate('#compare-walk')
    activate('#trip-limits [value="7"]')
    activate('#apply-trip')
    expect(q('#walk-test')).to_be_hidden()
    expect(q('#walk')).to_have_value('7')
    expect(q('#timeline .home b')).to_have_text('14:28 – 14:42')
    slot('14:42','15:12')
    assert save() == original.replace('13:13–13:43','14:42–15:12')
    assert len(saved) == 4
    activate('.start')
    expect(p).to_have_url(start)
    expect(q('#demo')).to_be_visible()
    assert not errors, errors
    p.close()
    print('PASS', w, 'offline film → sample, 2032 clock, walk boundaries, meeting, conflict, four exports, return', flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                 args=['--disable-webgl', '--mute-audio'])
    for size in [(320,568),(390,844),(1280,720)]:
        exercise(browser,*size)
    browser.close()
