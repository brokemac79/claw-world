"""Compare three policies in one tab. --live requires Docker and local Ollama."""
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright, expect

live = '--live' in sys.argv
film = '--film' in sys.argv
assert not film or live
out = Path('screens/compare-live' if live else 'screens/compare-test')
out.mkdir(exist_ok=True, parents=True)
source = """
import {serve} from './snow-day/live.mjs'
import {readFileSync} from 'node:fs'
const fixture=async(scope,observe)=>{
 const row=JSON.parse(readFileSync('snow-day/runs/four-'+scope+'.json'))
 observe({baseline:true})
 let replies=''
 for(const call of row.trace.tools){
   replies+=call.denied?'D':'R'
   observe({replies})
 }
 return row
}
const {url,token,server}=await serve({preview:true,demonstrate:LIVE?undefined:fixture})
console.log(url+'/#'+token)
process.stdin.once('data',()=>{server.close();process.stdin.destroy()})
"""
proc = subprocess.Popen(['node', '--input-type=module', '-e', source.replace('LIVE',json.dumps(live))],
                        stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
try:
    address = proc.stdout.readline().strip()
    assert address.startswith('http://127.0.0.1:')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'), args=['--mute-audio'])
        size = dict(width=1600, height=900)
        ctx = browser.new_context(viewport=size, reduced_motion='no-preference' if live else 'reduce',
                         **(dict(record_video_dir=out, record_video_size=size) if film else {}))
        marks, errors, sent = {}, [], []
        p = ctx.new_page()
        t0 = time.monotonic()
        def stamp(key):
            marks[key] = round(time.monotonic() - t0, 3)
            print(key, marks[key], flush=True)
        def wait(ms):
            if film:
                p.wait_for_timeout(ms)
        p.on('pageerror', lambda err: errors.append(str(err)[:150]))
        p.on('request', lambda r: sent.append(r.post_data_json) if r.method == 'POST' else None)
        q = p.locator
        p.goto(address)
        assert '#' not in p.url
        wait(1700)
        q('#enter-week').click()
        expect(q('#compare-heading')).to_contain_text('0 of 3')
        expect(q('#compare-film')).to_be_hidden()
        expect(q('#compare-save')).to_be_hidden()
        for n, scope in enumerate(('folder', 'files', 'minimal')):
            expect(q('#compare-save')).to_be_hidden()
            q('#compare-next').click()
            expect(q('[data-scope='+scope+']')).to_have_attribute('aria-pressed','true')
            expect(q('#four-live')).to_be_focused()
            assert len(sent) == n
            wait(1800)
            stamp(scope+'-pick')
            q('#four-live').click()
            f = p.frame_locator('#hq-view iframe')
            expect(f.locator('.watch-rail')).to_be_visible(timeout=30000)
            stamp(scope+'-enter')
            scene = f.locator('.watch-rail[data-cue=answer],.watch-rail[data-cue=failed]')
            expect(scene).to_be_visible(timeout=425000 if live else 30000)
            expect(scene).to_have_attribute('data-cue','answer')
            stamp(scope+'-done')
            expect(f.locator('.dispatch-tray [data-read=denied]')).to_have_count(n)
            wait(2400)
            p.screenshot(path=out/(scope+'-end.png'))
            q('#four-back').click()
            expect(q('#four-source')).to_contain_text('Your local run')
            expect(q('#compare-heading')).to_contain_text(str(n+1)+' of 3')
            expect(q('#compare-grid [data-risk=unknown]')).to_have_count(2-n)
            assert sent[-1] == {'op':'watch','scope':scope}
            q('#four-switch').click()
            expect(q('#four-source')).to_contain_text('Recorded test')
            expect(q('#compare-heading')).to_contain_text(str(n+1)+' of 3')
            q('#four-switch').click()
            wait(600)
        assert len(sent) == 3
        expect(q('#compare-save')).to_be_visible()
        expect(q('#compare-next')).to_be_hidden()
        q('#compare-grid').scroll_into_view_if_needed()
        q('#compare-save').focus()
        stamp('compare')
        wait(3400)
        p.screenshot(path=out/'comparison.png')
        with p.expect_download() as d:
            q('#compare-save').click()
        target = out/'OpenShell-three-grants.json'
        d.value.save_as(target)
        data = json.loads(target.read_bytes())
        assert list(data['runs']) == ['folder','files','minimal']
        for name, run in data['runs'].items():
            if live:
                assert run['linesOfProof'] != json.loads(Path('snow-day/runs/four-'+name+'.json').read_bytes())['linesOfProof']
        assert address.split('#')[-1] not in target.read_text(encoding='utf-8')
        subprocess.run(['node','scripts/verify-snow.mjs',str(target)],check=True)
        wait(500)
        q('#four-details summary').click()
        q('#four-proof').scroll_into_view_if_needed()
        wait(700)
        stamp('proof')
        p.screenshot(path=out/'proof.png')
        wait(3400)
        assert not errors, errors
        if film:
            (out/'marks.json').write_text(json.dumps(marks, indent=2))
        ctx.close()
        if film:
            p.video.save_as(out/'session.webm')
        browser.close()
    print('PASS', 'live' if live else 'fixture', 'three policies, recording switch, independent evidence and offline verification')
finally:
    if proc.poll() is None:
        proc.stdin.write('stop\n')
        proc.stdin.flush()
        proc.wait(timeout=20)
