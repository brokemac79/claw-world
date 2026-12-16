from playwright.sync_api import sync_playwright,expect
import os,sys
from pathlib import Path
from urllib.parse import urlsplit
out=Path('screens');out.mkdir(exist_ok=True)
origin=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:18817'
live=len(sys.argv)>1 and sys.argv[2:]!=['--package']
if not live:assert urlsplit(origin).hostname=='127.0.0.1'
errs=[]
def guard(r):
 q=r.request;path=urlsplit(q.url).path
 valid=q.method=='GET' and (path in ['/','/tour','/api/directory','/api/me','/api/export','/api/wire'] or Path('world/client'+path).is_file())
 if not live and q.method=='POST' and path in ['/api/'+s for s in ['trial','save','pair','simulate','pause','resume','cancel','light','disconnect','delete','logout']]:valid=True
 if q.url.startswith(origin+'/') and valid:r.continue_()
 else:errs.append((q.method,q.url));r.abort()
def page(w):
 a=b.new_page(viewport={'width':w,'height':850},reduced_motion='reduce')
 a.on('pageerror',lambda e:errs.append(str(e)))
 a.on('console',lambda e:errs.append(e.text) if e.type=='error' else None)
 a.route('**/*',guard);a.set_default_timeout(6500);a.goto(origin+'/')
 a.locator('#cities .row').first.wait_for();a.locator('#account:not([disabled])').wait_for();return a
def click(a,title):a.get_by_role('button',name=title,exact=True).click()
def cap(a,name):
 a.wait_for_timeout(300);a.screenshot(path=str(out/(name+'.png')))
def layout(a):
 assert a.evaluate('document.documentElement.scrollWidth<=innerWidth'),a.viewport_size
 assert a.evaluate('[...document.querySelectorAll("dialog[open]")].every(d=>d.scrollWidth<=d.clientWidth+1)'),a.viewport_size
def create(a,name):
 a.locator('#account').click();click(a,'Start trial')
 a.get_by_placeholder('e.g. Lantern House').fill(name)
 a.locator('select').nth(1).select_option('1')
 a.locator('select').nth(2).select_option('4');a.locator('select').last.select_option('3')
def save(a):
 a.get_by_role('checkbox').check()
 click(a,'Save and list HQ')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/snap/bin/chromium'),args=['--enable-unsafe-swiftshader'])
 a=page(1366);cap(a,'home');layout(a)
 print('opened',a.locator('#online').inner_text(),errs,flush=True)
 for width in [320,390,400,401,760,761,960,961,1440]:
  a.set_viewport_size({'width':width,'height':845});layout(a)
  if width==390:cap(a,'mobile')
  a.locator('#privacy').focus();a.keyboard.press('Enter');layout(a);a.keyboard.press('Escape')
 a.locator('#query').fill('Tokyo');a.locator('#cities button').first.click()
 expect(a.locator('#town')).to_have_text('Tokyo')
 a.locator('#walk').click();layout(a);cap(a,'sample')
 expect(a.locator('.resident')).to_have_count(6)
 a.locator('.resident').first.click();expect(a.locator('#heading')).to_have_text('Luna Lab');cap(a,'reception')
 click(a,'Back to street');a.locator('#walk').click()
 a.set_viewport_size({'width':390,'height':835});a.locator('#walk').click();layout(a);cap(a,'smallstreet')
 a.locator('#walk').click()
 a.set_viewport_size({'width':1440,'height':845})

 if not live:
  create(a,'Ant HQ');cap(a,'edit');click(a,'Save privately')
  expect(a.locator('#eyebrow')).to_contain_text('Private')
  y=page(390);expect(y.locator('#total')).to_contain_text('0 listings')
  click(a,'Edit building');save(a)
  click(a,'Try pairing');assert a.get_by_text('Generate pairing code').is_disabled()
  a.get_by_role('checkbox').check();click(a,'Generate pairing code')
  a.locator('.pairCode').wait_for();click(a,'Cancel code')
  click(a,'Try pairing');a.get_by_role('checkbox').check();click(a,'Generate pairing code');click(a,'Simulate connection')
  expect(a.locator('#online')).to_contain_text('1 test signal')
  click(a,'Pause');expect(a.locator('#online')).to_contain_text('0 test signals')
  click(a,'Resume');click(a,'Send test signal')
  expect(a.locator('#online')).to_contain_text('1 test signal')
  cap(a,'account');a.keyboard.press('Escape')
  y.reload();y.locator('#inhabited').click();y.locator('#cities button').first.click()
  y.locator('#walk').click();y.locator('.resident').first.click();expect(y.locator('#heading')).to_have_text('Ant HQ')
  assert not y.get_by_text('Open local HQ').count()
  cap(y,'visitor');y.keyboard.press('Escape')
  create(y,'Second Observatory 123');layout(y);save(y);layout(y);y.keyboard.press('Escape')
  y.set_viewport_size({'width':320,'height':735});y.reload()
  y.locator('#account').click();click(y,'Edit building');layout(y)
  assert y.locator('select').nth(2).input_value()=='4';assert y.locator('select').last.input_value()=='3'
  y.keyboard.press('Escape')
  a.reload();expect(a.locator('#occupancy')).to_contain_text('2 buildings')
  a.locator('#walk').click();expect(a.locator('.resident')).to_have_count(2);cap(a,'street')
  a.locator('.resident').last.click()
  shared=a.url;assert '#plot-' in shared
  q=page(390);q.goto(shared);expect(q.locator('#heading')).to_have_text('Second Observatory 123')
  assert not q.get_by_text('Open local HQ').count()
  q.reload();expect(q.locator('#heading')).to_have_text('Second Observatory 123');q.close();a.keyboard.press('Escape')
  a.locator('#account').click();click(a,'Disconnect');expect(a.locator('#online')).to_contain_text('0 test signals')
  def outage(route):route.fulfill(status=200,body='not JSON')
  a.route('**/api/directory',outage);a.reload()
  expect(a.locator('#total')).to_have_text('Directory unavailable')
  expect(a.locator('#account')).to_have_text('My HQ');a.locator('#account').click()
  with a.expect_download() as d:click(a,'Export data')
  assert 'Ant HQ' in Path(d.value.path()).read_text()
  click(a,'Hide HQ');expect(a.locator('#eyebrow')).to_contain_text('Private')
  a.unroute('**/api/directory',outage);a.reload()
  expect(a.locator('#total')).to_contain_text('1 listing');a.locator('#account').click()
  click(a,'Delete account');click(a,'Delete permanently');expect(a.locator('#account')).to_have_text('Try it')
  y.locator('#account').click();click(y,'End trial');expect(y.locator('#total')).to_contain_text('0 listings')
  y.close()
 a.goto(origin+'/tour');a.locator('#actions').get_by_text('← One World').click()
 a.locator('#cities .row').first.wait_for()
 b.close()
print('Live' if live else 'Isolated',errs);assert not errs
