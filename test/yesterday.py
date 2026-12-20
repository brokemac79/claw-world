"""Only a synthetic private instance and fictional browser readings. Never query a real CLI."""
import os, socket, shutil, json, subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from isolated import node_env

def exercise(browser, width, height, webgl):
    page = browser.new_page(viewport=dict(width=width, height=height), timezone_id='UTC',
        reduced_motion='reduce', has_touch=width < 500, service_workers='block')
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    def route(r):
        req = r.request
        if req.method != 'GET' or not req.url.startswith(origin + '/') or '/ledger/' in req.url:
            errors.append('unexpected read')
            return r.abort()
        if req.url != origin + '/state':
            return r.continue_()
        data = r.fetch().json()
        now = data['serverTime']
        start = (now // 86400000 - 1) * 86400000
        a, b, c, d = [j['id'] for j in data['jobs']]
        data['jobs'][1]['name'] = data['jobs'][2]['name'] = 'Workshop bell'
        data['jobs'][3]['name'] = 'Parcel notice'
        def finish(n, job, h, status='ok', receipt='delivered'):
            return dict(id='stage'+str(n), job=job, name='Fictional reading', result=status,
                        end=start+h*3600000, delivery=receipt)
        data.update(time=now, jobsPartial=False, runsPartial=True, runs=[
            finish(8,c,23,'error','unknown'), finish(7,b,22), finish(6,'former',20,'skipped','not-requested'),
            finish(5,c,18), finish(4,a,16,'error','not-delivered'), finish(3,b,14),
            finish(2,c,5), finish(1,d,1)])
        return r.fulfill(json=data)
    page.route('**/*',route)
    page.goto(report['building'])
    q = page.locator
    q('#panorama[data-ready=yes]').wait_for(timeout=60000)
    if webgl:
        assert q('.vista canvas').first.evaluate("c=>!!c.getContext('webgl2')")
    def shot(name):
        if os.getenv('DAY_SHOTS'):
            page.evaluate('() => new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))')
            page.screenshot(path=Path(os.environ['DAY_SHOTS']) / f'{name}-{width}.png')
    def fits():
        assert q('#drawer').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    def click(el):
        if width < 500:
            el.tap()
        else:
            el.press('Enter')
    yesterday = q('.rail .yesterday-key')
    expect(yesterday).to_contain_text('2 failed · Partial')
    assert yesterday.evaluate('e=>e.getBoundingClientRect().bottom<=innerHeight+1')
    shot('building')
    click(yesterday)
    expect(q('.day-head')).to_contain_text('2 of 8 recorded runs failed')
    expect(q('.day-head')).to_contain_text('1 not delivered · 1 delivery unknown · 1 without a visible room')
    expect(q('.day-coverage')).to_contain_text('Partial history')
    expect(q('.day-lines li')).to_have_count(8)
    assert [s[:5] for s in q('.day-lines time').all_text_contents()] == [
        '01:00','05:00','14:00','16:00','18:00','20:00','22:00','23:00']
    fits()
    shot('summary')
    click(q('.day-jump'))
    evidence = q('.day-evidence')
    expect(evidence).to_contain_text('Workshop bell · 2 of 2')
    expect(evidence).to_contain_text('23:00')
    expect(evidence).to_contain_text('Recovery unknown')
    expect(evidence).to_contain_text('Delivery unknown')
    expect(q('.rail .reading')).to_contain_text('Automation')
    expect(q('.day-book')).to_have_count(0)
    fits()
    page.wait_for_function('''() => {
      const v=document.querySelector('.vista[data-view=room]')
      const c=v?.querySelector('canvas')
      if (!c || !c.width || !c.height) return false
      if (!v.classList.contains('illustrated')) return document.querySelector('#panorama').dataset.ready==='yes'
      const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
      for (let i=0; i<pixels.length; i+=1600) if (pixels[i]>135 && pixels[i+3]) return true
      return false
    }''',timeout=12000)
    shot('selected')
    click(q('#panel .compare-runs'))
    expect(q('#night .finish-choices button')).to_have_count(2)
    expect(q('#night .finish-choices button').first).to_contain_text('18:00')
    expect(q('#night .finish-choices button').last).to_contain_text('23:00')
    page.keyboard.press('Escape')
    expect(q('#night')).to_be_hidden()
    click(q('.day-return'))
    expect(q('.day-jump')).to_be_focused()
    click(q('.day-jump'))
    click(page.get_by_role('button',name='Review this schedule'))
    expect(q('.day-lines li')).to_have_count(3)
    expect(q('.day-book select')).to_be_focused()
    q('.day-book select').select_option(index=0)
    click(q('.day-filters button').filter(has_text='Automation'))
    expect(q('.day-lines li')).to_have_count(6)
    q('.day-book select').select_option(label='Workshop bell · 1 of 2')
    expect(q('.day-lines li')).to_have_count(2)
    click(q('.day-filters button').filter(has_text='Failed'))
    expect(q('.day-count')).to_contain_text('No matching')
    q('.day-book select').select_option(index=0)
    expect(q('.day-lines li')).to_have_count(2)
    click(q('.day-lines button').first)
    expect(evidence).to_contain_text('16:00')
    expect(evidence).to_contain_text('Not delivered')
    expect(q('.rail .reading')).to_contain_text('Engineering')
    expect(q('#panel .compare-runs')).to_have_count(0)
    click(q('.day-return'))
    expect(q('.day-lines li')).to_have_count(2)
    click(q('.day-filters button').filter(has_text='Unlinked'))
    expect(q('.day-lines li')).to_have_count(1)
    click(q('.day-lines button'))
    expect(q('#panel')).to_contain_text('no longer listed')
    assert not errors, errors
    assert page.url == report['building']
    page.close()
    print('PASS',width,height,'WebGL' if webgl else 'illustrated')

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port = str(sock.getsockname()[1])
    origin = 'http://127.0.0.1:'+port
    entry = Path(tmp,'fixture.mjs')
    entry.write_text('process.exit(1)')
    env = node_env(PATH=tmp, HOME=tmp, PORT=port, HQ_OPENCLAW_ENTRY=str(entry), TRACE=str(Path(tmp,'trace')))
    proc = subprocess.Popen([shutil.which('node'),'--import',Path('test/personal-fixture.mjs').resolve().as_uri(),
        'scripts/setup.mjs','--personal'],env=env,stdout=subprocess.PIPE,text=True)
    try:
        assert proc.stdout.readline().startswith('Local HQ:')
        report=json.loads(proc.stdout.readline().removeprefix('HQ ready '))
        for webgl in [False,True]:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/snap/bin/chromium'),
                args=['--enable-unsafe-swiftshader' if webgl else '--disable-webgl'])
            try:
                for size in ([(1280,720)] if webgl else [(1280,720),(320,640),(390,844)]):
                    exercise(browser,*size,webgl)
            finally:
                browser.close()
    finally:
        proc.terminate()
        proc.wait(timeout=10)
