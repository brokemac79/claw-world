"""Optional axe-core check of the offline tour. Set AXE_PATH to your trusted
axe.min.js (tested with 4.11). Build the full tour first or pass its directory.
This automated pass complements the keyboard tests. It cannot certify access.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os,sys
source=Path(os.environ['AXE_PATH']).read_text('utf8')
root=Path(sys.argv[1] if len(sys.argv)>1 else 'screens/Claw-World').resolve()
issues=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,args=['--disable-webgl','--mute-audio'])
 p=b.new_page(offline=True,reduced_motion='reduce',viewport={'width':1280,'height':800})
 p.set_default_timeout(20000)
 q=p.locator
 def nav(file):
    p.goto((root/('Claw-World-'+file.split('#')[0]+'.html')).as_uri()+('#'+file.split('#')[1] if '#' in file else ''))
    p.evaluate("document.fonts.ready")
    p.evaluate(source)
 def audit(name,sel=None):
    if sel=='esc':p.keyboard.press('Escape')
    elif sel:q(sel).first.click()
    p.evaluate("document.fonts.ready")
    violations=p.evaluate("async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']},resultTypes:['violations']})).violations")
    for v in violations:
        issues.append((w,name,v['id'],[node['target'] for node in v['nodes']]))
        print(issues[-1],flush=True)
 for w,h in [(1280,720),(320,568),(390,844),(844,390),(1440,900)]:
    p.set_viewport_size(dict(width=w,height=h))
    nav('Start-Here')
    audit('start')
    audit('afternoon','#try-snow a[href="#afternoon"]')
    nav('Overnight#play')
    q('.play-card').wait_for()
    audit('alert')
    audit('home','.play-primary')
    audit('work','.play-primary')
    audit('proof','.play-links button:nth-child(2)')
    p.keyboard.press('Escape')
    audit('schedule','.play-primary')
    audit('wrong','.play-options button:last-child')
    audit('fit','.play-options button:first-child')
    audit('files','.play-primary')
    p.get_by_role('button',name='Give Work a key').click()
    audit('keys')
    audit('trial','[data-grant=minimal]')
    audit('trialChecks','.evidence-key')
    audit('repeatReads','.trial-repeat button')
    p.get_by_role('button',name='Try the mailroom').click()
    audit('keysOn')
    for bit in (16,8,4):
        q(f'.mail-ring button[data-bit="{bit}"]').click()
    audit('sealed')
    audit('receipt','.play-actions .play-primary')
    audit('repeatWriter','.trial-repeat button')
    p.keyboard.press('Escape')
    audit('locked','.mail-ring button[data-bit="1"]')
    nav('Start-Here')
    nav('Overnight#my-day')
    q('.own-pick').wait_for()
    audit('own')
    q('.own-pick input').set_input_files([str(f) for f in Path('snow-day/runs/filmed').glob('*') if f.name in ['private-day.json','work.ics','home.ics','release-review.md']])
    q('.play-card').wait_for()
    audit('my-view')
    nav('Snow-Day#check-example')
    q('#file-status').get_by_text('All four agree').wait_for()
    audit('check')
    audit('overlap','#check-again summary')
    audit('late','#check-again .again-actions button:last-child')
    nav('Film-Day')
    audit('walk')
    nav('Snow-Day#week')
    q('#week-title').wait_for()
    audit('routine')
    nav('Overnight')
    q('.rail button:visible').first.wait_for()
    audit('building')
    print(w,h,'27 screens checked',flush=True)
 b.close()
if issues:
    raise SystemExit(f'{len(issues)} accessibility findings')
