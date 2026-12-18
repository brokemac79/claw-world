// One GPU context for the building, independent cameras and clipped viewports.
// Every visible room uses the same animation timestamp, including during replay.
import {T} from './kit.js'
import {createRoom} from './room.js'
import {rooms,evidence,caption,upstairs} from './rooms.js'
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const deliveryText={'delivered':'Delivered','not-delivered':'Not delivered','not-requested':'Not requested'}
// Keep the same guide readable in the open city, floor and native lift views.
function placeGuide(stage,tile,tip){
  const outer=stage.getBoundingClientRect(),r=tile.getBoundingClientRect()
  if(!tip.offsetWidth)return
  const w=tip.offsetWidth,h=tip.offsetHeight
  const mid=(r.left+r.right)*.5-outer.left
  const top=r.top-outer.top-h-9,below=r.bottom-outer.top+9
  const side=mid>outer.width/2?r.left-outer.left-w-8:r.right-outer.left+8
  const x=top<5&&below+h>outer.height-5?side:mid-w/2
  const y=top>=5?top:below+h<=outer.height-5?below:(outer.height-h)/2
  const origin=tip.offsetParent.getBoundingClientRect()
  tip.style.right=tip.style.bottom='auto'
  tip.style.left=(outer.left-origin.left+Math.max(4,Math.min(outer.width-w-4,x)))+'px'
  tip.style.top=(outer.top-origin.top+Math.max(4,y))+'px'
}
export async function createCampus(canvas,buttons){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
 const bays=await Promise.all(rooms.map(r=>createRoom(canvas,null,r,renderer)))
 let rects=[],paused=false,part=-1,crew
 const interval=1000/30,scales=[1,.82,.68]
 let next=0,frame=0,dirty=true,quality=0,since=0,samples=0,stable=0
 function resetTiming(){
  next=since=samples=stable=0
 }
 document.addEventListener('visibilitychange',resetTiming)
 reduced.addEventListener('change',()=>{dirty=true;resetTiming()})
 // Adjust only after sustained missed frames; recover more slowly to avoid flicker.
 function adapt(ms){
  if(!since){since=ms;return}
  samples++
  if(ms-since<1500)return
  const fps=samples*1000/(ms-since)
  since=ms;samples=0
  stable=fps>=29?stable+1:0
  if(fps<25&&quality<scales.length-1)quality++
  else if(stable>=6&&quality>0)quality--
  else return
  stable=0
  size()
 }
 function size(){
  const outer=canvas.getBoundingClientRect()
  if(!outer.width||!outer.height)return
  dirty=true
  renderer.setPixelRatio(scales[quality]*Math.min(1.65,devicePixelRatio,Math.sqrt(2120000/(outer.width*outer.height))))
  renderer.setSize(outer.width,outer.height,false)
  rects=buttons.map(b=>{
   const r=b.getBoundingClientRect()
   return {x:r.left-outer.left,y:outer.bottom-r.bottom+16,w:r.width,h:r.height-16}
  })
  renderer.setScissorTest(true)
 }
 const pending=[]
 let flight,states=[],direct=false,cut=-1,lastCut=0,turn=0
 const stage=canvas.parentElement
 const capsule=document.createElement('div')
 capsule.id='pod';capsule.hidden=true;stage.append(capsule)
 const captionBar=document.createElement('div')
 captionBar.id='cameraTitle';captionBar.hidden=true;stage.append(captionBar)
 function clear(){
  for(const b of buttons)b.classList.remove('lit','sending')
  flight=null;part=-1;capsule.hidden=true
 }
 function enqueue(rows){
  if(explorer.active)return
  if(upstairs||reduced.matches||paused)return
  pending.push(...rows.slice(-100));if(pending.length>100)pending.splice(0,pending.length-100)
 }
 function launch(r,ms,replay=false){
  clear()
  const route=[1,2]
  const dept=rooms.findIndex(c=>c.match?.test(r.name))
  if(dept>=0)route.push(dept)
  if(r.delivery!=='not-requested'&&r.result!=='error')route.push(3)
  flight={r,route,ms,replay}
 }
 function animate(ms){
  if(reduced.matches||document.hidden){pending.length=0;clear();return}
  if(!flight&&pending.length)launch(pending.shift(),ms)
  if(!flight)return
  const {r,route,ms:at,replay}=flight
  const elapsed=ms-at,step=route.length===4?820:1100
  const i=Math.min(route.length-1,Math.floor(Math.max(0,elapsed)/step))
  const here=route[i],next=route[i+1],status=r.result==='error'?'error':r.delivery
  if(part!==here){
   if(part>=0)buttons[part].classList.remove('lit')
   part=here;buttons[here].classList.add('lit')
   const data=states[here]
   bays[here].update(here===3?status:data.status,crew,true,!!data.active,false,data,replay?r:null)
  }
  if(next!=null){
   // Follow the grid bends (including the two-column portrait arrangement).
   const cols=rects[0].y===rects[2].y?4:2
   const a=rects[here]
   const dx=(next%cols-here%cols),dy=Math.floor(next/cols)-Math.floor(here/cols)
   const u=Math.min(.999,Math.max(0,(elapsed/step-i-.05)/.93))
   const dist=u*(Math.abs(dx)+Math.abs(dy))
   const x=Math.sign(dx)*Math.min(Math.abs(dx),dist),y=Math.sign(dy)*Math.max(0,dist-Math.abs(dx))
   const px=a.x+a.w*.5+x*a.w,py=stage.clientHeight-a.y-a.h*.5+16+y*(a.h+16)
   capsule.style.transform='translate('+px+'px,'+py+'px) rotate('+(dist<Math.abs(dx)?0:90)+'deg)'
   capsule.hidden=false
  }else capsule.hidden=true
  if(elapsed>(route.length-1)*step+(here===3?5550:1150))clear()
 }
 function director(on){
  if(on&&explorer.active)explorer.leaveView()
  direct=on;lastCut=-1e5;cut=-1;turn=0;dirty=true
  stage.classList.toggle('direct',on)
  document.getElementById('map').inert=on
  captionBar.hidden=!on
  for(const bay of bays)bay.reset()
 }
 function shot(ms){
  if(!direct)return null
  const follow=flight&&part>=0&&!reduced.matches?part:-1
  if(follow>=0&&follow!==cut||ms-lastCut>7600){
   if(cut>=0)bays[cut].reset()
   const active=states.map((x,i)=>x?.incident||x?.active||x?.ring?i:-1).filter(i=>i>=0)
   const cycle=[...active,...rooms.map((_,i)=>i).filter(i=>!active.includes(i)),-1]
   cut=follow>=0?follow:cycle[turn++%cycle.length];lastCut=ms
   captionBar.textContent=cut<0?'All rooms':rooms[cut].number+'   /   '+rooms[cut].title
  }
  if(cut<0)return null
  return {index:cut,u:Math.min((ms-lastCut)/7600,1)}
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden){pending.length=0;clear()}})
 function update(status,theme,animate,active,change,data,run,snapshot,offline){
  if(change||offline||run){pending.length=0;if(!run||change)clear()}
  dirty=true;crew=theme;explorer.sync(snapshot,offline,theme,run)
  if(run&&animate&&!upstairs)launch(run,performance.now(),true)
  for(const [i,config] of rooms.entries()){
   const b=buttons[i],state=evidence(config,snapshot,offline)
   // During a replay, even the rooms off the route must not signal live work.
   if(run)state.incident=null
   states[i]=state
   b.classList.toggle('fault',!!state.incident)
   b.classList.toggle('ringing',!!state.ring&&!run)
   const onRoute=!upstairs&&[1,2,3].includes(i)
   const show=run&&onRoute
   const visual=show?evidence(config,snapshot,false,run):state
   if(show)states[i]=visual
   bays[i].update(!upstairs&&i===3?status:state.status,theme,false,show?false:!!state.active,change,visual,show?run:null)
   b.dataset.tone=show?(i===3?status:'running'):state.status
   const badge=show?['','Run start',run.result,deliveryText[run.delivery]||'Unconfirmed'][i]:state.label
   b.querySelector('em').textContent=badge
   b.setAttribute('aria-label',config.name+' · '+badge)
   // One voice on the overview: the active agent desk or the current replay stop.
   const talking=show||(!run&&!offline&&(!upstairs&&i===2&&state.active||state.ring))
   b.querySelector('.quip').textContent=talking?caption(config,visual,show?run:null):''
   b.classList.toggle('speaking',!!talking&&!run)
  }
 }
 function paint(i,ms){
  const a=rects[i]
  if(!a)return
  renderer.setViewport(a.x,a.y,a.w,a.h);renderer.setScissor(a.x,a.y,a.w,a.h)
  bays[i].draw(ms,a,dirty||(frame+i)%3===0)
 }
 function draw(ms){
  if(!window.__film)requestAnimationFrame(draw)
  if(document.hidden||!rects.length)return
  if(paused||reduced.matches){
   if(!dirty)return
  }else{
   // Carry fractional time across refreshes (e.g. 60/90/144 Hz), never queue catch-up frames.
   if(ms+1<next)return
   next=(next && ms-next<interval?next:ms)+interval
   if(!window.__film)adapt(ms)
  }
  if(explorer.draw(ms,dirty,frame)){dirty=false;frame++;return}
  animate(ms)
  const target=shot(ms)
  if(target){
   const w=canvas.clientWidth,h=canvas.clientHeight
   renderer.setViewport(0,0,w,h);renderer.setScissor(0,0,w,h)
   bays[target.index].travel(target.u)
   bays[target.index].draw(ms,{w,h},true)
  }else{
   renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true)
   for(let i=0;i<bays.length;i++)paint(i,ms)
  }
  dirty=false;frame++
 }
 buttons.forEach((b,i)=>{
  const turn=()=>{if(!reduced.matches)bays[i].tilt(i%4<2?-.303:.303)}
  const reset=()=>bays[i].tilt(i%4<2?-.125:.125)
  const position=()=>placeGuide(stage,b,b.querySelector('.guide'))
  b.addEventListener('pointerenter',position)
  b.addEventListener('focus',position)
  b.onpointerenter=turn;b.onpointerleave=reset;b.onfocus=turn;b.onblur=reset
 })
 const explorer=cutaway({canvas,renderer,bays,buttons,redraw(){dirty=true},reset(){clear();pending.length=0;resetTiming()}})
 new ResizeObserver(size).observe(canvas)
 size();if(window.__film)window.paintHQ=draw;else requestAnimationFrame(draw)
 return {update,director,enqueue,pause(on){paused=on;resetTiming();if(on){pending.length=0;clear()}},focus(){},zoom(){}}
}

