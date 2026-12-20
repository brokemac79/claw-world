"""Compare every key combination to its recorded writer run. No server or model."""
import json, os, subprocess, sys
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'screens/Claw-World').resolve()
out = Path('screens/mailroom')
out.mkdir(exist_ok=True, parents=True)
url = (root / 'Claw-World-Overnight.html').as_uri()
rows = json.loads(Path('snow-day/runs/sweep.json').read_text('utf8'))
order = [(4, 'homeRead'), (1, 'decisionRead'), (8, 'workRead'), (16, 'homeWrite'), (2, 'workWrite')]


def check(pw, flat):
    mode = 'illustrated' if flat else 'webgl'
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,
                           args=['--disable-webgl' if flat else '--enable-unsafe-swiftshader','--mute-audio'])
    p = b.new_page(offline=True, reduced_motion='reduce', viewport={'width':1280,'height':720},
                   has_touch=True, accept_downloads=True)
    errors = []
    p.on('pageerror',lambda e: errors.append(str(e)))
    p.on('console',lambda m: errors.append(m.text[:120]) if m.type=='error' else None)
    p.on('request',lambda r: errors.append('network') if r.url.startswith('http') else None)
    p.set_default_timeout(18000)
    q = p.locator
    def control(name):
        return p.get_by_role('button', name=name, exact=True)
    def key(bit):
        return q(f'[data-bit="{bit}"]')
    def state(mask):
        row = rows[mask]
        state = 'sealed' if mask == 3 else 'open' if row['result']=='written' else 'stopped'
        expect(q('#panorama')).to_have_attribute('data-parcel',state)
        expect(q('.mail-instructions span')).to_have_text(f'Trial {mask+1} of 32')
        for bit, name in order:
            expect(key(bit)).to_have_attribute('aria-pressed',str(row['checks'][name]=='allowed').lower())
        expect(q('.play-slate b').first).to_have_text('Written' if row['result']=='written' else 'Blocked')
        expect(q('.play-slate b').last).to_have_text(str(sum(1 for bit,name in order if bit>2 and mask&bit)))
        assert not errors, errors
    p.goto(url+'#mailroom')
    expect(q('.play-card h1')).to_be_focused(timeout=35000)
    expect(q('.mail-ring button')).to_have_count(5)
    assert q('.play-clock').is_hidden()
    state(31)
    # A Gray code visits all trials, changing just one permission at a time.
    for i in range(32):
        mask = 31 ^ i ^ (i>>1)
        if i:
            key(mask ^ previous).click()
        previous = mask
        state(mask)
        control('See this trial').click()
        expect(control('Close')).to_be_focused()
        expect(q('.mail-stamps i')).to_have_count(32)
        assert q('.mail-stamps i').nth(mask).get_attribute('class') == 'selected'
        assert q('.mail-legend span').all_text_contents() == ['1 just enough', '7 with extras', '24 blocked']
        row = rows[mask]
        expected_stamp = 'blocked' if row['result'] != 'written' else ('enough' if mask == 3 else 'spare')
        expect(q('.mail-stamps .selected')).to_have_attribute('data-result', expected_stamp)
        reason = '8 tests produced this exact file.' if row['result'] == 'written' else (
            'approved time was locked.' if row['checks']['decisionRead'] != 'allowed' else 'Work outbox was locked.')
        expect(q('.mail-proof')).to_contain_text(reason)
        log = q('.mail-proof pre').text_content()
        assert row['policy'] in log and all(s in log for s in row['linesOfProof'])
        assert ('Work calendar SHA-256' in log) == ('sha256' in row)
        if 'sha256' in row:
            assert row['sha256'] in log and row['sha256'] == rows[31]['sha256']
        expected = ['Allowed' if row['checks'][k]=='allowed' else 'Blocked' for _,k in order]
        assert q('.mail-proof td').all_text_contents()==expected
        if mask==3:
            with TemporaryDirectory() as folder:
                with p.expect_download() as event:
                    control('Save 32 trials').click()
                save = Path(folder)/event.value.suggested_filename
                event.value.save_as(str(save))
                assert json.loads(save.read_text('utf8')) == rows
                subprocess.run(['node','scripts/verify-snow.mjs',str(save)],check=True,stdout=subprocess.DEVNULL)
        p.keyboard.press('Escape')
        expect(control('See this trial')).to_be_focused()
    print(mode, 'all 32 recordings, log fields, 160 permissions and verified export',flush=True)
    for width,height in [(320,568),(390,844),(568,320),(812,375),(768,1024),(1280,720),(1440,900)]:
        p.set_viewport_size(dict(width=width,height=height))
        control('Reset keys').tap()
        state(31)
        key(1).focus()
        p.keyboard.press('Space')
        state(30)
        p.keyboard.press('Enter')
        state(31)
        for bit in (4,8,16):
            key(bit).tap()
        state(3)
        expect(q('.play-hint')).to_contain_text('Just enough')
        for selector in ['#panorama','.mail-ring','.mail-keys','.play-card','.mail-ring button']:
            assert q(selector).evaluate_all('els=>els.every(e=>e.scrollWidth <= e.clientWidth+1)'),(width,selector)
        if width>=390 and height>=375:
            expect(key(2)).to_be_in_viewport(ratio=.99)
        if width in (390,1280):
            p.screenshot(path=out/f'{mode}-{width}.png')
        control('See this trial').tap()
        q('.mail-proof summary').tap()
        assert q('.mail-proof').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        control('Close').tap()
        p.keyboard.press('ArrowLeft')
        expect(q('.mail-keys')).to_have_count(0)
        expect(q('.play-card h1')).to_have_text('Both fit.')
        expect(q('.play-clock')).to_be_visible()
        control('Try the mailroom').tap()
        state(31)
        print(mode,width,'keys, geometry, trial log, keyboard, tap, back and repeat',flush=True)
    assert p.evaluate("localStorage.length===0 && sessionStorage.length===0")
    control('Give Work a key').click()
    expect(q('[data-grant]')).to_have_count(3)
    expect(q('.mail-keys')).to_have_count(0)
    q('[data-grant=minimal]').click()
    q('.evidence-key').click()
    control('Try the mailroom').click()
    expect(q('.street-trial')).to_have_count(0)
    state(31)
    control('Explore HQ').click()
    expect(q('.vista .window:visible')).to_have_count(17)
    assert not errors,errors
    b.close()

with sync_playwright() as pw:
    check(pw, True)
    check(pw, False)
