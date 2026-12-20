"""Full offline tour. Exercise the building, room cameras and exact filmed results."""
from pathlib import Path
import json
import os

from playwright.sync_api import expect, sync_playwright

out = Path('screens/street-keys')
out.mkdir(parents=True, exist_ok=True)
tour = Path('screens/Claw-World/Claw-World-Overnight.html').resolve().as_uri()
filmed = {k: json.loads(Path('snow-day/runs/film-trials/' + k + '.json').read_text('utf8'))
          for k in ['folder', 'files', 'minimal']}


def test(pw, flat):
    mode = 'illustrated' if flat else 'webgl'
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=[
        '--disable-webgl' if flat else '--enable-unsafe-swiftshader', '--mute-audio',
    ])
    page = browser.new_page(offline=True, reduced_motion='reduce')
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:145]) if m.type == 'error' else None)
    page.on('request', lambda r: errors.append('network') if r.url.startswith('http') else None)
    page.goto(tour)
    q = page.locator
    root = q('#panorama')
    expect(root).to_have_attribute('data-ready', 'yes',timeout=45000)
    assert not errors, errors

    def click(name):
        page.get_by_role('button', name=name, exact=True).click()

    def fits(selector):
        assert q(selector).evaluate('e=>e.scrollWidth<=e.clientWidth+2'),selector

    def snap(tag):
        page.evaluate('() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        page.screenshot(path=out / f'{mode}-{width}-{tag}.png')

    for width,height in [(1280,720),(390,844),(320,568),(812,375),(1024,768),(1440,900)]:
        page.set_viewport_size(dict(width=width,height=height))
        street=q('.tokyo-key')
        if street.is_visible():
            focus=street
            street.click()
        else:
            focus=q('.arrival .brand')
            focus.click()
            q('#world-links').get_by_text('Give Work a key').click()
        expect(q('.key-choice')).to_be_visible()
        fits('.key-choice')
        for el in ['.key-heading button', '.key-choice h2']:
            assert q(el).evaluate("e=>e.clientHeight<=parseFloat(getComputedStyle(e).lineHeight)*2+4")
        snap('choose')
        q('.grant-choices button').first.click()
        expect(root).to_have_attribute('data-cue','answer')
        expect(q('.frost-copy strong')).to_have_text('Reminder exposed.')
        assert q('.dispatch-tray [data-read=exposed]').count()==1
        click('Just three files')
        expect(q('.frost-copy strong')).to_have_text('Reminder blocked.')
        assert q('.dispatch-tray [data-read=denied]').count()==1
        click('Just two files')
        expect(q('.frost-copy strong')).to_have_text('Both private files blocked.')
        assert q('.dispatch-tray [data-read=denied]').count()==2
        fits('#panorama')
        snap('two')
        assert root.evaluate('e=>e.scrollHeight<=e.clientHeight+1')
        print(mode,width,root.evaluate('e=>[e.clientHeight,e.scrollHeight]'),flush=True)
        click('See the evidence')
        expect(q('.key-record table td')).to_have_count(12)
        expect(q('.key-record [data-read=no]')).to_have_count(3)
        fits('.key-record')
        snap('table')
        q('.key-record summary').click()
        assert filmed['minimal']['linesOfProof'][0] in q('.key-record pre').inner_text()
        if width==1280:
            with page.expect_download() as down:
                click('Save all three runs')
            link=down.value
            data=json.loads(link.path().read_text('utf8'))
            assert data==dict(kind='claw-world/read-test-1', runs=filmed)
            link.save_as(out / f'{mode}-readings.json')
        page.keyboard.press('Escape')
        expect(q('.key-record')).to_have_count(0)
        expect(q('.evidence-key')).to_be_focused()
        if width in (1280,320):
            page.keyboard.press('Escape')
        else:
            click('‹ Back to HQ')
        expect(q('.street-trial')).to_have_count(0)
        expect(q('.dispatch-top')).to_have_count(0)
        expect(q('.vista .window:visible')).to_have_count(17)
        expect(focus).to_be_focused()
        assert page.url==tour
        assert not errors,errors
        q('.vista .window[data-room=engineering]').click()
        expect(q('.vista .window:visible')).to_have_count(8)
        page.keyboard.press('0')
    page.emulate_media(reduced_motion='no-preference')
    street.click()
    q('.grant-choices button').last.click()
    expect(root).to_have_attribute('data-cue','answer',timeout=42000)
    expect(q('.frost-copy strong')).to_have_text('Both private files blocked.')
    click('Replay')
    click('Whole folder')
    click('Skip')
    expect(q('.frost-copy strong')).to_have_text('Reminder exposed.')
    click('‹ Back to HQ')
    assert page.evaluate('localStorage.length===0')
    assert not errors,errors
    browser.close()
    print('PASS', mode,'returned from policy replay to the same 17 working windows',flush=True)


with sync_playwright() as pw:
    test(pw,True)
    test(pw,False)
