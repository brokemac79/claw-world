import {lifts,skyName} from './wings.js'
import {demo,recording} from './show.js'
import {floor,floorName,upstairs,evidence,ground} from './rooms.js'
import {daylight} from './life.js'
const $=id=>document.getElementById(id)
function add(parent,tag,value,cls=''){
 const e=document.createElement(tag);e.textContent=value;e.className=cls;parent.append(e);return e
}
function link(p,label,url){
 const el=add(p,'a',label,'choice');el.href=url
 if(url.startsWith('http')){el.target='_blank';el.rel='noreferrer noopener'}
 return el
}
function describe(person){
 const elapsed=person.since?' · '+Math.max(0,Math.floor((Date.now()-person.since)/60000))+'m':''
 return (person.task|| (person.helper?'Helper task':person.id?'Active session':'At rest'))+(person.model?' · '+person.model:'')+elapsed
}
export function mount({current,rooms,overview,control}){
 const header=document.querySelector('header')
 const key=add(header,'button','','lift')
 key.id='lift';key.setAttribute('aria-label','Lift and controls')
 add(key,'b',lifts.find(l=>l[0]===floor)[1]);add(key,'span','Lift  ↕')
 header.insertBefore(key,$('connection'))
 if(!window.__film){
  const tower=add(header,'button','','building')
  tower.id='building';tower.title='Whole building · scroll to explore'
  tower.setAttribute('aria-label','Whole building')
  tower.setAttribute('aria-pressed','false')
  add(tower,'i','','tiers-icon');add(tower,'span','Building')
  header.insertBefore(tower,key)
  tower.onclick=()=>{if(!overview)location.href='/overview'+(demo?'#showcase':'#building')}
 }
 const station=add(header,'button','Station','station')
 station.id='station';station.title='Crew, readings and incidents'
 header.insertBefore(station,$('connection'))
 const dial=add(document.body,'dialog','','switch')
 dial.id='switch';dial.setAttribute('aria-label','Claw HQ stations')
 const top=add(dial,'div','','dhead'),title=add(top,'h2','')
 const close=add(top,'button','×');close.setAttribute('aria-label','Close controls')
 close.onclick=()=>dial.close()
 dial.onclick=e=>{if(e.target===dial&&e.clientX<dial.getBoundingClientRect().left)dial.close()}
 const content=add(dial,'div','','paper')
 const stop=add(document.body,'button','End director  ×','endDirector')
 stop.hidden=true
 let audio
 function ding(){
  if(!audio||audio.state!=='running')return
  for(const [hz,dt] of [[830,0],[622,.26]]){
   const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+dt
   osc.frequency.value=hz;gain.gain.setValueAtTime(.072,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.78)
   osc.connect(gain);gain.connect(audio.destination);osc.start(at);osc.stop(at+.8)
  }
 }
 let directing=false,snap,offline,heard=0
 const glass=add(document.body,'div','','drizzle')
 glass.setAttribute('aria-hidden','true')
 for(let j=0;j<42;j++){
  const drop=add(glass,'i','')
  drop.style.left=(j*23.71%100)+'%';drop.style.animationDelay=-(j*.523)+'s'
 }
 const toast=add(document.body,'div','','chime');toast.hidden=true
 function open(name){
  content.replaceChildren();title.textContent=name
  if(!dial.open)dial.showModal()
  dial.scrollTop=0
 }
 const act=(label,fn)=>{const b=add(content,'button',label,'choice');b.onclick=fn;return b}
 function director(on){
  if(!overview){location.href='/'+floor+(demo?'#showcase':'#director');return}
  if(!control())return
  dial.close();directing=on
  control().director(on);stop.hidden=!on
  document.body.classList.toggle('screening',on)
 }
 stop.onclick=()=>director(false)
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&directing){e.preventDefault();director(false)}
 },true)
 function menu(){
  open('Lift')
  if(overview||!demo)act('Whole building · all floors',()=>{
   dial.close()
   if(overview)window.dispatchEvent(new Event('hq:building'))
   else location.href='/overview#building'
  })
  for(const [id,n,label] of lifts){
   const a=link(content,'','/'+id+(demo?'#showcase':''))
   add(a,'b',n);add(a,'span',label)
   const exploring=document.body.classList.contains('exploring')
   if(exploring&&overview){
    a.onclick=e=>{
     if(e.ctrlKey||e.metaKey)return
     e.preventDefault();dial.close()
     window.dispatchEvent(new CustomEvent('hq:floor',{detail:id}))
    }
   }
   if(id===(exploring?document.querySelector('.tier:not([hidden])')?.dataset.level:floor)&&(!exploring||document.querySelector('#cutaway').dataset.view!=='building'))a.classList.add('current')
  }
  add(content,'small','Control room')
  if(!demo)for(const [key,label] of [['shift','Shift · live watch'],['night','Overnight replay'],['usage','Usage & limits'],['wrapped','Claw Wrapped'],['tailor','Customise HQ']])act(label,()=>{dial.close();window.dispatchEvent(new CustomEvent('hq:shift',{detail:key}))})
  act('Station · live readings',()=>details())
  if(!demo&&window.AudioContext)act('Doorbell sound · '+(audio?'on':'off'),async()=>{
   if(audio){await audio.close();audio=null}else{audio=new AudioContext();await audio.resume();ding()}
   menu()
  })
  if(overview||!demo)act('Director · camera tour',()=>director(true))
  act('Showcase · sample data',()=>{open('Showcase');recording(content,add)})
  add(content,'p','Director follows activity on this floor. Showcase uses fictional activity, never your live data.')
 }
 key.onclick=menu
 const sub=(s)=>add(content,'small',s)
 const txt=(s)=>add(content,'p',s)
 function books(f,index){
  sub('New arrivals · knowledge mirror')
  if(!f.books)return txt('Shelf unavailable')
  txt(f.books.count+' sources · most recently updated first. Select a title to read the original source.')
  for(const [i,b] of f.books.latest.entries()){
   const a=b.href?link(content,(i+1)+'   '+b.title,b.href):add(content,'p',b.title+' · no external link')
   if(i===index){a.classList.add('current');requestAnimationFrame(()=>a.scrollIntoView({block:'nearest'}))}
  }
 }
 function details(which=current?.id,index){
  open(which?current?.name||'Station':'Station')
  if(!snap||offline)return txt('Waiting for fresh readings.')
  const f=snap.signals||{},h=f.hardware,v=f.vacuum,w=f.weather
  const show=(...ids)=>!which||ids.includes(which)
  if(which&&current){
   const issue=evidence(current,snap).incident
   if(issue){sub('Check station');txt(issue)}
  }
  if(!which||which==='maintenance'){
   sub('Incident desk')
   let count=0
   for(const c of ground){
    const d=evidence(c,snap)
    if(d.incident){count++;link(content,c.name+' · '+d.incident,'/'+c.id)}
   }
   if(!count)txt('No current faults reported.')
  }
  if(show('agents','satellite','scheduler','infrastructure')){
   const crew=evidence(ground[2],snap)
   sub('Crew on shift')
   if(!crew.activity)txt('Session data unavailable.')
   if(!crew.staff.length&&crew.activity)txt('No active desks.')
   for(const row of crew.staff)txt(row.role+' · '+describe(row))
   txt('No message content is collected.')
  }
  if(show('home')){
   sub('Home')
   txt(v?'Roborock · '+v.label+(v.battery==null?'':' · '+v.battery+'%'):'Vacuum unavailable')
   txt(!f.bell?'Bell feed unavailable':f.bell.press?'Last recorded ring · '+new Date(f.bell.press).toLocaleString('en-GB'):'No press in recent log')
   txt(f.lights?'Lights · '+(f.lights.on?'On':'Off'):'House lights · not connected')
   txt('Left window: mint when docked, blue when cleaning, amber for other readings. Right window: lights if connected, blue on a ring.')
  }
  if(show('servers','gateway','storage','power')){
   sub('Infrastructure')
   txt(h?'Root disk · '+h.disk+'% used · '+h.free+' GiB free':'Disk unavailable')
   txt('Temperature · '+(h?.temp==null?'No sensor':h.temp+'°C')+'   /   Power · '+(h?.watts==null?'No meter':h.watts+' W'))
   txt('Load · '+(snap.host?.load??'—')+' · '+(snap.host?.cores??'—')+' cores')
  }
  if(show('weather','home')){
   sub('Local weather')
   txt(w?skyName(w.code)+' · '+w.temp+'°C · Sunrise '+new Date(w.rise).toLocaleTimeString('en-GB')+' · Sunset '+new Date(w.set).toLocaleTimeString('en-GB'):'Weather unavailable')
   link(content,'Weather data · Open-Meteo ↗','https://open-meteo.com/')
  }
  if(show('engineering','maintenance')){
   sub('OpenClaw · my open pull requests')
   if(!f.pulls?.length)txt(f.pulls?'No open PRs.':'PR feed unavailable.')
   const base='https://github.com/openclaw/openclaw/'
   for(const p of f.pulls||[])link(content,'#'+p.number+' · '+p.checks+' checks'+(p.failed?' · Failed':''),base+'pull/'+p.number)
   sub('Main · recent workflows')
   if(!f.builds?.length)txt(f.builds?'No recent builds.':'Build feed unavailable.')
   for(const b of f.builds||[])link(content,b.workflow+' · '+b.status,base+'actions/runs/'+b.id)
  }
  if(show('library','research'))books(f,index)
  if(which==='studio')recording(content,add)
  if(show('comms','mailroom','maintenance','scheduler','agents')){
   sub('Scheduled runs')
   txt('No receipt can include intentional silence. Only execution errors trigger an incident.')
   link(content,'Open run history','/overview#history')
  }
 }
 station.onclick=()=>details()
 window.addEventListener('incident',()=>details())
 for(const b of document.querySelectorAll('.bay')){
  b.addEventListener('click',e=>{
   if(b.classList.contains('fault')&&e.target.closest('span')){
    e.preventDefault();details()
   }
  })
 }
 window.addEventListener('staff',e=>{open(e.detail.role);txt(describe(e.detail));act('See the whole shift',()=>details('agents'))})
 window.addEventListener('shelf',e=>details('library',e.detail))
 if(upstairs){
  $('play').hidden=true
  $('inspect').lastChild.textContent='Station'
  for(const id of ['inspect','summary'])$(id).onclick=()=>details()
 }
 if(demo){
  document.addEventListener('click',e=>{
   const a=e.target.closest('a')
   if(!a||a.classList.contains('choice')&&a.textContent==='Leave showcase'||a.origin!==location.origin)return
   a.hash='showcase'
  },true)
  document.body.classList.add('demo')
  for(const el of document.querySelectorAll('a[href^="/"]'))el.href+='#showcase'
 }
 let first=true
 return {sync(s,off,run){
  snap=s;offline=off
  if(!s)return
  const f=off?{}:s.signals||{},w=f.weather
  if(upstairs){
   $('play').hidden=true
   if(overview){
    $('context').textContent='Lift  /  '+floorName
    $('job').textContent=rooms.map(c=>c.name).join('  ·  ')
    $('outcome').textContent=off?'Waiting for fresh readings':'Choose a room to explore'
   }
  }
  if(demo){$('feed').textContent='Showcase';$('time').hidden=true}
  const bad=!off&&(current?evidence(current,s).incident:ground.some(c=>evidence(c,s).incident))
  station.classList.toggle('alert',!!bad)
  station.textContent=bad?'Incident':'Station'
  window.dispatchEvent(new CustomEvent('lightshift',{detail:Math.round(daylight(w)*10)/10}))
  glass.dataset.sky=w?skyName(w.code):''
  const press=f.bell?.press
  if(press&&s.serverTime-press>=0&&s.serverTime-press<40000&&heard!==press){
   heard=press;ding();toast.hidden=false;toast.textContent='Doorbell · Home'
   setTimeout(()=>toast.hidden=true,5500)
  }
  if(first&&control()){
   first=false
   if(location.hash==='#director')director(true)
   if(location.hash==='#history'&&!upstairs)$('inspect').click()
  }
 }}
}
