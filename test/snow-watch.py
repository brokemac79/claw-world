"""Watch the local OpenShell test in HQ. --live uses Docker and a local model."""
import sys, os, subprocess, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

out=Path('screens/watch')
out.mkdir(exist_ok=True,parents=True)
live='--live' in sys.argv
runner="""
import {serve} from './snow-day/live.mjs'
import {readFileSync} from 'node:fs'
const demonstrate=async(scope,observe)=>{
  const row=JSON.parse(readFileSync('snow-day/runs/four-'+scope+'.json'))
  const wait=()=>new Promise(done=>setTimeout(done,350))
  observe({baseline:true})
  let replies=''
  for(const entry of row.trace.tools){
    await wait()
    replies+=entry.denied?'D':'R'
    observe({replies})
  }
  return row
}
const {url,server,token}=await serve({preview:true,demonstrate:LIVE?undefined:demonstrate})
console.log(url+'/#'+token)
process.stdin.once('data',()=>{server.close();process.stdin.destroy()})
"""
proc=subprocess.Popen(['node','--input-type=module','-e',runner.replace('LIVE',json.dumps(live))],stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
try:
    address=proc.stdout.readline().strip()
    assert address.startswith('http://127.0.0.1:')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--mute-audio'])
        errors=[]
        for scope,marks,width,height,reduce in [('minimal','RDRD',1280,760,False),('folder','RRRR',390,844,True),('files','RRRD',320,568,False)]:
            p=browser.new_page(viewport=dict(width=width,height=height),reduced_motion='reduce' if reduce else 'no-preference')
            p.on('pageerror',lambda e:errors.append(e.message[:160]))
            p.on('console',lambda e:errors.append(e.text[:160]) if e.type=='error' and '404' not in e.text else None)
            p.goto(address)
            q=p.locator
            q('#enter-week').click()
            q('[data-scope='+scope+']').click()
            q('#four-live').scroll_into_view_if_needed()
            p.screenshot(path=out/(scope+'-picker.png'))
            started=time.monotonic()
            q('#four-live').click()
            frame=p.frame_locator('#hq-view iframe')
            scene=frame.locator('.watch-rail')
            expect(scene).to_be_visible(timeout=30000)
            assert q('#hq-view iframe').get_attribute('sandbox')=='allow-scripts allow-downloads'
            p.screenshot(path=out/(scope+'-in.png'))
            print('HQ frame',scope,round(time.monotonic()-started,1),flush=True)
            expect(frame.locator('.watch-rail[data-cue=answer],.watch-rail[data-cue=failed]')).to_be_visible(timeout=435000 if live else 36000)
            p.screenshot(path=out/(scope+'-end.png'))
            expect(scene).to_have_attribute('data-cue','answer')
            assert scene.evaluate('(e)=>e.scrollWidth<=e.clientWidth+1')
            expect(frame.locator('.dispatch-tray [data-read=denied]')).to_have_count(marks.count('D'))
            expect(frame.locator('.frost-copy')).to_contain_text('30-minute migration')
            q('#four-back').click()
            expect(q('#four-source')).to_contain_text('Your local run')
            expect(q('#four-status')).to_contain_text('Local run verified')
            with p.expect_download() as saved:q('#four-save').click()
            data=saved.value.path().read_bytes()
            run=json.loads(data)
            assert saved.value.suggested_filename=='OpenShell-'+scope+'-local.json'
            assert run['agent']['answer']==dict(check='migration',minutes=30)
            assert ''.join('D' if r['denied'] else 'R' for r in run['trace']['tools'])==marks
            if live:
                assert run['linesOfProof']!=json.loads(Path('snow-day/runs/four-'+scope+'.json').read_bytes())['linesOfProof']
                (out/(scope+'.json')).write_bytes(data)
            q('#four-switch').click()
            expect(q('#four-source')).to_contain_text('Recorded test')
            q('#four-switch').click()
            expect(q('#four-source')).to_contain_text('Your local run')
            print('PASS', 'real' if live else 'fixture',scope,marks,width,round(time.monotonic()-started,1),flush=True)
            p.close()
        assert not errors,errors
        browser.close()
finally:
    if proc.poll() is None:
        proc.stdin.write('stop\n')
        proc.stdin.flush()
        proc.wait(timeout=20)
