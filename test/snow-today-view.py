"""Offline Chromium test. No server, owner files or running agents needed."""
import base64
import os
import re
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

root = Path(__file__).resolve().parents[1] / 'snow-day'
html = (root / 'today.html').read_text(encoding='utf-8')
marker = '<!--DAY_API-->'
assert html.count(marker) == html.count('<script>') == 1
assert marker + '\n<script>' in html
assert not re.search(r'\son\w+\s*=', html, re.I)
assert not re.search(r'\b(fetch|localStorage|sessionStorage|indexedDB|XMLHttpRequest|postMessage)\b', html)


def asset(match):
    path = root / match[1]
    mime = 'font/woff2' if path.suffix == '.woff2' else 'image/webp'
    return '"data:' + mime + ';base64,' + base64.b64encode(path.read_bytes()).decode() + '"'


# Like the packager, embed local assets before injecting the API.
html = re.sub(r'"(art/[\w.-]+)"', asset, html)
assert 'art/' not in html
mock = """<script>
const day = {date:'2031-01-07',pickup:'14:38',walk:23,earliest:'09:15',deadline:'15:00',
             summary:'1 × database'}
const review = {status:'review', home:{start:'14:15',end:'15:01'},work:{start:'13:45',end:'14:15'},
                check:'migration',minutes:30,summary:day.summary, moved:true,
                items:['Review the migration steps', 'Confirm the rollback path']}
const calls = [], flags = {}
let resume, late
async function gate(key, phase) {
  if (phase) { late = phase; phase('Local phase: ' + key) }
  if (flags.hold === key) await new Promise(resolve => {resume = resolve})
  if (flags.error === key) throw Error('Unavailable: ' + key)
  if (flags.block === key) return {status:'blocked',reason:'No safe slot'}
}
const files = ['Home calendar','Work calendar','Work checklist','Private receipt'].map((label,i) => ({
  label, href:URL.createObjectURL(new Blob(['Synthetic ' + i],{type:i<2?'text/calendar':'text/plain'})),
  download:['home.ics','work.ics','release-review.md','private-day.json'][i]
}))
window.dayDesk = {
  async open(){calls.push('open'); await gate('open'); return day},
  async importBusy(file,date){
    if (!(file instanceof File)) throw Error('Expected a File')
    calls.push([file.name,date]); await gate('read'); return flags.ranges || [[630,690]]
  },
  async plan(input,phase){
    calls.push(input); return await gate('plan',phase) || review
  },
  async decide(yes,phase){
    calls.push(yes); return await gate('decide',phase) || (yes ? {status:'approved',files,proof:flags.proof} : {status:'declined'})
  }
}
</script>"""
url = 'http://127.0.0.1/'
errors = []
shots = Path(sys.argv[sys.argv.index('--screens') + 1]) if '--screens' in sys.argv else None


def page(browser, api=mock, motion='reduce'):
    p = browser.new_page(viewport=dict(width=1280, height=720), reduced_motion=motion,
                         locale='en-US', timezone_id='Pacific/Honolulu', service_workers='block')
    p.set_default_timeout(5000)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('console', lambda e: errors.append(e.text) if e.type == 'error' else None)
    document = html.replace(marker, api)

    def guard(route):
        req = route.request
        if req.url == url and req.resource_type == 'document' and req.method == 'GET':
            route.fulfill(content_type='text/html; charset=utf-8', body=document,
                          headers={'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; "
                                   "style-src 'unsafe-inline'; font-src data:; img-src data:; form-action 'none'"})
        else:
            errors.append(req.url[:100])
            route.abort()

    p.route('**/*', guard)
    p.goto(url)
    return p


