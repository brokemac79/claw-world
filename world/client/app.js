import {back as worldReturn,street} from './street-return.js'
import {mountShift} from './loft/shift.js'
import {settings} from './loft/sample.js'
import {connectWire} from './wire.js'
import {setup} from './deck.js'
import {ticketAt,mapEvent} from './island.js'
import {stories} from './stories.js'
import {profile,stats,sun,season,save} from './sim.js'
import {atlas,places,total,num,clamp,mix} from './atlas.js'
import {neighbourhood} from './city.js'
const $=id=>document.getElementById(id),canvas=$('world'),c=canvas.getContext('2d',{alpha:false})
const globe=atlas(c),reduced=matchMedia('(prefers-reduced-motion: reduce)')
let w,h,small,hits=[],level=0,focus=0,town=places[0].towns[0],model,hover=null,pick=null
let yaw=-12,lat=23,zoom=0,view={x:0,y:0,k:1},transition,drag,idle=0,last=0,then=0,step=0,activeFrame
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
const toAngle=(a,b)=>a+(((b-a+180)%360+360)%360)-180
const action=(parent,text,fn,cls='')=>{
 const a=document.createElement('button')
 a.textContent=text;a.className=cls;a.onclick=fn;parent.append(a);return a
}
function row(parent,p,fn){
 const b=action(parent,'',fn,'row')
 b.innerHTML='<b class="dot">'+(p.key===0?'◆':'·')+'</b>'+p.name+'<span>'+(p.count?num(p.count):'')+'</span>'
 b.onpointerenter=()=>hover=p;b.onpointerleave=()=>hover=null
}
let route=null,until=0
const celebrations=()=>until>performance.now()||season()===2
function launch(){
 until=performance.now()+90000
 $('liveRelease').hidden=false
 $('liveRelease').dataset.event=String(until)
}
function stopAt(id){
 route=null
 if(level<2)load(places[level===0?0:focus].towns[0])
 if(level!==2&&level!==3)city(town)
 building(model.district[id])
}
function release(){
 route=null
 if(level>=4)earth()
 launch();update()
}
$('liveRelease').onclick=()=>{
 until=0
 if(season()===2){profile.event=1;save()}
 $('liveRelease').hidden=true
}
function watch(index){
 if(level<2)load(places[level===0?0:focus].towns[0])
 route={index,place:town,elapsed:0,last:performance.now(),play:true,follow:true}
 settle(2)
}
function viewLink(){
 const a=route.place,b=a.country===2?places[0].towns[0]:places[2].towns[0]
 earth();transition=null;zoom=0
 yaw=a.country===0?70:Math.atan2(Math.sin(a.loc[0]*Math.PI/180)+Math.sin(b.loc[0]*Math.PI/180),Math.cos(a.loc[0]*Math.PI/180)+Math.cos(b.loc[0]*Math.PI/180))*180/Math.PI
 lat=clamp((b.loc[1]+a.loc[1])/2+6,-68,70)
 idle=performance.now()+30000
}
function follow(){
 if(!route)return
 load(route.place);route.follow=true;pick=null;settle(2)
}
function followControls(acts){
 if(route.elapsed>=26){route=null;action(acts,'Watch another fix',()=>watch(0),'secondary');return}
 action(acts,'Follow #'+stories[route.index].issue,follow,'primary')
}
function chooseStory(){
 const list=$('content');list.replaceChildren()
 $('topic').textContent=town.name+'   /   Public snapshots'
 $('heading').textContent='Watch a fix'
 stories.forEach((s,i)=>{
  const b=action(list,s.repo+' #'+s.issue+' · '+s.summary,()=>{$('modal').close();watch(i)},'long')
  b.dataset.issue=s.issue
 })
 const note=document.createElement('p');note.textContent='GitHub milestones are real. Dialogue, locations, journeys and releases are simulated.';list.append(note)
 $('modal').showModal()
}
function sources(){
 const s=stories[route.index],root='https://github.com/openclaw/'+s.repo
 $('topic').textContent=s.date+'   /   UTC'
 $('heading').textContent=s.summary
 const list=$('content')
 list.innerHTML='<pre>'+s.times.map((v,i)=>v+'   '+['Issue opened','PR opened','PR merged','Issue closed'][i]).join('\n')+'</pre><p>The Discord thread, cities and release are fictional. A merged PR is not a release.</p>'
 for(const [label,path,n] of [['Issue','issues',s.issue],['PR','pull',s.pr]]){
  const a=document.createElement('a');a.href=root+'/'+path+'/'+n;a.textContent=s.repo+' · '+label+' #'+n+' ↗';a.target='_blank';a.rel='noopener noreferrer';list.append(a)
 }
 action(list,'Prepare an issue',()=>deck.issue(s.repo))
 $('modal').showModal()
}
function runningOther(){return route&&route.index!==0}
function routeUI(acts){
 $('eyebrow').textContent=''
 const list=$('places')
 $('title').textContent=town.name
 $('title').className='long'
 const bar=document.createElement('input')
 bar.type='range';bar.id='localTime';bar.min=0;bar.max=260;bar.value=route.elapsed*10
 bar.setAttribute('aria-label','Follow the fix')
 bar.oninput=()=>{route.elapsed=+bar.value/10;route.play=false;route.follow=true;transition=null}
 acts.append(bar)
 const toggle=action(acts,'Pause',()=>{if(route.elapsed>=26)route.elapsed=0;route.play=!route.play;route.follow=true;transition=null},'primary')
 toggle.id='runFix'
 action(acts,'World link',viewLink,'secondary')
 action(acts,'Sources',sources,'secondary')
 action(acts,'Other issues',chooseStory,'secondary')
 action(acts,'Done',()=>{route=null;city(town)},'secondary')
 for(const site of model.district.slice(0,5)){
  const b=action(list,site.name,()=>{
   if(runningOther()&&site.id<5){sources();return}
   stopAt(site.id);deck.venue(site.id)
  },'row')
  b.dataset.place=site.id
 }
}
function tick(ms){
 if(!route)return null
 const r=route
 if(r.play&&!$('modal').open&&!document.hidden)r.elapsed=Math.min(26,r.elapsed+clamp((ms-r.last)/1000,0,.24))
 r.last=ms
 const job=ticketAt(r.elapsed,r.index)
 if(r.elapsed===26&&r.play){
  r.play=false;launch()
  if(level!==2||town!==r.place){route=null;update();return null}
 }
 if(level!==2||town!==r.place)return null
 if(r.follow)view=job.view
 const end=r.elapsed>=26
 $('runFix').textContent=end?'Replay':r.play?'Pause':'Play'
 $('localTime').value=Math.round(r.elapsed*10)
 const text=end?'Simulated release · Zoom out to Earth':job.phase
 if($('eyebrow').textContent!==text){
  $('eyebrow').textContent=text
  $('desc').textContent=end?'Release Tower lights up the world.':job.caption
  for(const el of $('places').children)el.classList.toggle('here',+el.dataset.place===job.k)
 }
 return end?null:job
}

