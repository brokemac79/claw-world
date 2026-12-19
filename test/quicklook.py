"""Open the standalone review straight from an isolated, otherwise empty folder."""
import json
import os
import shutil
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

original = Path(sys.argv[1]) if len(sys.argv)>1 else Path('screens/Claw-World-Quicklook.html')
screens = Path('screens/quicklook')
screens.mkdir(exist_ok=True)
errors = []
with TemporaryDirectory() as folder, sync_playwright() as pw:
    target = Path(folder, 'One file only.html')
    shutil.copyfile(original, target)
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,
                                 args=['--disable-webgl','--mute-audio'])
    for width,height in [(320,568),(390,844),(768,1024),(1280,720),(1440,900)]:
        page=browser.new_page(offline=True, reduced_motion='reduce', viewport=dict(width=width,height=height))
        page.set_default_timeout(9000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:errors.append(r.url[:80]) if r.url.startswith(('http:', 'https:')) else None)
        page.goto(target.as_uri())
        find=page.locator
        def fits():
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            assert page.evaluate("Array.from(document.querySelectorAll('dialog[open]')).every(d=>d.scrollWidth<=d.clientWidth+1)")
        expect(find('#stage')).to_have_attribute('data-step','3')
        assert page.evaluate("Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)")
        assert page.evaluate("Array.from(document.links).every(a=>a.getAttribute('href').startsWith('#'))")
        fits()
        if width in (390,1280):
            page.screenshot(path=screens/f'replay-{width}.png',full_page=True)
        for key in ['work','home','work']:
            find('#'+key).press('Enter')
            data=json.loads(Path('safe-delivery',key+'.json').read_text(encoding='utf8'))
            expect(find('#fault')).to_contain_text('failed')
            expect(find('#context')).to_contain_text(data['investigation']['reason'])
            find('#lock').press('Space')
            expect(find('#audit')).to_contain_text(str(data['bytes'])+' bytes match')
            expect(find('#checks tr')).to_have_count(3)
            assert json.loads(find('#raw').text_content())==data
            fits()
            page.keyboard.press('Escape')
            expect(find('#lock')).to_be_focused()
        find('#fork').click()
        expect(find('#stage')).to_have_attribute('data-step','clarify')
        find('#lock').click()
        assert json.loads(find('#decision-record').text_content())['delivered'] is False
        expect(find('#delivery')).to_be_hidden()
        fits()
        page.keyboard.press('Escape')
        find('#about-open').click()
        expect(find('#about-quick')).to_be_visible()
        fits()
        find('#about-quick button').click()
        find('#film-open').click()
        expect(find('#cinema')).to_be_visible()
        fits()
        video=find('#cinema video')
        expect(video).to_have_js_property('duration',65,timeout=15000)
        expect(video).not_to_have_js_property('currentTime',0)
        video.evaluate("v=>v.textTracks[0].mode='showing'")
        expect(find('#cinema track')).to_have_js_property('readyState',2)
        assert video.evaluate('v=>v.textTracks[0].cues.length')==10
        for t in [5.4,19.5,37.2,59.7]:
            video.evaluate('(v,t)=>v.currentTime=t',t)
            expect(video).to_have_js_property('seeking',False)
            assert abs(video.evaluate('v=>v.currentTime')-t)<2
        page.keyboard.press('Escape')
        expect(video).to_have_js_property('paused',True)
        find('#start-again').click()
        expect(find('#stage')).to_have_attribute('data-step','0')
        expect(find('#work')).to_have_attribute('aria-pressed','true')
        page.close()
        print('PASS isolated replay, proof, film, captions, seek, escape, restart',width,flush=True)
    browser.close()
assert not errors,errors
