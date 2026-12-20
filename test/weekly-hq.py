"""Bring a weekly Home export into a private, isolated HQ. Synthetic calendars only."""
from contextlib import ExitStack
from datetime import datetime, timezone
from pathlib import Path
import os, re, shutil, socket, subprocess
from playwright.sync_api import sync_playwright, expect
from isolated import node_env

out = Path('screens/owner-week')
out.mkdir(parents=True,exist_ok=True)
marker = 'PRIVATE-WEEKLY-MEETING'
errors = []
node = shutil.which('node')


def fixture(stack, personal=True):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port = str(sock.getsockname()[1])
    proc = subprocess.Popen([node,'test/fixture-hq.mjs',*(['--personal','--no-github'] if personal else [])],
                            env=node_env(PORT=port,HQ_INSTANCE='weekly'), stdout=subprocess.PIPE)
    stack.callback(proc.wait,timeout=6)
    stack.callback(proc.terminate)
    origin = 'http://127.0.0.1:'+port
    assert origin in proc.stdout.readline().decode()
    return origin


def trip(width):
    context = browser.new_context(viewport=dict(width=width,height=844 if width<500 else 800),
                                  timezone_id='Europe/London', reduced_motion='reduce',
                                  has_touch=width<500, accept_downloads=True)
    hq = context.new_page()
    hq.clock.set_fixed_time('2027-01-11T08:00:00Z')
    stamp = int(datetime(2027,1,11,8,tzinfo=timezone.utc).timestamp()*1000)
    key = subprocess.check_output([node,'--input-type=module','-e',
        "import {instance} from './hq/instance.mjs';process.stdout.write(instance().key)"],
        env=node_env(HQ_INSTANCE='weekly')).decode()
    jobs = [dict(name='Build report',id='sample-a',next=stamp+445*60000),
            dict(name='Later digest',id='sample-b',next=stamp+600*60000)]
    def inspect(route):
        req = route.request
        if req.method=='GET' and req.url==origin+'/state' and req.frame.page is hq:
            return route.fulfill(json=dict(personal={},instanceKey=key,jobs=jobs,runs=[],ok=True,time=stamp,serverTime=stamp))
        if req.url.startswith(origin+'/') and req.method=='GET' and '?' not in req.url and marker not in req.url:
            if (req.is_navigation_request() and req.url==origin+'/week') or req.frame.page is hq:
                return route.continue_()
        errors.append('unexpected request')
        route.abort()
    context.route('**/*', inspect)
    context.on('page', lambda tab: tab.on('pageerror',lambda e:errors.append(str(e)[:120])))
    context.add_init_script("""if(location.pathname==='/week'){
      window.storageReads=0
      for(const k of ['localStorage','sessionStorage','indexedDB','caches'])
        Object.defineProperty(window,k,{get(){storageReads++;throw Error('no storage')}})
    }""")
    hq.on('pageerror',lambda e:errors.append(str(e)[:120]))
    hq.goto(origin+'/atelier#away')
    panel = hq.locator('.away-panel')
    link = panel.get_by_role('link',name='Plan my week in a new tab')
    expect(link).to_have_attribute('rel','noopener noreferrer')
    with context.expect_page() as opened:
        link.click()
    tab = opened.value
    expect(tab).to_have_url(origin+'/week')
    assert tab.evaluate('!window.opener && !document.referrer')
    tab.locator('#week-start').fill('2027-01-11')
    lines = ['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','UID:'+marker,'SUMMARY:'+marker,
             'DTSTART:20270111T100000Z','DTEND:20270111T110000Z','END:VEVENT','END:VCALENDAR','']
    tab.locator('#week-ics').set_input_files(dict(name=marker+'.ics',mimeType='text/calendar',
                                                buffer='\r\n'.join(lines).encode()))
    expect(tab.locator('#week-feedback')).to_contain_text('1 busy block')
    assert marker not in tab.locator('body').inner_text()
    assert tab.evaluate('!storageReads && document.documentElement.scrollWidth<=innerWidth+1')
    def get(side):
        with tab.expect_download() as dl:
            tab.locator('#week-downloads a[download*="-'+side+'-"]').click()
        content = dl.value.path().read_bytes()
        assert marker.encode() not in content and marker not in dl.value.suggested_filename
        return content
    work, home = get('work'), get('home')
    assert b'snow-home-' in home and b'snow-work-' not in home
    assert b'snow-work-' in work and b'snow-home-' not in work
    assert tab.evaluate('!storageReads')
    tab.close()
    def load(data):
        with hq.expect_file_chooser() as chooser:
            panel.get_by_text('Use home.ics',exact=True).click()
        chooser.value.set_files(dict(name='local.ics',buffer=data,mimeType='text/calendar'))
    load(work)
    expect(panel).to_contain_text('Work or mixed')
    load(home)
    expect(panel.get_by_role('combobox')).to_be_visible()
    slots = re.findall(rb'DTSTART:(\d{8})T(\d{4})00',home)
    assert len(slots)>1
    expect(panel.get_by_role('combobox').locator('option')).to_have_count(len(slots))
    expect(panel).to_contain_text('1 job due')
    expect(panel).to_contain_text('Build report')
    expect(panel).not_to_contain_text('Later digest')
    assert marker not in panel.inner_text()
    assert panel.evaluate('p=>p.scrollWidth<=p.clientWidth+1')
    hq.locator('#drawer').screenshot(path=out/f'loaded-{width}.png')
    hq.keyboard.press('Escape')
    hq.keyboard.press('/')
    hq.keyboard.type('Plan my week')
    with context.expect_page() as reopened:
        hq.get_by_role('option',name='Plan my week Open the private calendar planner').click(timeout=5000)
    p = reopened.value
    expect(p).to_have_url(origin+'/week')
    expect(p.locator('#week-start')).to_be_visible()
    expect(p.locator('#week-feedback')).not_to_contain_text('1 busy block')
    assert p.evaluate('!window.opener && !document.referrer && !storageReads')
    p.screenshot(path=out/f'blank-{width}.png')
    assert not errors,errors
    context.close()
    print(width,'PASS isolated calendar, local worker, Work rejected, Home trips matched, clean reopening',flush=True)


with ExitStack() as stack,sync_playwright() as pw:
    origin = fixture(stack)
    plain = fixture(stack,False)
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,args=['--disable-webgl'])
    http = pw.request.new_context()
    assert http.get(plain+'/week').status==403
    assert http.get(origin+'/week?other=1').status==403
    assert http.post(origin+'/week').status==403
    assert http.get(origin+'/week',headers={'Sec-Fetch-Site':'cross-site'}).status==403
    response = http.get(origin+'/week')
    assert response.ok and response.headers['cache-control']=='no-store'
    assert "frame-ancestors 'none'" in response.headers['content-security-policy']
    assert "connect-src 'none'" in response.text()
    http.dispose()
    for w in [1280,320,390]:
        trip(w)
    browser.close()