function resize(){
 if(!canvas.clientWidth||!canvas.clientHeight)return
 w=canvas.clientWidth;h=canvas.clientHeight;small=w<=740
 const ratio=Math.min(1.65,devicePixelRatio,Math.sqrt(2900000/(w*h)))
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
 c.setTransform(ratio,0,0,ratio,0,0)
 if(level<4)paint(performance.now())
}
function travel(n){
 if(n===0)earth()
 if(n===1)country(focus)
 if(n===2)city(town)
 if(n===3)building(pick||model.home||model.center)
 if(n===4||n===5)inside(n)
}
function update(){
 hover=null;hits=[]
 document.body.classList.toggle('city',level===2||level===3)
 document.body.classList.toggle('inside',level>=4)
 $('panel').hidden=level>=4;$('roomNav').hidden=level<4
 $('scale').hidden=level>=4;$('interior').hidden=level<4
 $('out').disabled=level===0
 if(level<4){stopReplay();$('interior').replaceChildren();activeFrame=null}
 const name=places[focus].name
 $('trail').replaceChildren()
 const crumb=['Earth',name,town.name,pick?.name,settings().name||'Inside HQ','Mailroom']
 for(let i=0;i<=level;i++){
  if(!crumb[i]||i===3&&level>=4)continue
  if(i){const sep=document.createElement('b');sep.textContent='›';$('trail').append(sep)}
  action($('trail'),crumb[i],()=>travel(i))
 }
 const acts=$('actions'),list=$('places')
 acts.replaceChildren();list.replaceChildren()
 const set=(eye,title,desc,tip)=>{
  $('eyebrow').textContent=eye;$('title').textContent=title
  $('title').className=title.length>7?'long':''
  $('desc').innerHTML=desc;$('tip').textContent=tip
 }
 if(level===2&&route&&town===route.place){
  routeUI(acts)
 }else if(level===0){
  set('01   /   Global atlas','Earth','<b>'+num(total)+'</b> simulated Claws across <b>'+places.length+'</b> countries.','Drag to rotate · Scroll into a country')
  for(const i of [0,1,2,3])row(list,places[i],()=>country(i))
  action(acts,'← One World',()=>location.assign(worldReturn),'secondary')
  action(acts,'All countries  ↗',browse,'secondary')
  action(acts,'Fly to London  ↘',()=>deck.enter(1),'primary')
  action(acts,'Claw Wrapped  ↗',()=>shift.open('wrapped'),'secondary')
  if(route)followControls(acts);else action(acts,'Discord → GitHub',()=>watch(0),'secondary')
  action(acts,'✦ Release fireworks',()=>deck.enter(11,true),'secondary')
 }else if(level===1){
  const p=places[focus]
  set('02   /   Country',name,'<b>'+num(p.count)+'</b> Claws in three imagined cities.','Select a city · Scroll out to Earth')
  for(const t of p.towns)row(list,t,()=>city(t))
  if(route)followControls(acts);else action(acts,'← Earth',earth,'secondary');action(acts,'Choose city',browse,'secondary')
 }else if(level===2){
  set('03   /   '+name,town.name,'<b>'+num(town.count)+'</b> simulated Claws. Explore a model street.','Drag to explore · Select a building')
  for(const p of model.featured.slice(0,3))row(list,p,()=>building(p))
  if(route)followControls(acts);else action(acts,'Watch a fix',chooseStory,'secondary')
  action(acts,'Explore',browse,'secondary')
  action(acts,'✦ Fireworks',release,'secondary')
  if(town.key===0)action(acts,'Fly to London  ↘',()=>deck.enter(1),'primary')
 }else if(level===3){
  set(pick.home?'04   /   London sample':'04   /   '+town.name,pick.name,pick.home?'Original City Lights · <b>17 fictional rooms</b>. No gateway connected.':pick.detail+'. '+(pick.kind==='tower'?'The scene is invented. Interiors stay private.':'Watch the Claws passing by.'),'Scroll out to the city')
  if(pick.kind==='civic'){
   $('desc').textContent=pick.detail
   action(acts,['Read thread','Issue board','Try a fix','Review','Release notes','Browse skills','Meet contributors','History','Visit HQ'][pick.id],()=>deck.venue(pick.id),'primary')
   if(pick.id===4)action(acts,'✦ Launch fireworks',release,'secondary')
   else action(acts,'Watch a fix',chooseStory,'secondary')
  }
  if(pick.home)action(acts,'Go inside  →',()=>inside(4),'primary')
  action(acts,'← City',()=>city(town),'secondary')
  if(pick.home)action(acts,'Morning shift',()=>$('shiftKey').click(),'secondary')
  if(pick.home)action(acts,'My Claw',()=>deck.enter(7),'secondary')
  if(pick.open&&!pick.home)action(acts,'Visit showcase',()=>deck.visit(pick.trade),'primary')
  if(!pick.home)action(acts,'Next stop',()=>building(nextBuilding()),'secondary')
 }else{
  $('return').textContent=level===4?'‹ City':'‹ HQ'
  $('visit').textContent=level===4?'Visit the mailroom →':'Back to the city'
  $('tip').textContent=level===4?'Inside a simulated HQ · Hover for room guides':'Demo courier · Drag to look around'
 }
}
function nextBuilding(){
 const a=model.featured
 return a[(a.indexOf(pick)+1)%a.length]
}
function tween(seconds,fn,finish){
 transition=null
 if(reduced.matches){fn(1);finish?.();return}
 const t=performance.now()
 transition=ms=>{
  const u=clamp((ms-t)/(seconds*1000))
  fn(smooth(u))
  if(u>=1){transition=null;finish?.()}
 }
}
function settle(n){level=n;transition=null;drag=null;idle=performance.now()+4500;update()}
function earth(){
 const a=zoom,l=lat,r=yaw
 settle(0);pick=null
 tween(.95,u=>{zoom=a*(1-u);lat=mix(l,23,u);yaw=mix(r,toAngle(r,focus===0?-12:places[focus].loc[0]),u)})
}
function country(i){
 const a=level>=2&&i===focus?1:zoom,l=lat,r=yaw
 focus=i;pick=null
 const [x,y]=globe.centres[i]
 settle(1)
 tween(a===1?.55:1.52,u=>{
  yaw=mix(r,toAngle(r,x),1-(1-u)**2.8);lat=mix(l,y,1-(1-u)**2.8)
  zoom=mix(a,1,u)
 })
}
let prevTown=-1
function load(t){
 if(t.key!==prevTown){model=neighbourhood(t);prevTown=t.key}
 town=t;focus=t.country
}
function city(t){
 if(route&&route.place===t){follow();return}
 const from=level===3&&t===town?{...view}:{x:0,y:0,k:.79}
 load(t);pick=null
 settle(2)
 tween(.82,u=>view={x:mix(from.x,0,u),y:mix(from.y,0,u),k:mix(from.k,1,u)})
}
function building(p){
 route=null
 const from={...view};pick=p
 settle(3)
 tween(.92,u=>view={x:mix(from.x,p.x,u),y:mix(from.y,p.y-19,u),k:mix(from.k,small?2.15:2.55,u)})
}
function inside(n){
 stopReplay()
 settle(n)
 const f=document.createElement('iframe')
 f.title='Claw HQ · simulated interior'
 f.src=n===4?'/overview.html':'/mailroom.html'
 activeFrame=f;$('interior').replaceChildren(f)
}
function home(){
 focus=0
 route=null
 if(level===3&&pick?.home){inside(4);return}
 if(level===0&&!reduced.matches){
  country(0)
  const turn=transition
  transition=ms=>{turn(ms);if(!transition){city(places[0].towns[0]);building(model.home)}}
 }else{city(places[0].towns[0]);building(model.home)}
}
function back(){
 if(replay){finish();return}
 if(level===5)inside(4)
 else if(level===4||level===3)city(town)
 else if(level===2)country(focus)
 else if(level===1)earth()
}
function into(p){
 const item=p||hover
 if(level===0)country(item?.towns?item.key:nearest())
 else if(level===1)city(item?.country===focus?item:places[focus].towns[0])
 else if(level===2)building(item||model.tiles.reduce((a,b)=>dist(a)<dist(b)?a:b))
 else if(level===3){
  if(item&&item!==pick)building(item)
  else if(pick.kind==='civic')deck.venue(pick.id)
  else if(pick.home)inside(4)
  else building(nextBuilding())
 }
}
function dist(a){return Math.hypot(a.x-view.x,a.y-view.y)}
function nearest(){
 let index=0,best=Infinity
 for(const p of places){
  const d=Math.hypot((yaw-toAngle(yaw,p.loc[0]))*Math.cos(lat*.01745),lat-p.loc[1])
  if(d<best){index=p.key;best=d}
 }
 return index
}
function browse(){
 $('topic').textContent='Flight directory'
 $('heading').textContent=['All countries',places[focus].name,town.name][level]
 const list=$('content');list.replaceChildren()
 const items=level===0?places:level===1?places[focus].towns:[...model.featured,model.wheelTile]
 items.forEach(p=>row(list,p,()=>{$('modal').close();into(p)}))
 $('modal').showModal()
}
function about(){
 $('topic').textContent='Prototype  /  No live feed'
 $('heading').textContent='What’s real?'
 $('content').innerHTML='<p>Independent prototype, not an official OpenClaw service.</p><p>The coastlines are real. The Claws, counts, city blocks and jobs are invented. The lights don’t mark homes or devices.</p><p>The demo HQ runs entirely from sample data. City replays use public GitHub snapshots and fictional dialogue. Shift is a fictional UTC morning. The Wire uses dated public GitHub and ClawHub snapshots. Settings and follows stay in this browser. Group codes are cleared on close. Exports are local. No account, installation ID, gateway connection or location access is needed.</p><a href="/credits.txt">Map, software & type credits</a>'
 $('modal').showModal()
}
$('modal').onclose=()=>hover=null
$('close').onclick=()=>$('modal').close()
$('home').onclick=home;$('brand').onclick=()=>travel(0)
$('return').onclick=back;$('visit').onclick=()=>level===4?inside(5):city(town)
$('about').onclick=$('help').onclick=about
$('out').onclick=back;$('in').onclick=()=>into()
$('reset').onclick=()=>{if(!level)focus=0;travel(level)}
function hit(e){
 const a=canvas.getBoundingClientRect(),x=e.clientX-a.left,y=e.clientY-a.top
 return hits.find(o=>o.r?Math.hypot(x-o.x,y-o.y)<o.r:Math.abs(x-o.x)<o.w/2&&Math.abs(y-o.y)<o.h/2)?.p
}
canvas.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return
 canvas.setPointerCapture(e.pointerId)
 drag={x:e.clientX,y:e.clientY,yaw,lat,view:{...view},p:hit(e)}
}
canvas.onpointermove=e=>{
 if(!drag){hover=hit(e);canvas.style.cursor=hover?'pointer':'grab';return}
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.hypot(dx,dy)<5&&!drag.moved)return
 drag.moved=true;hover=null
 if(level===0){transition=null;zoom=0;yaw=drag.yaw-dx*.27;lat=clamp(drag.lat+dy*.23,-68,78);idle=performance.now()+8000}
 if(level===2||level===3){
  if(route)route.follow=false
  transition=null
  const z=(small?clamp(w/580,.68,1):clamp(w/1180,.79,1.46))*view.k
  view.x=clamp(drag.view.x-dx/z,-570,570);view.y=clamp(drag.view.y-dy/z,-305,305)
 }
}
canvas.onpointerup=()=>{const a=drag;drag=null;if(a&&!a.moved&&a.p)into(a.p)}
canvas.onpointercancel=()=>drag=null
canvas.onpointerleave=()=>hover=null
canvas.addEventListener('wheel',e=>{
 if(e.ctrlKey||e.metaKey)return
 e.preventDefault()
 const m=performance.now(),prev=then;then=m
 if(m-prev<170||m-step<580)return
 step=m
 if(e.deltaY>0)back()
 else if(e.deltaY<0)into(hit(e))
},{passive:false})
window.addEventListener('message',e=>{
 if(e.origin!==location.origin||e.source!==activeFrame?.contentWindow)return
 if(e.data==='back')back();if(e.data==='ready'&&replay)showRun(0)
})
window.addEventListener('keydown',e=>{
 if(document.querySelector('dialog:modal')||e.target.matches('input,select,textarea')||!$('deck').hidden||$('modal').open||e.ctrlKey||e.altKey||e.metaKey)return
 if(e.key==='Escape'||e.key==='-')back()
 else if(e.key==='+'||e.key==='=')into()
 else if(e.key==='Home')home()
 else if(!level&&e.key.startsWith('Arrow')){
  idle=performance.now()+5000;transition=null;zoom=0
  yaw+=e.key==='ArrowLeft'?-12:e.key==='ArrowRight'?12:0
  lat=clamp(lat+(e.key==='ArrowUp'?9:e.key==='ArrowDown'?-9:0),-68,78)
 }
})
$('play').onclick=()=>deck.enter(10,true)
function paint(ms){
 const job=tick(ms),on=celebrations()
 const t=reduced.matches&&!on&&!route?0:ms/1000
 $('liveRelease').hidden=!on||level>=4
 if(on){
  const label='✦ Release · '+(until>ms?Math.ceil((until-ms)/1000)+'s':'On')+'  ×'
  if($('liveRelease').textContent!==label)$('liveRelease').textContent=label
 }
 if(transition)transition(ms)
 else if(level===0&&ms>idle&&!drag&&!hover&&!reduced.matches&&!$('modal').open)yaw+=Math.min(80,ms-last)*.0017
 last=ms
 if(level<2){
  const link=route?[route.place.country===2?places[0].towns[0]:places[2].towns[0],route.place]:null
  const sky=level||route?null:{sun:sun(Date.now()),data:places.map(p=>stats(p,Date.now(),0)),layer:0,tint:'#ffb750'}
  const fx=on||route?geo=>mapEvent(c,w,h,t,geo,{release:on,link}):null
  hits=globe.draw(w,h,t,yaw,lat,focus,zoom,hover,small,!!route&&!level,sky,fx)
 }else if(level<4)hits=model.draw(c,w,h,t,view,hover,pick,small,{ticket:job,celebrate:on})
}
function frame(ms){
 if(!document.querySelector('dialog:modal')&&$('deck').hidden&&!document.hidden&&ms-last>32&&!window.captureClock)paint(ms)
 requestAnimationFrame(frame)
}
await document.fonts.load('bold 14px DM');await document.fonts.load('bold 16px Space')
let replay,timer,runIndex=0
let chapter=null
const deck=setup({
 showcase,
 reset(){if(level>=4)earth();if(route)route.play=false;drag=null},
 stopAt,watch,release,ship(){stopAt(4);launch()},
 home(){load(places[0].towns[0]);pick=model.home;inside(4)},
 refresh(){prevTown=-1;if(level===2||level===3){const id=pick;load(town);if(id)pick=model.tiles.find(p=>p.i===id.i&&p.j===id.j)}update();resize()}
})
idle=performance.now()+2800
update();resize();window.addEventListener('resize',resize);new ResizeObserver(resize).observe(canvas)
$('loading').hidden=true;document.body.dataset.ready='yes'
requestAnimationFrame(frame)

