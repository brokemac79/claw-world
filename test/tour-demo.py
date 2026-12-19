"""Drive the offline film, compare the actual recorded outcomes, then break a copy."""
from pathlib import Path
import os
import tempfile
from playwright.sync_api import sync_playwright, expect

folder = Path('screens/Claw-World').resolve()
start = folder / 'Claw-World-Start-Here.html'
out = Path('screens/review-tour')
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw, tempfile.TemporaryDirectory() as tmp:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                 args=['--disable-webgl', '--mute-audio'])
    for w, h in [(320,568), (390,844), (812,375), (1280,720), (1440,900)]:
        page = browser.new_page(viewport=dict(width=w,height=h), offline=True, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: errors.append(r.url[:80]) if r.url.startswith('http') else None)
        page.goto(start.as_uri())
        find = page.locator
        find('#demo').focus()
        page.keyboard.press('Enter')
        expect(find('video')).to_have_js_property('duration', 72)
        expect(find('#toggle')).to_have_accessible_name('Pause')
        expect(find('#caption')).to_contain_text('14:35')
        assert find('video').evaluate('v=>v.textTracks[0].cues.length===13')
        assert find('dialog').evaluate('d=>d.scrollWidth<=d.clientWidth+1')
        expect(find('#close')).to_be_in_viewport(ratio=1)
        expect(find('video')).to_be_in_viewport(ratio=1)
        expect(find('#caption')).to_be_in_viewport(ratio=1)
        if h >= 720:
            expect(find('#reel a').last).to_be_in_viewport(ratio=1)
        for i, text in enumerate(['13:13','reminder','minute off']):
            find('[data-seek]').nth(i).press('Enter')
            expect(find('#caption')).to_contain_text(text)
            expect(find('video')).to_have_js_property('seeking', False)
            if i==1:
                page.screenshot(path=out/f'demo-{w}.png')
        page.keyboard.press('Escape')
        expect(find('dialog')).to_be_hidden()
        expect(find('#demo')).to_be_focused()
        expect(find('video')).to_have_js_property('paused', True)
        for key in ['fourth-read','check-example','setup']:
            if key!='setup':
                find('#demo').click()
            find(('#owner ' if key=='setup' else '#reel ')+f'a[href$="#{key}"]').click()
            expect(find('#casebook')).to_be_visible()
            if key=='fourth-read':
                expect(find('#four-verdict')).to_contain_text('exposed')
                find('[data-scope=files]').click()
                expect(find('#four-verdict')).to_contain_text('blocked')
            elif key=='check-example':
                expect(find('#file-status')).to_contain_text('All four agree')
                find('[data-alter=time]').click()
                expect(find('#file-note')).to_contain_text('13:14')
                find('[data-alter=clean]').click()
                expect(find('#file-status')).to_contain_text('All four agree')
            else:
                expect(find('#setup-message')).to_contain_text('--draft')
            page.keyboard.press('Escape')
            find('.back-to-tour').click()
            expect(page).to_have_url(start.as_uri())
        assert not errors, errors
        print('PASS offline playback, chapters, recorded permissions, receipt, setup and return',w,h,flush=True)
        page.close()
    loose=Path(tmp)/start.name
    loose.write_bytes(start.read_bytes())
    page=browser.new_page(offline=True)
    page.goto(loose.as_uri())
    page.locator('#demo').click()
    expect(page.locator('#film-error')).to_be_visible()
    expect(page.locator('video')).to_be_hidden()
    expect(page.locator('#reel a').first).to_be_visible()
    print('PASS missing film recovery')
    browser.close()
