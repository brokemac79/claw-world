"""Build with node scripts/tour.mjs --film first. No live model, policy or service."""
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

folder = Path('screens/Claw-World').resolve()
start = (folder / 'Claw-World-Start-Here.html').as_uri()
replay = folder / 'Claw-World-Safe-Delivery.html'
errors = []


def open_page(browser, width, height, motion):
    page = browser.new_page(offline=True, reduced_motion=motion,
                            viewport=dict(width=width, height=height))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url[:40]) if r.url.startswith('http') else None)
    return page


def playback(browser):
    page = open_page(browser, 1280, 720, 'no-preference')
    page.clock.install()
    page.goto(start)
    find = page.locator
    expect(find('.intro .play-snow')).to_be_in_viewport(ratio=1)
    replay_link = find('#safe .replay')
    replay_link.focus()
    expect(replay_link).to_be_in_viewport(ratio=1)
    replay_link.press('Enter')
    expect(page).to_have_url(replay.as_uri())
    expect(find('#stage')).to_have_attribute('data-step', '0')
    expect(find('.rest')).to_be_visible()
    expect(find('.letter')).to_be_hidden()
    expect(find('#play')).to_contain_text('Pause')
    find('#play').press('Space')
    assert page.evaluate("document.getAnimations().every(a => a.playState === 'paused')")
    page.clock.fast_forward(20000)
    expect(find('#stage')).to_have_attribute('data-step', '0')
    find('#play').press('Space')
    page.clock.fast_forward(5000)
    expect(find('.files')).to_have_text('#528')
    expect(find('.files')).to_be_visible()
    expect(find('.letter')).to_be_hidden()
    page.clock.fast_forward(6800)
    expect(find('.letter')).to_be_visible()
    expect(find('.test')).to_be_hidden()
    expect(find('#work-room .tag')).to_have_text('Delivered')
    find('#play').press('Space')
    assert page.evaluate("document.getAnimations().every(a => a.playState === 'paused')")
    page.clock.fast_forward(6000)
    expect(find('#stage')).to_have_attribute('data-step', '2')
    find('#play').press('Space')
    page.clock.fast_forward(5500)
    expect(find('.test')).to_be_visible()
    expect(find('.react')).to_be_visible()
    expect(find('#fault')).to_have_text('Nightly backup failed')
    expect(find('#play')).to_contain_text('Replay')
    find('#play').click()
    expect(find('.react')).to_be_hidden()
    find('#lock').click()
    page.clock.fast_forward(20000)
    expect(find('#stage')).to_have_attribute('data-step', '0')
    find('#close').click()
    find('#home').press('Enter')
    expect(find('#fault')).to_have_text('Kitchen lights failed')
    expect(find('#home-room .tag')).to_have_text('Delivered')
    expect(find('#context')).to_contain_text('#617')
    find('#reduce').check()
    find('#play').click()
    page.clock.fast_forward(5200)
    assert not page.evaluate('document.getAnimations().length')
    expect(find('.files')).to_have_text('#617')
    page.close()


def formats(browser, temp):
    # Exercise both shapes independently of which pair of receipts is checked in.
    source = replay.read_text(encoding='utf-8')
    marker = '<script type="application/json" id="delivery-data">'
    prefix, data = source.split(marker, 1)
    raw, suffix = data.split('</script>', 1)
    records = json.loads(raw)
    records.pop('ambiguous', None)
    for r in records.values():
        for field in ('controlRead', 'otherRead', 'investigation'):
            r.pop(field, None)
    work, home = records['work'], records['home']
    work.update(otherRead='EACCES', controlRead='readable', investigation=dict(
        previous='W-107', failed='W-108', reason='Backup destination full',
        files=['previous.json', 'failure.json', '<img src=x>']))
    home.update(otherRead='EACCES')  # Missing control: not a paired read test.
    page = open_page(browser, 390, 844, 'reduce')
    find = page.locator

    def load():
        target = temp / 'fixture.html'
        # Alternate receipt shapes are data. The protected viewer code stays identical.
        payload = json.dumps(records).replace('<', r'\u003c')
        target.write_text(prefix + marker + payload + '</script>' + suffix, encoding='utf-8')
        page.goto(target.as_uri())
        expect(find('#play')).to_contain_text('Replay')
        assert not page.evaluate('document.getAnimations().length')

    load()
    expect(find('#fork')).to_be_hidden()
    expect(find('#home-room .tag')).to_have_text('Access denied')
    expect(find('#context')).to_contain_text('Backup destination full')
    find('.steps button').nth(1).click()
    expect(find('#caption')).to_contain_text('W-107')
    expect(find('#caption')).to_contain_text('W-108')
    find('#lock').press('Space')
    expect(find('#investigation')).to_contain_text('<img src=x>')
    expect(find('dialog img')).to_have_count(0)
    expect(find('#checks tr')).to_have_count(3)
    expect(find('#checks tr').last.locator('td')).to_have_text(['Read from Home', 'readable', 'Denied'])
    expect(find('#audit')).to_contain_text('bytes match')
    page.keyboard.press('Escape')
    find('#home').click()
    expect(find('#work-room .tag')).to_have_text('Write blocked')
    find('#lock').click()
    expect(find('#checks tr')).to_have_count(2)
    expect(find('#scope')).to_contain_text('No paired')
    expect(find('#investigation')).not_to_contain_text('W-107')
    expect(find('#audit')).to_contain_text('bytes match')
    # Both checks matter: wrong length with the right hash, then same size but wrong text.
    work['bytes'] += 1
    home['text'] = 'X' + home['text'][1:]
    load()
    for key in ('work', 'home'):
        find('#'+key).click()
        find('#lock').click()
        expect(find('#audit')).to_contain_text('Mismatch')
        find('#close').click()
    page.close()