const player=$('player'),movie=player.querySelector('video')
const filmDownload=$('filmDownload')
if(new URLSearchParams(location.search).get('edition')==='original'){
 $('filmTitle').textContent='Original City Lights · London sample'
 filmDownload.href='/claw-world.mp4'
 filmDownload.textContent='Download film · 2:10 ↓'
 $('filmOther').href='/tour#film'
 $('filmOther').textContent='A Night in the City · 1:36 →'
}
if(street){
 const other=new URL($('filmOther').href)
 other.searchParams.set('city',street.key)
 $('filmOther').href=other.href
}
// Sites serves MP4 as a full response. A local Blob gives native controls a seekable source.
let filmReady
async function openFilm(play){
 if(!player.open)player.showModal()
 const status=$('filmStatus')
 if(!filmReady){
  status.hidden=false
  filmReady=fetch(filmDownload.href,{credentials:'same-origin'}).then(async response=>{
   if(!response.ok)throw Error('Film unavailable')
   const bytes=await response.blob()
   movie.src=URL.createObjectURL(new Blob([bytes],{type:'video/mp4'}))
  }).catch(()=>{movie.src=filmDownload.href}).finally(()=>status.hidden=true)
 }
 await filmReady
 if(play&&player.open)movie.play().catch(()=>{})
}
$('film').onclick=()=>openFilm(true)
$('exitFilm').onclick=()=>player.close()
player.onclose=()=>{movie.pause();if(location.hash==='#film')history.replaceState(null,'',location.pathname+location.search)}
function filmLink(){if(location.hash==='#film'&&!player.open)openFilm(false)}
window.addEventListener('hashchange',filmLink);filmLink()

