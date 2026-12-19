"""Play the local Snow Day scene, not the engine. Run: python3 test/snow-scene.py"""
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

SCENE = (Path(__file__).resolve().parents[1] / 'snow-day' / 'scene.html').as_uri()
SLOTS = {
    10: ('14:20–14:40', '13:50–14:20'),
    20: ('14:10–14:50', '13:40–14:10'),
    30: ('14:00–15:00', '13:30–14:00'),
}
errors = []


def open_story(browser, width, height, integrated, reduced=True):
    page = browser.new_page(viewport=dict(width=width, height=height), offline=True,
                            reduced_motion='reduce' if reduced else 'no-preference')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url[:40]) if not r.url.startswith(('file:', 'data:')) else None)
    page.route(re.compile('^https?:'), lambda route: route.abort())
    if integrated:
        page.add_init_script('window.snowIntegrated=true')
    page.add_init_script("""window.changes=[]; window.hooks=[]
        window.addEventListener('snowchange',()=>changes.push(snowState()))""")
    page.goto(SCENE)
    page.evaluate('document.fonts.ready')
    assert page.evaluate("""[...document.images].every(img=>img.complete && img.naturalWidth)
                          && [...document.fonts].some(f=>f.family==='Snow' && f.status==='loaded')""")
    # Listen once on the real buttons. Do not fake receipts or downloads.
    page.evaluate("""for(const id of ['inspect-lock','save-plan','watch-film','explore-hq']){
        const el=document.getElementById(id)
        if(el.tagName!=='BUTTON')throw Error('Missing button: '+id)
        el.addEventListener('click',()=>hooks.push([id,snowState()]))
    }""")
    return page


def state(page, step, walk=20):
    expected = dict(step=step, walk=walk, approved=step == 'approved')
    assert page.evaluate('snowState()') == expected
    if step != 'city' or page.evaluate('changes.length'):
        assert page.evaluate('changes.at(-1)') == expected
    assert page.evaluate("""document.body.scrollWidth<=innerWidth &&
       [...document.querySelectorAll('#snow button')].filter(b=>b.offsetWidth).every(b=>{
         const r=b.getBoundingClientRect()
         return r.left>=-1 && r.right<=innerWidth+1 && b.scrollWidth<=b.clientWidth+1
       })"""), (page.viewport_size, step)
    if step != 'approved':
        expect(page.locator('#save-plan')).to_be_hidden()


