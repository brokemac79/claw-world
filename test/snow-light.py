"""Check the small standalone edition and HTTP movie seeking without running a model."""
import os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

src=Path('screens/Claw-World-Play.html').resolve()
out=Path('screens/snow')
out.mkdir(parents=True,exist_ok=True)
assert b'data:video/mp4;base64,' not in src.read_bytes()
def standalone(b,w,h):
    p=b.new_page(viewport=dict(width=w,height=h),offline=True,reduced_motion='reduce')
    errors=[]
    p.on('pageerror',lambda e:errors.append(str(e)[:120]))
    p.on('request',lambda r:errors.append(r.url[:70]) if r.url.startswith('http') else None)
    p.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.copied=s}}})")
    p.goto(src.as_uri())
    p.evaluate("document.fonts.ready")
    q=p.locator
    def click(id):q('#'+id).click()
    def snap(tag):p.screenshot(path=out/f'light-{tag}-{w}.png')
    snap('city')
    expect(q('#watch-film')).to_be_hidden()
    expect(q('#setup-open')).to_be_in_viewport(ratio=1)
    expect(q('#explore-hq')).to_be_in_viewport(ratio=1)
    assert q('#setup-open').bounding_box()['x']+q('#setup-open').bounding_box()['width']<q('#explore-hq').bounding_box()['x']
    click('setup-open')
    for mode,fragment in [('hq','existing GitHub access'),('today','--today'),('live','--live'),('release','latest commit')]:
        q('[data-setup='+mode+']').click()
        expect(q('#setup-message')).to_contain_text(fragment)
        expect(q('#setup-message')).to_contain_text('https://github.com/brokemac79/claw-world')
        click('setup-copy')
        expect(q('#setup-feedback')).to_have_text('Copied')
        assert p.evaluate("window.copied")==q('#setup-message').inner_text()
        assert q('.book-scroll').evaluate('s=>s.scrollWidth<=s.clientWidth+1')
        if mode=='hq':snap('prompt')
    p.evaluate("()=>{navigator.clipboard.writeText=async()=>{throw Error('blocked')}}")
    click('setup-copy')
    expect(q('#setup-feedback')).to_contain_text('Selected')
    assert p.evaluate('getSelection().toString()')==q('#setup-message').inner_text()
    p.keyboard.press('Escape')
    expect(q('#setup-open')).to_be_focused()
    click('trigger')
    click('investigate')
    click('inspect-lock')
    expect(q('#see-lab')).to_be_hidden()
    q('[data-view=four]').click()
    expect(q('#four-verdict')).to_have_text('Reminder blocked')
    p.keyboard.press('Escape')
    click('find-gap')
    click('approve')
    expect(q('#save-plan')).to_be_visible()
    assert not errors,errors
    p.close()
    print('PASS light, all setup requests, no network, approval',w,flush=True)
def streamed(b):
    server="""import {serve} from './snow-day/live.mjs'
const {server,url}=await serve()
console.log(url)
process.stdin.once('data',()=>{server.close();process.stdin.destroy()})"""
    proc=subprocess.Popen(['node','--input-type=module','-e',server],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
    try:
        url=proc.stdout.readline().strip()
        assert url.startswith('http://127.0.0.1:')
        p=b.new_page(viewport=dict(width=1280,height=720),reduced_motion='reduce')
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)[:120]))
        p.on('request',lambda r:errors.append(r.url[:60]) if r.url.startswith('http') and not r.url.startswith(url+'/') else None)
        p.goto(url)
        assert p.request.get(url+'/Claw-World-Other.mp4').status==404
        for name,media,duration in [('Snow-Day','snow',72),('OpenShell','lab',60)]:
            target=url+'/Claw-World-'+name+'.mp4'
            path=Path('snow-day/'+media+'.mp4')
            assert int(p.request.head(target).headers['content-length'])==path.stat().st_size
            r=p.request.get(target,headers={'range':'bytes=123-4095'})
            assert r.status==206 and r.body()==path.read_bytes()[123:4096]
            assert p.request.get(target,headers={'range':'bytes=30-10'}).status==416
            p.locator('#watch-film' if media=='snow' else '#lab-film').click()
            v=p.locator('#movie')
            expect(v).to_have_js_property('duration',duration,timeout=12000)
            v.evaluate('v=>{v.currentTime=v.duration-3}')
            expect(v).to_have_js_property('seeking',False,timeout=12000)
            assert v.evaluate('v=>v.currentTime>=v.duration-3 && !v.error')
        p.keyboard.press('Escape')
        p.locator('#enter-week').click()
        expect(p.locator('#four-run')).to_be_visible()
        assert not errors,errors
        p.close()
        print('PASS both loopback films, ranges, seeking and direct lab',flush=True)
    finally:
        if proc.poll() is None:
            proc.stdin.write('stop\n')
            proc.stdin.flush()
            proc.wait(timeout=25)
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--mute-audio'])
    for w,h in [(1280,720),(390,844),(320,568),(812,390)]:standalone(b,w,h)
    streamed(b)
    b.close()