def render(p, name):
    p.evaluate('document.fonts.ready')
    p.evaluate('Promise.all([...document.images].map(i => i.decode()))')
    assert p.evaluate("document.fonts.check('700 16px Snow')")
    for width, height in [(320, 480), (390, 844), (740, 360), (896, 414), (768, 1024), (1024, 768), (1440, 900), (1280, 720)]:
        p.set_viewport_size(dict(width=width, height=height))
        assert p.evaluate('document.documentElement.scrollWidth <= innerWidth'), (width, name)
        assert p.evaluate("""[...document.querySelectorAll('button,a,input,#timeline b')].every(
          e => !e.offsetWidth || (e.scrollWidth <= e.clientWidth+1 && e.getBoundingClientRect().right <= innerWidth)
        )"""), (width, name)
        if shots:
            p.screenshot(path=shots / f'{name}-{width}.png', full_page=True)


def journey(b):
    p = page(b)
    expect(p.locator('#edit')).to_be_visible()
    assert p.evaluate('calls') == ['open']
    for key, value in p.evaluate('day').items():
        if key != 'summary':
            expect(p.locator('#' + key)).to_have_value(str(value))
    expect(p.locator('#changes')).to_have_text('1 × database')
    assert p.evaluate('document.getAnimations().length') == 0
    render(p, 'times')
    p.fill('#meetings', '10:00-10:15, 12:00-12:30')
    p.set_input_files('#calendar', calendar)
    expect(p.locator('#busyNote')).to_contain_text('10:30–11:30')
    p.evaluate("flags.hold='plan'")
    p.press('#find', 'Enter')
    expect(p.locator('#progress')).to_have_text('Local phase: plan')
    expect(p.locator('#pickup')).to_be_disabled()
    p.evaluate('document.querySelector("form").requestSubmit()')
    assert p.evaluate('calls.slice(1)') == [['synthetic.ics', '2031-01-07'],
        dict(date='2031-01-07', pickup='14:38', walk=23, earliest='09:15', deadline='15:00',
             meetings='10:00-10:15,12:00-12:30', imported=[[630, 690]])]
    p.evaluate("flags.hold='';resume()")
    expect(p.locator('#review h2')).to_be_focused()
    p.evaluate("late('outdated')")
    expect(p.locator('#progress')).to_be_empty()
    expect(p.locator('#edit')).to_be_hidden()
    expect(p.locator('#date')).to_be_disabled()
    expect(p.locator('a')).to_have_count(0)
    expect(p.locator('#day')).to_contain_text('7 January 2031')
    expect(p.locator('#timeline b')).to_have_text(['13:45 – 14:15', '14:15 – 15:01'])
    for text in ['migration', '30 min', 'Moved', '14:38', '23 min', '1 × database', 'rollback']:
        expect(p.locator('#review')).to_contain_text(text)
    render(p, 'review')
    assert p.evaluate('calls.length') == 3
    p.keyboard.press('Tab')
    expect(p.locator('#approve')).to_be_focused()
    p.evaluate("flags.hold='decide'")
    p.keyboard.press('Enter')
    expect(p.locator('#progress')).to_have_text('Local phase: decide')
    expect(p.locator('a')).to_have_count(0)
    expect(p.locator('#decline')).to_be_disabled()
    p.evaluate("document.querySelector('#approve').click();resume()")
    expect(p.locator('#done')).to_be_visible()
    assert p.evaluate('calls.slice(3)') == [True]
    expect(p.locator('a')).to_have_count(4)
    for i, file in enumerate(p.evaluate('files')):
        link = p.get_by_role('link', name=file['label'])
        expect(link).to_have_attribute('href', file['href'])
        expect(link).to_have_attribute('download', file['download'])
        with p.expect_download() as event:
            link.click()
        assert event.value.suggested_filename == file['download']
        assert event.value.path().read_bytes() == f'Synthetic {i}'.encode()
    render(p, 'files')
    assert p.evaluate('!localStorage.length && !sessionStorage.length && !document.cookie')
    p.close()
    print('PASS prefill, private inputs, delayed phases, keyboard, single approval, four downloads, eight sizes')


calendar = dict(name='synthetic.ics', mimeType='text/calendar', buffer=b'not sent to the scheduler')