def exercise(browser, width, height, integrated):
    page = open_story(browser, width, height, integrated)
    find = page.locator
    state(page, 'city')
    expect(find('#dateline')).to_contain_text('21 Dec 2026 · 13:00 local')
    expect(find('#approve')).to_be_hidden()
    if integrated:
        find('#watch-film').click()
    else:
        for id_ in ('watch-film', 'explore-hq'):
            expect(find('#'+id_)).to_be_hidden()
    find('#trigger').press('Enter')
    state(page, 'alert')
    expect(find('#pickup')).to_contain_text('15:30')
    expect(find('#pickup')).to_contain_text('14:30')
    find('#investigate').press('Space')
    state(page, 'clash')
    expect(find('#work-range')).to_have_text('14:30–15:00')
    expect(find('#busy-range')).to_have_text(SLOTS[20][0])
    expect(find('#approve')).to_be_hidden()
    expect(find('#privacy')).to_contain_text('Cross-room access denied')
    if integrated:
        find('#inspect-lock').press('Space')
    else:
        expect(find('#inspect-lock')).to_be_hidden()
        find('#explain').press('Enter')
        expect(find('dialog')).to_contain_text('14:10–14:50')
        page.keyboard.press('Escape')
        expect(find('#explain')).to_be_focused()

    def choose(minutes):
        n = page.evaluate('changes.length')
        find(f'[data-walk="{minutes}"]').press('Enter')
        assert page.evaluate('changes.length') == n + 1
        expect(find('[data-walk][aria-pressed=true]')).to_have_text(str(minutes))
        expect(find('#busy-range')).to_have_text(SLOTS[minutes][0])
        expect(find('#shared')).to_have_text(SLOTS[minutes][0])
        assert not re.search('school|pickup|walk', find('.bridge').inner_text(), re.I)
        assert page.evaluate('!document.getAnimations().length')

    for minutes in (10, 30, 20):
        choose(minutes)
        state(page, 'clash', minutes)
        expect(find('#headline-snow')).to_have_text(f'{minutes} minutes overlap')
        expect(find('#work-range')).to_have_text('14:30–15:00')
    find('#decline').click()
    state(page, 'declined')
    expect(find('#narrative')).to_contain_text('14:30–15:00')
    find('#revise').click()
    for minutes in (30, 10, 20):
        choose(minutes)
        state(page, 'plan', minutes)
        busy, work = SLOTS[minutes]
        expect(find('#work-range')).to_have_text(work)
        expect(find('#approve')).to_be_in_viewport()
        # Compare actual pixels, not just time labels.
        a, b, track = [find(s).first.bounding_box() for s in ('.check', '.busy', '.band')]
        assert abs(a['x'] + a['width'] - b['x']) < 1
        assert abs(a['width'] / track['width'] * 90 - 30) < 1
        assert abs(b['width'] / track['width'] * 90 - 2*minutes) < 1
        expect(find('#approve')).to_be_enabled()
        find('#approve').press('Space')
        state(page, 'approved', minutes)
        expect(find('#first-check')).to_have_text(work[:5])
        expect(find('#depart')).to_have_text(busy[:5])
        expect(find('#narrative')).to_contain_text(busy[-5:])
        if integrated:
            find('#save-plan').click()
            find('#inspect-lock').click()
            assert page.evaluate('hooks.slice(-2)') == [
                [id_, dict(walk=minutes, step='approved', approved=True)]
                for id_ in ('save-plan', 'inspect-lock')]
        else:
            expect(find('#save-plan')).to_be_hidden()
        find('#again').click()
        state(page, 'plan', minutes)
    find('#decline').click()
    state(page, 'declined')
    if integrated:
        find('#explore-hq').click()
        assert page.evaluate("hooks.map(row=>row[0])") == [
            'watch-film', 'inspect-lock', *(['save-plan', 'inspect-lock'] * 3), 'explore-hq']
    find('#restart').press('Enter')
    state(page, 'city')
    page.close()
    print('PASS', width, 'hooks' if integrated else 'standalone', 'keyboard, all walks, geometry, decline, approve, restart', flush=True)


def motion(browser):
    page = open_story(browser, 1280, 720, True, False)
    find = page.locator
    find('#trigger').click()
    assert page.evaluate("document.getAnimations().some(a=>a.animationName==='ripple')")
    find('#motion').click()
    assert page.evaluate('!document.getAnimations().length')
    before = find('canvas').evaluate('c=>c.toDataURL()')
    page.wait_for_timeout(150)
    assert find('canvas').evaluate('c=>c.toDataURL()') == before
    find('#motion').click()
    find('#investigate').click()
    page.wait_for_function("""()=>document.getAnimations().some(a=>a.animationName==='cross' &&
                            a.effect.getComputedTiming().progress>.30)""")
    courier = find('.carrier')
    box = courier.bounding_box()
    assert abs(box['height'] - box['width']) < 1  # one frame, not a parade
    page.wait_for_function('(left)=>document.querySelector(".carrier").getBoundingClientRect().left>left+12', arg=box['x'])
    state(page, 'clash')
    find('#find-gap').dblclick()
    state(page, 'plan')
    expect(find('#approve')).to_be_enabled()
    state(page, 'plan')
    find('#approve').click()
    state(page, 'approved')
    find('#restart').click()
    state(page, 'city')
    page.close()
    print('PASS animated alert, still mode, courier travel and explicit approval', flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                 args=['--disable-webgl', '--mute-audio'])
    try:
        for w, h in ((320, 568), (390, 844), (1280, 720)):
            exercise(browser, w, h, True)
        exercise(browser, 390, 844, False)
        motion(browser)
    finally:
        browser.close()
    assert not errors, errors
    print('PASS offline, no browser exceptions')