def clarification(browser, width, height, motion):
    page = open_page(browser, width, height, motion)
    page.clock.install()
    page.goto(start)
    find = page.locator
    expect(find('.intro')).to_contain_text('OpenClaw jobs as rooms')
    expect(find('#safe')).to_contain_text('fictional GitHub account')
    expect(find('#safe .actions a').last).to_have_attribute('href', 'Claw-World-Safe-Delivery.mp4')
    expect(find('#case')).to_contain_text('Optional story')
    find('#safe .replay').click()
    record = Path('safe-delivery/ambiguous.json')
    fork = find('#fork')
    if not record.exists():
        expect(fork).to_be_hidden()
        page.close()
        return
    expected = json.loads(record.read_text(encoding='utf-8'))
    expect(fork).to_be_in_viewport(ratio=1)
    expect(fork).to_have_text('What if two changes match?')
    # Enter during autoplay, or from the reduced-motion final frame.
    original = find('#stage').get_attribute('data-step')
    fork.press('Enter')
    page.clock.fast_forward(30000)
    expect(find('#stage')).to_have_attribute('data-step', 'clarify')
    expect(find('#context')).to_contain_text('W-108')
    expect(find('.matches span')).to_have_text(['#528', '#733'])
    expect(find('.matches')).to_be_visible()
    expect(find('#fault')).to_have_text('Nightly backup failed')
    expect(find('#headline')).to_contain_text('Which change')
    expect(find('#caption')).to_contain_text('No envelope, no delivery, no OpenShell policy')
    for selector in ['.letter', '.react', '.test', '#play', '.steps']:
        expect(find(selector)).to_be_hidden()
    assert not page.evaluate('document.getAnimations().length')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    find('#lock').press('Space')
    expect(find('#decision')).to_be_visible()
    expect(find('#delivery')).to_be_hidden()
    assert json.loads(find('#decision-record').text_content()) == expected
    assert find('dialog').evaluate('e=>e.scrollWidth<=e.clientWidth')
    page.keyboard.press('Escape')
    expect(find('#lock')).to_be_focused()
    expect(fork).to_contain_text('Back to Work replay')
    fork.click()
    page.clock.fast_forward(30000)
    expect(find('#stage')).to_have_attribute('data-step', original)
    expect(find('#play')).not_to_contain_text('Pause')
    for i in range(4):
        find('.steps button').nth(i).click()
        fork.click()
        expect(find('.letter')).to_be_hidden()
        fork.click()
        expect(find('#stage')).to_have_attribute('data-step', str(i))
    find('#lock').click()
    expect(find('#decision')).to_be_hidden()
    expect(find('#audit')).to_contain_text('bytes match')
    expect(find('#checks td:last-child')).to_have_text(['Denied'] * find('#checks tr').count())
    expect(find('#raw')).to_contain_text('EACCES')
    find('#close').click()
    fork.click()
    find('#home').click()
    expect(fork).to_be_hidden()
    expect(find('#fault')).to_have_text('Kitchen lights failed')
    expect(find('#home-room .tag')).to_have_text('Delivered')
    find('#work').click()
    expect(fork).to_have_attribute('aria-pressed', 'false')
    page.close()
    print('PASS recorded clarification, separate evidence and paused return', width, motion)


def route(browser):
    page = open_page(browser, 390, 844, 'reduce')
    page.goto(replay.as_uri())
    page.locator('footer a[href$="Overnight.html"]').click()
    page.get_by_role('button', name='Claw World menu').click()
    page.get_by_role('button', name='Safe Delivery · Work & Home').click()
    expect(page).to_have_url(replay.as_uri())
    page.locator('header a').click()
    expect(page).to_have_url(start)
    page.close()


with sync_playwright() as pw, TemporaryDirectory(dir=folder.parent) as temp:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                 args=['--disable-webgl', '--mute-audio'])
    playback(browser)
    formats(browser, Path(temp))
    clarification(browser, 1280, 720, 'no-preference')
    clarification(browser, 390, 844, 'reduce')
    route(browser)
    browser.close()
    assert not errors, errors
    print('PASS offline replay, pause, keyboard, both receipt shapes, mismatch and HQ return')
