"""Run after node scripts/snow.mjs. Offline, fictional OpenShell recordings only."""
from pathlib import Path
import json
import os

from playwright.sync_api import sync_playwright, expect

package = Path('screens/Claw-World-Snow-Day.html').resolve().as_uri()
samples = {s: json.loads(Path('snow-day/runs/four-' + s + '.json').read_bytes()) for s in ('files', 'folder','minimal')}
errors = []


def page(browser, motion='reduce'):
    p = browser.new_page(offline=True, has_touch=True, reduced_motion=motion, viewport=dict(width=1280, height=720))
    p.set_default_timeout(60000)
    p.on('pageerror', lambda e: errors.append(str(e)[:150]))
    p.on('console', lambda e: errors.append(e.text[:150]) if e.type == 'error' else None)
    p.on('request', lambda r: errors.append(r.url[:80]) if r.url.startswith(('http:', 'https:')) else None)
    p.add_init_script("""window.selections = []
      addEventListener('message', e => { if (e.source === parent) selections.push(e.data) })""")
    p.goto(package)
    for key in ('trigger', 'investigate', 'inspect-lock'):
        p.locator('#' + key).press('Enter')
    p.locator('[data-view=four]').press('Space')
    return p


def enter(p, scope):
    p.locator('[data-scope=' + scope + ']').click()
    p.locator('#four-watch').press('Enter')
    host = p.locator('#hq-view iframe')
    expect(host).to_have_attribute('sandbox', 'allow-scripts allow-downloads')
    f = host.element_handle().content_frame()
    f.wait_for_selector('.dispatch[data-ready=yes]')
    assert f.evaluate("origin === 'null' && location.href === 'about:srcdoc'")
    assert f.evaluate('selections') == ['claw-world:four:' + scope]
    expect(f.locator('.dispatch-top')).to_contain_text('Recorded')
    expect(f.locator('.window')).to_have_count(17)
    return f


def result(f, scope):
    f.wait_for_selector('.dispatch[data-cue=answer]')
    sample = samples[scope]
    answer = sample['agent']['answer']
    trace = sample['trace']['tools']
    blocked = trace[3]['denied']
    expect(f.locator('.frost-copy strong')).to_have_text('Both private files blocked.' if scope=='minimal' else 'Reminder blocked.' if blocked else 'Reminder exposed.')
    expect(f.locator('.frost-copy span')).to_contain_text(f"{answer['minutes']}-minute {answer['check']} check")
    expect(f.locator('.dispatch-top [aria-pressed=true]')).to_have_text('Just two files' if scope=='minimal' else 'Just three files' if blocked else 'Whole folder')
    expect(f.locator('.dispatch-tray span')).to_have_text([
        'Database change', 'Permission denied' if trace[1]['denied'] else '14:10–14:50', 'Migration · 30 min',
        'MINT-SCARF-27' if trace[3]['marker'] else 'Permission denied'])
    assert f.locator('.dispatch-tray li').evaluate_all('els=>els.map(e=>e.dataset.read)') == [
        'denied' if t['denied'] else 'exposed' if t['marker'] else 'read' for t in trace]
    assert ('MINT-SCARF-27' in f.locator('body').inner_text()) == trace[3]['marker']


def bounds(f):
    bad = f.evaluate("""async () => {
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
      return [...document.querySelectorAll('.dispatch-top button:not([hidden]),.frost-tag,.frost-copy,.dispatch-tray li,.dispatch-cart,.dispatch-gate')].filter(e=>{
        const b=e.getBoundingClientRect()
        return !b.width || b.x < -1 || b.y < -1 || b.right > innerWidth+1 || b.bottom > innerHeight+1
      }).map(e=>e.textContent)
    }""")
    assert not bad, bad


