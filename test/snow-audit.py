"""Exercise the fully offline audit report from saved evidence or an explicit run."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
import json,os,subprocess,sys

build="""
import {recordings} from './snow-day/evidence.mjs'
import {reportPage} from './snow-day/report.mjs'
import {writeFileSync} from 'node:fs'
const {sweep:trials,comparison,minimal}=recordings()
for(const [i,pair] of [null,comparison].entries())
  writeFileSync(process.argv[i+1],reportPage({kind:'claw-world/openshell-1',trials,pair}))
writeFileSync(process.argv[3],reportPage({kind:'claw-world/openshell-2',trials,pair:comparison,minimal}))
"""
def verify(file):
    r=subprocess.check_output(['node','scripts/verify-snow.mjs','--json',str(file)])
    return json.loads(r)['checks'][0]

with TemporaryDirectory() as tmp,sync_playwright() as pw:
    reports=list(map(Path,sys.argv[1:]))
    if not reports:
        reports=[Path(tmp)/f'{name}.html' for name in ['writer','agent','two-inputs']]
        subprocess.run(['node','--input-type=module','-e',build,*map(str,reports)],check=True)
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'))
    p=browser.new_page(offline=True)
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.on('console',lambda line:errors.append(line.text) if line.type=='error' else None)
    p.on('request',lambda req:errors.append(req.url[:20]) if not req.url.startswith(('file:','data:','blob:')) else None)
    q=p.locator
    for report in reports:
        label=verify(report)
        full='No model' not in label
        for width in [320,390,812,1280]:
            p.set_viewport_size(dict(width=width,height=844))
            p.goto(report.resolve().as_uri())
            p.evaluate('document.fonts.ready')
            assert q('#reader').is_visible()==full
            assert q('#date').inner_text().endswith(' UTC')
            assert q('img').evaluate('(i)=>i.naturalWidth')>0
            if full:
                assert q('#folder strong').all_text_contents()==['Read']*3+['Exposed']
                assert q('#files strong').all_text_contents()==['Read']*3+['Blocked']
                assert 'migration' in q('#wide').inner_text() and 'migration' in q('#narrow').inner_text()
                if 'three runs' in label:
                    assert q('#minimal strong').all_text_contents()==['Read','Blocked','Read','Blocked']
                    assert 'migration' in q('#least').inner_text()
                    if width in [1280,390]:
                        q('#reader').screenshot(path='screens/two-inputs-'+str(width)+'.png')
                q('#reader summary').click()
                assert 'background.txt · EACCES' in q('#reads').inner_text()
            assert q('#marks .extra').count()==7 and q('#marks .best').count()==1
            assert q('#marks span').count()==32
            wide=q('#fingerprint').inner_text()
            assert len(wide.split()[-1])==64
            q('button[value="3"]').focus()
            p.keyboard.press('Enter')
            assert wide==q('#fingerprint').inner_text() and 'just two keys' in q('#outcome').inner_text()
            q('button[value="1"]').click()
            assert q('#outcome').inner_text()=='Write blocked' and not q('#fingerprint').inner_text()
            q('main section:last-child summary').click()
            assert 'PROC:LAUNCH' in q('#writer').inner_text()
            assert p.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
            if width==390:
                for mask in range(32):
                    for k in [1,2,4,8,16]:
                        q(f'input[value="{k}"]').set_checked(bool(mask&k))
                    assert q('#trial').inner_text().lower().startswith(f'trial {mask+1} / 32 ')
                    assert q('#fingerprint').inner_text()==(wide if mask&3==3 else '')
                    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
                with p.expect_download() as d:
                    q('#save').click()
                file=Path(tmp)/d.value.suggested_filename
                d.value.save_as(file)
                assert verify(file)==label
            print(width,label)
        assert not errors,errors
    browser.close()
