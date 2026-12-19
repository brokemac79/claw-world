"""Exercise the built portable file without a server or any network."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright,expect
import json,os,sys,shutil

src=Path(sys.argv[1] if len(sys.argv)>1 else 'screens/Claw-World-Snow-Day.html')
out=Path('screens/snow')
out.mkdir(parents=True,exist_ok=True)
rows=json.loads(Path('snow-day/runs/sweep.json').read_bytes())
errors=[]
def exercise(b,w,h,source):
    p=b.new_page(offline=True,accept_downloads=True,reduced_motion='reduce',viewport=dict(width=w,height=h))
    p.on('pageerror',lambda e:errors.append(str(e)[:180]))
    p.on('request',lambda req:errors.append(req.url[:60]) if req.url.startswith(('http:','https:')) else None)
    p.on('console',lambda e:errors.append(e.text[:170]) if e.type=='error' else None)
    p.set_default_timeout(8000)
    p.goto(source.as_uri())
    p.evaluate('document.fonts.ready')
    q=p.locator
    def click(id): q('#'+id).click()
    def view(name): q('[data-view='+name+']').click()
    def snap(name):
        overflow=p.evaluate("""()=>[document.documentElement,...document.querySelectorAll('dialog[open],dialog[open] .book-scroll')].map(x=>x.scrollWidth-x.clientWidth)""")
        assert max(overflow)<2,(w,h,name,overflow)
        if w in [390,1280,320]:p.screenshot(path=out/f'{name}-{w}.png')
    def escape():p.keyboard.press('Escape')
    assert not errors,errors
    snap('start')
    click('enter-week')
    expect(q('#week-out')).to_contain_text('4 days fit')
    expect(q('#work-brief')).to_contain_text('2026-12-23   13:00–13:30')
    expect(q('[data-view=export]')).to_be_hidden()
    snap('week')
    for i in range(2):
        with p.expect_download() as d:q('#week-downloads a').nth(i).click()
        data=d.value.path().read_bytes()
        assert data.count(b'BEGIN:VEVENT')==4
        assert (b'pickup' if i else b'release') not in data
    q('#week-grid input[type=text]').first.fill('14:00-14:30')
    expect(q('#week-downloads a')).to_have_count(0)
    expect(q('#work-brief')).to_have_text('')
    q('#week-grid input[type=checkbox]').first.uncheck()
    expect(q('#week-out')).to_contain_text('3 days fit')
    click('week-reset')
    expect(q('#week-out')).to_contain_text('5 days fit')
    click('week-example')
    escape()
    expect(q('#enter-week')).to_be_focused()
    click('watch-film')
    v=q('#movie')
    def video_ready(expr):
        for _ in range(160):
            if v.evaluate('v=>'+expr):return
            p.wait_for_timeout(100)
        raise AssertionError((expr,v.evaluate('v=>[v.currentTime,v.readyState,v.error?.message]'),errors))
    video_ready('v.currentTime>0')
    assert v.evaluate('v=>v.duration')==72
    video_ready('v.textTracks[0].cues?.length===17')
    v.evaluate('v=>{v.pause();v.currentTime=61}')
    video_ready('v.readyState>=2&&!v.seeking')
    snap('film')
    click('lab-film')
    video_ready('v.duration===50&&v.currentTime>0&&v.textTracks[0].cues?.length===8')
    v.evaluate('v=>{v.pause();v.currentTime=38}')
    video_ready('v.readyState>=2&&!v.seeking')
    snap('lab')
    click('story-film')
    video_ready('v.duration===72&&v.textTracks[0].cues?.length===17')
    escape()
    assert v.evaluate('v=>v.paused')
    expect(q('#watch-film')).to_be_focused()
    click('trigger')
    q('#investigate').press('Space')
    snap('clash')
    click('inspect-lock')
    snap('path')
    view('keys')
    snap('puzzle')
    click('full-keys')
    expect(q('#achieved')).to_have_text('File saved, too much access')
    click('reset-keys')
    click('show-checks')
    last=0
    for i in range(32 if w==1280 else 3):
        mask=i^(i>>1)
        if i:q(f'[data-bit="{mask^last}"]').press('Space')
        assert rows[mask]['result'] in q('#key-log').inner_text()
        if mask==3:expect(q('#achieved')).to_have_text('Just enough access')
        last=mask
    click('show-checks')
    view('audit')
    for i,child in enumerate(q('#roles button').all()):
        child.click()
        assert q('#grid .deny').count()==(8 if i<2 else 7)
    with p.expect_download() as dl: click('proof-save')
    result=json.loads(dl.value.path().read_bytes())
    assert result==json.loads(Path('snow-day/runs/20.json').read_bytes())
    view('conflict')
    q('[data-guess=ask]').click()
    expect(q('#what-result')).to_contain_text('No time crossed')
    snap('ambiguous')
    escape()
    expect(q('#inspect-lock')).to_be_focused()
    click('decline')
    expect(q('#save-plan')).to_be_hidden()
    click('revise')
    for walk in ([10,30,20] if w==1280 else [20]):
        q(f'[data-walk="{walk}"]').click()
        snap('proposal')
        click('approve')
        snap('approved')
        click('save-plan')
        receipt=json.loads(Path(f'snow-day/runs/{walk}.json').read_bytes())
        for i in range(2):
            with p.expect_download() as d: q('#downloads a').nth(i).click()
            assert d.value.path().read_bytes()==receipt['rooms'][i+2]['event'].encode()
        view('mine')
        q('#own-start').fill('14:05')
        expect(q('#mine-files a')).to_have_count(0)
        q('#own-start').fill('12:00')
        q('#own-pickup').fill('17:10')
        expect(q('#my-summary')).to_contain_text('without moving')
        expect(q('#mine-files a')).to_have_count(2)
        q('#own-walk').fill('0')
        expect(q('#mine-files a')).to_have_count(0)
        q('#own-walk').fill('15')
        q('#own-pickup').fill('14:30')
        expect(q('#mine-files')).to_contain_text('13:45–14:15')
        snap('mine')
        escape()
        click('again')
    click('restart')
    if w in (390,1280):
        click('explore-hq')
        expect(p.frame_locator('#hq-view iframe').get_by_text('Replay last night',exact=False).first).to_be_visible(timeout=14000)
        q('.case-close').click()
        expect(q('#trigger')).to_be_visible()
    assert not errors,errors
    print('PASS',w,h,'offline, playback, receipt, puzzle, no-fit, downloads, restart',flush=True)
    p.close()
with TemporaryDirectory() as tmp,sync_playwright() as pw:
    single=Path(tmp)/'One single file.html'
    shutil.copyfile(src,single)
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--disable-webgl','--mute-audio'])
    for w,h in [(1280,720),(390,844),(320,568),(812,390),(1440,900)]:
        exercise(b,w,h,single)
    b.close()
