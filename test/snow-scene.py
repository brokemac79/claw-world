"""Play the local scene without an engine. Run: python3 test/snow-scene.py
Add --packaged after node scripts/snow-launch.mjs to exercise the bundled journey too.
"""
import os
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

SCENE = (Path(__file__).resolve().parents[1] / 'snow-day' / 'scene.html').as_uri()
SLOTS = {
    10: ('14:20–14:40', '13:50–14:20'),
    20: ('14:10–14:50', '13:40–14:10'),
    30: ('14:00–15:00', '13:30–14:00'),
}
errors = []


def open_story(browser, width, height, integrated, reduced=True, source=SCENE):
    page = browser.new_page(viewport=dict(width=width, height=height), offline=True,
                            reduced_motion='reduce' if reduced else 'no-preference')
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url[:40]) if not r.url.startswith(('file:', 'data:')) else None)
    page.route(re.compile('^https?:'), lambda route: route.abort())
    if integrated and source == SCENE:
        page.add_init_script('window.snowIntegrated=true')
    page.add_init_script("""window.changes=[]; window.hooks=[]
        window.addEventListener('snowchange',()=>changes.push(snowState()))""")
    page.goto(source)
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
        expect(find('#arrive')).to_have_text(busy[-5:])
        expect(find('#trip')).to_have_attribute('data-beat', 'home')
        expect(find('#cue-time')).to_have_text(busy[-5:])
        expect(find('#moment')).to_be_disabled()
        assert page.evaluate('!document.getAnimations().length')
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


def afternoon(browser, width, height, walk, source):
    """Observe the approved plan, never a staged run or real calendar."""
    page = open_story(browser, width, height, True, reduced=False, source=source)
    find = page.locator
    busy, work = SLOTS[walk]
    for id_ in ('trigger', 'investigate'):
        find('#'+id_).click()
    find(f'[data-walk="{walk}"]').click()
    assert ''.join(find('.bridge').text_content().split()) == 'Onlybusytime' + busy
    expect(find('.home .speech')).to_contain_text(f'{walk} min each way')
    expect(find('.work .speech')).to_contain_text('30 min')
    expect(find('#reason')).to_contain_text('database')
    expect(find('#find-gap')).to_be_in_viewport(ratio=1)
    find('#find-gap').click()
    expect(find('#approve')).to_be_enabled()
    # The rehearsal replaces onclick. Holding the original callback simulates
    # its wait for verification without a server, an agent or a fake receipt.
    page.evaluate("""() => {
      const approve=document.querySelector('#approve')
      const verified=approve.onclick
      approve.onclick=()=>{window.accept=verified}
      window.beats=[]
      const trip=document.querySelector('#trip')
      new MutationObserver(()=>{
        if(trip.dataset.beat) beats.push([trip.dataset.beat,document.querySelector('#cue-time').textContent])
      }).observe(trip,{attributes:true,attributeFilter:['data-beat']})
    }""")
    find('#approve').press('Enter')
    page.wait_for_timeout(250)
    state(page, 'plan', walk)
    expect(find('#trip')).to_be_hidden()
    page.evaluate('accept()')
    state(page, 'approved', walk)
    count = page.evaluate('changes.length')
    expect(find('#title-snow')).to_be_focused()
    # Check before Tab can scroll a clipped button into view.
    for id_ in ('save-plan', 'again', 'inspect-lock', 'moment'):
        expect(find('#'+id_)).to_be_in_viewport(ratio=1)
    page.keyboard.press('Tab')
    expect(find('#save-plan')).to_be_focused()
    expect(find('#trip')).to_have_attribute('data-beat', 'check')
    expect(find('#trip .technician')).to_be_visible()
    expect(find('#trip .companion')).to_be_hidden()
    expect(find('#trip')).to_have_attribute('data-beat', 'done')
    expect(find('.checked')).to_be_visible()
    for beat, direction in [('out', 1), ('back', -1)]:
        expect(find('#trip')).to_have_attribute('data-beat', beat)
        expect(find('#trip .wave')).to_be_hidden()
        walker = find('#trip .traveller')
        box = walker.bounding_box()
        assert box and abs(box['height'] - box['width']) < 1
        if beat == 'back':
            expect(find('.companion')).to_be_visible()
        page.wait_for_function("""([x,dir]) => {
             const actor=document.querySelector('#trip .traveller')
             return actor.offsetWidth && (actor.getBoundingClientRect().left-x)*dir>6
        }""", arg=[box['x'], direction], timeout=2000)
        if beat == 'out':
            expect(find('#trip')).to_have_attribute('data-beat', 'pickup')
            expect(find('.companion')).to_be_visible()
            expect(find('#cue-time')).to_have_text('14:30')
    expect(find('#trip')).to_have_attribute('data-beat', 'home')
    expect(find('#cue-time')).to_have_text(busy[-5:])
    expect(find('.chalet img').last).to_have_css('opacity', '1')
    expect(find('#route .past')).to_have_count(4)
    assert page.evaluate('beats') == [['check', work[:5]], ['done', busy[:5]], ['out', busy[:5]],
                                       ['pickup', '14:30'], ['back', '14:30'], ['home', busy[-5:]]]
    # Replay and skip are visual only. The live integration may replace this
    # copy once; it must survive every frame and all local playback controls.
    page.evaluate("document.querySelector('#narrative').textContent='Integration copy'")
    page.keyboard.press('Shift+Tab')
    expect(find('#moment')).to_be_focused()
    page.keyboard.press('Space')
    expect(find('#trip')).to_have_attribute('data-beat', 'check')
    page.keyboard.press('Enter')
    expect(find('#trip')).to_have_attribute('data-beat', 'home')
    page.keyboard.press('Space')
    page.emulate_media(reduced_motion='reduce')
    expect(find('#trip')).to_have_attribute('data-beat', 'home')
    expect(find('#moment')).to_be_disabled()
    assert page.evaluate('!document.getAnimations().length')
    expect(find('#narrative')).to_have_text('Integration copy')
    assert page.evaluate('changes.length') == count
    state(page, 'approved', walk)
    page.emulate_media(reduced_motion='no-preference')
    find('#moment').click()
    find('#again').click()
    state(page, 'plan', walk)
    expect(find('#trip')).to_be_hidden()
    page.close()
    print('PASS', width, walk, 'min, held approval, timed journey, replay, skip, reduced motion', flush=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                 args=['--disable-webgl', '--mute-audio'])
    try:
        for w, h in ((320, 568), (390, 844), (1280, 720)):
            exercise(browser, w, h, True)
        exercise(browser, 390, 844, False)
        motion(browser)
        source = SCENE
        if '--packaged' in sys.argv:
            source = (Path(__file__).resolve().parents[1] / 'screens' / 'Claw-World-Snow-Day.html').as_uri()
        for w, h, walk in [(320, 568, 10), (1280, 720, 20), (667, 375, 30)]:
            afternoon(browser, w, h, walk, source)
    finally:
        browser.close()
    assert not errors, errors
    print('PASS offline, no browser exceptions')