function stopReplay(){
 clearTimeout(timer);replay=null;document.body.classList.remove('replaying')
 $('runBar').hidden=true
}
function enterHQ(){
 focus=0;route=null;load(places[0].towns[0]);pick=model.home;inside(4)
}
function play(rows){
 enterHQ()
 replay=rows;document.body.classList.add('replaying')
 $('runBar').hidden=false;$('runTime').textContent='SAMPLE REPLAY';$('runTitle').textContent='Lighting the rooms…'
 $('prevRun').disabled=$('nextRun').disabled=true
}
function showRun(i){
 clearTimeout(timer)
 const r=replay[i];runIndex=i
 $('prevRun').disabled=i===0;$('nextRun').disabled=i===replay.length-1
 $('runTime').textContent='REPLAY  '+(i+1)+' / '+replay.length+'   ·   '+new Date(r.end).toISOString().slice(11,16)+' UTC'
 $('runTitle').textContent=r.name+' · '+(r.result==='error'?'Failed':r.delivery==='delivered'?'Delivered':'Completed')
 activeFrame.contentWindow.playRun(r)
 if(i<replay.length-1)timer=setTimeout(()=>showRun(i+1),4900)
 else timer=setTimeout(()=>{$('runTime').textContent+='   /   END'},4900)
}
function finish(){stopReplay();city(town);shift.open('night')}
$('prevRun').onclick=()=>showRun(runIndex-1)
$('nextRun').onclick=()=>showRun(runIndex+1)
$('endRuns').onclick=finish
const shift=mountShift({play})
const wire=connectWire({release(){earth();release()},stopAt,watch})
if(location.hash==='#hq'){enterHQ();history.replaceState(null,'',location.pathname+location.search)}

