"""Play the actual practice kit with the offline planner and verify all ten events."""
from datetime import date, datetime, timedelta
import json, os, re, shutil, subprocess, sys
from pathlib import Path
from tempfile import TemporaryDirectory
from urllib.parse import urlparse
from urllib.request import url2pathname
from playwright.sync_api import sync_playwright, expect

def local(uri):
    url = urlparse(uri)
    assert url.scheme == 'file' and not url.netloc
    return Path(url2pathname(url.path)).resolve()

def exercise(folder):
    files = sorted((folder/'Practice inputs').iterdir())
    assert len(files) == 3
    html = folder/'Claw-World-Week.html'
    instructions = (folder/'OPEN FIRST.txt').read_text('utf8')
    monday = date.fromisoformat(re.findall(r'\d{4}-\d\d-\d\d', instructions)[0])
    assert monday.weekday() == 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--disable-webgl'])
        for width, height, zone in [(320,568,'Asia/Tokyo'), (390,844,'America/New_York'),
                                    (812,375,'Australia/Sydney'), (1280,720,'Europe/London')]:
            p = browser.new_page(offline=True, timezone_id=zone, accept_downloads=True,
                viewport={'width':width,'height':height}, reduced_motion='reduce', has_touch=width<900)
            p.set_default_timeout(12000)
            p.clock.set_fixed_time(str(monday-timedelta(days=4))+'T09:00:00Z')
            errors = []
            p.on('pageerror', lambda e: errors.append(str(e)))
            p.on('request', lambda r: errors.append('network') if r.url.startswith(('http:', 'https:')) else None)
            p.goto(html.as_uri())
            q = p.locator
            with p.expect_file_chooser() as fc:
                q('#week-open-set').click()
            fc.value.set_files(files if width <= 390 else files[::-1])
            expect(q('#week-set-date')).to_have_value(str(monday))
            expect(q('#week-set-days [data-review]')).to_have_count(2)
            expect(q('#week-set-apply')).to_contain_text('review 2 days')
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
            q('#week-set-apply').click()
            for i, time in [(1,'12:50'),(3,'12:45')]:
                expect(q('#week-downloads a')).to_have_count(0)
                choice = q('.wd').nth(i).locator('.window-choice').first
                expect(choice).to_be_focused()
                expect(choice).to_contain_text(time)
                choice.press('Enter')
            expect(q('#week-overlap')).to_contain_text('20m on both')
            expect(q('#week-downloads a')).to_have_count(2)
            for i, slots in enumerate([['1525']*5,['1420','1250','1420','1245','1420']]):
                with p.expect_download() as dl:
                    q('#week-downloads a').nth(i).click()
                body = dl.value.path().read_text('utf8')
                assert 'practice-' not in body and 'SUMMARY:Fictional' not in body
                assert body.count('BEGIN:VEVENT') == 5
                assert ('pickup' if i else 'release') not in body.lower()
                times = []
                for offset, value in enumerate(slots):
                    start = datetime.combine(monday + timedelta(days=offset),datetime.strptime(value,'%H%M').time())
                    end = start + timedelta(minutes=40 if i else 35)
                    times.extend(x.strftime('%Y%m%dT%H%M%S') for x in (start,end))
                assert re.findall(r'DT(?:START|END):(\d{8}T\d{6})',body) == times
            assert not errors, errors
            assert p.evaluate('!localStorage.length && !sessionStorage.length')
            assert p.evaluate('document.documentElement.scrollWidth <= innerWidth')
            p.context.close()
            print('PASS',width,zone,'two choices, 10 local events, overlap once, no requests or stored plan',flush=True)
        browser.close()

if __name__ == '__main__':
    if len(sys.argv) == 2:
        exercise(Path(sys.argv[1]).resolve())
    else:
        with TemporaryDirectory(prefix='Practice at home ') as where:
            env = dict(os.environ, TMP=where, TEMP=where, TMPDIR=where)
            cmd = [shutil.which('npm.cmd' if os.name=='nt' else 'npm'),'run','--silent','week:practice']
            report = json.loads(subprocess.check_output(cmd,env=env,timeout=120))
            assert report['mode']=='offline' and report['inputs']=='fictional'
            folder = local(report['folder'])
            assert folder.parent==Path(where).resolve()
            assert local(report['week'])==folder/'Claw-World-Week.html'
            assert local(report['guide'])==folder/'OPEN FIRST.txt'
            assert report['monday'] in report['first']
            assert report['first'] in local(report['guide']).read_text('utf8')
            exercise(folder)
