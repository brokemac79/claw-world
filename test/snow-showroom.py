"""Run after node scripts/snow-launch.mjs. Chromium only, no server or owner profile."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

screens = Path('screens').resolve()
compact = (screens / 'Claw-HQ.html').read_text()
packaged = (screens / 'Claw-World-Snow-Day.html').as_uri()
kind = 'claw-world:snow-day'
sample = dict(type=kind, walk=20, decision='pending')
errors = []


def page(browser, width, height, motion='reduce'):
    p = browser.new_page(viewport=dict(width=width, height=height), reduced_motion=motion)
    p.set_default_timeout(60000)
    p.on('pageerror', lambda e: errors.append(str(e)[:200]))
    p.on('console', lambda e: errors.append(e.text[:160]) if e.type == 'error' else None)
    # No service: Playwright fulfils the localhost document and blocks all other requests.
    def guard(route):
        if route.request.url == 'http://localhost/':
            route.fulfill(content_type='text/html', body='<body style="margin:0"><iframe sandbox="allow-scripts allow-downloads" style="border:0;width:100%;height:100vh"></iframe>')
        elif route.request.url in (packaged, (screens / 'Claw-HQ.html').as_uri()):
            route.continue_()
        else:
            errors.append(route.request.url[:80])
            route.abort()
    p.route('**/*', guard)
    return p


def send(p, data):
    p.evaluate("m => document.querySelector('iframe').contentWindow.postMessage(m, '*')", data)


def settle(f):
    f.evaluate("() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))")


def check_bounds(f):
    # Keep the current caption, room labels and every control in the actual frame.
    bad = f.evaluate("""() => {
      const items = [...document.querySelectorAll('.frost-top button,.frost-tag,.frost-copy strong,.frost-copy span,.frost-stops button,.frost-packet:not([hidden])')]
      return items.filter(e=>{
        const b=e.getBoundingClientRect()
        return !b.width || b.x < -1 || b.y < -1 || b.right > innerWidth+1 || b.bottom > innerHeight+1
      }).map(e=>e.textContent)
    }""")
    assert not bad, bad


def checks(browser):
    p = page(browser, 320, 515)
    p.goto((screens / 'Claw-HQ.html').as_uri())
    send_self = "(m) => window.postMessage(m, '*')"
    p.evaluate(send_self, sample)
    p.wait_for_selector('#panorama[data-ready=yes]')
    expect(p.locator('.window')).to_have_count(17)
    expect(p.locator('.frost-top')).to_have_count(0)
    p.goto('http://localhost/')
    p.evaluate("html => document.querySelector('iframe').srcdoc=html", compact)
    f = p.locator('iframe').element_handle().content_frame()
    f.wait_for_selector('#panorama[data-ready=yes]')
    assert f.evaluate("origin === 'null' && parent !== window && location.href === 'about:srcdoc'")
    f.evaluate(send_self, sample)  # real message from the wrong WindowProxy
    for invalid in (None, 'snowDay', [], {}, dict(sample, extra='x'), dict(sample, walk='20'),
                    dict(sample, walk=15), dict(sample, walk=True), dict(sample, type='other'),
                    dict(sample, decision='approve'), dict(type=kind, walk=20)):
        send(p, invalid)
    settle(f)
    expect(f.locator('.frost-top')).to_have_count(0)
    expect(f.locator('.window[data-room=engineering]')).to_have_attribute('data-state', 'error')
    for walk, busy, check in [(10, '14:20–14:40', '13:50–14:20'), (20, '14:10–14:50', '13:40–14:10'),
                              (30, '14:00–15:00', '13:30–14:00')]:
        for decision in ['pending', 'approved', 'declined', 'conflict']:
            send(p, dict(sample, walk=walk, decision=decision))
            f.wait_for_selector('[data-snow-outcome=' + decision + ']')
            nav = f.locator('.frost-stops button')
            expect(nav).to_have_count(3 if decision == 'conflict' else 5)
            if decision == 'pending':
                expect(f.locator('.frost-play')).to_have_text('Next →')
                f.locator('.frost-play').press('Space')
                expect(f.locator('.frost-packet')).to_have_text('BUSY ' + busy)
                settle(f)
                check_bounds(f)
                p.keyboard.press('ArrowRight')
                expect(f.locator('[aria-current=step]')).to_contain_text('Engineering')
                expect(f.locator('.frost-tag').last).to_contain_text(check)
                assert f.evaluate("!document.querySelector('.snow-playing')")
            nav.last.press('Enter')
            expect(f.locator('[aria-current=step]')).to_contain_text('Decision')
            text = f.locator('.frost-copy').text_content()
            if decision == 'conflict':
                assert 'No time crossed' in text and not any(c.isdigit() for c in text)
                assert not f.locator('.frost-packet').text_content()
            else:
                assert busy in text and (('14:30–15:00' if decision == 'declined' else check) in text)
            if decision == 'approved':
                assert 'No calendar changed' in text and '.ics' in text
            else:
                assert 'No files made' in text
            settle(f)
            check_bounds(f)
    send(p, sample)
    f.wait_for_selector('[data-snow-outcome=pending]')
    for w, h in [(320, 515), (390, 791), (568, 267), (812, 331), (1280, 661)]:
        p.set_viewport_size(dict(width=w, height=h))
        for key in ('Home', 'ArrowRight', 'ArrowRight', 'End'):
            f.locator('.frost-play').press(key)
            settle(f)
            check_bounds(f)
    p.keyboard.press('Escape')
    expect(f.locator('.window:visible')).to_have_count(17)
    expect(f.locator('.frost-resume')).to_be_focused()
    f.get_by_label('Zoom to Headquarters').click()
    expect(f.locator('.window:visible')).to_have_count(8)
    f.locator('.window[data-room=engineering]').click()
    expect(f.locator('.rail .reading')).to_have_text('Engineering · Error')
    send(p, dict(sample, decision='approved'))
    settle(f)
    expect(f.locator('.frost-stops')).to_be_hidden()
    f.locator('.frost-resume').press('Enter')
    expect(f.locator('[aria-current=step]')).to_contain_text('Decision')
    expect(f.locator('.frost-copy')).to_contain_text('No calendar changed')
    f.locator('.frost-play').press('Enter')
    expect(f.locator('[aria-current=step]')).to_contain_text('Home')
    p.close()
    print('PASS standalone, localhost sandbox, malformed and non-parent messages, 12 cases, 5 sizes, keyboard, restore', flush=True)


def decisions(browser):
    p = page(browser, 390, 844)
    p.goto(packaged)
    def enter(button, outcome, focus):
        p.locator('#'+button).click()
        frame = p.frame_locator('#hq-view iframe')
        expect(frame.locator('#panorama')).to_have_attribute('data-snow-outcome', outcome, timeout=40000)
        expect(p.locator('.case-close')).to_be_focused()
        p.keyboard.press('Escape')
        expect(p.locator('#hq-view iframe')).to_have_count(0)
        expect(p.locator('#'+focus)).to_be_focused()
    enter('explore-hq', 'pending', 'explore-hq')
    for action in ['trigger', 'investigate', 'find-gap', 'inspect-lock']:
        p.locator('#'+action).click()
    p.locator('[data-view=conflict]').click()
    p.locator('[data-guess=ask]').click()
    enter('visit-conflict', 'conflict', 'inspect-lock')
    p.locator('#decline').click()
    enter('explore-hq', 'declined', 'explore-hq')
    p.locator('#revise').click()
    p.locator('#approve').click()
    enter('explore-hq', 'approved', 'explore-hq')
    p.locator('#restart').click()
    p.locator('#explore-hq').click()
    p.locator('#guide-review').press('Enter')
    expect(p.locator('#headline-snow')).to_be_focused()
    expect(p.locator('#approve')).to_be_visible()
    expect(p.locator('#save-plan')).to_be_hidden()
    p.close()
    print('PASS packaged host, 4 outcomes, Escape, focus return, no lingering frames', flush=True)


def playback(browser):
    p = page(browser, 936, 624, 'no-preference')
    p.goto(packaged)
    # The real packaged host must preserve the decision in the guide.
    for action in ['trigger','investigate','find-gap','approve']:
        p.locator('#'+action).click()
    p.locator('#explore-hq').click()
    f = p.locator('#hq-view iframe').element_handle().content_frame()
    f.wait_for_selector('#panorama.snow-guide[data-ready=yes]', timeout=120000)
    assert f.evaluate("""() => {
      const c=document.querySelector('.vista canvas')
      const gl=c.getContext('webgl2')
      return !!gl && !gl.isContextLost() && document.querySelectorAll('.window').length===17
    }""")
    f.evaluate("""() => {
      window.track=[]
      function sample(){
        const stop=document.querySelector('#panorama').dataset.snowStop
        const packet=document.querySelector('.frost-packet').getBoundingClientRect()
        const tag=document.querySelector('.frost-tag').getBoundingClientRect()
        track.push([stop,packet.x,tag.x+tag.width/2])
        if(stop!=='Decision')requestAnimationFrame(sample)
      }
      sample()
    }""")
    f.wait_for_selector('[data-snow-stop=Decision]', timeout=120000)
    settle(f)
    trace = f.evaluate('track')
    assert list(dict.fromkeys(s[0] for s in trace)) == ['Home', 'Handoff', 'Engineering', 'Decision']
    xs = [x for step, x, _ in trace if step == 'Handoff']
    assert max(xs) - min(xs) > 300
    assert max(x for s, _, x in trace if s == 'Home') - min(x for s, _, x in trace if s == 'Engineering') > 75
    expect(f.locator('.frost-copy')).to_contain_text('No calendar changed')
    f.locator('.frost-play').press('Enter')
    f.locator('.frost-play').press('Space')
    expect(f.locator('.frost-play')).to_contain_text('Play')
    p.emulate_media(reduced_motion='reduce')
    expect(f.locator('.frost-play')).to_have_text('Next →')
    f.locator('.frost-play').press('Escape')
    expect(f.locator('.window:visible')).to_have_count(17)
    expect(f.locator('.window[data-room=engineering]')).to_have_attribute('data-state', 'error')
    p.close()
    print('PASS packaged file, WebGL2 camera sequence, busy ticket travelled', round(max(xs)-min(xs)), 'px, replay, pause, reduced motion, 17 rooms', flush=True)


with sync_playwright() as pw:
    for test, flag in [(decisions, '--disable-webgl'), (checks, '--disable-webgl'), (playback, '--enable-unsafe-swiftshader')]:
        b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None, args=[flag, '--mute-audio'])
        test(b)
        b.close()
        assert not errors, errors