def imports(b):
    p = page(b)
    p.set_viewport_size(dict(width=320, height=640))
    p.evaluate("flags.hold='read'")
    with p.expect_file_chooser() as chooser:
        p.press('#choose', 'Enter')
    chooser.value.set_files(calendar)
    expect(p.locator('#find')).to_be_disabled()
    p.fill('#date', '2031-01-08')
    p.evaluate("flags.hold='';resume()")
    expect(p.locator('#busyNote')).to_contain_text('Date changed')
    p.fill('#date', '2031-01-07')
    expect(p.locator('#find')).to_be_disabled()
    p.set_input_files('#calendar', calendar)
    expect(p.locator('#busyNote')).to_contain_text('10:30')
    p.fill('#date', '2031-01-09')
    expect(p.locator('#busyNote')).not_to_contain_text('10:30')
    expect(p.locator('#find')).to_be_disabled()
    p.set_input_files('#calendar', calendar)
    assert p.evaluate('calls.at(-1)[1]') == '2031-01-09'
    expect(p.locator('#find')).to_be_enabled()
    p.evaluate("flags.error='read'")
    p.set_input_files('#calendar', calendar)
    expect(p.locator('#busyNote')).to_contain_text('Unavailable: read')
    expect(p.locator('#busyNote')).not_to_contain_text('10:30')
    expect(p.locator('#find')).to_be_disabled()
    p.evaluate("flags.error='';flags.ranges=[[11,10]]")
    p.set_input_files('#calendar', calendar)
    expect(p.locator('#busyNote')).to_contain_text('Reimport')
    expect(p.locator('#find')).to_be_disabled()
    p.evaluate("flags.ranges=[]")
    p.set_input_files('#calendar', calendar)
    expect(p.locator('#find')).to_be_enabled()
    expect(p.locator('#busyNote')).to_contain_text('No busy')
    p.evaluate("flags.hold='read'; flags.ranges=[[0,1440]]")
    p.set_input_files('#calendar', calendar)
    p.click('#remove')
    p.evaluate('resume()')
    expect(p.locator('#busyNote')).to_contain_text('removed')
    p.click('#find')
    assert p.evaluate('calls.at(-1).imported') == []
    p.close()
    print('PASS import, date changes, failed replacement, invalid and empty ranges, removal, stale reads')


def validation(b):
    p = page(b, motion='no-preference')
    p.set_viewport_size(dict(width=320, height=640))
    p.click('summary')
    for word in ['Ollama', 'NVIDIA OpenShell', 'no pickup times', 'Meeting ranges', 'Git category counts']:
        expect(p.locator('details')).to_contain_text(word)
    p.click('summary')
    for field, invalid in [('walk', ['0', '121', '1.5', '']), ('pickup', ['24:00', '12:75', '00:05']),
                           ('date', ['']), ('deadline', ['09:15', '07:00']), ('earliest', ['x']),
                           ('meetings', ['09-10', '12:00-11:00', '13:20-25:70', '11:00-12:00,'])]:
        key = '#' + field
        original = p.input_value(key)
        for value in invalid:
            p.fill(key, value)
            p.click('#find')
            expect(p.locator(key)).to_be_focused()
            expect(p.locator('#error')).to_be_visible()
        p.fill(key, original)
    assert p.evaluate('calls') == ['open']
    p.fill('#pickup', '1440')
    expect(p.locator('#pickup')).to_have_value('14:40')
    p.evaluate("flags.block='plan'")
    for walk in [1, 120]:
        p.fill('#walk', str(walk))
        p.click('#find')
        expect(p.locator('#error')).to_contain_text('No safe slot')
        assert p.evaluate('calls.at(-1).walk') == walk
        assert p.evaluate('calls.at(-1).meetings') == ''
        expect(p.locator('#approve')).to_be_hidden()
    p.close()
    print('PASS privacy disclosure, mobile inputs, validation, 1 and 120, blocked plan')


