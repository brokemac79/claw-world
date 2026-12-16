"""Regression test for held globe drags. Use with a running trial."""
from playwright.sync_api import sync_playwright
import sys,math,os
origin=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:18817'
candidate=sys.argv[2] if len(sys.argv)>2 else None
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM','/snap/bin/chromium'),args=['--enable-unsafe-swiftshader'])
 for width in (1366,390):
  a=b.new_page(viewport={'width':width,'height':850},reduced_motion='reduce')
  errors=[]
  a.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   if r.request.method!='GET' or not r.request.url.startswith(origin+'/'):
    errors.append(r.request.url);return r.abort()
   if candidate and r.request.url==origin+'/neighbours.js':
    return r.fulfill(path=candidate,content_type='text/javascript')
   r.continue_()
  a.route('**/*',route)
  a.set_default_timeout(4500)
  a.goto(origin+'/')
  marker=a.locator('#marker')
  marker.wait_for()
  box=a.locator('#earth').bounding_box()
  x,y=box['x']+box['width']/2,box['y']+box['height']/2
  def at():
   a.wait_for_timeout(115)
   m=marker.bounding_box()
   assert m, 'Marker vanished on drag'
   frame=a.locator('#earth').bounding_box()
   return m['x']+m['width']/2-frame['x'],m['y']+m['height']/2-frame['y']
  def move(dx,dy):
   a.mouse.move(x+dx,y+dy)
   return at()
  a.mouse.move(x,y);a.mouse.down()
  start=at()
  for dx,dy in [(2,0),(6,0),(18,0),(36,0),(0,24),(-24,0),(0,-24),(0,0)]:
   pos=move(dx,dy)
   delta=math.dist(pos,start)
   assert delta<1.5*math.hypot(dx,dy)+1,(dx,dy,start,pos)
   if dx:assert dx*(pos[0]-start[0])>0,(dx,dy,start,pos)
   if dy:assert dy*(pos[1]-start[1])>0,(dx,dy,start,pos)
  a.mouse.up()
  assert math.dist(at(),start)<1
  a.locator('[data-city="46"]').click() # Wellington, near longitude +180
  a.locator('#town').get_by_text('Wellington').wait_for()
  a.evaluate('window.scrollTo(0,0)')
  a.wait_for_timeout(250)
  a.mouse.move(x,y);a.mouse.down()
  start=at()
  end=move(-54,0)
  assert 4<start[0]-end[0]<75,(start,end)
  a.mouse.up()
  a.mouse.down();back=move(0,0);a.mouse.up()
  assert math.dist(start,back)<1,(start,back)
  a.locator('#rotate').click()
  a.wait_for_timeout(200)
  assert math.dist(start,at())<1
  assert not errors,errors
  print(width,'px: tiny, horizontal, vertical, reverse, date line, repeated grab, re-centre OK')
  a.close()
 b.close()
