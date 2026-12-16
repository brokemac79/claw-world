from playwright.sync_api import sync_playwright,expect
from pathlib import Path
from urllib.parse import urlsplit
import sys
root='http://127.0.0.1:18817'
out=Path('screens');out.mkdir(exist_ok=True)
errors=[]
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/snap/bin/chromium',args=['--enable-unsafe-swiftshader'])
 a=b.new_page(viewport={'width':390,'height':844})
 a.set_default_timeout(11000)
 a.on('pageerror',lambda e:errors.append(str(e)))
 a.on('response',lambda r:errors.append([r.status,r.url]) if r.status>=400 else None)
 def guard(r):
  req=r.request
  path=urlsplit(req.url).path
  if req.method=='GET' and req.url.startswith(root+'/') and (path in ['/','/tour','/overview','/mailroom','/api/directory','/api/me','/api/wire'] or Path('world/client'+path).is_file()): r.continue_()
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
  a.goto(root+'/tour#hq');a.frame_locator('#interior iframe').locator('.bay').first.wait_for(state='attached',timeout=32000);cap('sample-hq')
  a.goto(root);a.goto(root+'/tour#film');v=a.locator('#player video').first;v.wait_for(state='attached')
  v.evaluate("el=>new Promise((ok,fail)=>{el.muted=true;if(el.readyState>=1)ok(true);else{el.onloadedmetadata=()=>ok(true);el.onerror=()=>fail(el.error.message)}})")
  print('movie',v.evaluate('el=>[el.videoWidth,el.videoHeight,el.duration]'),flush=True)
  v.evaluate('(el)=>{el.currentTime=61;return el.play()}');a.wait_for_timeout(1100)
  assert v.evaluate('el=>el.currentTime')>61.27
  print('Layout, keyboard, setup, releases, follow, ClawHub, pulse, celebration, story, rooms, video: OK')
 finally:
  print('Page errors',errors);b.close()
 assert not errors