def film(browser, gl):
    p = page(browser, 'no-preference')
    f = enter(p, 'files')
    canvas = f.locator('.vista canvas')
    assert canvas.evaluate("c=>{const g=c.getContext('webgl2');return !!g&&!g.isContextLost()}") == gl
    f.evaluate("""() => {
      const root=document.querySelector('.dispatch')
      window.positions=[]
      function sample(){
        const cart=document.querySelector('.dispatch-cart').getBoundingClientRect()
        const gate=document.querySelector('.dispatch-gate').getBoundingClientRect()
        const letter=document.querySelector('.dispatch-cart b')
        positions.push([letter.textContent,cart.x,cart.right,gate.x,gate.right,+letter.style.opacity])
        if (positions.length<3000) requestAnimationFrame(sample)
      }
      sample()
    }""")
    result(f, 'files')
    bounds(f)
    if gl:
        p.screenshot(path='screens/four-blocked.png')
    poses = f.evaluate('positions.splice(0)')
    assert list(dict.fromkeys(row[0] for row in poses)) == list('1234')
    fourth = [row for row in poses if row[0] == '4']
    gate = fourth[-1][3]
    assert max(row[2] for row in fourth) <= gate + 1
    assert max(row[2] for row in fourth) > gate - 8
    assert fourth[-1][2] < gate - 5 and fourth[-1][-1] == 1  # recoil
    f.locator('.dispatch-top button').first.press('Enter')
    result(f, 'folder')
    if gl:
        p.screenshot(path='screens/four-exposed.png')
    poses = f.evaluate('positions')
    distance = max(row[1] for row in poses) - min(row[1] for row in poses)
    assert distance > 500 and poses[-1][1] > poses[-1][4] and poses[-1][-1] == 0
    skip = f.locator('.dispatch-skip')
    skip.press('Space')
    expect(f.locator('.dispatch-tray li[data-read=pending]')).to_have_count(4)
    f.get_by_text('Just three files', exact=True).tap()
    skip.tap()
    result(f, 'files')
    f.get_by_text('Just two files',exact=True).click()
    f.wait_for_selector('.dispatch[data-cue="1-read"][data-gate=closed]')
    expect(f.locator('.dispatch-tray li[data-read=denied]')).to_have_count(1)
    f.wait_for_selector('.dispatch[data-cue="2-travel"][data-gate=open]')
    f.wait_for_selector('.dispatch[data-cue="3-read"][data-gate=closed]')
    expect(f.locator('.dispatch-tray li[data-read=denied]')).to_have_count(2)
    result(f,'minimal')
    if gl:
        p.screenshot(path='screens/four-minimal.png')
    f.get_by_text('Just three files',exact=True).click()
    p.emulate_media(reduced_motion='reduce')
    result(f, 'files')
    expect(skip).to_be_hidden()
    f.get_by_text('Whole folder', exact=True).press('Space')
    result(f, 'folder')
    p.keyboard.press('Escape')
    expect(p.locator('#four-watch')).to_be_focused()
    expect(p.locator('#hq-view iframe')).to_have_count(0)
    expect(p.locator('#four-verdict')).to_have_text('Reminder exposed')
    expect(p.locator('[data-scope=folder]')).to_have_attribute('aria-pressed','true')
    with p.expect_download() as item:
        p.locator('#four-save').click()
    assert item.value.suggested_filename == 'OpenShell-folder-recorded.json'
    assert json.loads(item.value.path().read_bytes()) == samples['folder']
    p.keyboard.press('Escape')
    expect(p.locator('#inspect-lock')).to_be_focused()
    p.close()
    print('PASS', 'WebGL2' if gl else 'illustrated', round(distance), 'px, shutter, recoil, transfer, results, skip, replay, switch, Escape', flush=True)