// Cutaway navigator. One renderer and one copy of each visible room; the other
// decks are built on demand, never when recording or just visiting one floor.
import {district} from './night.js'
import {ground,floor,guide} from './rooms.js'
import {annex,lifts} from './wings.js'
import {demo} from './show.js'
function cutaway({canvas,renderer,bays,buttons,redraw,reset}){
 const stage=canvas.parentElement,map=document.getElementById('map')
 const bank=new Map(rooms.map((c,i)=>[c.id,bays[i]]))
 const all=[...ground,...annex]
 const decks=lifts.map(([id,letter,title])=>({id,letter,title,rooms:all.filter(c=>(c.floor||'overview')===id)}))
 const local=decks.find(d=>d.id===floor)
 const entries=new Map()
 const el=(parent,tag,cls,text='')=>{
  const node=document.createElement(tag)
  node.className=cls;node.textContent=text;parent.append(node);return node
 }
 const button=(parent,cls,label,fn)=>{
  const node=el(parent,'button',cls,label);node.type='button';node.onclick=fn;return node
 }
 const stack=el(stage,'div','cutaway')
 stack.id='cutaway';stack.hidden=true
 const note=el(stage,'div','lift-note','Lighting the building…')
 note.hidden=true;note.setAttribute('role','status')
 const nav=el(document.querySelector('footer'),'nav','viewbar')
 nav.hidden=true;nav.setAttribute('aria-label','Camera level')
 const home=button(nav,'route-home','Building',()=>go())
 const parent=button(nav,'route-deck','',()=>go(deck))
 const title=el(nav,'strong','route-title')
 title.setAttribute('aria-live','polite')
 const hint=el(nav,'span','route-hint')
 const less=button(nav,'scale','−',()=>out())
 const more=button(nav,'scale','+',()=>into())
 less.setAttribute('aria-label','Zoom out');more.setAttribute('aria-label','Zoom in')
 const open=el(nav,'a','route-open')
 const leave=button(nav,'leave-cut','×',()=>leaveView())
 leave.setAttribute('aria-label','Return to original view')
 const trigger=document.getElementById('building')
 const liftCode=document.querySelector('#lift b')
 const originalCode=liftCode.textContent
 let active=false,deck=null,pick=null,zoom=1,panX=0,panY=0,az=.17,elevation=.38
 let latest,version=0,layout=[],before=new Map(),start=0,until=0,locked=false
 let delta=0,lastWheel=-Infinity,previousDir=0,hover,drag=null,waiting=0
 let city,shown,swallowClick=false,mouseHere=false
 stack.addEventListener('pointerover',e=>{mouseHere=e.pointerType!=='touch'})
 stack.addEventListener('pointerleave',()=>mouseHere=false)
 function dismiss(){
  if(!shown)return
  shown.tip.hidden=true;shown=null
 }
 function showGuide(c){
  if(!active||pick||drag)return
  dismiss()
  shown=entries.get(c.id)
  const {tile,tip}=shown
  tip.hidden=false
  placeGuide(stack,tile,tip)
 }
 const faults=new Set()
 const native=new Map(rooms.map((c,i)=>[c.id,buttons[i]]))
 const addLabel=(node,label)=>node.setAttribute('aria-label',label)
 for(const d of decks){
  const row=d.row=el(stack,'section','tier')
  row.dataset.level=d.id;addLabel(row,d.title)
  const name=button(row,'deck-key','',()=>go(d))
  el(name,'b','deck-code',d.letter);el(name,'span','deck-name',d.title)
  addLabel(name,'Zoom to '+d.title)
  const strip=el(row,'div','strip')
  strip.style.setProperty('--n',d.rooms.length)
  for(const c of d.rooms){
   const tile=button(strip,'cell','',()=>{if(!pick)go(d,deck?c:null)})
   tile.dataset.room=c.id;addLabel(tile,c.name)
   const plaque=el(tile,'span','ename')
   el(plaque,'b','',c.name);const label=el(plaque,'em','')
   const tip=el(stack,'div','guide district-guide')
   tip.hidden=true;tip.id='district-'+c.id;tip.setAttribute('role','tooltip')
   el(tip,'b','',d.title+'  /  '+c.name)
   tip.append(guide[c.id])
   const reading=el(tip,'small','')
   tile.setAttribute('aria-describedby',tip.id)
   entries.set(c.id,{d,c,tile,label,tip,reading})
   // The same button can remain under the pointer after a floor zoom.
   tile.onpointerenter=tile.onpointermove=e=>{
    if(e.pointerType!=='touch'&&!drag&&!pick&&shown?.c!==c){hover=c;showGuide(c)}
   }
   tile.onfocus=()=>{if(tile.matches(':focus-visible')){hover=c;showGuide(c)}}
   tile.onpointerleave=tile.onblur=()=>{
    if(hover===c)hover=null
    if(shown?.c===c)dismiss()
   }
  }
 }
 function feed(c){
  if(!latest)return
  const {snapshot,offline,theme}=latest,d=evidence(c,snapshot,offline)
  const {tile,label,reading}=entries.get(c.id)
  if(d.incident&&!offline)faults.add(c)
  else faults.delete(c)
  tile.classList.toggle('fault',faults.has(c))
  reading.textContent=d.label
  label.textContent=d.label;tile.dataset.tone=d.incident?'error':d.status
  addLabel(tile,c.name+' · '+d.label)
  if(!native.has(c.id))bank.get(c.id)?.update(d.status,theme,false,!!d.active,false,d,null)
 }
 function sync(snapshot,offline,theme,run){
  latest={snapshot,offline,theme}
  if(run&&active)leaveView()
  if(active)for(const c of all)feed(c)
 }
 function box(node,outer,offset=0){
  const a=node.getBoundingClientRect()
  return {x:a.left-outer.left,y:outer.bottom-a.bottom+offset,w:a.width,h:Math.max(1,a.height-offset)}
 }
 function measure(){
  if(!active)return
  const area=canvas.getBoundingClientRect()
  layout=[]
  dismiss()
  if(!deck&&area.width&&area.height)city.frame(area.width,area.height,entries)
  for(const {tile,c,d} of entries.values()){
   if((deck&&deck!==d)||(pick&&c!==pick))continue
   const r=box(tile,area,pick?0:deck?32:0)
   if(r.w>0)layout.push({c,r})
  }
  // Reconcile stationary pointers when a room moves under them on zoom.
  if(!pick&&!drag){
   const under=stack.querySelector('.cell:focus-visible,.cell:hover')
   if(under&&(under.matches(':focus-visible')||mouseHere))showGuide(entries.get(under.dataset.room).c)
  }
  redraw()
 }
 new ResizeObserver(measure).observe(stack)
 function path(){
  if(demo)return
  const hash=active?'#building'+(deck?'/'+deck.id:'')+(pick?'/'+pick.id:''):''
  history.replaceState(history.state,'',location.pathname+location.search+hash)
 }
 function leaveView(){
  ++version;waiting=0;note.hidden=true
  if(!active)return
  dismiss();hover=null
  active=false;deck=pick=null;drag=null;liftCode.textContent=originalCode
  stack.hidden=nav.hidden=true;map.inert=false
  document.body.classList.remove('exploring')
  trigger?.setAttribute('aria-pressed','false')
  for(const bay of bank.values())bay.reset()
  layout=[];before.clear();path();reset();redraw()
 }
 function landing(){
  if(!deck)return entries.get(hover?.id)?.d||local
  const c=hover&&deck.rooms.includes(hover)?hover:deck.rooms[0]
  return c
 }
 async function go(nextDeck=null,nextRoom=null){
  if(document.body.classList.contains('screening')||window.__film)return
  const ticket=++version
  const needed=(nextRoom?[nextRoom]:nextDeck?nextDeck.rooms:all).filter(c=>!bank.has(c.id))
  if(needed.length){
   waiting=ticket;note.hidden=false
   try{
    for(const c of needed){
     if(ticket!==version)return
     if(!bank.has(c.id))bank.set(c.id,await createRoom(canvas,null,c,renderer))
     feed(c)
    }
   }catch{
    if(ticket===version){note.textContent='Unable to load this floor';waiting=0;setTimeout(()=>note.hidden=true,3000)}
    return
   }
  }
  if(ticket!==version)return
  waiting=0;note.hidden=true
  const from=canvas.getBoundingClientRect()
  before=new Map(active?layout.map(e=>[e.c.id,e.r]):rooms.map((c,i)=>[c.id,box(buttons[i],from,16)]))
  if(!active){
   reset()
   const latestButton=document.getElementById('live')
   if(!latestButton.hidden)latestButton.click()
  }
  active=true;deck=nextDeck;pick=nextRoom;zoom=1;panX=panY=0;az=.17;elevation=.38;hover=null;drag=null
  map.inert=true
  document.body.classList.add('exploring')
  trigger?.setAttribute('aria-pressed','true')
  stack.hidden=nav.hidden=false
  dismiss()
  if(!deck)city??=district()
  stack.dataset.view=pick?'room':deck?'floor':'building'
  for(const d of decks)d.row.hidden=!!deck&&deck!==d
  for(const {tile,c} of entries.values()){
   if(deck)tile.removeAttribute('style')
   tile.hidden=!!pick&&pick!==c;tile.tabIndex=pick?-1:0
   feed(c)
   bank.get(c.id)?.reset()
  }
  liftCode.textContent=deck?.letter||'↕'
  parent.hidden=!deck;parent.textContent=deck?.title||''
  title.textContent=pick?.name||(!deck?'17 rooms':deck.rooms.length+' rooms')
  hint.textContent=pick?'Drag to orbit · scroll to zoom':deck?'Point at a room and scroll in':'Drag to rotate · scroll into a floor'
  less.disabled=!deck;more.disabled=false
  open.textContent=pick?'Open room ↗':deck?'Open floor ↗':''
  open.hidden=!deck;open.href='/'+(pick?.id||deck?.id||floor)+(demo?'#showcase':'')
  start=performance.now();until=start+(reduced.matches?0:510)
  measure();path()
 }
 function zoomBy(step,x=.5,y=.5){
  const next=Math.max(1,Math.min(3,zoom+step))
  const drift=1/zoom-1/next
  panX=Math.max(-.32,Math.min(.32,panX+(x-.5)*drift))
  panY=Math.max(-.27,Math.min(.27,panY+(y-.5)*drift))
  zoom=next
  if(zoom===1)panX=panY=0
  more.disabled=zoom>=3
  redraw()
 }
 function into(){
  if(!deck)go(landing())
  else if(!pick)go(deck,landing())
  else zoomBy(.35)
 }
 function out(){
  if(pick&&zoom>1.001)zoomBy(-.35)
  else if(pick)go(deck)
  else if(deck||!active)go()
 }
 function nearest(x,y){
  let best,dist=Infinity
  for(const {c,tile} of entries.values()){
   const node=active?tile:native.get(c.id)
   if(!node)continue
   const a=node.getBoundingClientRect()
   if(!a.width)continue
   const dx=Math.max(0,a.left-x,x-a.right),dy=Math.max(0,a.top-y,y-a.bottom)
   const score=dx*dx+dy*dy
   if(score<dist){best=c;dist=score}
  }
  return best
 }
 stage.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY)||document.querySelector('dialog[open]')||document.body.classList.contains('screening')||window.__film)return
  e.preventDefault()
  const now=performance.now(),dir=Math.sign(e.deltaY),gap=now-lastWheel
  lastWheel=now
  if(gap>175||dir!==previousDir){delta=0;locked=false}
  previousDir=dir
  if(waiting||locked)return
  delta+=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?100:1)
  if(Math.abs(delta)<36)return
  const amount=Math.min(.4,Math.max(.15,Math.abs(delta)*.0025))
  delta=0
  if(pick&&(dir<0||zoom>1.001)){
   const a=canvas.getBoundingClientRect()
   zoomBy(-dir*amount,(e.clientX-a.left)/a.width,(e.clientY-a.top)/a.height)
   if(zoom===1)locked=true
   return
  }
  locked=true
  if(dir>0){out();return}
  const hit=e.target.closest('.cell')
  const key=e.target.closest('.deck-key')
  if(key&&!deck){go(decks.find(d=>d.row.contains(key)));return}
  const c=hit?entries.get(hit.dataset.room).c:nearest(e.clientX,e.clientY)
  if(!c)return
  const d=entries.get(c.id).d
  go(d,active&&!deck?null:c)
 },{passive:false})
 stack.onpointerdown=e=>{
  swallowClick=false
  if((deck&&!pick)||e.button!==0||!e.isPrimary||e.target.closest('.deck-key'))return
  drag={x:e.clientX,y:e.clientY,az,elevation,id:e.pointerId,...city?.angles}
  if(pick)stack.setPointerCapture(e.pointerId)
 }
 stack.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return
  if(!deck){
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y
   if(!swallowClick&&Math.hypot(dx,dy)<6)return
   if(!swallowClick){stack.setPointerCapture(e.pointerId);swallowClick=true}
   city.orbit(drag.yaw-dx*.003,drag.pitch+dy*.002)
   measure()
   return
  }
  az=Math.max(-1.16,Math.min(1.16,drag.az-(e.clientX-drag.x)*.006))
  elevation=Math.max(.12,Math.min(1.1,drag.elevation+(e.clientY-drag.y)*.005))
  redraw()
 }
 stack.addEventListener('click',e=>{
  if(swallowClick&&e.detail){e.stopPropagation();swallowClick=false}
 },true)
 window.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId)drag=null})
 stack.onlostpointercapture=stack.onpointercancel=()=>drag=null
 window.addEventListener('blur',()=>{drag=null;dismiss()})
 document.addEventListener('keydown',e=>{
  if(!active||document.querySelector('dialog[open]')||e.target.closest('select,input')||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='Escape'){
   if(document.body.classList.contains('focus'))return
   if(pick)go(deck);else if(deck)go();else leaveView()
  }else if(e.key==='-'||e.key==='_')out()
  else if(e.key==='+'||e.key==='=')into()
  else if(e.key==='0')go()
  else return
  e.preventDefault()
 },true)
 function draw(ms,dirty,frame){
  if(!active)return false
  return paintCutaway({canvas,renderer,city,bank,alarm:faults.size>0,deck,pick,start,until,before,layout,az,elevation,zoom,panX,panY},ms,dirty,frame)
 }
 function show(){
  if(active&&!deck)leaveView();else go()
 }
 if(trigger)trigger.onclick=show
 window.addEventListener('hq:building',()=>go())
 window.addEventListener('hq:floor',e=>{
  const next=decks.find(d=>d.id===e.detail)
  if(!next)return
  if(next===local)leaveView()
  else go(next)
 })
 function restoreHash(){
  if(demo)return
  if(!/^#building(?:\/|$)/.test(location.hash)){
   if(active)leaveView()
   return
  }
  const [,f,r]=location.hash.split('/')
  const d=decks.find(x=>x.id===f)
  go(d,d?.rooms.find(x=>x.id===r))
 }
 window.addEventListener('hashchange',restoreHash)
 queueMicrotask(restoreHash)
 open.addEventListener('click',e=>{
  if(!pick&&deck===local&&!e.ctrlKey&&!e.metaKey){e.preventDefault();leaveView()}
 })
 return {sync,draw,leaveView,get active(){return active}}
}

