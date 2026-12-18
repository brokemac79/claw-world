"""Exercise the extracted tour, including the actual alert and phone receipts."""
import os
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'screens/Claw-World').resolve()
start = (root / 'Claw-World-Start-Here.html').as_uri()
shots = Path('screens/review-tour')
shots.mkdir(exist_ok=True)
errors = []


def exercise(browser, width, height, motion):
    page = browser.new_page(viewport=dict(width=width, height=height), offline=True,
                            reduced_motion=motion)
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('request', lambda r: errors.append(r.url[:80]) if r.url.startswith('http') else None)
    page.set_default_timeout(16000)
    try:
        page.goto(start)
        assert page.evaluate('''() => {
          const ids = [...document.querySelectorAll('[id]')].map(e=>e.id)
          return ids.length === new Set(ids).size
        }''')
        for selector, seconds in [('#play', 48), ('#long-film', 96), ('#play', 48)]:
            page.locator(selector).click()
            video = page.locator('video')
            expect(video).to_have_js_property('duration', seconds, timeout=15000)
            expect(page.locator('#toggle')).to_have_accessible_name('Pause')
            page.locator('#toggle').click()
            expect(video).to_have_js_property('paused', True)
            page.locator('#sound').click()
            page.locator('#seek').press('Home')
            page.locator('#seek').press('ArrowRight')
            expect(page.locator('#seek')).to_have_value('0.1')
            assert page.locator('.player').evaluate('el=>el.scrollWidth<=el.clientWidth')
            expect(page.locator('#full')).to_be_in_viewport(ratio=1)
            expect(video).to_be_in_viewport(ratio=1)
            if width < 600:
                expect(page.locator('#caption')).to_be_in_viewport(ratio=1)
            if seconds == 48:
                page.screenshot(path=shots / f'short-{width}.png')
            page.locator('#close').click()
            expect(page.locator('#elapsed')).to_have_text('Now')
        page.get_by_text('Enter demo HQ', exact=False).click()
        page.locator('#panorama[data-ready=yes]').wait_for(timeout=45000)
        alert = page.locator('#priority')
        expect(alert).to_have_accessible_name('1 failed run · 4 rooms · Review Engineering')
        expect(alert.locator('.affected')).to_have_text('4 rooms →')
        expect(alert).to_be_in_viewport(ratio=1)
        assert page.locator('.arrival').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        page.screenshot(path=shots / f'hq-{width}.png')
        alert.click()
        page.get_by_role('button', name='Activity', exact=True).click()
        signal = page.locator('.room-signal')
        expect(signal.locator('.scope')).to_be_in_viewport(ratio=1)
        expect(signal.locator('.replay-file')).to_be_in_viewport(ratio=1)
        assert signal.evaluate('e=>e.scrollHeight<=e.clientHeight+1')
        page.screenshot(path=shots / f'run-{width}.png')
        page.keyboard.press('Escape')
        page.keyboard.press('Escape')
        assert page.locator('.rail').evaluate('r=>r.clientHeight<58')
        page.keyboard.press('Control+k')
        finder = page.locator('.finder')
        search = finder.get_by_role('combobox')
        for term in ('festival', 'greeting', 'neighbour', 'postcard'):
            search.fill(term)
            expect(finder.get_by_text('Festival postcard', exact=True)).to_be_visible()
        expect(finder.locator('[aria-selected=true]')).to_contain_text('Festival postcard')
        search.press('Enter')
        street = page.locator('.vw-street')
        street.locator('[data-feature=crane]').click()
        street.get_by_text('Leave a postcard →').click()
        street.get_by_label('Postcard design').select_option(label='Roof garden')
        street.get_by_text('Leave demo card').click()
        done = street.get_by_text('Done', exact=True)
        expect(done).to_be_focused()
        expect(done).to_be_in_viewport(ratio=1)
        expect(street.get_by_text('Save picture')).to_be_in_viewport(ratio=1)
        page.screenshot(path=shots / f'receipt-{width}.png')
        done.click()
        page.locator('.vw-up').click()
        expect(page.locator('.vw-times strong:visible')).to_have_count(1)
        expect(page.locator('.vw-sentence')).to_contain_text('another city')
        page.locator('.vw-picker select').select_option(label='Tokyo')
        expect(page.locator('.vw-times strong:visible')).to_have_count(2)
        page.locator('.vw-up').click()
        page.locator('.route-building').click()
        page.locator('.film-key').click()
        expect(page.locator('.cinema video')).to_have_js_property('duration', 96, timeout=16000)
        page.locator('.cinema video').evaluate('v=>v.pause()')
        page.locator('.ki-chapters').select_option(value='67.2')
        expect(page.locator('.ki-caption')).to_contain_text('neighbour')
        if width < 600:
            expect(page.locator('.ki-caption')).to_be_in_viewport(ratio=1)
        page.screenshot(path=shots / f'long-{width}.png')
        assert not errors, errors
        print('PASS offline films, shared alert, search, receipt, atlas, chapter', width, height, motion, flush=True)
    except Exception:
        page.screenshot(path=shots / f'failed-{width}.png')
        print(errors)
        raise
    finally:
        page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                 args=['--disable-webgl', '--mute-audio'])
    for size in [(320, 568), (390, 844), (812, 390), (1280, 720)]:
        for mode in (['reduce', 'no-preference'] if size[0] < 600 else ['reduce']):
            exercise(browser, *size, mode)
    browser.close()