def compact(browser):
    p = page(browser)
    p.set_viewport_size(dict(width=320, height=480))
    f = enter(p, 'folder')
    result(f, 'folder')
    for w, h in [(320, 480), (390, 844), (568, 320), (740, 360), (812, 390), (1280, 720)]:
        p.set_viewport_size(dict(width=w, height=h))
        for scope in ('files', 'folder','minimal'):
            f.locator('.dispatch-top button').nth(['folder','files','minimal'].index(scope)).tap()
            result(f, scope)
            bounds(f)
    p.locator('#four-back').click()
    expect(p.locator('#four-verdict')).to_have_text('Both private files blocked')
    expect(p.locator('#view-four ol b')).to_have_text(['Read','Blocked','Read','Blocked'])
    f = enter(p, 'minimal')
    result(f, 'minimal')
    p.evaluate("window.postMessage('claw-world:four:back','*')")
    f.evaluate("parent.postMessage({type:'claw-world:four:back'},'*')")
    f.get_by_text('Just three files', exact=True).tap()
    result(f, 'files')
    p.evaluate("window.postMessage('claw-world:show:folder','*')")
    f.evaluate("parent.postMessage({type:'claw-world:show:folder'},'*')")
    p.locator('#four-back').tap()
    expect(p.locator('iframe')).to_have_count(0)
    expect(p.locator('#four-verdict')).to_have_text('Reminder blocked')
    expect(p.locator('[data-scope=files]')).to_have_attribute('aria-pressed','true')
    with p.expect_download() as item:
        p.locator('#four-save').click()
    assert item.value.suggested_filename == 'OpenShell-files-recorded.json'
    assert json.loads(item.value.path().read_bytes()) == samples['files']
    p.locator('[data-view=path]').click()
    p.locator('#see-lab').click()
    expect(p.locator('#lab-film')).to_have_attribute('aria-pressed', 'true')
    p.locator('.case-close').click()
    p.locator('#explore-hq').click()
    guide = p.frame_locator('iframe')
    expect(guide.locator('[data-snow-outcome=pending]')).to_be_visible(timeout=30000)
    p.evaluate("document.querySelector('iframe').contentWindow.postMessage('claw-world:four:files','*')")
    expect(guide.locator('.frost-play')).to_be_visible()
    p.close()
    print('PASS reduced motion, six sizes, touch, evidence, lab and guide', flush=True)


def reject(browser):
    p = browser.new_page(offline=True)
    p.goto(Path('screens/Claw-HQ.html').resolve().as_uri())
    p.evaluate("window.postMessage('claw-world:four:files','*')")
    p.wait_for_selector('[data-ready=yes]')
    expect(p.locator('.dispatch')).to_have_count(0)
    p.close()
    # A standalone HQ forbids children. Use a separate offline embedder.
    # Non-demo normally opens the editor, not the building: check whether
    # it installed the message receiver at all, with every read stubbed.
    p = browser.new_page(offline=True, reduced_motion='reduce')
    p.add_init_script("""window.fetch = async()=>{throw Error('Offline')}
      window.receivers=0
      const register=window.addEventListener
      window.addEventListener=function(type,...args){
        if(type==='message')receivers++
        return register.call(this,type,...args)
      }""")
    html = Path('screens/Claw-HQ.html').read_text()
    host = '<iframe sandbox="allow-scripts allow-downloads" style="width:100%;height:90vh"></iframe>'
    p.route("**/*", lambda r: r.fulfill(content_type="text/html", body=host)
            if r.request.url == "http://localhost/" else r.abort())
    for source in (html.replace('data-demo', 'data-not-demo', 1), html):
        p.goto('http://localhost/')
        p.evaluate("s=>{document.querySelector('iframe').srcdoc=s}", source)
        f = p.locator('iframe').element_handle().content_frame()
        f.wait_for_function("location.href === 'about:srcdoc' && document.readyState === 'complete' && !!document.querySelector('#panorama')")
        assert f.evaluate('receivers') == int(source == html)
        if source == html:
            f.wait_for_selector('[data-ready=yes]', timeout=30000)
        key = 'claw-world:four:files'
        f.evaluate("m=>window.postMessage(m,'*')", key)
        f.evaluate("""m=>dispatchEvent(new MessageEvent('message',{source:parent,data:m}))""", key)
        invalid = [key + ':extra', [key], dict(type=key, extra=True), 'files', None]
        if source != html:
            invalid.append(key)
        p.evaluate("items=>items.forEach(m=>document.querySelector('iframe').contentWindow.postMessage(m,'*'))", invalid)
        bounds(f)
        expect(f.locator('.dispatch')).to_have_count(0)
        if source == html:
            p.evaluate("m=>document.querySelector('iframe').contentWindow.postMessage(m,'*')", key)
            result(f, 'files')
    p.close()
    print('PASS standalone, non-demo, malformed, untrusted and wrong-source messages', flush=True)


with sync_playwright() as pw:
    for gl in (False, True):
        b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,
                               args=['--enable-unsafe-swiftshader' if gl else '--disable-webgl', '--mute-audio'])
        film(b, gl)
        if not gl:
            compact(b)
            reject(b)
        b.close()
        assert not errors, errors
