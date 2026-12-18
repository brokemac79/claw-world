"""Exercise the bundled neighbourhood with no network after building the tour."""
import os
import sys
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

base = Path(sys.argv[1] if len(sys.argv) > 1 else 'screens/Claw-World').resolve()
out = Path('screens')
out.mkdir(exist_ok=True)


def exercise(browser, width, height):
    page = browser.new_page(viewport={'width': width, 'height': height}, offline=True,
                            reduced_motion='reduce' if width < 400 else 'no-preference')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url[:70]) if r.url.startswith('http') else None)
    page.set_default_timeout(12000)
    try:
        page.goto((base / 'Claw-World-Start-Here.html').as_uri())
        page.locator('.festival').click()
        panel = page.locator('.vw-street')
        expect(panel).to_be_visible(timeout=18000)
        expect(panel.locator('.vw-who')).to_have_text('Luna Lab')
        expect(panel.locator('.cw-flag')).to_contain_text('28 successful')

        def check_width():
            assert panel.evaluate("el=>el.scrollWidth<=el.clientWidth+2"), width

        check_width()
        for name, who in [('crane', 'Red Kite'), ('fireworks', 'Echo Works'), ('van', 'Luna Lab')]:
            toggle = panel.locator('[data-feature=' + name + ']')
            toggle.click()
            expect(toggle).to_have_attribute('aria-pressed', 'true')
            expect(panel.locator('.vw-who')).to_have_text(who)
        panel.get_by_text('Leave a postcard →').click()
        for name in ['Moonlight', 'Roof garden', 'Harbour', 'Festival']:
            panel.get_by_label('Postcard design').select_option(label=name)
            postcard = panel.locator('.cw-print')
            expect(postcard).to_be_visible()
            assert postcard.get_attribute('aria-label').startswith(name + ' postcard')
        check_width()
        panel.get_by_text('Leave demo card').click()
        expect(panel.locator('.cw-desk')).to_contain_text('Nothing was sent')
        panel.get_by_text('Done', exact=True).click()
        expect(panel.get_by_text('See your postcard')).to_be_visible()
        panel.locator('.vw-neighbours select').select_option('4')
        expect(panel.locator('.cw-desk')).to_contain_text('closed')
        expect(panel.locator('.cw-write')).to_have_count(0)
        panel.locator('.vw-neighbours select').select_option('0')
        expect(panel.get_by_text('See your postcard')).to_be_visible()
        panel.locator('.vw-home').click()
        expect(page.locator('.voyage')).to_be_hidden()
        assert not errors, errors
        print('Offline festival, all four cards, opt-out and return passed at', width, height)
    except Exception:
        print('Browser errors', errors)
        page.screenshot(path=out / f'festival-failure-{width}.png')
        raise
    finally:
        page.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                 args=['--disable-webgl', '--mute-audio'])
    for size in [(1340, 824), (390, 844), (320, 568), (812, 390)]:
        exercise(browser, *size)
    browser.close()
