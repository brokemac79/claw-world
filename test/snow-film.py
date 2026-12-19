"""Offline frame/export contract. Use --full for every frame at 30 fps."""
import os
from pathlib import Path
import re
import sys

from playwright.sync_api import sync_playwright

folder = Path(__file__).resolve().parents[1] / 'snow-day'
full = '--full' in sys.argv
errors = []


def timestamp(s):
    hh, mm, ss, ms = map(int, re.split('[:,]', s))
    return ((hh * 60 + mm) * 60 + ss) * 1000 + ms


end = 0
cues = (folder / 'film.srt').read_text(encoding='utf-8').strip().split('\n\n')
for i, cue in enumerate(cues, 1):
    index, times, *text = cue.splitlines()
    start, stop = map(timestamp, times.split(' --> '))
    assert int(index) == i and start == end and stop > start
    assert 1 <= len(text) <= 2 and max(map(len, text)) <= 44
    assert sum(map(len, text)) <= 21 * (stop - start) / 1000
    end = stop
assert end == 72000

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM', '/snap/bin/chromium'),
                                 args=['--disable-webgl', '--mute-audio', '--disable-gpu'])
    try:
        page = browser.new_page(offline=True, viewport=dict(width=390, height=844))
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: errors.append(r.url[:50]) if not r.url.startswith(('file:', 'data:')) else None)
        page.route(re.compile('^https?:'), lambda route: route.abort())
        page.goto((folder / 'film.html').as_uri())
        page.evaluate('window.filmReady')
        page.evaluate("""()=>{
          const c = document.querySelector('#film')
          if (document.querySelectorAll('canvas').length!==1 || c.width!==1600 || c.height!==900)
            throw Error('Expected one 1600x900 canvas')
          if (![...document.fonts].some(f=>f.status==='loaded'&&f.family==='Snow'))
            throw Error('Font not ready')
          const ctx=c.getContext('2d'), paint=ctx.fillText.bind(ctx)
          let words=[], time
          ctx.fillText=(str,x,y,...args)=>{
            const m=ctx.measureText(str)
            const matrix=ctx.getTransform()
            for(const dx of [-m.actualBoundingBoxLeft,m.actualBoundingBoxRight])
              for(const dy of [-m.actualBoundingBoxAscent,m.actualBoundingBoxDescent]){
                const p=matrix.transformPoint({x:x+dx,y:y+dy})
                if(p.x<5||p.x>1595||p.y<5||p.y>750)throw Error('Unsafe text at '+time+': '+str)
              }
            words.push(str)
            paint(str,x,y,...args)
          }
          window.show=t=>{
            time=t;words=[]
            if(drawFrame(t)?.then)throw Error('drawFrame must be synchronous')
            return words.join('|')
          }
          window.hash=async()=>{
            const pixels=ctx.getImageData(0,0,c.width,c.height).data
            const bytes=await crypto.subtle.digest('SHA-256',pixels)
            return Array.from(new Uint8Array(bytes)).join('-')
          }
          if(!c.toDataURL().startsWith('data:image/png;base64,'))throw Error('No export')
        }""")
        still = page.evaluate('hash()')
        page.wait_for_timeout(200)
        assert page.evaluate('hash()') == still
        assert 'Home checks pickup' in page.evaluate('show(3)')
        assert 'Layout preview' in page.evaluate('show(61.2)')
        assert 'No supervisor receipt' in page.evaluate('show(61.2)')
        # Deliberately distinct test markers: ensure source extraction, never a canned log.
        page.evaluate("""window.snowReceipt={rooms:[{linesOfProof:['unrelated PRIVATE'] }]}""")
        assert 'Layout preview' in page.evaluate('show(62)')
        page.evaluate("""window.snowReceipt.rooms[0]={
          linesOfProof:['TEST Landlock ruleset built [rules_applied:17 skipped:0] PRIVATE',
                        'TEST PROC:LAUNCH PRIVATE'],
          checks:{workRead:'EACCES'},control:{workRead:'readable'}
        }""")
        proof = page.evaluate('show(61.25)')
        for s in ('Recorded run', 'Time condensed', 'NVIDIA OpenShell', 'rules_applied:17',
                  'PROC:LAUNCH', 'allowed', 'EACCES'):
            assert s in proof, s
        assert 'PRIVATE' not in proof
        page.evaluate("delete window.snowReceipt.rooms[0].control")
        assert 'allowed' not in page.evaluate('show(62)')
        page.evaluate("delete window.snowReceipt")
        assert 'EACCES' not in page.evaluate('show(62)')
        expected = {7: ['15:30', '14:30'], 24: ['14:10–14:50'], 31: ['30 min'],
                    37: ['14:30–15:00'], 45: ['13:40–14:10'], 49: ['Owner approved'],
                    56: ['Home.ics', 'Work.ics'], 72: ['13:40', '14:10', '14:30', '14:50']}
        for t, labels in expected.items():
            frame = page.evaluate('t=>show(t)', t)
            assert all(label in frame for label in labels), (t, frame)
        times = [0, 4.91, 10.62, 18.625, 24.5, 24.5+1/30, 41.58, 54.93, 62.08, 72]
        frames = {t: page.evaluate('t=>{show(t);return hash()}', t) for t in times}
        assert len(set(frames.values())) == len(times)
        for t in reversed(times):
            assert frames[t] == page.evaluate('t=>{show(t);return hash()}', t)
        print('PASS file export, no autoplay, exact reverse seeks, preview, receipt filtering, story and SRT', flush=True)
        stride = 1 if full else 15
        ms = 0
        for first in range(0, 2160, 180):
            ms += page.evaluate("""([first,stride])=>{
              const begin=performance.now()
              const ctx=document.querySelector('canvas').getContext('2d')
              for(let i=first;i<first+180;i+=stride){
                show(i/30)
                if(ctx.getImageData(800,450,1,1).data[3]!==255)throw Error('Missing frame '+i)
              }
              return performance.now()-begin
            }""", [first, stride])
        assert not errors, errors
        print('PASS', 2160//stride, 'frames, text clear of captions, no external requests;',
              round(ms/1000, 2), 'seconds render + checks')
    finally:
        browser.close()
