"""Exercise two profile layouts on a reused loopback port with one synthetic GitHub account."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import expect, sync_playwright
import json
import os
import shutil
import socket
import subprocess

with TemporaryDirectory() as tmp, sync_playwright() as pw:
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = str(sock.getsockname()[1])
    entry = Path(tmp, 'stub.mjs')
    entry.write_text('process.exit(1)')
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None, args=['--disable-webgl'])
    page = browser.new_page(viewport=dict(width=1280,height=860))
    keys = {}
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)))
    for name in ['work','home','work']:
        env = dict(PATH=tmp,HOME=tmp,PORT=port,HQ_OPENCLAW_PROFILE=name,HQ_OPENCLAW_ENTRY=str(entry),
                   TRACE=str(Path(tmp,'trace')))
        if 'SystemRoot' in os.environ:
            env['SystemRoot'] = os.environ['SystemRoot']
        cmd = [shutil.which('node'),'--import',Path('test/personal-fixture.mjs').resolve().as_uri(),
               'scripts/setup.mjs','--personal']
        proc = subprocess.Popen(cmd,env=env,stdout=subprocess.PIPE,text=True)
        try:
            assert proc.stdout.readline().startswith('Local HQ:')
            brief=json.loads(proc.stdout.readline().removeprefix('HQ ready '))
            assert brief['instance']==name and brief['personal']['github']['merged7d']==4
            page.goto('about:blank')
            page.goto(brief['building'])
            page.locator('#panorama[data-ready="yes"]').wait_for()
            expect(page).to_have_title(name+' · Private Claw HQ')
            expect(page.locator('#address')).to_have_text(name)
            key='atelier:local:v1:'+page.locator('html').get_attribute('data-hq')
            assert page.evaluate("localStorage.getItem('atelier:local:v1')") is None
            if name in keys:
                assert key==keys[name]
                data=json.loads(page.evaluate('key=>localStorage.getItem(key)',key))
                assert data['rooms'][0]['name']=='Work only'
            else:
                keys[name]=key
                data=json.loads(page.evaluate('key=>localStorage.getItem(key)',key))
                assert data['rooms'][0]['name']!='Work only'
                if name=='work':
                    data['rooms'][0]['name']='Work only'
                    page.evaluate('([key,data])=>localStorage.setItem(key,JSON.stringify(data))',[key,data])
            assert not errors, errors
        finally:
            proc.terminate()
            proc.wait(timeout=10)
    assert keys['home']!=keys['work']
    browser.close()
    print('Private profiles passed. Shared counts, private layouts and reuse on one browser origin.')
