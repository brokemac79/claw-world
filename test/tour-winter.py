"""Offline Snow Day tour. Check the same bays on the WebGL and illustrated streets."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright, expect

tour = Path('screens/Claw-World/Claw-World-Overnight.html').resolve().as_uri()
out = Path('screens/winter-review')
out.mkdir(exist_ok=True, parents=True)


def exercise(pw, flat):
    mode = 'illustrated' if flat else 'webgl'
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=[
        '--disable-webgl' if flat else '--enable-unsafe-swiftshader', '--mute-audio',
    ])
    p = browser.new_page(viewport=dict(width=1440, height=900), offline=True, reduced_motion='reduce')
    p.set_default_timeout(18000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda m: errors.append(m.text[:160]) if m.type == 'error' else None)
    p.on('request', lambda r: errors.append('network') if r.url.startswith('http') else None)
    p.goto(tour)
    q = p.locator
    street = q('#panorama[data-ready=yes] .vista[data-view=building]')
    expect(street).to_be_visible(timeout=45000)
    expect(q('.vista.winter-print')).to_have_count(int(flat))
    expect(q('.vista.winter-alarm')).to_have_count(int(flat))
    assert q('.landing-key').all_text_contents() == ['RRooftop','1First floor','GHeadquarters','BBasement']
    if flat:
        assert street.evaluate("s=>getComputedStyle(s,'::before').animationName") == 'none'
    results = {}
    for w,h in [(1440,900),(390,844),(1280,720),(320,568),(600,920),(812,375),(1920,864)]:
        p.set_viewport_size(dict(width=w,height=h))
        expect(street).to_be_visible(timeout=15000)
        p.evaluate('() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(done))))')
        windows = q('.vista .window:visible')
        expect(windows).to_have_count(17)
        seen=windows.evaluate_all("""tiles=>tiles.map(tile=>{
            const b=tile.getBoundingClientRect(), x=b.left+b.width/2,y=b.top+b.height/2
            const hit=document.elementFromPoint(x,y)?.closest('.window')
            return {id:tile.dataset.room,x,y,ok:hit===tile}
        })""")
        p.screenshot(path=out/f'{mode}-{w}.png')
        problem=[v['id'] for v in seen if not v['ok']]
        print(mode,w,'misses',problem,flush=True)
        assert not problem,(mode,w,problem)
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
        results[w]=seen
        target=q('.vista .window[data-room=engineering]')
        target.click()
        expect(windows).to_have_count(8)
        target.press('Enter')
        expect(q('.rail .reading')).to_have_text('Engineering · Error')
        p.keyboard.press('0')
    assert not errors,errors
    browser.close()
    return results

with sync_playwright() as pw:
    flat=exercise(pw,True)
    webgl=exercise(pw,False)
    for width in flat:
        for a,b in zip(flat[width],webgl[width]):
            assert a['id']==b['id']
            assert abs(a['x']-b['x'])<.04*width,(width,a,b)
    print('PASS same four floors and 17 working windows in both views')
