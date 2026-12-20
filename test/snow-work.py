"""Review a fictional packet from Snow Day offline. No repository or external calls."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright,expect
import os

out=Path('screens/snow')
out.mkdir(exist_ok=True,parents=True)
source=Path('screens/Claw-World-Play.html').resolve()
with TemporaryDirectory() as tmp,sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
    p=b.new_page(offline=True,reduced_motion='reduce')
    errors=[]
    p.set_default_timeout(8000)
    p.on('pageerror',lambda e:errors.append(str(e)[:150]))
    p.on('console',lambda e:errors.append(e.text[:120]) if e.type=='error' else None)
    p.on('request',lambda r:errors.append(r.url[:45]) if not r.url.startswith(('file:','data:','blob:')) else None)
    q=p.locator
    p.goto(source.as_uri())
    for key in ['#enter-week','[data-files=week]','[data-alter=clean]']:
        q(key).click()
    expect(q('#file-status')).to_have_text('All four agree')
    files=[]
    for i in range(2):
        with p.expect_download() as d:
            p.get_by_role('button',name='Save the example’s interactive Work review').click()
        path=Path(tmp)/('sample'+str(i)+'.html')
        d.value.save_as(path)
        files.append(path.as_uri())
    for w,h in [(320,568),(390,844),(812,390),(1280,800)]:
        p.set_viewport_size(dict(width=w,height=h))
        p.goto(files[0])
        expect(q('#title')).to_have_text('Migration review')
        expect(q('#slot')).to_contain_text('13:13–13:43')
        expect(q('article')).to_have_count(5)
        for mark,i in [('checked',0),('flagged',1)]:
            q('button[value='+mark+']').nth(i).press('Enter')
        expect(q('#headline')).to_have_text('Follow-up needed')
        expect(q('#totals')).to_have_text('1 checked · 1 flagged · 3 open')
        p.evaluate('scrollTo(0,0)')
        p.screenshot(path=out/('work-'+str(w)+'.png'),full_page=True)
        with p.expect_download() as d:q('#save').click()
        update=d.value.path().read_bytes()
        assert all(s not in update for s in [b'14:35',b'pickup',b'inbox',b'14:52',b'14:18',b'notice'])
        assert b'[Follow up] Test the return path' in update
        def load(content):
            with p.expect_file_chooser() as picker:q('#resume').click()
            picker.value.set_files(dict(name='personal-notes.md',buffer=content,mimeType='text/markdown'))
        p.reload()
        expect(q('#totals')).to_have_text('0 checked · 0 flagged · 5 open')
        load(update)
        expect(q('#restore')).to_be_focused()
        q('button[value=checked]').nth(2).click()
        expect(q('#restore')).to_be_hidden()
        load(update.replace(b'\n',b'\r\n'))
        # File decoding and validation finish asynchronously. Wait for the
        # replacement prompt before pressing Enter on its focused button.
        expect(q('#restore')).to_be_focused()
        expect(q('#message')).to_contain_text('1 checked · 1 flagged · 3 open')
        expect(q('#totals')).to_have_text('1 checked · 0 flagged · 4 open')
        q('#restore').press('Enter')
        expect(q('#totals')).to_have_text('1 checked · 1 flagged · 3 open')
        for bad in [update+b'PRIVATE-SENTINEL',b'x'*16385,update.replace(b'[Checked]',b'[Open]')]:
            load(bad)
            expect(q('#message')).to_contain_text('unchanged')
            expect(q('#totals')).to_have_text('1 checked · 1 flagged · 3 open')
            assert 'PRIVATE-SENTINEL' not in q('body').inner_text()
        for button in q('button[value=checked]').all():button.click()
        expect(q('#headline')).to_have_text('All steps marked')
        q('details summary').click()
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        p.goto(files[1])
        load(update)
        expect(q('#message')).to_contain_text('unchanged')
        expect(q('#restore')).to_be_hidden()
        assert not errors,errors
        print('PASS',w,'offline review, follow-up, progress restore, invalid file and different project refused')
    b.close()
