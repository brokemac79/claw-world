"""Drive the offline film, compare the actual recorded outcomes, then break a copy."""
from pathlib import Path
import json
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
                                has_touch=w<=812)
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
        finish=find('#finish')
        choices=find('#finish a')
        expect(choices).to_have_count(3)
        expect(find('#short-title')).to_contain_text('Recorded')
        expect(find('#short-title')).to_contain_text('14:35')
        expect(find('#reel a').first).to_contain_text('Fourth read · 3 grants')
        expect(finish).to_be_hidden()

        def end_film():
            expect(video).to_have_js_property('duration',72)
            video.evaluate('v=>{v.currentTime=71.2;return v.play()}')
            expect(video).to_have_js_property('ended', True)
            expect(find('#caption')).to_contain_text('All four original files agree')
            expect(finish).to_be_in_viewport(ratio=1)
            expect(find('#seek')).to_be_in_viewport(ratio=1)
            for choice, name in zip(choices.all(), ['Give Work a key','Try this afternoon','Plan my day with two agents']):
                expect(choice).to_contain_text(name)
                expect(choice).to_be_in_viewport(ratio=1)
                assert choice.bounding_box()['height'] >= 44
            assert find('dialog').evaluate('d=>d.scrollWidth<=d.clientWidth+1')

        end_film()
        page.screenshot(path=out/f'end-{w}.png')
        # Seek backwards without playing: the end card must go away even when paused.
        find('#seek').press('Home')
        expect(finish).to_be_hidden()
        expect(video).to_have_js_property('paused', True)
        expect(find('#caption')).to_contain_text('14:35')
        page.keyboard.press('Escape')
        expect(find('#demo')).to_be_focused()
        page.keyboard.press('Enter')
        end_film()
        page.keyboard.press('Tab')
        expect(choices.first).to_be_focused()
        page.keyboard.press('Tab')
        expect(choices.nth(1)).to_be_focused()
        page.keyboard.press('Tab')
        expect(choices.last).to_be_focused()
        if w<=812:
            choices.last.tap()
        else:
            page.keyboard.press('Enter')
        expect(find('dialog')).to_be_hidden()
        expect(page).to_have_url(start.as_uri()+'#today')
        expect(find('#today')).to_be_focused()
        expect(find('#copy-today')).to_be_in_viewport(ratio=1)
        expect(find('#today')).to_contain_text('Nothing runs or is sent here')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        live=find('#today-request').inner_text()
        needs=find('#today-needs').inner_text()
        assert '--today' in live and '--draft' not in live
        assert all(t in needs for t in ['Git history','Node 24+','npm','Docker','Linux containers','Ollama','qwen3.5:9b'])
        assert page.evaluate('window.written===undefined')
        page.screenshot(path=out/f'live-{w}.png')

        def check_copy(selector, status, msg):
            copy=find(selector)
            expect(copy).to_be_focused()
            if w<=812:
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
                navigator.clipboard.writeText=async s=>{window.written=s}
            }''')

        page.keyboard.press('Tab')
        check_copy('#copy-today',find('#today [role=status]'),live)
        find('#afternoon a[href="#top"]').press('Enter')
        expect(find('#afternoon')).to_be_hidden()
        find('#try-snow a[href="#afternoon"]').press('Enter')
        expect(page).to_have_url(start.as_uri()+'#afternoon')
        expect(find('#afternoon')).to_be_focused()
        earlier = find('#afternoon').get_by_role('link', name=re.compile('Earlier rehearsal · 14:30 pickup'))
        expect(earlier).to_have_attribute('href', 'Claw-World-Snow-Day.html#play')
        expect(find('#film-day')).to_be_in_viewport(ratio=1)
        expect(find('#copy-today')).to_be_in_viewport(ratio=1)
        expect(find('#today-request')).to_have_text(live)
        page.keyboard.press('Tab')
        expect(find('#film-day')).to_be_focused()
        page.keyboard.press('Tab')
        expect(find('#copy-today')).to_be_focused()
        page.screenshot(path=out/f'afternoon-{w}.png')
        find('#offline-option summary').press('Enter')
        expect(find('#offline-option')).to_contain_text('Neither is in this tour')
        expect(find('#offline-option')).to_contain_text('doesn’t run the two agents')
        msg=find('#draft').inner_text()
        assert all(word in msg for word in ['Claw-World-Draft.mjs','brokemac79/claw-world','main',
               'existing access','outside my project','AGENTS.md','--draft','private file link'])
        status=find('#offline-option [role=status]')
        page.keyboard.press('Tab')
        if h>=568:
            find('#offline-option .message').evaluate('el=>el.scrollIntoView()')
            expect(find('#draft')).to_be_in_viewport(ratio=1)
            expect(find('#copy-draft')).to_be_in_viewport(ratio=1)
        check_copy('#copy-draft',status,msg)
        page.evaluate('()=>{navigator.clipboard.writeText=()=>new Promise((_,reject)=>{window.deny=reject})}')
        find('#copy-draft').press('Enter')
        find('#afternoon a[href="#top"]').press('Enter')
        expect(find('#afternoon')).to_be_hidden()
        expect(find('#demo')).to_be_in_viewport(ratio=1)
        page.evaluate('window.deny()')
        expect(status).to_be_empty()
        assert page.evaluate('getSelection().toString()')==''
        find('#demo').press('Enter')
        expect(find('#toggle')).to_have_accessible_name('Pause')
        expect(finish).to_be_hidden()
        end_film()
        page.keyboard.press('Tab')
        expect(choices.first).to_be_focused()
        if w<=812:
            choices.first.tap()
        else:
            page.keyboard.press('Enter')
        expect(page).to_have_url((folder/'Claw-World-Overnight.html').as_uri()+'#challenge')
        expect(find('#key-heading')).to_be_focused(timeout=42000)
        expect(find('.dispatch-tray')).to_have_count(0)
        page.keyboard.press('Escape')
        expect(find('.arrival .brand')).to_be_focused()
        find('.arrival .brand').click()
        find('#world-links a.tour-start').click()
        expect(page).to_have_url(start.as_uri())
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
                expect(find('#four-source')).to_contain_text('from the 72s demo')
                expect(find('#compare-save')).to_be_hidden()
                with page.expect_download() as dl:
                    find('#compare-film').press('Enter')
                filmed=json.loads(dl.value.path().read_bytes())
                assert filmed=={'kind':'claw-world/read-test-1','runs':{
                    key:json.loads(Path(f'snow-day/runs/film-trials/{key}.json').read_bytes())
                    for key in ['folder','files','minimal']}}
            elif key=='check-example':
                expect(find('#file-status')).to_contain_text('All four agree')
                find('[data-alter=time]').click()
                expect(find('#file-note')).to_contain_text('13:14')
                find('[data-alter=clean]').click()
                expect(find('#file-status')).to_contain_text('All four agree')
            else:
                expect(find('#setup-message')).to_contain_text('--draft')
                find('[data-setup=today]').click()
                # Catch drift from Snow Day's canonical My day request, not just its flag.
                assert find('#setup-message').inner_text()==live
                assert find('#setup-needs').inner_text()==needs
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
