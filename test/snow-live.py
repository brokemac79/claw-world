"""Opt-in full local lab. A temporary loopback server and fictional inputs only."""
import sys, subprocess, os, json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
out=Path('screens/snow')
out.mkdir(parents=True,exist_ok=True)
preview='--preview' in sys.argv
record='--record' in sys.argv
src="import {serve} from './snow-day/live.mjs';const {server,url,token}=await serve({preview:"+('true' if preview else 'false')+"});console.log(url+'/#'+token);process.stdin.once('data',()=>{server.close();process.stdin.destroy()})"
proc=subprocess.Popen(['node','--input-type=module','-e',src],stdout=subprocess.PIPE,stdin=subprocess.PIPE,text=True,encoding='utf-8')
try:
 url=proc.stdout.readline().strip()
 assert url.startswith('http://127.0.0.1:')
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=['--mute-audio'])
  size={'width':1280,'height':720}
  ctx=browser.new_context(viewport=size,reduced_motion='reduce',accept_downloads=True,**(dict(record_video_dir=out,record_video_size=size) if record else {}))
  p=ctx.new_page()
  errors=[]
  p.on('pageerror',lambda e:errors.append(str(e)[:200]))
  p.on('console',lambda e:errors.append(e.text[:160]) if e.type=='error' and '404' not in e.text else None)
  p.goto(url)
  assert '#' not in p.url
  find=p.locator
  def press(s):
   if record and case=='success':p.wait_for_timeout(1700)
   find('#'+s).click(timeout=7000)
  def shot(s):p.screenshot(path=out/('live-'+s+'.png'))
  expect(find('#enter-week')).to_have_text('OpenShell lab')
  find('#enter-week').click()
  expect(find('#four-run')).to_be_visible()
  expect(find('#four-source')).to_contain_text('Recorded test')
  find('.case-close').click()
  for case in ('success','decline','uncertain'):
   press('trigger')
   press('investigate')
   press('choose-20')
   press('run-conflict' if case=='uncertain' else 'run-local')
   print('Started',case,flush=True)
   expect(find('#live-journey')).to_contain_text('Home',timeout=50000)
   shot('running')
   if case=='uncertain':
    expect(find('#live-heading')).to_have_text('We need a human.',timeout=650000)
    expect(find('#live-details')).to_contain_text('No information passed to Work.')
    shot('uncertain')
    press('live-back')
    print('OK no handoff on conflict',flush=True)
    continue
   expect(find('#headline-snow')).to_have_text('20 minutes overlap',timeout=650000)
   expect(find('#restart')).to_be_disabled()
   expect(find('[data-walk="10"]')).to_be_disabled()
   press('find-gap')
   expect(find('#work-range')).to_have_text('13:40–14:10')
   press('approve' if case=='success' else 'decline')
   expect(find('#title-snow')).to_have_text('Time for both.' if case=='success' else 'The clash stays.',timeout=60000)
   shot(case)
   press('inspect-lock')
   find('[data-view=audit]').click()
   shot(case+'-evidence')
   if record and case=='success':
    p.wait_for_timeout(2500)
    find('#raw summary').click()
    find('#proof-log').scroll_into_view_if_needed()
    p.wait_for_timeout(3500)
   with p.expect_download() as download:press('proof-save')
   rec=json.loads(download.value.path().read_bytes())
   assert rec['outcome']==('approved' if case=='success' else 'declined')
   assert len(rec['rooms'])==(4 if case=='success' else 2)
   assert rec['handoff']=={'start':'14:10','end':'14:50'}
   if '--compare' in sys.argv and case=='success':
    find('[data-view=four]').click()
    for scope in ('folder','files','minimal'):
     find('[data-scope='+scope+']').click()
     press('four-run')
     p.wait_for_function('''()=>/Local run verified|No new result/.test(document.querySelector('#four-status').textContent)''',timeout=440000)
     expect(find('#four-status')).to_contain_text('Local run verified',timeout=2000)
     expect(find('#four-source')).to_contain_text('Your local run')
     with p.expect_download() as download:press('four-save')
     run=json.loads(download.value.path().read_bytes())
     assert run['trace']['tools'][1]==dict(denied=scope=='minimal',marker=False)
     assert run['trace']['tools'][3]==dict(denied=scope!='folder',marker=scope=='folder')
     assert run['agent']['answer']==dict(check='migration',minutes=30)
     shot('four-'+scope)
     press('four-watch')
     scene=p.frame_locator('#hq-view iframe')
     expect(scene.locator('.dispatch[data-cue=answer]')).to_be_visible(timeout=30000)
     press('four-back')
     expect(find('#four-source')).to_contain_text('Recorded test')
     with p.expect_download() as example:press('four-save')
     assert example.value.suggested_filename=='OpenShell-'+scope+'-recorded.json'
     assert json.loads(example.value.path().read_bytes())==json.loads(Path('snow-day/runs/four-'+scope+'.json').read_bytes())
     press('four-switch')
     expect(find('#four-source')).to_contain_text('Your local run')
     with p.expect_download() as saved:press('four-save')
     assert saved.value.suggested_filename=='OpenShell-'+scope+'-local.json'
     assert json.loads(saved.value.path().read_bytes())==run
     print('OK live',scope,run['agent']['tools'],run['background'],flush=True)
   find('.case-close').click()
   if case=='success':
    press('save-plan')
    for i in range(2):
     with p.expect_download() as download:find('#downloads a').nth(i).click()
     assert download.value.path().read_bytes()==rec['rooms'][i+2]['event'].encode()
    find('.case-close').click()
   else:expect(find('#save-plan')).to_be_hidden()
   print('OK',case,rec['at'],len(rec['rooms']),'rooms',flush=True)
   press('restart')
  assert not errors,errors
  ctx.close()
  if record:
   p.video.save_as(out/'real.webm')
   p.video.delete()
  browser.close()
finally:
 if proc.poll() is None:
  proc.stdin.write('stop\n')
  proc.stdin.flush()
  proc.wait(timeout=25)