def decisions(b):
    p = page(b)
    p.evaluate("""() => {
        const now = Date.now
        window.offset = 0
        Date.now = () => now() + offset
    }""")
    p.click('#find')
    expect(p.locator('#gap')).to_contain_text('no buffer')
    p.evaluate("document.querySelector('#approve').dispatchEvent(new MouseEvent('click',{detail:2}))")
    assert p.evaluate('calls.length') == 2
    # Cross the cutoff and click in the same turn, before the timer can run.
    p.evaluate("offset=300000;document.querySelector('#approve').click()")
    expect(p.locator('#approve')).to_be_disabled()
    expect(p.locator('#error')).to_contain_text('expired')
    assert p.evaluate('calls.length') == 2
    p.evaluate("flags.hold='decide'")
    p.press('#decline', 'Enter')
    expect(p.locator('#edit')).to_be_hidden()
    assert p.evaluate('calls.at(-1)') is False
    p.evaluate("flags.hold='';resume()")
    expect(p.locator('#error')).to_contain_text('declined')
    expect(p.locator('#pickup')).to_be_enabled()
    expect(p.locator('a')).to_have_count(0)
    p.fill('#deadline', '16:00')
    p.evaluate("review.work={start:'15:30',end:'16:00'};review.moved=false")
    p.click('#find')
    expect(p.locator('#timeline b')).to_have_text(['14:15 – 15:01', '15:30 – 16:00'])
    expect(p.locator('#gap')).to_contain_text('29 min')
    expect(p.locator('#timeline')).to_contain_text('Original slot')
    p.evaluate("flags.block='decide'")
    p.click('#approve')
    expect(p.locator('#error')).to_contain_text('Decision blocked')
    expect(p.locator('a')).to_have_count(0)
    p.evaluate("flags.block='';flags.error='decide'")
    p.click('#find')
    p.click('#approve')
    expect(p.locator('#error')).to_contain_text('Unavailable: decide')
    expect(p.locator('#approve')).to_be_disabled()
    expect(p.locator('#deadline')).to_be_disabled()
    p.click('#decline')
    expect(p.locator('#edit')).to_be_hidden()
    p.evaluate("flags.error=''")
    p.click('#decline')
    expect(p.locator('#deadline')).to_have_value('16:00')
    assert p.evaluate('calls.filter(x=>typeof x==="boolean")') == [False, True, True, False, False]
    p.close()
    print('PASS expiry at click, decline before edit, replanning, reversed order, blocked/uncertain decisions')


def failures(b):
    p = page(b, api='')
    expect(p.locator('#error')).to_contain_text('local OpenClaw')
    expect(p.locator('#edit')).to_be_hidden()
    p.close()
    p = page(b, mock.replace('flags = {}', "flags = {error:'open'}"))
    expect(p.locator('#error')).to_contain_text('Unavailable: open')
    hostile = '<img src=x onerror=alert(1)>'
    p.evaluate("""s => {
        flags.error='plan'
        day.summary=review.summary=review.check=review.items[0]=s
        files[0].label=s
    }""", hostile)
    p.click('#again')
    expect(p.locator('#changes')).to_have_text(hostile)
    p.click('#find')
    expect(p.locator('#error')).to_contain_text('Unavailable: plan')
    p.evaluate("flags.error='';review.work.end='13:44'")
    p.click('#find')
    expect(p.locator('#error')).to_contain_text('inconsistent')
    expect(p.locator('#approve')).to_be_hidden()
    p.evaluate("review.work.end='14:15'")
    p.click('#find')
    for selector in ['#items', '#summary', '#timeline']:
        expect(p.locator(selector)).to_contain_text(hostile)
    p.click('#approve')
    expect(p.locator('a').first).to_have_text(hostile)
    expect(p.locator('img[src=x]')).to_have_count(0)
    p.close()
    for bad in ['https://external.invalid/', 'javascript:alert(1)', 'data:text/html,unsafe']:
        p = page(b)
        p.evaluate('s=>{files[3].href=s}', bad)
        p.click('#find')
        p.click('#approve')
        expect(p.locator('#error')).to_contain_text('download links')
        expect(p.locator('a')).to_have_count(0)
        expect(p.locator('#approve')).to_be_hidden()
        p.close()
    print('PASS missing API, retry, inconsistent review, inert text and rejected download links')


