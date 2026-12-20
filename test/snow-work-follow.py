"""Offline saved sheets with fictional marks. Never touch the system clipboard."""
import os, re, shutil, subprocess
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright, expect
from isolated import node_env

# Use the production template, CSP and renderer, not a script injected into a test DOM.
render = """
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {workTemplate} from './scripts/work-review.mjs'
import {renderReview} from './snow-day/work-review.mjs'
const template=await workTemplate()
const counts={storage:2,packages:1,delivery:3,runtime:4,tests:2,docs:1}
const plan={counts,date:'2033-06-08',work:{start:'08:41',end:'09:29'},extra:'PRIVATE'}
for(const [name,data] of [['review',plan],['example',plan],['other',{...plan,
  counts:{...counts,tests:0,runtime:8},date:'2035-03-01',work:{start:'11:22',end:'11:54'}}]])
  writeFileSync(join(process.argv[1],name+'.html'),renderReview(template,data,name==='example'))
"""
out = Path('screens/snow')
out.mkdir(exist_ok=True, parents=True)
with TemporaryDirectory() as tmp, sync_playwright() as pw:
    subprocess.run([shutil.which('node'), '--input-type=module', '-e', render, tmp], check=True, env=node_env())
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None)
    p = browser.new_page(offline=True, reduced_motion='reduce', has_touch=True)
    p.set_default_timeout(5000)
    errors = []
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('request', lambda r: errors.append(r.url[:50]) if not r.url.startswith(('file:', 'data:', 'blob:')) else None)
    p.on('console', lambda m: errors.append(m.text[:120]) if m.type == 'error' or 'PRIVATE' in m.text else None)
    p.route(re.compile('^https?://'), lambda r: r.abort())
    p.add_init_script("""window.writes=[]; window.storage=0
      for(const key of ['localStorage','sessionStorage','indexedDB','caches'])
        Object.defineProperty(window,key,{get(){storage++;throw Error('No storage')}})
      Object.defineProperty(navigator,'clipboard',{value:{
        writeText(text){
          writes.push(text)
          return new Promise((ok,fail)=>{window.finish=ok;window.deny=fail})
        }
      }})""")
    q = p.locator
    prepare, request, copy = q('#prepare'), q('#request'), q('#copy')
    flags = q('button[value=flagged]')
    topics = ['Migration','Rollback','Dependencies','Rollout','Behaviour','Regression','Documentation','Handover']

    def open_sheet(name):
        p.goto((Path(tmp)/(name+'.html')).as_uri())
        expect(prepare).to_be_hidden()
        assert not p.evaluate('writes.length')

    def preview(expected):
        expect(request).to_be_visible()
        expect(q('#privacy')).to_contain_text('Verify test results separately')
        text = request.input_value()
        assert re.findall(r'^- (\w+):', text, re.M) == expected, text
        assert not re.search(r'\d|PRIVATE|pickup|home|\.md|\.html|sheet', text, re.I)
        for part in ['current local project', 'read-only', 'revision inspected', 'For each question', 'git show --stat --no-ext-diff --no-textconv HEAD', 'git status --short',
                     'concrete local evidence', 'gaps', 'inspection from execution', 'not run',
                     'Do not run project code', 'no changes', 'messages', 'credentials', 'network']:
            assert part in text, part
        assert p.evaluate("""document.documentElement.scrollWidth<=innerWidth &&
            document.querySelector('dialog').scrollWidth<=document.querySelector('dialog').clientWidth""")
        return text

    def load(data):
        with p.expect_file_chooser() as chooser:
            q('#resume').click()
        chooser.value.set_files(dict(name='PRIVATE-name.md',buffer=data,mimeType='text/markdown'))

    open_sheet('review')
    # Reach the first flag, then the request with the keyboard alone.
    for _ in range(3):
        p.keyboard.press('Tab')
    expect(flags.first).to_be_focused()
    p.keyboard.press('Enter')
    for _ in range(22):
        p.keyboard.press('Tab')
    expect(prepare).to_be_focused()
    p.keyboard.press('Enter')
    one = preview(['Migration'])
    expect(request).to_be_focused()
    p.keyboard.press('Tab')
    expect(copy).to_be_focused()
    assert p.evaluate('writes') == []
    p.keyboard.press('Enter')
    assert p.evaluate('writes') == [one]
    p.evaluate('finish()')
    expect(q('#copied')).to_contain_text('Copied')
    p.keyboard.press('Escape')
    expect(prepare).to_be_focused()
    flags.nth(3).click()
    q('button[value=checked]').nth(2).click()
    with p.expect_download() as saved:
        q('#save').click()
    data = saved.value.path().read_bytes()
    assert b'OpenClaw' not in data
    prepare.click()
    pair = preview(['Migration','Rollout'])
    p.screenshot(path=out/'follow-desktop.png')
    copy.click()
    p.evaluate('window.oldFailure=deny')
    q('#done').click()
    q('button[value=open]').first.click()
    prepare.click()
    preview(['Rollout'])
    p.evaluate('oldFailure()')
    expect(q('#copied')).to_be_empty()
    copy.click()
    p.evaluate('window.oldSuccess=finish')
    p.keyboard.press('Escape')
    load(data)
    expect(q('#restore')).to_be_focused()
    prepare.click()
    preview(['Rollout'])  # proposed marks are not accepted marks
    q('#done').click()
    q('#restore').click()
    prepare.click()
    assert preview(['Migration','Rollout']) == pair
    p.evaluate('oldSuccess()')
    expect(q('#copied')).to_be_empty()
    copy.click()
    p.evaluate('deny()')
    expect(q('#copied')).to_contain_text('manually')
    expect(request).to_be_focused()
    assert request.evaluate('t=>t.value.slice(t.selectionStart,t.selectionEnd)') == pair
    assert p.evaluate('writes')[-1] == pair
    q('#done').click()
    load(data+b'PRIVATE-instructions')
    expect(q('#message')).to_contain_text('unchanged')
    expect(q('#restore')).to_be_hidden()
    prepare.click()
    assert preview(['Migration','Rollout']) == pair
    q('#done').click()
    for i in (0,3):
        q('button[value=checked]').nth(i).click()
    expect(prepare).to_be_hidden()
    expect(request).to_have_value('')
    assert p.evaluate('storage') == 0

    for width,height in [(320,568),(390,640),(568,320),(812,375),(1280,720)]:
        p.set_viewport_size(dict(width=width,height=height))
        for flag in flags.all():
            flag.tap()
        prepare.tap()
        all_flags = preview(topics)
        expect(copy).to_be_in_viewport(ratio=1)
        expect(q('#done')).to_be_in_viewport(ratio=1)
        if width == 390:
            p.screenshot(path=out/'follow-phone.png')
        copy.tap()
        if width == 320:
            p.evaluate('deny()')
            expect(q('#copied')).to_contain_text('manually')
            expect(request).to_be_focused()
            assert request.evaluate('t=>t.value.slice(t.selectionStart,t.selectionEnd)') == all_flags
        else:
            p.evaluate('finish()')
            expect(q('#copied')).to_contain_text('Copied')
        expect(q('#copied')).to_be_in_viewport(ratio=1)
        expect(copy).to_be_in_viewport(ratio=1)
        assert p.evaluate('writes.at(-1)') == all_flags
        q('#done').tap()
    assert not p.evaluate('storage')
    open_sheet('other')
    load(data)
    expect(q('#message')).to_contain_text('unchanged')
    expect(q('#restore')).to_be_hidden()
    flags.first.click()
    flags.nth(3).click()
    prepare.click()
    assert preview(['Migration','Rollout']) == pair  # different date, slot, counts and random sheet ID
    q('#done').click()
    flags.nth(6).click()
    prepare.click()
    preview(['Migration','Rollout','Coverage'])
    assert not p.evaluate('storage')
    open_sheet('example')
    flags.first.click()
    expect(prepare).to_be_hidden()
    expect(q('#sample')).to_contain_text('Recorded example')
    assert not p.evaluate('writes.length || storage')
    assert not errors, errors
    browser.close()
    print('PASS · nine topics, exact preview, mark changes, resume, stale copies, fallback, keyboard, five widths, example and privacy')
