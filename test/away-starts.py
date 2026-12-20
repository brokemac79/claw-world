"""Two isolated private HQs. Only synthetic state and the app's normal poll."""
from contextlib import ExitStack
from datetime import datetime, timezone
from pathlib import Path
import os, shutil, socket, subprocess
from isolated import node_env
from playwright.sync_api import sync_playwright, expect

out = Path('screens')
out.mkdir(exist_ok=True)
base = int(datetime(2026, 12, 21, 12, tzinfo=timezone.utc).timestamp()*1000)
minute = 60000
jobs = [dict(id='private-'+str(i), name=name, next=base+i*minute)
        for i,name in enumerate(['Digest','Digest','Archive','Brief','Forecast','Boundary'], 1)]
def finish(i, result, offset=15000):
    return dict(id='secret-'+str(i)+'-'+str(offset), job='private-'+str(i), name='Same',
                at=base+i*minute, end=base+i*minute+offset, result=result, delivery='not-delivered')

class HQ:
    def __init__(self, alias, width):
        with socket.socket() as sock:
            sock.bind(('127.0.0.1',0))
            port = str(sock.getsockname()[1])
        origin = 'http://127.0.0.1:'+port
        proc = subprocess.Popen([node,'test/fixture-hq.mjs'],env=node_env(PORT=port,HQ_INSTANCE=alias),
                                stdout=subprocess.PIPE)
        stack.callback(proc.wait, timeout=5)
        stack.callback(proc.terminate)
        assert proc.stdout.readline()
        key = subprocess.check_output([node,'--input-type=module','-e',
            "import {instance} from './hq/instance.mjs';process.stdout.write(instance().key)"],
            env=node_env(HQ_INSTANCE=alias)).decode()
        self.state = dict(instanceKey=key, jobs=jobs, runs=[], ok=True, serverTime=base, time=base)
        self.reads = 0
        self.strict = False
        p = self.page = browser.new_page(viewport=dict(width=width,height=720),has_touch=True,
                                         timezone_id='UTC',reduced_motion='reduce')
        p.clock.install(time='2026-12-21T12:00:00Z')
        p.set_default_timeout(7000)
        p.on('pageerror', lambda e: errors.append(str(e)))
        def route(r):
            req = r.request
            if req.method == 'GET' and req.url == origin+'/state':
                self.reads += 1
                return r.fulfill(json=self.state)
            if not self.strict and req.method == 'GET' and req.url.startswith(origin+'/') and '?' not in req.url:
                return r.continue_()
            errors.append('unexpected request')
            r.abort()
        p.route('**/*',route)
        p.add_init_script("""window.writes=0
          for(const k of ['setItem','removeItem','clear']){
            const fn=Storage.prototype[k]
            Storage.prototype[k]=function(...args){writes++;return fn.apply(this,args)}
          }
          for(const k of ['indexedDB','caches'])
            Object.defineProperty(window,k,{get(){writes++;throw Error('no storage')}})
        """)
        p.goto(origin+'/atelier#away')
        self.panel = p.locator('.away-panel')
        self.trip = self.panel.locator('.away-trip')
        self.remember = p.get_by_role('button',name='Remember starts')
        self.forget = p.get_by_role('button',name='Forget starts')
        expect(self.panel).to_contain_text('6 jobs due')
        # Chrome can defer the initial Scheduler thumbnail until after
        # the job text appears. Finish that load before counting requests.
        thumb = self.panel.locator('img[src$="/atelier/thumbs/scheduler.webp"]').first
        thumb.evaluate('image => image.decode()')
        self.strict = True
        self.before = self.storage()
        p.get_by_label('Back by',exact=True).fill('2026-12-21T12:06')
        expect(self.panel).to_contain_text('5 jobs due')

    def storage(self):
        return self.page.evaluate('JSON.stringify([localStorage,sessionStorage,writes,location.href,document.cookie])')

    def poll(self, minutes, **updates):
        self.state.update(time=base+minutes*minute,serverTime=base+minutes*minute)
        self.state.update(updates)
        n = self.reads
        with self.page.expect_response(lambda r:r.url.endswith('/state')):
            self.page.clock.fast_forward(6100)
        self.page.wait_for_timeout(90)
        assert self.reads == n+1

    def check(self):
        assert self.storage() == self.before
        html = self.panel.inner_html()
        assert all(x not in html for x in ['private-', 'secret-', self.state['instanceKey']])
        assert self.panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1')

node = shutil.which('node')
errors = []
with ExitStack() as stack, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,args=['--disable-webgl'])
    home = HQ('alpha',1280)
    home.remember.press('Enter')
    expect(home.forget).to_be_focused()
    expect(home.trip.get_by_text('Still due',exact=True)).to_have_count(5)
    other = HQ('beta',320)
    expect(other.trip).to_be_empty()
    other.remember.tap()
    other.poll(4, runs=[finish(1,'ok')])
    expect(other.trip).to_contain_text('Success observed')
    home.poll(4, runs=[finish(1,'error'),finish(2,'ok'),finish(3,'skipped')],
              jobs=[{**j,'name':'Renamed'} for j in reversed(jobs)])
    rows = home.trip.locator('div')
    expect(rows.nth(0)).to_contain_text('Failure observed')
    expect(rows.nth(0)).to_contain_text('Digest · 1 of 2')
    expect(rows.nth(1)).to_contain_text('Success observed')
    expect(rows.nth(1)).to_contain_text('Digest · 2 of 2')
    expect(rows.nth(2)).to_contain_text('Inconclusive')
    expect(rows.nth(4)).to_contain_text('Still due')
    expect(home.trip).not_to_contain_text('Boundary')
    home.check()
    other.check()
    home.page.locator('#drawer').screenshot(path=out/'starts.png')
    other.page.locator('#drawer').screenshot(path=out/'starts-phone.png')
    home.poll(7, runs=[finish(1,'error'),finish(1,'ok',minute),finish(5,'ok',minute)],runsPartial=True)
    expect(home.trip).to_contain_text('Partial coverage')
    expect(rows.first).to_contain_text('Failure and success observed')
    expect(rows.first).to_contain_text('ambiguous')
    expect(rows.nth(1)).to_contain_text('Inconclusive')
    expect(rows.nth(4)).to_contain_text('Inconclusive')
    home.poll(9,time=base+7*minute)
    expect(home.trip).to_contain_text('No fresh')
    expect(home.trip).not_to_contain_text('success')
    home.poll(10,runs=[],runsPartial=False)
    expect(home.trip.get_by_text('Inconclusive')).to_have_count(5)
    home.forget.press('Enter')
    expect(home.trip).to_be_empty()
    other.poll(5, instanceKey=home.state['instanceKey'])
    expect(other.trip).to_be_empty()
    expect(other.panel).to_contain_text('cleared')
    other.poll(6, instanceKey=other.page.locator('html').get_attribute('data-hq'))
    expect(other.trip).to_be_empty()
    # Same local trip fields, different civil day. No retained comparison.
    home.page.get_by_label('Back by',exact=True).fill('2026-12-21T12:15')
    home.poll(11, jobs=[dict(id='private-1', name='Today', next=base+13*minute)])
    home.remember.click()
    expect(home.trip).to_contain_text('Today')
    home.poll(720)
    expect(home.trip).to_be_empty()
    expect(home.panel).to_contain_text('cleared')
    home.check()
    other.check()
    assert not errors,errors
    browser.close()
    print('PASS · remembered schedules, two HQs, time boundaries, stale and partial evidence, profile switch, privacy')
