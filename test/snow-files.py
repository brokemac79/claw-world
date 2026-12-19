"""Offline check of the four-file verifier, with synthetic inputs only."""
import json,os,subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
out=Path('screens/snow')
out.mkdir(exist_ok=True)
receipt=json.loads(Path('snow-day/runs/example-day.json').read_bytes())
brief=subprocess.check_output(['node','--input-type=module','-e',"""import {exampleDay} from './snow-day/evidence.mjs'
import {inspectPlan} from './snow-day/day-check.mjs'
process.stdout.write(inspectPlan(exampleDay()).brief)"""])
filedata=[('private-day.json',json.dumps(receipt).encode()),('home.ics',receipt['rooms'][2]['event'].encode()),
    ('work.ics',receipt['rooms'][3]['event'].encode()),('release-review.md',brief)]
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    for width,height in [(1280,800),(320,568),(812,390)]:
        p=b.new_page(offline=True,viewport=dict(width=width,height=height),reduced_motion='reduce')
        p.set_default_timeout(8000)
        errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('request',lambda r:errors.append(r.url[:64]) if r.url.startswith(('http:','https:')) else None)
        p.goto(Path('screens/Claw-World-Play.html').resolve().as_uri())
        q=p.locator
        q('#enter-week').click()
        q('[data-files=week]').click()
        expect(q('#file-heading')).to_be_focused()
        def choose(kind):
            q('[data-alter='+kind+']').click()
        def result(label):
            expect(q('#file-status')).to_have_text(label)
            assert p.evaluate("document.querySelector('.book-scroll').scrollWidth<=document.querySelector('.book-scroll').clientWidth+1")
        choose('clean')
        result('All four agree')
        choose('time')
        result('Check before importing')
        expect(q('[data-check=bad]')).to_contain_text('Work calendar')
        p.screenshot(path=out/f'files-{width}.png')
        choose('access')
        result('Stop here')
        def pick(files):
            q('#file-pick').set_input_files([dict(name=name,buffer=data,mimeType='application/octet-stream') for (name,data) in files])
            assert q('#file-pick').input_value()==''
        pick(filedata[::-1])
        result('All four agree')
        pick([('private-day (2).json',filedata[0][1])]+filedata[1:])
        result('All four agree')
        pick(filedata[:2])
        result('Select one complete set')
        pick(filedata[1:]+[filedata[-1]])
        result('Select one complete set')
        pick([(filedata[0][0],b'x'*262145)]+filedata[1:])
        result('Select one complete set')
        for i in range(4):
            changed=filedata.copy()
            changed[i]=(changed[i][0],changed[i][1]+b'PRIVATE_STRING')
            pick(changed)
            result('Stop here' if i==0 else 'Check before importing')
            assert 'PRIVATE_STRING' not in p.locator('body').inner_text()
        pick(filedata)
        result('All four agree')
        q('#file-back').click()
        expect(q('[data-files=week]')).to_be_focused()
        q('[data-files=week]').click()
        result('Choose four files')
        p.keyboard.press('Escape')
        for key in ['trigger','investigate','inspect-lock']:
            q('#'+key).click()
        q('[data-view=audit]').click()
        q('[data-files=audit]').click()
        choose('clean')
        result('All four agree')
        q('#file-back').click()
        expect(q('[data-files=audit]')).to_be_focused()
        assert not errors,errors
        print('PASS',width,'offline, four files, examples, suffix, duplicates, size cap, changes, focus',flush=True)
        p.close()
    b.close()
