"""Offline UI only. No real clipboard, checkout, setup request or agent.
Run after building Snow Day: python3 test/snow-setup.py [portable.html]
"""
import os
from pathlib import Path
import sys
from playwright.sync_api import expect, sync_playwright

screens = Path('screens')
src = Path(sys.argv[1]) if len(sys.argv) > 1 else screens / 'Claw-World-Play.html'
if len(sys.argv) == 1 and not src.exists():
    src = screens / 'Claw-World-Snow-Day.html'
repo = 'https://github.com/brokemac79/claw-world'
choices = {
    'hq': ('existing GitHub access', 'private HQ'),
    'draft': ('--draft', 'latest commit', 'approval', 'offline'),
    'today': ('--today', 'latest commit', 'approval', 'If blocked, stop'),
    'offline': ('offline', 'recorded', 'HTML'),
    'live': ('--live', 'fictional'),
    'release': ('latest commit', 'release mode')
}
calendar = b"""BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:private@example.invalid
SUMMARY:PRIVATE-MARKER
DTSTART:20261221T100300Z
DTEND:20261221T102700Z
END:VEVENT
END:VCALENDAR
"""


def exercise(browser, width, height):
    errors = []
    p = browser.new_page(offline=True, viewport=dict(width=width, height=height),
                         timezone_id='Europe/London', has_touch=True, reduced_motion='reduce')
    p.set_default_timeout(6000)
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('request', lambda r: errors.append('network') if r.url.startswith('http') else None)
    p.on('download', lambda d: errors.append('download'))
    p.on('popup', lambda popup: errors.append('popup'))
    p.add_init_script("""window.copies = []
        Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{copies.push(s)}}})""")
    p.goto(src.resolve().as_uri())
    q = p.locator
    copy = q('#setup-copy')
    message = q('#setup-message')
    notice = q('#setup-feedback')
    back = q('#back-to-week')

    def shot(name):
        if os.getenv('SNOW_CAPTURE'):
            p.screenshot(path=screens / f'setup-{name}-{width}.png')

    def fits():
        assert q('.book-scroll').evaluate('s=>s.scrollWidth<=s.clientWidth+1')
        assert q('#view-setup').evaluate("""s=>[...s.querySelectorAll('button:not([hidden])')].every(b=>
            b.offsetHeight>=44 && b.scrollWidth<=b.clientWidth+1)""")
        expect(copy).to_be_in_viewport(ratio=1)

    q('#setup-open').tap()
    expect(back).to_be_hidden()
    expect(q('[data-setup=hq]')).to_have_attribute('aria-pressed', 'true')
    expect(q('.setup-intro')).to_contain_text('recorded')
    assert p.evaluate('copies.length') == 0
    shot('hq')
    requests = {}
    for count, (mode, terms) in enumerate(choices.items()):
        q(f'[data-setup={mode}]').tap()
        expect(q('[data-setup][aria-pressed=true]')).to_have_count(1)
        expect(notice).to_be_empty()
        fits()
        text = requests[mode] = message.inner_text()
        assert repo in text and 'main' in text and 'AGENTS.md' in text and all(x in text for x in terms)
        assert len(text.split()) <= 55
        if mode == 'draft':
            expect(q('#setup-needs')).to_contain_text('No Docker or model')
            expect(q('#setup-why')).to_contain_text('3 files')
            expect(q('#setup-why')).to_contain_text('No agent evidence')
            assert '--today' not in text
        if mode == 'today':
            assert '--draft' not in text and '--live' not in text
            for word in ('Git', 'Node 24+', 'npm', 'Docker', 'Linux', 'Ollama', 'qwen3.5:9b'):
                expect(q('#setup-needs')).to_contain_text(word)
            expect(q('#setup-why')).to_contain_text('NVIDIA OpenShell')
            expect(q('#setup-why')).to_contain_text('4 files')
            shot('agents')
        assert p.evaluate('copies.length') == count
        copy.tap()
        expect(notice).to_have_text('Copied')
        expect(q('#setup-send')).to_be_in_viewport()
        assert p.evaluate('copies') == list(requests.values())
    p.keyboard.press('Escape')
    expect(q('#setup-open')).to_be_focused()

    q('#enter-week').click()
    q('#week-grid input[type=text]').first.fill('11:17-11:29')
    q('#week-ics').set_input_files(dict(name='PRIVATE-MARKER.ics', mimeType='text/calendar', buffer=calendar))
    expect(q('#week-feedback')).to_contain_text('1 busy block')
    before = q('#work-brief').text_content()
    q('#ask-day').press('Enter')
    expect(q('[data-setup=draft]')).to_have_attribute('aria-pressed', 'true')
    expect(back).to_be_visible()
    expect(copy).to_be_focused()
    fits()
    shot('week')
    for mode in ['draft', 'today']:
        if mode == 'today':
            q('[data-setup=today]').press('Space')
        expect(q('#setup-send')).to_contain_text('project')
        copy.press('Enter')
        expect(notice).to_have_text('Copied')
        assert p.evaluate('copies.at(-1)') == requests[mode] == message.inner_text()
        assert not any(t in q('#view-setup').inner_text() for t in
                       ['PRIVATE-MARKER', 'example.invalid', '10:03', '11:17', '2026-12-21'])
        fits()
    # A stale rejection must not select a different message or steal the planner's focus.
    p.evaluate("()=>{navigator.clipboard.writeText=()=>new Promise((ok,no)=>window.deny=no)}")
    copy.click()
    q('[data-setup=draft]').click()
    p.evaluate('deny()')
    expect(notice).to_be_empty()
    p.evaluate("()=>{navigator.clipboard.writeText=async()=>{throw Error('denied')}}")
    copy.click()
    expect(notice).to_contain_text('Selected')
    assert p.evaluate('getSelection().toString()') == requests['draft']
    fits()
    shot('fallback')
    back.press('Enter')
    expect(q('#ask-day')).to_be_focused()
    expect(q('#week-feedback')).to_contain_text('1 busy block')
    assert q('#work-brief').text_content() == before
    p.keyboard.press('Escape')
    expect(q('#enter-week')).to_be_focused()
    p.close()
    assert not errors, errors
    print('PASS', width, height, 'six requests, copy isolation, clipboard denial, keyboard, touch, planner return')


with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=['--disable-webgl'])
    for size in [(1280, 720), (320, 480), (390, 844), (740, 360), (667, 375)]:
        exercise(b, *size)
    b.close()
