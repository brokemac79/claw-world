"""Build and test an offline HQ replay. Pass a trusted --audit --live HTML file
to repeat on a fresh recording or omit it to exercise bundled recordings."""
import sys,os,tempfile,json,subprocess
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import url2pathname
from playwright.sync_api import sync_playwright,expect

out=Path('screens')
out.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    work=Path(tmp)
    sample=work/'recordings.html'
    def example(live=True):
        subprocess.run(['node','--input-type=module','-e',"""
        import {recordings} from './snow-day/evidence.mjs'
        import {reportPage} from './snow-day/report.mjs'
        import {writeFileSync} from 'node:fs'
        const {sweep:trials, comparison:pair, minimal}=recordings()
        const d=process.argv[2]==='yes'?{kind:'claw-world/openshell-2',trials,pair,minimal}
          :{kind:'claw-world/openshell-1',trials,pair:null}
        writeFileSync(process.argv[1],reportPage(d))
        """,str(sample),'yes' if live else 'no'],check=True)
    def launch(path):
        return subprocess.run(['node','scripts/replay-audit.mjs',str(path)],text=True,capture_output=True,encoding='utf8')
    example(False)
    assert launch(sample).returncode!=0
    example()
    src=Path(sys.argv[1]) if len(sys.argv)>1 else sample
    original=src.read_bytes()
    source=original.decode('utf8')
    report=json.loads(source.split('<script id="results" type="application/json">')[1].split('</script>')[0])
    assert report['kind']=='claw-world/openshell-2'
    runs={**report['pair'],'minimal':report['minimal']}
    for change in (original+b'<!-- PRIVATE -->',original.replace(b'"denied":true',b'"denied":false',1),
                   original.replace(b'"minutes":30',b'"minutes":20',1)):
        assert change!=original
        altered=work/'edit.html'
        altered.write_bytes(change)
        test=launch(altered)
        assert test.returncode==1 and 'PRIVATE' not in test.stderr and not test.stdout
    print('PASS rejects changed report, permission and minutes, and writer-only input')
    result=launch(src)
    assert result.returncode==0,result.stderr
    assert original==src.read_bytes()
    replay=Path(url2pathname(urlparse(result.stdout.strip().splitlines()[-1]).path))
    assert replay!=src and replay.name=='Claw-World-OpenShell-Replay.html'
    def check(path):
        return subprocess.run(['node','scripts/replay-audit.mjs','--check',str(path)],capture_output=True)
    assert check(replay).returncode==0
    def check_pair(report_path,replay_path,valid):
        result=subprocess.run(['node','scripts/replay-audit.mjs','--pair',str(report_path),str(replay_path)],capture_output=True)
        assert result.returncode==(0 if valid else 1)
        assert b'PRIVATE' not in result.stderr
        if valid:
            assert b'same 35 trials' in result.stdout
        else:
            assert not result.stdout
    check_pair(src,replay,True)
    check_pair(altered,replay,False)
    if sample.read_bytes()!=original:
        check_pair(sample,replay,False)
        print('PASS another complete recording cannot stand in for these trials')
    altered.write_bytes(replay.read_bytes().replace(b'Run shown in HQ',b'PRIVATE',1))
    rejection=check(altered)
    assert rejection.returncode==1 and b'PRIVATE' not in rejection.stderr
    check_pair(src,altered,False)
    print('PASS complete report and replay verification and changed viewer rejection')
    print('Built',replay)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--disable-webgl'])
        for w,h in [(1280,800),(320,568),(390,844),(812,375)]:
            errors=[]
            p=browser.new_page(offline=True,reduced_motion='reduce',viewport=dict(width=w,height=h),
                              has_touch=w<=390,accept_downloads=True)
            p.on('pageerror',lambda e:errors.append(str(e)[:160]))
            p.on('console',lambda e:errors.append(e.text[:160]) if e.type=='error' else None)
            p.on('request',lambda r:errors.append('HTTP request') if r.url.startswith(('http:','https:')) else None)
            p.set_default_timeout(20000)
            q=p.locator
            def fit(page):
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
            p.goto(replay.as_uri())
            expect(q('#reader')).to_be_visible()
            if w==320:
                expect(q('#play-audit')).to_be_in_viewport(ratio=1)
            fit(p)
            p.screenshot(path=out/f'replay-page-{w}.png')
            if w<=390:q('#play-audit').tap()
            else:q('#play-audit').press('Enter')
            host=q('#screen iframe')
            expect(host).to_have_attribute('sandbox','allow-scripts')
            stage=p.frame_locator('#screen iframe')
            view=stage.locator('.dispatch')
            expect(view).to_have_attribute('data-cue','answer',timeout=60000)
            for i,key in enumerate(['folder','files','minimal']):
                btn=stage.locator('.dispatch-top div button').nth(i)
                if w<=390:btn.tap()
                else:btn.press('Enter')
                expect(btn).to_have_attribute('aria-pressed','true')
                expect(q('#audit-time')).to_have_text(runs[key]['linesOfProof'][0][:19].replace('T',' ')+' UTC')
                expect(q('#close-cinema')).to_be_in_viewport(ratio=1)
                expect(q('#see-log')).to_be_in_viewport(ratio=1)
                expect(stage.locator('li[data-read=denied]')).to_have_count(i)
                expect(stage.locator('li[data-read=exposed]')).to_have_count(1 if not i else 0)
                fit(p)
            p.screenshot(path=out/f'replay-hq-{w}.png')
            q('#see-log').click()
            expect(host).to_have_count(0)
            expect(q('#log-selection')).to_be_focused()
            proof=q('#selected-proof').inner_text()
            assert 'Busy interval · Blocked' in proof and 'Personal reminder · Blocked' in proof
            for key in ['policy','linesOfProof']:
                for field in [runs['minimal'][key]] if key=='policy' else runs['minimal'][key]:
                    assert field in proof
            fit(p)
            p.screenshot(path=out/f'replay-log-{w}.png')
            q('#log-selection button').click()
            expect(stage.locator('li[data-read=denied]')).to_have_count(2,timeout=60000)
            q('#close-cinema').press('Escape')
            expect(host).to_have_count(0)
            expect(q('#log-selection button')).to_be_focused()
            with p.expect_download() as saved:q('#save').click()
            assert json.loads(saved.value.path().read_bytes())==report
            subprocess.run(['node','scripts/verify-snow.mjs',str(saved.value.path())],check=True,stdout=subprocess.DEVNULL)
            assert not errors,errors
            print('PASS',w,'offline report, three grants, matching timestamp, log, keyboard, export')
            p.close()
        browser.close()
