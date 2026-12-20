"""Pass the index.html path printed by scripts/tour.mjs --film --web.
The browser sees a simulated HTTPS subdirectory. No requests go to a host.
"""
from pathlib import Path
import os
import re
import sys
from playwright.sync_api import expect, sync_playwright

index=Path(sys.argv[1]).resolve()
root=index.parent
prefix='Claw-World-'
assert index.name=='index.html' and index.read_bytes()==(root/(prefix+'Start-Here.html')).read_bytes()
start_html = index.read_text(encoding='utf8')
assert 'Static demo' in start_html and 'Offline edition' not in start_html
assert 'See what NVIDIA OpenShell blocks.' in start_html
names={'index.html'}
names.update(prefix+name+'.html' for name in ('Start-Here','Overnight','Film-Day','Snow-Day','Safe-Delivery'))
names.update(prefix+name+'.png' for name in ('London','London-Plan','Tokyo','Recent','Winter-Cabin'))
names.update(prefix+name+ext for ext in ('.mp4','.srt') for name in
             ('Demo','Press-Rewind','Overnight','Snow-Day','Safe-Delivery','OpenShell'))
assert {item.name for item in root.iterdir()}==names
for n in names:
    file=root/n
    assert file.is_file() and not file.is_symlink()
    if n.endswith('.html'):
        content=file.read_text(encoding='utf8')
        assert "script-src 'unsafe-inline'" not in content and "script-src 'sha256-" in content,n
        assert 'data:video/mp4;base64,' not in content
        assert '<link rel="icon" href="data:image/svg+xml;base64,' in content,n
        assert not re.search(r'(?:file:///|127\.0\.0\.1:\d+/#)[A-Za-z0-9]{32}',content)
assert (root/(prefix+'Demo.mp4')).read_bytes()==Path('docs/tour/snow-day-demo.mp4').read_bytes()
print('Only the 23 demo assets present, correct main movie, no embedded video',flush=True)

types={'html':'text/html;charset=utf-8','mp4':'video/mp4','srt':'application/x-subrip','png':'image/png'}
origin='https://demo.invalid/winter/'
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,
                               args=['--disable-webgl','--mute-audio'])
    for w,h in [(390,844),(1280,720)]:
        page=browser.new_page(viewport=dict(width=w,height=h),reduced_motion='reduce')
        errors=[]
        requests=[]
        def respond(route):
            req=route.request
            url=req.url.split('#')[0]
            name=url.removeprefix(origin) or 'index.html'
            if not url.startswith(origin) or name not in names or req.method!='GET':
                errors.append(('unexpected request',req.method,req.resource_type))
                route.abort()
                return
            requests.append(name)
            payload=(root/name).read_bytes()
            headers={'Content-Type':types[name.split('.')[-1]],'Accept-Ranges':'bytes'}
            if 'range' in req.headers:
                match=re.fullmatch(r'bytes=(\d+)-(\d*)',req.headers['range'])
                first,last=int(match[1]),min(len(payload)-1,int(match[2] or len(payload)-1))
                assert first<=last
                headers['Content-Range']=f'bytes {first}-{last}/{len(payload)}'
                route.fulfill(status=206,headers=headers,body=payload[first:last+1])
            else:
                route.fulfill(status=200,headers=headers,body=payload)
        page.route('**/*',respond)
        page.on('pageerror',lambda e:errors.append(str(e)[:140]))
        page.on('console',lambda m:errors.append(m.text[:140]) if m.type=='error' else None)
        page.set_default_timeout(18000)
        q=page.locator
        page.goto(origin)
        expect(q('#demo')).to_be_visible()
        assert not any(n.endswith('.mp4') for n in requests)
        for movie,seconds in [('demo',72),('play',48)]:
            q('#'+movie).click()
            expect(q('video')).to_have_js_property('duration',seconds,timeout=18000)
            q('video').evaluate('v=>{v.pause();v.currentTime=19.5}')
            expect(q('video')).to_have_js_property('seeking',False,timeout=18000)
            assert q('video').evaluate('v=>Math.abs(v.currentTime-19.5)<0.2')
            q('#close').click()
        q('#try-snow a[href="#afternoon"]').click()
        q('#film-day').click()
        expect(q('#timeline')).to_contain_text('13:13')
        q('#compare-walk').click()
        q('#trip-limits [value="7"]').click()
        expect(q('#trip-result')).to_contain_text('14:42')
        page.keyboard.press('Escape')
        q('.start').click()
        q('#hq').click()
        expect(q('#panorama[data-ready=yes]')).to_be_visible(timeout=60000)
        assert prefix+'Overnight.mp4' not in requests
        q('.film-key').click()
        expect(q('.cinema video')).to_have_js_property('duration',96,timeout=45000)
        assert prefix+'Overnight.mp4' in requests
        page.goto(origin+prefix+'Start-Here.html')
        expect(q('.welcome .play-snow')).to_be_visible()
        page.goto(origin+prefix+'Overnight.html#my-day')
        expect(q('#key-heading')).to_have_text('Open your offline tour.',timeout=60000)
        expect(q('.own-pick input, #offline-day-rules')).to_have_count(0)
        q('.own-pick a').click()
        expect(q('a[href$="#my-day"]')).to_have_count(0)
        page.goto(origin+prefix+'Snow-Day.html#check-example')
        expect(q('#file-status')).to_have_text('All four agree')
        expect(q('#file-choose')).to_be_hidden()
        q('#which-run').click()
        q('[data-run=four]').click()
        q('[data-scope=minimal]').click()
        expect(q('#four-verdict')).to_have_text('Both private files blocked')
        q('#four-watch').click()
        expect(page.frame_locator('#hq-view iframe').locator('.dispatch')).to_have_attribute('data-cue','answer',timeout=45000)
        assert not errors,errors
        print('PASS',w,'isolated HTTPS under subpath, 3 videos, 7 min walk, HQ, file privacy and gate',flush=True)
        page.close()
    browser.close()
