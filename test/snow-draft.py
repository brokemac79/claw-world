"""Use a temporary commit and open the private draft entirely offline."""
from pathlib import Path
from datetime import date, timedelta

import os,subprocess,tempfile,shutil
from urllib.parse import urlparse
from urllib.request import url2pathname
from playwright.sync_api import sync_playwright,expect

selected_day = (date.today() + timedelta(days=7)).isoformat()
stamp = selected_day.replace('-', '')
out=Path('screens/snow')
out.mkdir(exist_ok=True,parents=True)
with tempfile.TemporaryDirectory(prefix='snow-draft-') as temp:
    repo=Path(temp)/'Sample checkout'
    repo.mkdir()
    def git(*args):
        return subprocess.check_output(['git','-c','user.name=Tester','-c','user.email=test@example.invalid',
            '-c','commit.gpgSign=false',*args],cwd=repo).decode().strip()
    git('init','-q','-b','main')
    (repo/'Z-PRIVATE-01.sql').write_text('Z-PRIVATE-02',encoding='utf8')
    (repo/'manual.md').write_text('Z-PRIVATE-03',encoding='utf8')
    git('add','.')
    git('commit','-qm','Z-PRIVATE-04')
    head=git('rev-parse','HEAD')
    cmd=['node','scripts/snow-launch.mjs','--draft',str(repo),'--pickup','14:35',
        '--walk','17','--date',selected_day,'--earliest','09:00','--deadline','15:12']
    def launch(*more):
        return subprocess.run(cmd+list(more),capture_output=True,text=True,encoding='utf8')
    check=launch('--check')
    assert check.returncode==0 and 'file:///' not in check.stdout
    for more in [['--today',str(repo)],['--keys'],['--release',str(repo)],['--light'],['--live']]:
        assert launch(*more,'--check').returncode!=0
    r=launch()
    assert r.returncode==0,r.stderr
    source=Path(url2pathname(urlparse(r.stdout.strip().splitlines()[-1]).path))
    assert source.parent.resolve()==Path('screens').resolve() and source.name.startswith('Claw-World-Draft-')
    data=source.read_text(encoding='utf8')
    assert "connect-src 'none'" in data and head not in data and 'Z-PRIVATE-' not in data
    assert 'Sample checkout' not in data and 'file:///' not in data
    portable=Path(temp)/'Separate file.html'
    shutil.copyfile(source,portable)
    source.unlink()
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
        for w,h in [(1280,800),(320,568),(812,390),(390,844)]:
            p=b.new_page(viewport={'width':w,'height':h},timezone_id='UTC',accept_downloads=True,offline=True)
            errors=[]
            p.on('pageerror',lambda e:errors.append(str(e)[:100]))
            p.on('console',lambda m:errors.append(m.text[:160]) if m.type=='error' else None)
            p.on('request',lambda r:errors.append(r.url[:64]) if r.url.startswith(('http:','https:')) else None)
            p.set_default_timeout(7000)
            q=p.locator
            def check_screen(label):
                assert p.evaluate("document.documentElement.scrollWidth <= innerWidth"),label
                assert q('#draftNote').is_visible() and not q('#waiting').is_visible()
                assert not q('.proof:visible').count()
                p.screenshot(path=out/f'draft-{label}-{w}.png',full_page=True)
            p.goto(portable.as_uri())
            expect(q('#length')).to_have_value('30')
            expect(q('#estimate')).to_contain_text('migration')
            expect(q('#pickup')).to_have_value('14:35')
            check_screen('start')
            q('#date').fill('2001-01-02')
            q('#find').click()
            expect(q('#error')).to_contain_text('has passed')
            expect(q('#links a')).to_have_count(0)
            q('#tomorrow').click()
            expect(q('#date')).to_have_value((date.today()+timedelta(days=1)).isoformat())
            expect(q('#later')).to_be_hidden()
            q('#date').fill(selected_day)
            q('#length').fill('0')
            q('#find').click()
            expect(q('#length')).to_be_focused()
            q('#length').fill('30')
            q('#meetings').fill('14:20-14:40')
            q('#find').click()
            expect(q('#error')).to_contain_text('overlaps')
            q('#meetings').fill('10:10-10:45')
            ics='\r\n'.join(['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','UID:Z-PRIVATE-ID',
                'SUMMARY:Z-PRIVATE-TITLE',f'DTSTART:{stamp}T134300',f'DTEND:{stamp}T140000','END:VEVENT','END:VCALENDAR',''])
            q('#calendar').set_input_files(dict(name='Z-PRIVATE-FILE.ics',mimeType='text/calendar',buffer=ics.encode()))
            expect(q('#busyNote')).to_contain_text('13:43')
            tomorrow = (date.fromisoformat(selected_day) + timedelta(days=1)).strftime('%Y%m%d')
            freebusy = '\r\n'.join(['BEGIN:VCALENDAR','VERSION:2.0','METHOD:PUBLISH','BEGIN:VFREEBUSY',
                'UID:Z-PRIVATE-BUSY', f'DTSTAMP:{stamp}T070000Z', f'DTSTART:{stamp}T000000Z',
                f'DTEND:{tomorrow}T000000Z','ORGANIZER:mailto:Z-PRIVATE@example.invalid',
                f'FREEBUSY:{stamp}T131000Z/PT40M','END:VFREEBUSY','END:VCALENDAR',''])
            with p.expect_file_chooser() as choose:
                q('#chooseExtra').click()
            choose.value.set_files(dict(name='Z-PRIVATE-EXTRA.ifb', mimeType='text/calendar',buffer=freebusy.encode()))
            expect(q('#extraNote')).to_contain_text('13:10')
            assert 'Z-PRIVATE' not in p.locator('body').inner_text()
            check_screen('both')
            q('#find').click()
            expect(q('#timeline')).to_contain_text('12:40')
            q('#compare-walk').click()
            expect(q('#trip-original')).to_contain_text('12:40')
            q('#trip-limits [value="7"]').click()
            expect(q('#trip-result')).to_contain_text('After pickup')
            q('#trip-limits [value="8"]').click()
            expect(q('#trip-result')).to_contain_text('12:40')
            assert 'Z-PRIVATE' not in q('#walk-test').inner_text()
            q('#trip-exit').click()
            expect(q('#walk')).to_have_value('17')
            expect(q('#links a')).to_have_count(0)
            q('#decline').click()
            q('#removeExtra').click()
            expect(q('#busyNote')).to_contain_text('13:43')
            q('#find').click()
            expect(q('#timeline')).to_contain_text('13:13')
            expect(q('#review h2')).to_have_text('Proposed plan')
            expect(q('#work-card')).to_be_hidden()
            expect(q('#limit')).to_be_hidden()
            expect(q('#links a')).to_have_count(0)
            check_screen('review')
            q('#decline').click()
            q('#length').fill('45')
            q('#find').click()
            expect(q('#timeline')).to_contain_text('12:58')
            q('#approve').click()
            expect(q('#links a')).to_have_count(3)
            check_screen('files')
            files={}
            for link in q('#links a').all():
                with p.expect_download() as item:link.click()
                d=item.value
                files[d.suggested_filename]=d.path().read_bytes()
            assert sorted(files)==['home.ics','release-review.md','work.ics']
            assert f'DTSTART:{stamp}T125800\r\n'.encode() in files['work.ics']
            assert f'DTSTART:{stamp}T141800\r\n'.encode() in files['home.ics']
            assert b'45 min' in files['release-review.md'] and b'custom duration' in files['release-review.md']
            for name,body in files.items():
                assert b'Z-PRIVATE-' not in body and b'10:10' not in body
                if name!='home.ics':assert b'pickup' not in body.lower() and b'14:35' not in body
            with p.expect_download() as event:q('#work-save').click()
            sheet=event.value.path().read_text('utf8')
            assert '12:58–13:43' in sheet and '"duration":45' in sheet
            assert all(s not in sheet for s in [head,'14:35','14:52','Z-PRIVATE-','10:10','10:45'])
            q('#restart').click()
            expect(q('#work-card')).to_be_hidden()
            expect(q('#links a')).to_have_count(0)
            p.reload()
            expect(q('#length')).to_have_value('30')
            expect(q('#meetings')).to_have_value('')
            assert not errors,errors
            p.close()
            print('PASS',w,'portable offline draft, conflict, CTAs, import, decline, custom duration and downloads')
        b.close()
    assert git('rev-parse','HEAD')==head and git('status','--porcelain')==''
