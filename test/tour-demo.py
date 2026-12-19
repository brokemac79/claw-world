"""Drive the offline film, compare the actual recorded outcomes, then break a copy."""
from pathlib import Path
import os
import re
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
        page = browser.new_page(viewport=dict(width=w,height=h), offline=True, reduced_motion='reduce',
                                has_touch=w<500)
        page.route(re.compile('^https?:'), lambda route: route.abort())
        page.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:{
            writeText: async text=>{window.written=text}
        }})""")
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: errors.append(r.url[:80]) if r.url.startswith('http') else None)
        page.goto(start.as_uri())
        find = page.locator
        for href in find('a[href],img[src]').evaluate_all(
                "els=>els.map(el=>el.getAttribute('href')||el.getAttribute('src')).filter(s=>!s.startsWith('data:'))"):
            path, _, target = href.partition('#')
            if path:
                assert (folder/path).is_file(), href
            else:
                assert find('#'+target).count()==1, href
        expect(find('#afternoon')).to_be_hidden()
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
        # Reach the real end, not just a pause or the last caption.
        page.keyboard.press('Enter')
        video=find('video')
        finish=find('#finish a')
        expect(find('#short-title')).to_contain_text('Recorded')
        expect(finish).to_be_hidden()
        video.evaluate('v=>{v.currentTime=71.2;return v.play()}')
        expect(video).to_have_js_property('ended', True)
        expect(finish).to_be_in_viewport(ratio=1)
        page.screenshot(path=out/f'end-{w}.png')
        page.keyboard.press('Tab')
        expect(finish).to_be_focused()
        if w<500:
            finish.tap()
        else:
            page.keyboard.press('Enter')
        expect(find('dialog')).to_be_hidden()
        expect(page).to_have_url(start.as_uri()+'#afternoon')
        expect(find('#afternoon')).to_be_focused()
        expect(find('#afternoon')).to_contain_text('Neither is in this tour')
        expect(find('#afternoon')).to_contain_text('doesn’t run the two agents')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        msg=find('#draft').inner_text()
        assert all(word in msg for word in ['Claw-World-Draft.mjs','AGENTS.md','--draft','private file link'])
        assert page.evaluate('window.written===undefined')
        copy=find('#copy-draft')
        status=find('#afternoon [role=status]')
        if h>=568:
            expect(find('#draft')).to_be_in_viewport(ratio=1)
            expect(copy).to_be_in_viewport(ratio=1)
        page.keyboard.press('Tab')
        expect(find('#film-day')).to_be_focused()
        page.keyboard.press('Tab')
        expect(copy).to_be_focused()
        page.screenshot(path=out/f'afternoon-{w}.png')
        if w<500:
            copy.tap()
        else:
            page.keyboard.press('Enter')
        expect(status).to_contain_text('Copied')
        assert page.evaluate('window.written')==msg
        page.evaluate('()=>{navigator.clipboard.writeText=async()=>{throw Error("blocked")}}')
        copy.press('Space')
        expect(status).to_contain_text('Selected')
        assert page.evaluate('getSelection().toString()')==msg
        page.evaluate('''()=>{
            getSelection().removeAllRanges()
            navigator.clipboard.writeText=()=>new Promise((_,reject)=>{window.deny=reject})
        }''')
        copy.press('Enter')
        find('#afternoon a[href="#top"]').press('Enter')
        expect(find('#afternoon')).to_be_hidden()
        expect(find('#demo')).to_be_in_viewport(ratio=1)
        page.evaluate('window.deny()')
        expect(status).to_be_empty()
        assert page.evaluate('getSelection().toString()')==''
        find('#demo').press('Enter')
        expect(find('#toggle')).to_have_accessible_name('Pause')
        expect(finish).to_be_hidden()
        page.keyboard.press('Escape')
        for key in ['fourth-read','check-example','setup']:
            if key!='setup':
                find('#demo').click()
            find(('#owner ' if key=='setup' else '#reel ')+f'a[href$="#{key}"]').click()
            expect(find('#casebook')).to_be_visible()
            if key=='fourth-read':
                expect(find('#four-verdict')).to_contain_text('exposed')
                find('[data-scope=files]').click()
                expect(find('#four-verdict')).to_contain_text('blocked')
                find('[data-scope=minimal]').click()
                expect(find('#four-verdict')).to_have_text('Both private files blocked')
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
    expect(page.locator('#finish')).to_be_hidden()
    expect(page.locator('video')).to_be_hidden()
    expect(page.locator('#reel a').first).to_be_visible()
    print('PASS missing film recovery')
    browser.close()
