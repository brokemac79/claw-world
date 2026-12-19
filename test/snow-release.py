"""Run on the portable file and optionally on --release output made from this checkout."""
from pathlib import Path
import json,os,sys
from playwright.sync_api import sync_playwright,expect
out=Path('screens/snow')
out.mkdir(parents=True,exist_ok=True)
def run(b,w,h,path,personal):
    p=b.new_page(viewport=dict(width=w,height=h),timezone_id='Europe/London',offline=True,reduced_motion='reduce',accept_downloads=True)
    p.set_default_timeout(7000)
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:180]))
    p.on('request',lambda req:errors.append(req.url[:40]) if req.url.startswith(('http:','https:')) else None)
    p.on('console',lambda e:errors.append(e.text[:170]) if e.type=='error' else None)
    p.clock.set_fixed_time('2026-12-18T08:00:00Z')
    p.goto(path.resolve().as_uri())
    q=p.locator
    def click(name):q('#'+name).click()
    def capture(label):
        assert q('.book-scroll').evaluate('s=>s.scrollWidth<=s.clientWidth+1'),(label,w)
        p.screenshot(path=str(out/(label+'-'+str(w)+'.png')))
    def download(el):
        with p.expect_download() as d:el.click()
        return d.value.path().read_bytes().decode('utf8')
    if not personal:
        click('enter-week')
        capture('routine')
        click('plan-release')
    else:
        expect(q('#release-source')).to_contain_text('Your run')
        expect(q('#week-kind')).to_contain_text('Your week')
    expect(q('#casebook')).to_be_visible()
    expect(q('#week-downloads a')).to_have_count(0)
    expect(q('#release-source')).to_contain_text('OpenClaw')
    expect(q('#week-size')).to_be_disabled()
    expect(q('#week-size')).to_have_value('20')
    expect(q('#release-protect')).to_have_css('width','20px')
    expect(q('#release-protect')).to_have_css('height','20px')
    capture('release-personal' if personal else 'release-before')
    lines=q('.week-line')
    def select(index):lines.nth(index).click()
    select(0)
    expect(lines.first).to_have_attribute('aria-pressed','true')
    files=q('#week-downloads a')
    expect(files).to_have_count(2)
    md=download(files.first)
    ics=download(files.last)
    assert 'regression' in md and 'No checks have run' in md
    assert 'BEGIN:VEVENT' in ics and ics.count('BEGIN:VEVENT')==1
    assert all(item not in (md+ics).lower() for item in ['school','pickup','family','private@example.invalid','meeting'])
    select(1)
    assert download(files.last)!=ics
    if personal:
        q('#release-panel summary').first.click()
        ev=json.loads(download(q('#release-log')))
        assert ev['evidence']['checks']['homeRead']=='EACCES'
        assert ev['evidence']['checks']['workWrite']=='EACCES'
        assert ev['evidence']['agent']['answer']==dict(check='regression',minutes=20)
        click('week-example')
        expect(files).to_have_count(0)
    for value,minutes,kind in [(1,'10','copy'),(2,'30','migration')]:
        q('#release-case').select_option(str(value+int(personal)))
        expect(files).to_have_count(0)
        expect(q('#week-size')).to_have_value(minutes)
        select(0)
        expect(q('#work-brief')).to_contain_text(kind+' check')
    q('#week-grid input[type=text]').first.fill('13:00-15:00')
    expect(files).to_have_count(0)
    expect(lines.first).to_have_attribute('data-state','conflict')
    select(1)
    expect(files).to_have_count(2)
    q('#release-protect').uncheck()
    expect(files).to_have_count(0)
    expect(q('#week-grid input[type=time]').first).to_be_hidden()
    select(0)
    assert '12:30–13:00' in download(files.first)
    q('.book-scroll').evaluate('s=>s.scrollTop=0')
    capture('release-selected')
    click('plan-regular')
    expect(q('#week-size')).to_be_enabled()
    expect(files).to_have_count(0)
    click('week-reset')
    expect(files).to_have_count(2)
    p.keyboard.press('Escape')
    expect(q('#casebook')).to_be_hidden()
    assert not errors,errors
    p.close()
    print('PASS',w,'personal' if personal else 'recording','revision, one work slot, private checklist, stale plan invalidation',flush=True)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    for w,h in [(1280,720),(390,844),(320,568),(812,390)]:
        run(b,w,h,Path('screens/Claw-World-Snow-Day.html'),False)
    if len(sys.argv)>1:
        for w,h in [(1440,900),(390,844)]:run(b,w,h,Path(sys.argv[1]),True)
    b.close()
