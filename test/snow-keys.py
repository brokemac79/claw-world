"""Run the separate local Work writer experiment with real OpenShell. No model needed."""
from pathlib import Path
import json,os,sys,subprocess
from playwright.sync_api import sync_playwright,expect

out=Path('screens/snow')
out.mkdir(parents=True,exist_ok=True)
record='--record' in sys.argv
src="""import {serve} from './snow-day/live.mjs'
const {server,url,token}=await serve({keysOnly:true})
console.log(url+'/#'+token)
process.stdin.once('data',()=>{server.close();process.stdin.destroy()})"""
proc=subprocess.Popen(['node','--input-type=module','-e',src],stdout=subprocess.PIPE,stdin=subprocess.PIPE,text=True,encoding='utf-8')
try:
    url=proc.stdout.readline().strip()
    assert url.startswith('http://127.0.0.1:')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--mute-audio'])
        size=dict(width=1440,height=960)
        opts=dict(record_video_dir=out,record_video_size=size) if record else {}
        ctx=browser.new_context(viewport=size,reduced_motion='reduce',**opts)
        p=ctx.new_page()
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)[:200]))
        p.goto(url)
        assert '#' not in p.url
        find=p.locator
        def wait(ms):
            if record:p.wait_for_timeout(ms)
        def click(selector):
            el=find(selector)
            el.hover()
            wait(240)
            el.click()
        wait(1300)
        click('#enter-lab')
        wait(1900)
        click('[data-bit="1"]')
        def run(i,result):
            wait(1300)
            with p.expect_response(lambda r:r.url.endswith('/drill'),timeout=240000) as response:
                click('#try-local')
            data=response.value.json()
            assert data['mask']==i and data['result']==result
            expect(find('#trial-info')).to_contain_text('Tested here',timeout=10000)
            expect(find('#key-log')).to_contain_text('PROC:LAUNCH')
            expect(find('#key-log')).to_contain_text('EACCES')
            print('Local',i,result,data['linesOfProof'][1],flush=True)
            p.screenshot(path=out/('keys-'+str(i)+'.png'))
            wait(3900)
        run(1,'write denied')
        click('[data-bit="2"]')
        expect(find('#achieved')).to_have_text('Just enough access')
        run(3,'written')
        click('#full-keys')
        expect(find('#achieved')).to_have_text('File saved, too much access')
        run(31,'written')
        assert not errors,errors
        ctx.close()
        if record:
            p.video.save_as(out/'keys.webm')
            p.video.delete()
        browser.close()
finally:
    if proc.poll() is None:
        proc.stdin.write('stop\n')
        proc.stdin.flush()
        proc.wait(timeout=25)