def desks(b):
    p = page(b, motion='no-preference')
    p.evaluate("""() => {
      Object.assign(flags,{hold:'plan',ranges:[[823,840],[825,839]]})
      Object.assign(review,{home:{start:'14:18',end:'14:52'},work:{start:'13:13',end:'13:43'}})
      const keys=['homeRead','workRead','homeWrite','workWrite','decisionRead','homeSourceChange',
                  'workSourceChange','otherDecision','decisionChange']
      flags.proof=['home','work','publish-home','publish-work'].map((role,i)=>{
        const yes=i<2?[i]:[i,4]
        return {role,reads:i===0?3:i===1?2:0,allowed:yes.length,blocked:9-yes.length,engine:'NVIDIA OpenShell v0.0.116',
          policy:String(i).repeat(64),checks:Object.fromEntries(keys.map((k,j)=>[k,yes.includes(j)?'allowed':'EACCES']))}
      })
      review.proof=flags.proof.slice(0,2)
    }""")
    p.fill('#pickup','14:35')
    p.fill('#walk','17')
    p.fill('#deadline','15:12')
    p.fill('#meetings','13:46-13:53,10:10-10:45')
    p.set_input_files('#calendar',calendar)
    p.click('#find')
    expect(p.locator('#edit')).to_be_hidden()
    expect(p.locator('#theatre')).to_have_attribute('data-at','other')
    phases = (root / 'private-day.mjs').read_text(encoding='utf-8')

    def phase(text, at):
        assert text in phases, text
        p.evaluate('s=>late(s)', text)
        expect(p.locator('#progress')).to_have_text(text)
        expect(p.locator('#theatre')).to_have_attribute('data-at',at)
        assert not any(s in p.inner_text('#waiting') for s in ('13:46','10:10','synthetic.ics','14:35'))

    phase('Checking the selected Git revision…','git')
    phase('Home is checking pickup and both walks…','home')
    p.evaluate("late({desk:'home',baseline:true})")
    expect(p.locator('#progress')).to_contain_text('before restrictions')
    p.evaluate("late({desk:'home',requested:5,replies:1})")
    expect(p.locator('#progress .sent')).to_have_count(2)
    expect(p.locator('#homeDesk small')).to_have_text('2 of 3 requested')
    expect(p.locator('#progress')).to_contain_text('1 reply')
    p.evaluate("late({desk:'work',requested:7,replies:3})")
    p.evaluate("late({desk:'home',requested:8,replies:2})")
    expect(p.locator('#progress')).to_contain_text('Pickup')
    expect(p.locator('#progress')).not_to_contain_text('Git totals')
    expect(p.locator('#payload')).not_to_contain_text('14:18')
    expect(p.locator('#elapsed')).not_to_have_text('00:00 elapsed')
    phase('Checking the proposal again…','home')
    expect(p.locator('#homeDesk')).to_contain_text('Checking')
    start = p.locator('#runner').bounding_box()['x']
    phase('Work is choosing a check from the changed categories…','work')
    expect(p.locator('#payload')).to_have_text('Git totals + rules')
    expect(p.locator('#theatre')).not_to_contain_text('14:18')
    phase('Checking the proposal again…','work')
    p.wait_for_function("""x=>{
        const a=document.querySelector('#runner').getBoundingClientRect()
        const b=document.querySelector('#reviewer').getBoundingClientRect()
        const track=document.querySelector('.track').getBoundingClientRect()
        const mid=track.x+track.width/2
        return a.x>x+track.width*.14 && a.right<mid && mid<b.left && b.left<mid+track.width*.06
    }""", arg=start)
    p.press('#motion','Enter')
    expect(p.locator('#motion')).to_have_text('Resume motion')
    p.emulate_media(reduced_motion='reduce')
    expect(p.locator('#motion')).to_be_hidden()
    assert p.evaluate('document.getAnimations().length') == 0
    phase('Work is choosing a check from the changed categories…','work')
    p.evaluate("late({desk:'work',requested:7,replies:3})")
    expect(p.locator('#progress .sent')).to_have_count(0)
    p.evaluate("late({desk:'work',requested:3,replies:2})")
    expect(p.locator('#progress .sent')).to_have_count(2)
    expect(p.locator('#progress')).not_to_contain_text('Busy time')
    expect(p.locator('#progress')).to_contain_text('Git totals')
    expect(p.locator('#progress')).not_to_contain_text('Pickup')
    render(p,'desks')
    phase('Checking the two proposals against your available time…','fit')
    expect(p.locator('#payload')).to_have_text('14:18 – 14:52')
    p.evaluate("flags.hold='decide';resume()")
    expect(p.locator('#review')).to_be_visible()
    expect(p.locator('#caption')).not_to_contain_text('Verified pickup')
    expect(p.locator('#timeline b')).to_have_text(['13:13 – 13:43','14:18 – 14:52'])
    expect(p.locator('#deadlineText')).to_contain_text('15:12')
    for text in ['20 min','14:52','30 uninterrupted','13:43–14:00']:
        expect(p.locator('#why')).to_contain_text(text)
    for text in ['18 min free','14:00–14:18','17 min busy']:
        expect(p.locator('#gap')).to_contain_text(text)
    expect(p.locator('#reviewProof')).to_contain_text('2 allowed · 16 denied · 5 agent reads')
    expect(p.locator('#reviewProof section')).to_have_count(2)
    expect(p.locator('#fileProof')).to_be_hidden()
    render(p,'reason')
    p.set_viewport_size(dict(width=320,height=480))
    p.click('#approve')
    phase('Confirming the Git revision and approval…','confirm')
    phase('Home writer is preparing the private calendar…','writeHome')
    phase('Work writer is preparing a separate calendar…','writeWork')
    phase('Verifying the calendars and permission checks…','verify')
    expect(p.locator('#links a')).to_have_count(0)
    p.evaluate("flags.hold='';resume()")
    expect(p.locator('#fileProof')).to_contain_text('6 allowed · 30 denied · 5 agent reads')
    for text in ['personal calendar','No pickup','Work-only','Git revision']:
        expect(p.locator('#links')).to_contain_text(text)
    render(p,'proof')
    p.set_viewport_size(dict(width=320,height=480))
    p.press('#fileProof summary','Enter')
    expect(p.locator('#fileProof section')).to_have_count(4)
    writer = p.locator('#fileProof section').last
    for text in ['Work writer','Allowed: Write in Work output','Read own approval','Denied (EACCES): Read Home',
                 'Read other approval','NVIDIA OpenShell v0.0.116','3'*64]:
        expect(writer).to_contain_text(text)
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
    count = p.evaluate('calls.length')
    p.press('#restart','Enter')
    assert p.evaluate('calls.length') == count
    expect(p.locator('#links a')).to_have_count(0)
    expect(p.locator('#walk')).to_have_value('17')
    expect(p.locator('#busyNote')).to_contain_text('13:43')
    p.evaluate("flags.proof=undefined;review.proof=[{},{}]")
    p.click('#find')
    expect(p.locator('#review')).to_be_visible()
    expect(p.locator('#reviewProof')).to_be_hidden()
    p.click('#approve')
    expect(p.locator('#links a')).to_have_count(4)
    expect(p.locator('#fileProof')).to_be_hidden()
    p.close()
    print('PASS actual phase text, elapsed, retries, courier travel, merged owner example, proof, restart')


