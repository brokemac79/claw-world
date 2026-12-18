from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from urllib.parse import urlsplit
import sys,os
root=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:18817'
assert urlsplit(root).hostname=='127.0.0.1'
out=Path('screens');out.mkdir(exist_ok=True)
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/snap/bin/chromium'),args=['--enable-unsafe-swiftshader'])
 a=b.new_page(viewport={'width':390,'height':844})
 a.set_default_timeout(11000)
 a.on('pageerror',lambda e:errors.append(str(e)))
 a.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
 def guard(r):
  req=r.request
  path=urlsplit(req.url).path
  if req.method=='GET' and req.url.startswith(root+'/') and (path in ['/','/tour','/demo','/london-sample','/london-sample.js','/overview','/mailroom','/api/directory','/api/me','/api/wire'] or Path('world/client'+path).is_file()): r.continue_()
  else: errors.append(req.url);r.abort()
 a.route('**/*',guard)
 def cap(name):
  a.wait_for_timeout(320);a.screenshot(path=str(out/(name+'.png')))
 def click(sel):a.locator(sel).first.click()
 def close():a.keyboard.press('Escape');a.locator('dialog[open]').first.wait_for(state='detached')
 def layout():
  assert a.evaluate('document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll("dialog[open]")].every(d=>d.scrollWidth<=d.clientWidth+1)'),a.viewport_size
 try:
  a.goto(root);a.locator('#account:not([disabled])').wait_for();cap('phone')
  for width in [320,390,760,761,961,1440]:
   a.set_viewport_size({'width':width,'height':850});layout()
   for control in ['guide','lights','journey','news']:
    click('#'+control);layout();close()
  click('#guide');cap('setup');close()
  click('#bulletin');expect(a.locator('#wire h2')).to_contain_text('v20');cap('release')
  click('.wNav button:nth-child(2)');click('.wRow button');a.get_by_role('button',name='Follow #').first.click()
  expect(a.locator('.wField').last).to_contain_text('Remove')
  click('.wNav button:nth-child(3)');expect(a.locator('#wire h2')).to_contain_text('Sample listings')
  click('.wNav button:nth-child(5)');click('button:text-is("Use 6 examples")');click('button:text-is("Combine locally")')
  expect(a.locator('#wire')).to_contain_text('6 contributions');close()
  click('#celebrate');a.wait_for_timeout(1300);expect(a.locator('#celebrate')).to_have_attribute('aria-pressed','true');cap('fireworks')
  click('#walk');click('#venues');click('button:text-is("Discord Plaza →")');click('a.story')
  a.wait_for_url('**#story-0');a.wait_for_timeout(1700);cap('fix')
  assert 'Discord' in a.locator('body').inner_text() or 'Issue' in a.locator('body').inner_text(),a.locator('body').inner_text()[:500]
  a.emulate_media(reduced_motion='reduce')
  a.set_default_timeout(90000)
  a.goto(root+'/#street-1');expect(a.locator('#streetTitle')).to_have_text('Manchester')
  click('#lights')
  expect(a.locator('#content')).to_contain_text('private, local HQ')
  expect(a.locator('#content .primary')).to_have_attribute('href','/demo?city=1')
  click('#content .primary')
  a.wait_for_url('**/demo?city=1')
  frame=a.frame_locator('iframe')
  expect(frame.locator('#panorama')).to_have_attribute('data-ready','yes',timeout=90000)
  expect(frame.locator('#mode')).to_contain_text('Simulated')
  expect(frame.locator('.vista .window')).to_have_count(17)
  expect(frame.locator('#priority')).to_have_accessible_name('1 failed run · 4 rooms · Review Engineering')
  assert frame.locator('.vista canvas').evaluate("c=>!!c.getContext('webgl2')")
  assert frame.locator('body').evaluate("()=>{try{return !window.localStorage}catch(e){return e.name==='SecurityError'}}")
  cap('current-london')
  frame.locator('.tokyo-key').click()
  expect(frame.locator('.tk-missing')).to_be_visible()
  frame.locator('.vw-up').click()
  frame.locator('.rail .find-key').click()
  field=frame.get_by_role('combobox',name='Find a room, schedule or action')
  field.fill('festival')
  field.press('Enter')
  expect(frame.locator('.vw-street')).to_be_visible()
  frame.locator('.vw-home').click()
  frame.locator('.film-key').click()
  expect(frame.locator('.cinema video')).to_have_js_property('duration',96,timeout=30000)
  frame.locator('.ki-exit').click()
  frame.locator('#priority').click()
  expect(frame.locator('.rail .reading')).to_have_text('Engineering · Error',timeout=60000)
  frame.get_by_role('button',name='Activity',exact=True).click()
  frame.locator('.replay-file').click()
  expect(frame.locator('.tk-missing')).to_be_visible()
  a.get_by_role('link',name='← Manchester street').click()
  expect(a.locator('#streetTitle')).to_have_text('Manchester')
  click('#lights')
  a.get_by_role('link',name='Original HQ',exact=True).click()
  frame=a.frame_locator('#interior iframe')
  expect(frame.locator('body[data-ready=yes]')).to_be_visible(timeout=90000)
  expect(frame.locator('#cutaway[data-view=building] .cell')).to_have_count(17,timeout=90000)
  assert frame.locator('#scene').evaluate("c=>!!c.getContext('webgl2')")
  expect(a.locator('.street-return')).to_contain_text('Original City Lights')
  expect(a.locator('.street-return')).to_contain_text('London sample')
  expect(a.locator('#home')).to_have_accessible_name('London sample')
  assert frame.locator('body').evaluate("""async()=>{
    const {reading}=await import('/loft/wings.js')
    const {sample}=await import('/loft/sample.js')
    return reading({id:'maintenance'},sample)[0]
  }""")=='1 fault'
  cap('sample-hq');print('17-room WebGL London ready')
  frame.locator('.deck-key').first.click()
  expect(frame.locator('#cutaway[data-view=floor] .cell:visible')).to_have_count(2)
  print('Rooftop entered');click('#return')
  expect(a.locator('#interior iframe')).to_have_count(0)
  expect(a.locator('body')).to_contain_text('London')
  click('#home')
  expect(a.locator('#desc')).to_contain_text('17 fictional rooms')
  a.reload()
  a.get_by_role('link',name='← Manchester street').click()
  expect(a.locator('#streetTitle')).to_have_text('Manchester')
  a.set_default_timeout(15000)
  a.emulate_media(reduced_motion='no-preference')
  a.goto(root);click('#lights')
  a.get_by_role('link',name='Watch film · 1:36',exact=True).click()
  a.wait_for_url('**/tour?city=0#film')
  v=a.locator('#player video').first;v.wait_for(state='attached')
  v.evaluate("el=>new Promise((ok,fail)=>{el.muted=true;if(el.readyState>=1)ok(true);else{el.onloadedmetadata=()=>ok(true);el.onerror=()=>fail(el.error.message)}})")
  print('movie',v.evaluate('el=>[el.videoWidth,el.videoHeight,el.duration]'),flush=True)
  assert abs(v.evaluate('el=>el.duration')-96)<0.2
  expect(a.locator('#filmDownload')).to_have_attribute('href','/living-hq.mp4')
  v.evaluate('(el)=>{el.currentTime=61;return el.play()}');a.wait_for_timeout(1100)
  assert v.evaluate('el=>el.currentTime')>61.27
  a.locator('#filmOther').click()
  a.wait_for_url('**/tour?edition=original&city=0#film')
  expect(v).to_have_js_property('duration',130,timeout=15000)
  expect(a.locator('#filmDownload')).to_have_attribute('href','/claw-world.mp4')
  a.locator('#filmOther').click()
  a.wait_for_url('**/tour?city=0#film')
  expect(v).to_have_js_property('duration',96,timeout=15000)
  click('#exitFilm')
  expect(a.locator('#player')).not_to_be_visible()
  print('Layout, keyboard, setup, releases, follow, ClawHub, pulse, celebration, story, rooms, video: OK')
 finally:
  print('Page errors',errors);b.close()
 assert not errors
