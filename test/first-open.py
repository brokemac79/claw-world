"""Check the setup explanation, real saved links and memory fallback with synthetic data."""
import json
import os
import re
from pathlib import Path
import shutil
import socket
import subprocess
from tempfile import TemporaryDirectory
from playwright.sync_api import expect, sync_playwright
from isolated import node_env

out = Path('screens/review-tour')
out.mkdir(exist_ok=True, parents=True)
with TemporaryDirectory() as directory, sync_playwright() as pw:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = str(sock.getsockname()[1])
    entry = Path(directory, 'fixture.mjs')
    entry.write_text('process.exit(1)')
    env = node_env(PATH=directory, HOME=directory, PORT=port, HQ_OPENCLAW_ENTRY=str(entry),
                   TRACE=str(Path(directory, 'trace')))
    proc = subprocess.Popen([shutil.which('node'), '--import', Path('test/personal-fixture.mjs').resolve().as_uri(),
                             'scripts/setup.mjs', '--personal'], env=env, stdout=subprocess.PIPE, text=True)
    try:
        assert proc.stdout.readline().startswith('Local HQ:')
        report = json.loads(proc.stdout.readline().removeprefix('HQ ready '))
        browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM', '/snap/bin/chromium'),
                                     args=['--disable-webgl'])
        for width, blocked in [(1280, False), (320, True), (390, False)]:
            page = browser.new_page(viewport=dict(width=width, height=720), reduced_motion='reduce')
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.route('**/*', lambda r: r.continue_() if r.request.url.startswith('http://127.0.0.1:' + port + '/')
                       else r.abort())
            if blocked:
                page.add_init_script("""Object.defineProperty(window,'localStorage',{
                    get(){throw new DOMException('Blocked','SecurityError')}})""")
            page.goto(report['building'])
            find = page.locator
            find('#panorama[data-ready=yes]').wait_for()
            expect(find('#welcome')).to_be_hidden()
            expect(find('.rail .reading')).to_have_text(str(len(report['personal']['rooms'])) + ' rooms')
            if blocked:
                expect(find('#mode')).to_contain_text('Until reload')
            if width >= 1200:
                find('.arrival .setup-info').click()
            else:
                page.keyboard.press('/')
                find('.finder [role=combobox]').fill('Why these rooms')
                find('.finder [role=combobox]').press('Enter')
            expect(find('#title')).to_have_text('Why these rooms?')
            expect(find('#panel')).to_contain_text('4 of 4 schedules linked')
            expect(find('#panel')).to_contain_text('2 open review requests')
            expect(find('#panel')).to_contain_text('eligible skill')
            assert find('#drawer').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
            page.screenshot(path=out / f'setup-{width}.png')
            # The schedule reason also mentions Engineering. Check it separately
            # and follow the actual room link, regardless of the order of rooms.
            expect(find('#panel')).to_contain_text('Title suggests Engineering')
            find('#panel').get_by_role('button', name=re.compile(r'^Engineering 1 schedule\b')).click()
            expect(find('.rail .reading')).to_contain_text('Engineering')
            if not blocked:
                page.goto(report['building'])
                page.reload()
                find('#panorama[data-ready=yes]').wait_for()
                find('#editor').click()
                find('aside .setup-info').click()
                expect(find('#panel')).to_contain_text('saved layout')
            assert not errors, errors
            print('PASS personal build, room reasons, schedule coverage, review', width, blocked, flush=True)
            page.close()
        browser.close()
    finally:
        proc.terminate()
        proc.wait(timeout=10)