// One projection and viewport pass for Classic and Atelier. No data routing here.
export function paintCutaway({canvas,renderer,city,bank,alarm,deck,pick,start,until,before,layout,az,elevation,zoom,panX,panY},ms,dirty,frame){
  renderer.setScissorTest(false);renderer.clear();renderer.setScissorTest(true)
  if(!deck){
   renderer.setViewport(0,0,canvas.clientWidth,canvas.clientHeight)
   renderer.setScissorTest(false)
   city.render(renderer,bank,reduced.matches?0:ms,dirty,frame,alarm)
   renderer.setScissorTest(true)
   return true
  }
  const f=ms>=until||reduced.matches?1:Math.max(0,(ms-start)/(until-start))
  const u=f*f*(3-2*f)
  for(const {c,r} of layout){
   const src=before.get(c.id)
   const a={...r}
   if(src&&u<1)for(const k of ['x','y','w','h'])a[k]=src[k]+(r[k]-src[k])*u
   const bay=bank.get(c.id)
   if(!bay||a.w<2||a.h<2)continue
   if(pick)bay.inspect(az,elevation,zoom,panX,panY,a.w/a.h)
   renderer.setViewport(a.x,a.y,a.w,a.h);renderer.setScissor(a.x,a.y,a.w,a.h)
   bay.draw(ms,a,dirty||!!pick||(frame+c.i)%(deck?3:6)===0)
  }
  return true
 }
