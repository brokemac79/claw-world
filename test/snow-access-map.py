"""Exercise the optional security map in the actual offline checker, without a sandbox."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import expect, sync_playwright

src = Path(sys.argv[1] if len(sys.argv) > 1 else 'screens/Claw-World-Play.html').resolve()
names = ['private-day.json', 'home.ics', 'work.ics', 'release-review.md']
record = [(Path('snow-day/runs/filmed') / name).read_bytes() for name in names]
sample = json.loads(record[0])
errors = []
keys = ['homeRead', 'workRead', 'homeSourceChange', 'workSourceChange', 'decisionRead',
        'otherDecision', 'decisionChange', 'homeWrite', 'workWrite']


def synthetic():
    # New date and revision in memory. Borrow recorded controls, not a new enforcement claim.
    raw = subprocess.check_output(['node', '--input-type=module', '-e', """
      import {syntheticDay} from './test/snow-private-fixture.mjs'
      import {createHash} from 'node:crypto'
      import {approvalTime,commitment} from './snow-day/day-check.mjs'
      import {calendar} from './snow-day/plan.mjs'
      import {handover} from './snow-day/change-set.mjs'
      const d=syntheticDay()
      d.head='abcdef01'.repeat(5)
      d.settings.date='2042-06-13'
      const events=['home','work'].map((side,i)=>{
        const text=calendar('20420613',d[side],side,approvalTime(d.approved))
        d.rooms[i+2].event=text
        return text
      })
      d.approval=createHash('sha256').update(commitment(d)).digest('hex')
      console.log(JSON.stringify([JSON.stringify(d),...events,handover(d.counts,d.settings.date,d.work)]))
    """])
    return [s.encode() for s in json.loads(raw)]


def pick(q, data):
    q('#file-pick').set_input_files([dict(name=name, buffer=content, mimeType='application/octet-stream')
                                     for name, content in reversed(list(zip(names, data)))])
    expect(q('#file-pick')).to_have_value('')


def absent(q, text):
    expect(q('#file-status')).to_have_text(text)
    expect(q('.access-map')).to_have_count(0)
    assert q('#file-security').inner_html() == ''


def check_map(p, touch, local):
    q = p.locator
    expect(q('#file-status')).to_have_text('All four agree')
    control = q('.access-map summary')
    expect(control).to_contain_text('North Pole Security')
    expect(q('.access-street')).to_be_hidden()
    if touch:
        control.tap()
    else:
        if not local:
            # From Original run, move past the example-only Work review.
            p.keyboard.press('Shift+Tab')
            p.keyboard.press('Shift+Tab')
            expect(control).to_be_focused()
        control.press('Enter')
    expect(q('.access-map .tiny')).to_contain_text('Selected files' if local else 'Recorded example')
    expect(q('.access-map .tiny')).to_contain_text('NVIDIA OpenShell')
    buttons = q('.access-street button')
    expect(buttons).to_have_count(4)
    expect(buttons.nth(1)).to_have_attribute('aria-pressed', 'true')
    expect(q('.access-answer')).to_contain_text('Work couldn’t read the school notice')
    role_note='Work made two' if local else 'not agent tool calls'
    for phrase in ['stand-ins', role_note, 'three read calls', 'Write probes used test files', 'No calendar service', 'not a fresh run', 'who made or approved']:
        expect(q('.access-map')).to_contain_text(phrase)
    if not touch:
        p.keyboard.press('Tab')
        expect(buttons.first).to_be_focused()
    total = [0, 0]
    for i, room in enumerate(sample['rooms']):
        button = buttons.nth(i)
        if touch:
            button.tap()
        else:
            p.keyboard.press('ArrowRight' if i else 'Space')
            expect(button).to_be_focused()
        expect(button).to_have_attribute('aria-pressed', 'true')
        expect(q('.access-street [aria-pressed=true]')).to_have_count(1)
        side = 'Work' if i % 2 else 'Home'
        if i >= 2:
            expect(q('.access-answer')).to_contain_text('Only the '+side+' writer could create the local '+side+' calendar file')
        matrix = q('.access-map tbody tr').evaluate_all("""rows=>rows.map(row=>
          [...row.cells].map(cell=>cell.textContent.replace(/[✓×]/g,'').trim()))""")
        labels = ['Read school notice', 'Read release notes', 'Write in Home inbox', 'Write in Work inbox',
                  'Read '+side+' approval', 'Read '+('Home' if side=='Work' else 'Work')+' approval',
                  'Write in '+side+' approvals', 'Write to Home outbox', 'Write to Work outbox']
        expected = [[labels[n]] + ['Yes' if room[phase][key]=='allowed' else 'No'
                    for phase in ('control','checks')] for n,key in enumerate(keys)]
        assert matrix == expected
        for k, count in enumerate([9, 1 if i < 2 else 2]):
            assert sum(row[k+1]=='Yes' for row in matrix) == count
            expect(q('.access-map thead b').nth(k)).to_have_text(f'{count} of 9')
            total[k] += count
        assert q('.book-scroll').evaluate('s=>s.scrollWidth<=s.clientWidth+1')
        assert q('.access-map').evaluate("""m=>[m,...m.querySelectorAll('td, th, button, summary')]
            .every(e=>e.scrollWidth<=e.clientWidth+1)""")
        content = q('.access-map').inner_html()
        assert not re.search(r'\b\d\d:\d\d|\b[0-9a-f]{20,}|2042|@|/desk/|/out/|EACCES|\.txt|\.json|\.ics|\.md',content)
        assert not any(word in content for word in keys + names + ['linesOfProof','policyHash','publish-home'])
        if os.getenv('SNOW_CAPTURE') and i in [1,3]:
            p.screenshot(path=Path('screens') / f'access-{p.viewport_size["width"]}-{i}.png')
    assert total == [36, 6]
    if not touch:
        p.keyboard.press('ArrowRight')
        expect(buttons.first).to_be_focused()
        p.keyboard.press('ArrowLeft')
        expect(buttons.last).to_be_focused()
    control.press('Enter')
    expect(q('.access-street')).to_be_hidden()
    control.press('Enter')


def run(browser, w, h, local):
    p = browser.new_page(offline=True, reduced_motion='reduce', viewport=dict(width=w,height=h), has_touch=w<500)
    p.set_default_timeout(7500)
    p.route(re.compile('^https?://'), lambda r: r.abort())
    p.on('request', lambda r: errors.append('network') if r.url.startswith(('http:', 'https:')) else None)
    p.on('pageerror', lambda e: errors.append(str(e)[:80]))
    p.on('console', lambda m: errors.append('console') if m.type=='error' or 'abcdef01' in m.text else None)
    p.add_init_script("""for(const key of ['localStorage','sessionStorage','indexedDB'])
        Object.defineProperty(window,key,{get(){throw Error('storage access')}})""")
    p.goto(src.as_uri())
    q=p.locator
    q('#enter-week').click()
    q('[data-files=week]').click()
    absent(q, 'Choose four files')
    clean=q('[data-alter=clean]')
    clean.press('Enter')
    check_map(p,w<500,False)
    q('[data-alter=time]').click()
    absent(q,'Check before importing')
    clean.click()
    expect(q('.access-map')).to_have_count(1)
    q('[data-alter=access]').click()
    absent(q,'Stop here')
    pick(q,local)
    check_map(p,w<500,True)
    q('#file-clear').press('Enter')
    absent(q,'Choose four files')
    for n in range(4):
        pick(q,record)
        expect(q('.access-map')).to_have_count(1)
        bad=local.copy()
        if n==0:
            edited=json.loads(bad[0])
            edited['rooms'][2]['control']['otherDecision']='EACCES'
            bad[0]=json.dumps(edited).encode()
        else:
            bad[n]+=b'CHANGED'
        pick(q,bad)
        absent(q,'Stop here' if not n else 'Check before importing')
    pick(q,local[:3])
    absent(q,'Select one complete set')
    pick(q,local)
    expect(q('.access-map')).to_have_count(1)
    with p.expect_file_chooser():
        q('#file-choose').click()
    absent(q,'Choose four files')
    q('#file-pick').dispatch_event('cancel')
    absent(q,'Choose four files')
    # A file disappearing between selection and the first read is recoverable.
    p.evaluate('''()=>{
      const read=File.prototype.arrayBuffer
      File.prototype.arrayBuffer=function(){
        File.prototype.arrayBuffer=read
        return Promise.reject(new Error('Private read error'))
      }
    }''')
    pick(q,local)
    absent(q,'Select one complete set')
    assert 'Private read error' not in q('body').inner_text()
    # Hold one genuine browser digest to simulate a slow read. Deliver it
    # after a newer rejection, cancellation or navigation.
    p.evaluate("""()=>{
      const digest=crypto.subtle.digest.bind(crypto.subtle)
      crypto.subtle.digest=async(...args)=>{
        const result=await digest(...args)
        if(window.hold){
          window.hold=false
          await new Promise(done=>{
            window.finish=done
            document.documentElement.dataset.digestHeld='yes'
          })
        }
        return result
      }
    }""")
    for action in ['newer','reject','cancel','clear','back','escape']:
        clean.click()
        expect(q('.access-map')).to_have_count(1)
        p.evaluate('window.hold=true;window.finish=null;delete document.documentElement.dataset.digestHeld')
        pick(q,local)
        expect(q('html')).to_have_attribute('data-digest-held','yes')
        absent(q,'Choose four files')
        if action=='newer':
            clean.click()
            expect(q('.access-map .tiny')).to_contain_text('Recorded example')
        elif action=='reject':
            q('[data-alter=access]').click()
        elif action=='cancel':
            q('#file-pick').dispatch_event('cancel')
        elif action=='clear':
            q('#file-clear').click()
        elif action=='back':
            q('#file-back').click()
            expect(q('[data-files=week]')).to_be_focused()
        else:
            p.keyboard.press('Escape')
            expect(q('#casebook')).to_be_hidden()
        p.evaluate('async()=>{finish();await new Promise(requestAnimationFrame)}')
        if action=='newer':
            expect(q('.access-map')).to_have_count(1)
            expect(q('.access-map .tiny')).to_contain_text('Recorded example')
            continue
        absent(q,'Stop here' if action=='reject' else 'Choose four files')
        if action=='escape':
            q('#enter-week').click()
        if action in ['back','escape']:
            q('[data-files=week]').click()
    clean.click()
    expect(q('.access-map')).to_have_count(1)
    q('#file-back').press('Enter')
    absent(q,'Choose four files')
    p.close()
    print('PASS',w,'four roles, 72 probe results, recorded and synthetic local files, privacy, edits, cancellation and recovery',flush=True)


with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,args=['--disable-webgl'])
    local=synthetic()
    for w,h in [(1280,800),(320,568)]:
        run(b,w,h,local)
    b.close()
    assert not errors,errors
