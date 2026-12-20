"""Opt-in live end-to-end check with a temporary repository and fictional calendar."""
import json
import os
import subprocess
import tempfile
import sys
from pathlib import Path
from datetime import date, timedelta
from playwright.sync_api import sync_playwright, expect

selected_day = (date.today() + timedelta(days=7)).isoformat()
stamp = selected_day.replace('-', '')
notice = '--notice' in sys.argv
change = '--change' in sys.argv

out = Path('screens/snow')
out.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory(prefix='snow-owner-') as temp:
    repo = Path(temp) / 'Private project'
    repo.mkdir()

    def git(*args):
        return subprocess.check_output(['git', '-c', 'user.name=Test', '-c', 'user.email=test@example.invalid',
            '-c', 'commit.gpgSign=false', *args], cwd=repo).decode().strip()

    git('init', '-q', '-b', 'main')
    (repo / 'private-example.sql').write_text('SECRET-DEMO', encoding='utf-8')
    (repo / 'manual.md').write_text('NO-FILE-CONTENT', encoding='utf-8')
    git('add', '.')
    git('commit', '-qm', 'private title')
    head = git('rev-parse', 'HEAD')
    args = ['node', 'scripts/snow-launch.mjs', '--today', str(repo), '--pickup', '15:30' if notice else '14:35', '--walk', '17',
            '--earliest', '09:00', '--deadline', '15:12', '--date', selected_day]
    subprocess.run(args + ['--check'], check=True)
    proc = subprocess.Popen(args, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, text=True, encoding='utf-8')
    try:
        url = next(s.strip() for s in proc.stdout if s.startswith('http://127.0.0.1:'))
        origin = url.split('/#')[0]
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None)
            p = browser.new_page(viewport={'width':1280,'height':800}, accept_downloads=True)
            errors = []
            sent = []
            p.on('pageerror', lambda e: errors.append(str(e)[:150]))
            p.on('console', lambda m: errors.append(m.text[:140]) if m.type=='error' and '404' not in m.text else None)

            def guard(route):
                req = route.request
                if req.url not in [origin+'/',origin+'/today'] and not req.url.startswith(('data:','blob:')):
                    errors.append('Unexpected connection')
                    return route.abort()
                if req.method == 'POST':
                    sent.append(req.post_data)
                route.continue_()

            p.route('**/*', guard)
            p.goto(url)
            q = p.locator
            expect(q('#edit')).to_be_visible()
            # Record just the number of visible request labels per desk. Events
            # may arrive together on a fast machine, so avoid timing snapshots.
            p.evaluate("""() => {
              window.observed = {home:0,work:0}
              for (const id of ['schoolMessage','progress']) {
                const el = document.getElementById(id)
                new MutationObserver(entries => {
                  for (const e of entries) for (const item of e.addedNodes) {
                    if (!item.classList?.contains('requests')) continue
                    const side = item.textContent.includes('Pickup') ? 'home' : 'work'
                    observed[side] = Math.max(observed[side], item.querySelectorAll('.sent').length)
                  }
                }).observe(el, {childList:true})
              }
            }""")
            assert '#' not in p.url
            expect(q('#walk')).to_have_value('17')
            expect(q('#changes')).to_contain_text('database')
            if notice:
                expect(q('#pickup')).to_have_value('15:30')
                q('#schoolOpen').click()
                q('#schoolText').fill('Office confirms pickup 14:10 or 14:35.')
                expect(q('#schoolRead')).to_be_disabled()
                expect(q('#find')).to_be_disabled()
                q('#schoolText').fill('Hello HIDDEN-SENDER! Usual dismissal at 15:30. Due to snow the office confirms early pickup at 2:35 pm. Bus leaves at 14:10. Staff contact HIDDEN-EMAIL@example.invalid.')
                expect(q('#extract')).to_contain_text('14:35')
                assert 'HIDDEN-' not in q('#extract').inner_text()
                p.screenshot(path=out/'school-extract.png',full_page=True)
                q('#schoolRead').click()
                expect(q('#schoolMessage')).to_contain_text('Home')
                expect(q('#schoolUse')).to_be_visible(timeout=560000)
                assert p.evaluate('observed.home')==3
                expect(q('#schoolUse')).to_have_text('Use 14:35')
                expect(q('#pickup')).to_have_value('15:30')
                p.set_viewport_size({'width':320,'height':620})
                p.screenshot(path=out/'school-suggest.png',full_page=True)
                assert not p.evaluate('document.documentElement.scrollWidth>innerWidth')
                p.set_viewport_size({'width':1280,'height':800})
                q('#schoolUse').click()
                expect(q('#pickup')).to_have_value('14:35')
                expect(q('#schoolText')).to_have_value('')
                print('PASS checked timing extract, personal text withheld, old pickup unchanged until acceptance',flush=True)
            else:
                q('#meetings').fill('14:20-14:45')
                q('#find').click()
                expect(q('#error')).to_contain_text('overlaps')
                expect(q('#links a')).to_have_count(0)
            q('#meetings').fill('10:10-10:45')
            ics = '\r\n'.join(['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','UID:HIDDEN-ID',
                'SUMMARY:HIDDEN-TITLE',f'DTSTART:{stamp}T134300',f'DTEND:{stamp}T140000','END:VEVENT','END:VCALENDAR',''])
            q('#calendar').set_input_files(dict(name='HIDDEN-FILE.ics',mimeType='text/calendar',buffer=ics.encode()))
            expect(q('#busyNote')).to_contain_text('13:43')
            extra = ics.replace('HIDDEN-ID','HIDDEN-EXTRA').replace('134300','111600').replace('140000','112600')
            q('#extraCalendar').set_input_files(dict(name='HIDDEN-SECOND.ics',mimeType='text/calendar',buffer=extra.encode()))
            expect(q('#extraNote')).to_contain_text('11:16')
            p.screenshot(path=out/'today-times.png',full_page=True)
            q('#find').click()
            expect(q('#progress')).to_contain_text('Work' if notice else 'Home',timeout=30000)
            p.screenshot(path=out/'today-planning.png',full_page=True)
            print('PASS Home answer reused, import, Work started' if notice else 'PASS real page, conflict blocked before inference, import, Home started',flush=True)
            expect(q('#review')).to_be_visible(timeout=1550000)
            assert p.evaluate('observed')=={'home':3,'work':2}
            print('PASS Home requested three inputs and Work requested just two',flush=True)
            expect(q('#timeline')).to_contain_text('13:13')
            expect(q('#timeline')).to_contain_text('14:52')
            expect(q('#gap')).to_contain_text('18 min free')
            expect(q('#gap')).to_contain_text('17 min busy')
            expect(q('#reviewProof')).to_contain_text('2 allowed · 16 denied · 5 agent reads')
            expect(q('#links a')).to_have_count(0)
            p.screenshot(path=out/'today-review.png',full_page=True)
            p.set_viewport_size({'width':320,'height':640})
            p.screenshot(path=out/'today-phone.png',full_page=True)
            assert not p.evaluate('document.documentElement.scrollWidth>innerWidth')
            if change:
                # Simulate a new docs-only commit after Work has proposed a
                # migration. Only the test fixture writes to this checkout.
                (repo/'manual.md').write_text('HIDDEN-CHANGE', encoding='utf-8')
                git('add','manual.md')
                git('commit','-qm','HIDDEN-SECOND-TITLE')
                head=git('rev-parse','HEAD')
                q('#approve').click()
                expect(q('#revision')).to_be_visible(timeout=30000)
                expect(q('#beforeCost')).to_contain_text('30 min · migration')
                expect(q('#afterCost')).to_contain_text('10 min · copy')
                expect(q('#links a')).to_have_count(0)
                expect(q('#find')).to_be_disabled()
                p.screenshot(path=out/'today-update.png',full_page=True)
                assert not p.evaluate('document.documentElement.scrollWidth>innerWidth')
                q('#adopt').press('Enter')
                expect(q('#revision')).to_be_hidden(timeout=30000)
                expect(q('#changes')).to_have_text('1 × documentation')
                expect(q('#meetings')).to_have_value('10:10-10:45')
                expect(q('#busyNote')).to_contain_text('13:43')
                expect(q('#extraNote')).to_contain_text('11:16')
                expect(q('#links a')).to_have_count(0)
                print('PASS approval stopped at changed HEAD, latest chosen, import retained',flush=True)
                q('#find').click()
                expect(q('#review')).to_be_visible(timeout=1550000)
                expect(q('#timeline')).to_contain_text('15:02')
                expect(q('#timeline')).to_contain_text('15:12')
                expect(q('#links a')).to_have_count(0)
                p.screenshot(path=out/'today-updated.png',full_page=True)
            q('#approve').click()
            expect(q('#links a')).to_have_count(4,timeout=220000)
            p.set_viewport_size({'width':1280,'height':800})
            expect(q('#fileProof')).to_contain_text('6 allowed · 30 denied · 5 agent reads')
            p.screenshot(path=out/'today-complete.png',full_page=True)
            downloads = Path(temp) / 'downloads'
            downloads.mkdir()
            for link in q('#links a').all():
                with p.expect_download() as item:
                    link.click()
                d = item.value
                assert d.suggested_filename in ['home.ics','work.ics','private-day.json','release-review.md']
                d.save_as(downloads/d.suggested_filename)
            check = ['node','scripts/verify-snow.mjs',str(downloads)]
            subprocess.run(check, check=True)
            with p.expect_download() as event:q('#work-save').click()
            sheet=event.value.path().read_text('utf8')
            assert ('15:02–15:12' if change else '13:13–13:43') in sheet
            assert all(s not in sheet for s in [head,'14:35','14:52','HIDDEN-','10:10','10:45','private-example','SECRET-DEMO'])
            assert ('"check":"copy"' if change else '"check":"migration"') in sheet
            print('PASS saved a separate review sheet for the approved revision, no Home inputs',flush=True)
            receipt = (downloads/'private-day.json').read_text()
            assert json.loads(receipt)['head'] == head
            current = json.loads(receipt)
            assert current['version'] == 3
            assert current['rooms'][1]['trace']['reads'] == ['release.txt','handbook.txt']
            assert 'busy.json' not in receipt
            plans = [json.loads(body)['input'] for body in sent if json.loads(body)['op']=='plan']
            # The first conflict check happens before either calendar is chosen.
            if not notice:
                assert plans[0]['meetings']=='14:20-14:45' and plans[0]['imported']==[]
                plans=plans[1:]
            assert len(plans)==(2 if change else 1)
            assert all(plan['meetings']=='10:10-10:45' and plan['imported']==[[676,686],[823,840]] for plan in plans)
            if change:
                assert json.loads(receipt)['work']=={'start':'15:02','end':'15:12'}
                assert [json.loads(body)['op'] for body in sent][-5:]==['plan','decide','adopt','plan','decide']
                assert 'migration' not in (downloads/'release-review.md').read_text(encoding='utf-8')
                assert json.loads(receipt)['counts']['storage']==0
            for marker in ['HIDDEN-', 'private-example', 'NO-FILE-CONTENT', 'SECRET-DEMO', 'private title']:
                assert marker not in receipt and all(marker not in body for body in sent)
            # The UTC supervisor timestamps can contain the same digits as
            # a hand-entered meeting. Only compare the non-clock fields.
            nonclock = json.loads(receipt)
            for room in nonclock['rooms']:
                room.pop('linesOfProof')
            for key in ('approved','reviewed'):
                nonclock.pop(key)
            assert '10:10' not in json.dumps(nonclock) and '10:45' not in json.dumps(nonclock)
            if notice and not change:
                records = [json.loads(body) for body in sent]
                assert [r['op'] for r in records] == ['open','notice','plan','decide']
                assert set(records[1]) == {'op','lines','walk'}
                assert 'source' in records[2] and 'lines' not in records[2]
                assert all('bus' not in body for body in sent[2:])
            assert git('rev-parse','HEAD')==head and not git('status','--porcelain')
            def recheck(code):
                trial = subprocess.run(check+['--checkout',str(repo),'--json'],capture_output=True)
                assert trial.returncode == code and not trial.stderr
                result = json.loads(trial.stdout)
                assert result['filesConsistent'] and result['consistent'] == (code == 0)
                for token in [head, selected_day, 'HIDDEN-', 'private-example', repo.name, '14:35']:
                    assert token not in trial.stdout.decode('utf-8')
                return result['comparison']
            assert recheck(0)['status']=='match'
            # Only the isolated test writes commits. Repeat the same path
            # categories first, then change the recommended review duration.
            (repo/'manual.md').write_text('HIDDEN-THIRD',encoding='utf-8')
            if not change:
                (repo/'private-example.sql').write_text('HIDDEN-CHANGE',encoding='utf-8')
            git('commit','-qam','HIDDEN-SAME')
            same = recheck(2)
            assert same['changes']==['head'] and same['then']==same['now']
            (repo/'private-example.sql' if change else repo/'manual.md').write_text('HIDDEN-FOURTH',encoding='utf-8')
            git('commit','-qam','HIDDEN-OTHER')
            changed = recheck(2)
            assert changed['changes']==['head','categories']
            assert changed['then']['minutes']==(10 if change else 30)
            assert changed['now']['minutes']==(30 if change else 10)
            assert not git('status','--porcelain')
            print('PASS saved plan matched, then stopped on a new commit with identical counts and a new estimate',
                  changed['then']['minutes'],'to',changed['now']['minutes'],flush=True)
            (downloads/'release-review.md').write_text('changed', encoding='utf-8')
            assert subprocess.run(check, capture_output=True).returncode==1
            assert not errors,errors
            browser.close()
            print('PASS real 4-role run, 320px approval, all files, altered checklist rejected, no unexpected Git writes')
    finally:
        proc.terminate()
        proc.wait(timeout=20)