def gaps(b):
    p = page(b)
    p.clock.install()
    p.evaluate("flags.hold='plan'")
    p.click('#find')
    p.evaluate("late('Home is checking pickup and both walks…')")
    p.clock.fast_forward(65000)
    expect(p.locator('#elapsed')).to_have_text(re.compile(r'01:0\d elapsed'))
    expect(p.locator('#theatre')).to_have_attribute('data-at','home')
    expect(p.locator('#payload')).to_have_text('Pickup + walk')
    assert p.evaluate('calls.length') == 2
    assert p.evaluate('document.getAnimations().length') == 0
    p.evaluate("late('Work is choosing a check from the changed categories…')")
    assert p.evaluate('document.getAnimations().length') == 0
    p.evaluate("flags.hold='';resume()")
    expect(p.locator('#why')).to_contain_text('at or after the deadline')
    p.click('#decline')
    p.fill('#deadline','15:45')
    p.fill('#meetings','13:43-13:50,13:50-14:00,14:05-14:10,15:20-15:30')
    p.evaluate("review.work={start:'13:13',end:'13:43'}")
    p.click('#find')
    expect(p.locator('#gap')).to_contain_text('10 min free in 2 gaps · longest 5 min · 22 min busy')
    expect(p.locator('#why')).to_contain_text('19 min at most')
    expect(p.locator('#why')).to_contain_text('13:43–14:00')
    p.click('#decline')
    p.fill('#meetings','15:01-15:15')
    p.evaluate("review.work={start:'15:15',end:'15:45'};review.moved=false")
    p.click('#find')
    expect(p.locator('#gap')).to_contain_text('0 min free · 14 min busy')
    expect(p.locator('#why')).to_contain_text('15:45 deadline')
    p.close()
    print('PASS reduced motion, deadline inside walk, disjoint gaps, touching meetings, fully busy gap')


