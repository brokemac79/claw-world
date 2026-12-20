"""A recorded result can hand over a fixed rerun request. Never run it here."""
from pathlib import Path
from playwright.sync_api import expect, sync_playwright
import os, sys

root = Path(sys.argv[1] if len(sys.argv) > 1 else 'screens/Claw-World').resolve()
url = (root / 'Claw-World-Overnight.html').as_uri()
out = Path('screens/repeat')
out.mkdir(exist_ok=True, parents=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,
                           args=['--disable-webgl', '--mute-audio'])
    prompt = None
    for width, height, method in [(1280,720,'copy'), (320,568,'deny'), (390,844,'copy'), (812,375,'deny')]:
        p = b.new_page(offline=True, reduced_motion='reduce', viewport={'width':width, 'height':height})
        p.set_default_timeout(15000)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('request', lambda r: errors.append('network') if r.url.startswith('http') else None)
        p.add_init_script("""
          window.writes = []
          Object.defineProperty(navigator, 'clipboard', { value: {
            async writeText(text) {
              if (DENY) throw new Error('Clipboard unavailable')
              window.writes.push(text)
            }
          }})
        """.replace('DENY', str(method == 'deny').lower()))
        p.goto(url + '#challenge')
        q = p.locator
        q('[data-grant="minimal"]').click()
        q('.evidence-key').click()
        for which in ['reader','writer']:
            if which == 'writer':
                p.get_by_role('button',name='Try the mailroom').click()
                p.get_by_role('button',name='See this trial').click()
            p.screenshot(path=out / f'{which}-{width}.png')
            toggle = p.get_by_role('button', name='How to repeat all 35 trials', exact=True)
            expect(toggle).to_have_attribute('aria-expanded','false')
            toggle.focus()
            p.keyboard.press('Space')
            expect(toggle).to_have_attribute('aria-expanded','true')
            expect(toggle).to_be_focused()
            expect(q('.trial-request')).to_be_visible()
            if not prompt:
                prompt = q('.trial-request').text_content()
                assert 'process handle' in prompt and 'yieldMs' not in prompt
                assert prompt.count('npm run --silent snow:replay') == 1
                assert 'pairChecked true' in prompt and 'https://github.com/brokemac79/claw-world' in prompt
            expect(q('.trial-request')).to_have_text(prompt)
            assert q('.key-record').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            p.keyboard.press('Tab')
            expect(p.get_by_role('button',name='Copy test request')).to_be_focused()
            p.keyboard.press('Enter')
            if method == 'copy':
                expect(q('.trial-repeat small')).to_contain_text('Copied')
                assert p.evaluate('writes.at(-1)') == prompt
            else:
                expect(q('.trial-repeat small')).to_contain_text('manually')
                assert p.evaluate('getSelection().toString()') == prompt
                assert not p.evaluate('writes.length')
            q('.trial-repeat small').scroll_into_view_if_needed()
            p.screenshot(path=out / f'{which}-{width}-request.png')
            toggle.click()
            expect(q('.trial-request')).to_be_hidden()
            expect(toggle).to_be_focused()
        p.keyboard.press('Escape')
        expect(p.get_by_role('button',name='See this trial')).to_be_focused()
        assert p.evaluate("localStorage.length===0 && sessionStorage.length===0")
        assert not errors, errors
        p.close()
        print('PASS', width, height, method, 'both evidence sheets, keyboard, same request, no network or storage')
    b.close()
