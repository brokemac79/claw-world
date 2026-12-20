"""Use the existing street through five stops, including offline, keyboard and small screens."""
from pathlib import Path
import os
from playwright.sync_api import expect, sync_playwright

out = Path('screens/play-day')
out.mkdir(parents=True, exist_ok=True)
folder = Path('screens/Claw-World').resolve()
tour = (folder / 'Claw-World-Overnight.html').as_uri() + '#play'


def test(pw, flat):
    mode = 'illustrated' if flat else 'webgl'
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=[
        '--disable-webgl' if flat else '--enable-unsafe-swiftshader', '--mute-audio',
    ])
    page = browser.new_page(offline=True, reduced_motion='reduce')
    page.set_default_timeout(13000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text[:145]) if m.type == 'error' else None)
    page.on('request', lambda r: errors.append('network') if r.url.startswith('http') else None)
    page.on('download', lambda d: errors.append('unexpected download'))
    q = page.locator
    title = q('.play-card h1')
    root = q('#panorama')

    def click(name):
        page.get_by_role('button', name=name, exact=True).click()

    def stage(i, words):
        expect(root).to_have_attribute('data-play', str(i))
        expect(title).to_be_focused()
        expect(title).to_have_text(words)
        expect(q('.play-bar li[aria-current=step]')).to_have_count(1)
        assert q('.vista').evaluate('e=>e.clientWidth>200 && e.clientHeight>=100')
        for sel in ['#panorama','.play-bar','.play-card','.play-clock','.play-options']:
            if q(sel).count():
                assert q(sel).evaluate('e=>e.scrollWidth <= e.clientWidth+2'), (width, i, sel)
        assert not errors, errors

    def snap(tag):
        page.evaluate('() => new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        page.screenshot(path=out / f'{mode}-{width}-{tag}.png')

    page.goto(tour)
    expect(title).to_be_focused(timeout=48000)
    for width, height in [(1280,720),(390,844),(320,568),(812,375),(768,750),(1440,900)]:
        page.set_viewport_size(dict(width=width, height=height))
        stage(0, 'School closes early.')
        expect(q('.play-primary')).to_be_in_viewport(ratio=1)
        snap('outside')
        page.keyboard.press('Tab')
        expect(q('.play-primary')).to_be_focused()
        page.keyboard.press('Enter')
        stage(1, 'Leave at 14:18.')
        expect(q('.play-kicker')).to_contain_text('3 files read')
        snap('home')
        click('Tell Work too')
        expect(q('.play-hint')).to_contain_text('Nothing has been sent')
        click('Just the local planner →')
        stage(2, 'Find 30 minutes.')
        expect(q('.play-kicker')).to_contain_text('2 files read')
        snap('work')
        click('OpenShell checks')
        expect(q('.day-receipt')).to_be_visible()
        expect(q('.proof-roles button').nth(1)).to_have_attribute('aria-pressed','true')
        for i in range(4):
            q('.proof-roles button').nth(i).click()
            expect(q('.proof-record h3')).to_have_text(f'9 of 9 allowed before · {1 if i < 2 else 2} inside')
            expect(q('.proof-record li')).to_have_count(9)
            expect(q('.proof-record b.okay')).to_have_count(1 if i < 2 else 2)
            assert q('.day-receipt').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            if i==2: snap('permissions')
        page.keyboard.press('Escape')
        expect(q('.day-receipt')).to_have_count(0)
        expect(page.get_by_role('button', name='OpenShell checks')).to_be_focused()
        click('Find a gap →')
        stage(3, 'When can you start?')
        for time, words in [('14:00','12 minutes'),('14:52','10 minutes late')]:
            click(time)
            expect(q('.play-hint')).to_contain_text(words)
            expect(q('.play-primary')).to_be_hidden()
            expect(q('.plot-miss')).to_be_visible()
        expect(q('.play-hint')).to_be_in_viewport(ratio=.995)
        assert q('.plot-miss').evaluate('e=>e.getBoundingClientRect().right<=innerWidth')
        snap('miss')
        click('13:13')
        expect(q('.play-hint')).to_contain_text('Exactly')
        expect(q('.plot-fit')).to_be_visible()
        expect(q('.plot-caption')).to_contain_text('Review 13:13–13:43')
        expect(q('.play-primary')).to_be_in_viewport(ratio=.995)
        snap('fit')
        click('See what happened →')
        stage(4, 'Both fit.')
        snap('result')
        expect(q('.play-primary')).to_have_attribute('href','Claw-World-Snow-Day.html#check-example')
        expect(q('.play-links a')).to_have_attribute('href','Claw-World-Film-Day.html')
        page.keyboard.press('ArrowLeft')
        stage(3, 'When can you start?')
        click('Show the fit')
        expect(q('.play-primary')).to_be_focused()
        page.keyboard.press('Enter')
        click('Play again')
        print(mode,width, '5 scenes, 36 permission checks, 3 choices, back and replay',flush=True)

    assert page.evaluate('localStorage.length===0')
    click('Give Work a key')
    expect(q('#key-heading')).to_be_focused()
    q('[data-grant=minimal]').click()
    expect(q('.frost-copy strong')).to_have_text('Both private files blocked.')
    click('‹ Back to HQ')
    expect(q('.vista .window:visible')).to_have_count(17)
    q('.vista .window[data-room=engineering]').click()
    expect(q('.vista .window:visible')).to_have_count(8)
    page.reload()
    expect(title).to_be_focused(timeout=48000)
    page.keyboard.press('Escape')
    expect(q('.play-card')).to_have_count(0)
    expect(q('.vista .window:visible')).to_have_count(17)
    page.reload()
    page.emulate_media(reduced_motion='no-preference')
    expect(title).to_be_focused(timeout=48000)
    for _ in range(3):
        q('.play-primary').click()
    click('13:13')
    q('.play-primary').click()
    q('.play-primary').click()
    expect(page).to_have_url((folder / 'Claw-World-Snow-Day.html').as_uri() + '#check-example')
    expect(q('#file-status')).to_have_text('All four agree',timeout=15000)
    assert not errors, errors
    browser.close()
    print('PASS',mode,'key trial, return to 17 rooms, motion enabled, four verified files',flush=True)


with sync_playwright() as pw:
    test(pw, True)
    test(pw, False)