// Show the real controls inside the guided tour, without writing any preferences.
function showcase(key,elapsed=0){
 if(!key&&!chapter)return
 if(chapter!==key){
  for(const dlg of document.querySelectorAll('dialog.spotlight')){
   dlg.close();dlg.inert=false;dlg.classList.remove('spotlight');dlg.removeAttribute('data-shot')
  }
  chapter=key
  if(!key)return
  const world=['wire','follow','pulse'].includes(key)
  const dlg=$(world?'wire':'shiftPanel')
  dlg.inert=true;dlg.classList.add('spotlight');dlg.dataset.shot=key
  if(key==='follow')wire.lookup(221750)
  else if(key==='pulse'){
   wire.open(4)
   for(const label of ['Use 6 examples','Combine locally'])[...dlg.querySelectorAll('button')].find(el=>el.textContent===label).click()
  }else if(world)wire.open()
  else shift.open(key)
 }
 if(!key)return
 const box=document.querySelector('.spotlight')
 if(!box)return
 if(key==="wrapped")box.querySelector("canvas")?.previewTime?.(Math.min(29.95,elapsed*6))
 const scroller=box.querySelector('section')||box
 const fraction=key==='pulse'?.8:key==='wrapped'?0:key==='follow'?.55:key==='shift'?.23:.42
 scroller.scrollTop=Math.max(0,(scroller.scrollHeight-scroller.clientHeight)*fraction*Math.max(0,Math.min(1,(elapsed-1.3)/2.7)))
 box.style.setProperty('--rise',Math.max(0,1-elapsed*3)**3*26+'px')
}

// Enter a City Lights story in the town selected in the multiplayer atlas.
const sceneLink=/^#(story|venue)-([0-8])$/.exec(location.hash)
if(sceneLink){
 const targetTown=street||places[0].towns[0]
 const n=+sceneLink[2]
 focus=targetTown.country;load(targetTown);settle(2)
 if(sceneLink[1]==='story'&&stories[n])watch(n)
 else if(sceneLink[1]==='venue'){stopAt(n);deck.venue(n)}
}
