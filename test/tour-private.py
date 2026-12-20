"""Pick four files only in a top-level, trusted file: tour. Exercise recorded inputs offline."""
from pathlib import Path
import json
import os
from playwright.sync_api import sync_playwright, expect

screens = Path('screens/own-day')
screens.mkdir(parents=True, exist_ok=True)
folder = Path('screens/Claw-World').resolve()
start = (folder / 'Claw-World-Start-Here.html').as_uri()
hq = (folder / 'Claw-World-Overnight.html').as_uri()
source = Path('snow-day/runs/filmed')
names = ['private-day.json','home.ics','work.ics','release-review.md']
originals = [(source / name).read_bytes() for name in names]
data = json.loads(originals[0])


def test(pw, flat):
    mode = 'illustrated' if flat else 'webgl'
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=[
        '--disable-webgl' if flat else '--enable-unsafe-swiftshader','--mute-audio'])
    page = browser.new_page(offline=True, reduced_motion='reduce')
    page.set_default_timeout(15500)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:100]))
    page.on('console', lambda m: errors.append(m.type) if m.type=='error' or data['head'] in m.text else None)
    page.on('request', lambda r: errors.append('network') if r.url.startswith('http') else None)
    page.on('download', lambda d: errors.append('download'))
    q = page.locator

    def pick(items):
        q('.own-pick input').set_input_files([dict(name=n,buffer=b,mimeType='application/octet-stream') for n,b in items])

    def bad(items):
        pick(items)
        expect(q('.own-status')).to_contain_text('No replay')
        expect(q('.play-card')).to_have_count(0)
        assert not q('.own-pick input').input_value()
        assert 'PRIVATE_MARKER' not in q('body').inner_text()

    def shot(tag):
        page.evaluate('() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        page.screenshot(path=screens / f'{mode}-{width}-{tag}.png')

    for width,height in [(390,844),(1280,720),(320,568),(812,375)]:
        page.set_viewport_size(dict(width=width,height=height))
        page.goto(start)
        q('#try-snow a[href="#afternoon"]').click()
        q('a[href$="#my-day"]').click()
        expect(page).to_have_url(hq+'#my-day')
        expect(q('#key-heading')).to_be_focused(timeout=60000)
        assert q('.own-pick').evaluate('e=>e.scrollWidth<=e.clientWidth+2')
        shot('select')
        files = list(zip(names,originals))
        bad(files[:3])
        bad(files[1:]+files[1:2])
        bad([('PRIVATE_MARKER',originals[0])]+files[1:])
        for i in range(4):
            wrong = list(files)
            wrong[i] = (names[i],originals[i]+b'PRIVATE_MARKER')
            bad(wrong)
        different = json.loads(originals[0])
        different['rooms'][1]['checks']['homeRead']='allowed'
        bad([(names[0],json.dumps(different).encode())]+files[1:])
        pick([(names[0].replace('.json',' (2).json'),originals[0])]+files[1:][::-1])
        expect(q('.play-card h1')).to_have_text('Four files agree.')
        for i, text in enumerate(['Four files agree.', 'Leave at 14:18.', '30 minutes.', 'Review at 13:13.', 'Separate calendars.']):
            expect(q('.play-card h1')).to_be_focused()
            expect(q('.play-card h1')).to_have_text(text)
            expect(q('.play-bar button')).to_have_text('Clear & exit')
            assert q('#panorama').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            assert q('.play-card').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            assert q('.play-clock').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            for raw in (data['head'],data['approval'],data['reviewed'],'PRIVATE_MARKER','13:43–14:00'):
                assert raw not in q('body').inner_text()
            assert page.evaluate("localStorage.length+sessionStorage.length===0")
            assert page.url==hq+'#my-day'
            shot(str(i))
            if i==2:
                expect(q('.play-card p')).to_contain_text('only change counts')
                q('.play-links button').last.click()
                expect(q('.proof-record h3')).to_contain_text('1 inside')
                page.keyboard.press('Escape')
            if i==4 and flat:
                page.keyboard.press('Escape')
            else:
                q('.play-primary').click()
        expect(q('.play-card,.own-pick,.play-slate,.play-clock,.day-receipt')).to_have_count(0)
        expect(q('.vista .window:visible')).to_have_count(17)
        assert data['settings']['date'] not in q('body').inner_text()
        assert not errors,errors
        print('PASS',mode,width,'checked four files, rejected changes, cleared times, no requests or downloads',flush=True)

    page.goto(start)
    page.goto(hq+'#my-day')
    expect(q('#key-heading')).to_be_focused(timeout=60000)
    pick(files)
    expect(q('.play-card h1')).to_be_focused()
    q('.play-bar a').click()
    expect(page).to_have_url(start)
    page.go_back()
    expect(q('#panorama[data-ready=yes]')).to_be_visible(timeout=60000)
    expect(q('.play-card')).to_have_count(0)
    assert not errors,errors
    browser.close()
    print('PASS',mode,'back does not restore personal information',flush=True)


with sync_playwright() as pw:
    test(pw,True)
    test(pw,False)