def two_sources(b):
    p = page(b)
    p.set_viewport_size(dict(width=320, height=568))
    q = p.locator
    expect(q('#chooseExtra')).to_be_hidden()
    p.set_input_files('#calendar', calendar)
    p.evaluate('flags.ranges=[[610,640],[800,820]]')
    p.set_input_files('#extraCalendar', dict(calendar, name='SECOND.ifb'))
    expect(q('#extraNote')).to_contain_text('10:10')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.click('#find')
    payload=p.evaluate('calls.at(-1)')
    assert payload['imported']==[[610,690],[800,820]]
    assert 'SECOND' not in str(payload) and 'synthetic' not in str(payload)
    p.click('#decline')
    expect(q('#extraNote')).to_contain_text('10:10')
    p.evaluate("flags.hold='read'")
    p.set_input_files('#extraCalendar', calendar)
    expect(q('#find')).to_be_disabled()
    p.fill('#date', '2031-01-09')
    p.evaluate("flags.hold='';resume()")
    for note in ['#extraNote','#busyNote']:
        expect(q(note)).to_contain_text('Date changed')
    p.set_input_files('#calendar', calendar)
    expect(q('#find')).to_be_disabled()
    p.set_input_files('#extraCalendar', dict(calendar, name='not-calendar.csv'))
    expect(q('#extraNote')).to_contain_text('Reimport')
    expect(q('#find')).to_be_disabled()
    p.set_input_files('#extraCalendar', calendar)
    expect(q('#find')).to_be_enabled()
    p.click('#remove')
    expect(q('#extraNote')).to_contain_text('10:10')
    p.click('#removeExtra')
    expect(q('#choose')).to_be_focused()
    expect(q('#chooseExtra')).to_be_hidden()
    p.close()
    print('PASS two independent calendars, union, failure, expiry, removal and privacy')


def run():
    with sync_playwright() as pw:
        b = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
        try:
            desks(b)
            gaps(b)
            journey(b)
            imports(b)
            two_sources(b)
            validation(b)
            decisions(b)
            failures(b)
            assert not errors, errors
        finally:
            b.close()


if __name__ == '__main__':
    run()
