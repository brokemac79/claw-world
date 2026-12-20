"""Offline check of the four-file verifier, with synthetic inputs only."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
out=Path('screens/snow')
out.mkdir(exist_ok=True)
filmed=Path('snow-day/runs/filmed')
filedata=[(name,(filmed/name).read_bytes()) for name in
    ['private-day.json','home.ics','work.ics','release-review.md']]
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
        q('#sample-files summary').click()
        for i,(name,payload) in enumerate(filedata):
            with p.expect_download() as item:q('#sample-files a').nth(i).click()
            assert item.value.suggested_filename==name
            assert item.value.path().read_bytes()==payload
        q('#sample-files summary').click()
        review=p.get_by_role('button',name='Save the example’s interactive Work review')
        with p.expect_download() as saved: review.click()
        assert '"example":true' in saved.value.path().read_text('utf8')
        choose('time')
        expect(q('#sample-files')).to_be_hidden()
        expect(review).to_have_count(0)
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
        expect(q('#case-caption')).to_have_text('Check my files')
        expect(q('#which-run')).to_be_hidden()
        expect(q('#sample-files')).to_be_hidden()
        expect(review).to_have_count(0)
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
