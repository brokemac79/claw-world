"""Full offline tour. Check direct cases, the live request and the draft alternative."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright,expect

folder=Path('screens/Claw-World').resolve()
start=(folder/'Claw-World-Start-Here.html').as_uri()
out=Path('screens/review-tour')
out.mkdir(exist_ok=True,parents=True)
with sync_playwright() as pw:
  b=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--disable-webgl','--mute-audio'])
  p=b.new_page(offline=True,reduced_motion='reduce')
  p.set_default_timeout(10000)
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)[:200]))
  p.on('console',lambda m:errors.append(m.text[:150]) if m.type=='error' else None)
  p.on('request',lambda r:errors.append(r.url[:40]) if r.url.startswith(('http:','https:')) else None)
  q=p.locator
  for w,h in [(320,568),(390,844),(812,390),(944,720),(1280,800),(1920,1080)]:
    p.set_viewport_size(dict(width=w,height=h))
    p.goto(start)
    p.evaluate('document.fonts.ready')
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth')
    p.screenshot(path=out/f'quick-{w}.png')
    expect(q('#try-snow a')).to_have_count(3)
    for dest in ['play','challenge','week','setup']:
        if dest=='setup':
            q('#try-snow a[href="#afternoon"]').press('Enter')
            expect(q('#afternoon')).to_be_focused()
            expect(q('#today-request')).to_contain_text('--today')
            expect(q('#film-day')).to_be_in_viewport(ratio=1)
            expect(q('#copy-today')).to_be_in_viewport(ratio=1)
            p.keyboard.press('Tab')
            expect(q('#film-day')).to_be_focused()
            p.keyboard.press('Tab')
            expect(q('#copy-today')).to_be_focused()
            q('#offline-option summary').press('Enter')
            expect(q('#draft')).to_contain_text('Claw-World-Draft.mjs')
            p.keyboard.press('Tab')
            expect(q('#copy-draft')).to_be_focused()
            link=q('#afternoon a[href$="#setup"]')
        else:
            link=q(('.welcome' if dest=='play' else '#try-snow')+f' a[href$="#{dest}"]')
        link.press('Enter')
        if dest=='play':
            expect(p).to_have_url((folder/'Claw-World-Overnight.html').as_uri()+'#play')
            expect(q('.play-card h1')).to_be_focused(timeout=42000)
            q('.play-bar a').press('Enter')
            expect(p).to_have_url(start)
            q('#try-snow a[href="#afternoon"]').press('Enter')
            q('#afternoon a[href$="#play"]').press('Enter')
        if dest=='challenge':
            expect(p).to_have_url((folder/'Claw-World-Overnight.html').as_uri()+'#challenge')
            expect(q('#key-heading')).to_be_focused(timeout=42000)
            expect(q('.dispatch-tray')).to_be_hidden()
            q('[data-grant=folder]').press('Enter')
            expect(q('.frost-copy strong')).to_have_text('Reminder exposed.')
            q('.evidence-key').click()
            expect(q('.key-record table td')).to_have_count(12)
            p.keyboard.press('Escape')
            q('.gate-actions a').click()
            expect(p).to_have_url(start)
            # The independent Snow Day page still accepts its old direct link.
            p.goto((folder/'Claw-World-Snow-Day.html').as_uri()+'#challenge')
        expect(p).to_have_url((folder/'Claw-World-Snow-Day.html').as_uri()+'#'+dest)
        if dest=='play':
            expect(q('#investigate')).to_be_visible()
            expect(q('#title-snow')).to_be_focused()
            expect(q('#approve')).to_be_hidden()
            p.screenshot(path=out/f'alert-{w}.png')
        else:
            if dest=='challenge':
                expect(q('#choose-title')).to_be_focused()
                expect(q('#four-answer')).to_be_hidden()
                p.screenshot(path=out/f'choice-{w}.png')
                q('[data-grant=folder]').press('Enter')
                scene=p.frame_locator('#hq-view iframe')
                expect(scene.locator('.frost-copy strong')).to_have_text('Reminder exposed.',timeout=24000)
                scene.get_by_text('Just three files',exact=True).click()
                expect(scene.locator('.frost-copy strong')).to_have_text('Reminder blocked.')
                q('#four-back').click()
                expect(q('#four-verdict')).to_have_text('Reminder blocked')
                expect(q('#compare-heading')).to_contain_text('Three recorded runs')
                expect(q('#compare-save')).to_be_hidden()
                expect(q('#compare-grid > div')).to_have_count(3)
                q('#compare-grid').scroll_into_view_if_needed()
                p.screenshot(path=out/f'compare-{w}.png')
                assert p.evaluate("document.querySelector('.book-scroll').scrollWidth<=document.querySelector('.book-scroll').clientWidth+1")
            elif dest=='week':
                expect(q('#week-title')).to_be_visible()
                expect(q('#week-example-files')).to_be_visible()
            elif dest=='setup':
                expect(q('#setup-message')).to_contain_text('--draft')
            p.keyboard.press('Escape')
            expect(q('#casebook')).not_to_be_visible()
        q('.back-to-tour').click()
        expect(p).to_have_url(start)
        assert not errors,errors
    print('PASS',w,'play, OpenShell replay, week, agent prompts, home')
  b.close()
