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
    expect(find('.intro .main')).to_be_in_viewport(ratio=1)
    find('.intro .main').press('Enter')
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
    prefix, data = source.split('const receipts=', 1)
    raw, suffix = data.split('\n', 1)
    records = json.loads(raw)
    for key, r in records.items():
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
        target.write_text(prefix + 'const receipts=' + json.dumps(records) + '\n' + suffix, encoding='utf-8')
        page.goto(target.as_uri())
        expect(find('#play')).to_contain_text('Replay')
        assert not page.evaluate('document.getAnimations().length')

    load()
    expect(find('#home-room .tag')).to_have_text('Access denied')
    expect(find('#context')).to_contain_text('Backup destination full')
    find('.steps button').nth(1).click()
    expect(find('#caption')).to_contain_text('W-107')
    expect(find('#caption')).to_contain_text('W-108')
    find('#lock').press('Space')
    expect(find('#investigation')).to_contain_text('<img src=x>')
    expect(find('dialog img')).to_have_count(0)
    expect(find('#checks tr')).to_have_count(3)
    expect(find('#checks tr').last.locator('td')).to_have_text(['Read from Home', 'readable', 'EACCES'])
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
    route(browser)
    browser.close()
    assert not errors, errors
    print('PASS offline replay, pause, keyboard, both receipt shapes, mismatch and HQ return')
