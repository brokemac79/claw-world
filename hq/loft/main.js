import {mountShift} from './shift.js'
import {demo,samples} from './show.js'
import {mount} from './tower.js'
import {floor,upstairs,floorName,ground} from './rooms.js'
import {current,rooms,evidence,byRoom,relevant,clock,countJobs,guide,workLine} from './rooms.js'
const overview=!current, mail=current?.id==='mailroom'
const liveOnly=current&&(upstairs||['gateway','servers'].includes(current.id))
const schedule=current?.id==='scheduler'
const department=!!current?.match
const jobList=department||schedule
const label=current?.title||floorName
const links=[]
import {night} from './night.js'
const $=id=>document.getElementById(id)
const icons={
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 user:'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21v-1a6 5 0 0 1 6-5h4a6 5 0 0 1 6 5v1',
 down:'M6 9l6 6 6-6',expand:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
 cube:'M12 2 2 7.5v10L12 23l10-5.5v-10zM2 7.5 12 13 22 7.5M12 13v10',
 monitor:'M3 4h18v13H3zM12 17v4m-4 0h8',mail:'M2 5h20v14H2zM2 5l10 8L22 5',
 plus:'M12 4v16M4 12h16',minus:'M4 12h16',reset:'M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7',
 play:'M6 4v16l14-8z',log:'M8 6h13M8 12h13M8 18h13M3 6h.1M3 12h.1M3 18h.1',x:'M6 6l12 12M6 18 18 6'
}
document.querySelectorAll('[data-icon]').forEach(i=>{
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
 const path=document.createElementNS(svg.namespaceURI,'path')
 for(const [k,v] of Object.entries({viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.8','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':true}))svg.setAttribute(k,v)
 path.setAttribute('d',icons[i.dataset.icon]);svg.append(path);i.append(svg)
})
night($('hills'))
document.title='Claw HQ · '+label
document.querySelector('h1').textContent=label
$('scene').setAttribute('aria-label',overview?'Interactive headquarters':label+' · drag to look around')
if(overview){
 document.body.classList.add('campus')
 $('heading').hidden=$('lens').hidden=$('cams').hidden=true
 $('map').hidden=false
 const tab=document.querySelector('.rooms')
 tab.textContent=floorName;document.body.dataset.floor=floor;document.body.dataset.count=rooms.length;tab.href='/'+floor;tab.setAttribute('aria-label',floorName)
 for(const c of rooms){
  const a=document.createElement('a');a.href='/'+c.id;a.className='bay'
  a.innerHTML='<span><b></b><em></em></span><i class="packet"></i>'
  a.querySelector('b').textContent=c.name
  const tip=document.createElement('div')
  tip.className='guide';tip.id='about-'+c.id;tip.setAttribute('role','tooltip')
  const title=document.createElement('b');title.textContent=c.number+'  /  '+c.name
  tip.append(title,guide[c.id]||c.title)
  a.setAttribute('aria-describedby',tip.id)
  const bubble=document.createElement('div')
  bubble.className='quip';bubble.setAttribute('aria-hidden','true')
  a.append(tip,bubble)
  a.addEventListener('pointerenter',()=>a.classList.remove('dismissed'))
  a.addEventListener('focus',()=>a.classList.remove('dismissed'))
  $('map').append(a);links.push(a)
 }
}else{
 document.querySelector('.rooms').href='/'+floor
 $('siblings').hidden=false
 const line=document.querySelector('.eyebrow')
 line.replaceChildren(current.number,document.createElement('span'),current.name)
 for(const id of ['back','forward']){
  const c=rooms[(rooms.indexOf(current)+(id==='back'?rooms.length-1:1))%rooms.length];$(id).href='/'+c.id;$(id).title=c.name
 }
 if(!mail){
  for(const [key,value] of [['desk',current.left],['mail','Meet the crew'],['gate',current.right]]){
   const b=document.querySelector('[data-view='+key+']')
   b.title=value;b.setAttribute('aria-label',value)
  }
  const mark=document.querySelector('[data-view=gate] path')
  mark.setAttribute('d','M2 8V3h5m10 0h5v5m0 8v5h-5M7 21H2v-5M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0')
  const thumb=document.querySelector('.seal path')
  thumb.setAttribute('d',icons.monitor)
 }
}
document.querySelector('.dhead h2').textContent=overview?'Run log':liveOnly?current.name+' status':jobList?current.name+' jobs':mail?'Delivery log':'Agent runs'
$('inspect').lastChild.textContent=liveOnly?'Details':jobList?'Jobs':'Run log'
$('watch').hidden=!!liveOnly
$('filter').hidden=!!liveOnly
$('filter').placeholder=jobList?'Find a job…':'Find a run…'
$('filter').setAttribute('aria-label',$('filter').placeholder)
$('play').hidden=!!liveOnly

let room,snapshot,selected,failed=false,seen=new Set(),previous,loaded=false,playing=false,replayTimer
const tone={delivered:'good','not-delivered':'warn',unknown:'warn',error:'bad'}
const labels={delivered:'Delivered','not-delivered':'Not delivered','not-requested':'No delivery requested',unknown:'Delivery unconfirmed'}
const execution={ok:'Completed',error:'Failed',skipped:'Skipped'}
const runStatus=r=>r?.result==='error'?'error':r?.delivery||'unknown'
const short=t=>t?new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',second:'2-digit'}):'—'
const when=t=>t?new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'—'
// Compare server timestamps on the same clock, even if the device clock is fast.
let received=0
const age=time=>(snapshot?.serverTime??received)-time+(Date.now()-received)
function connection(){
 if(!failed&&snapshot?.gatewayDownAt&&age(snapshot.gatewayDownAt)<75000)return 'Gateway offline'
 if(snapshot?.time&&age(snapshot.time)>75000)return 'Stale data'
 if(failed||snapshot?.offline)return 'Reconnecting'
 if(!snapshot?.time)return 'Connecting'
 return snapshot.ok?'Live':'Check gateway'
}
const stale=()=>!['Live','Check gateway'].includes(connection())
const add=(g,tag,label,cl='')=>{
 const e=document.createElement(tag);e.textContent=label;e.className=cl;g.append(e);return e
}
const cameras=[...document.querySelectorAll('[data-view]')]
function activeCam(view){for(const b of cameras)b.setAttribute('aria-pressed',b.dataset.view===view)}
function focus(view){room?.focus(view);activeCam(view)}
for(const b of cameras)b.onclick=()=>focus(b.dataset.view)
$('reset').onclick=()=>focus('room')
$('plus').onclick=()=>room?.zoom(.25)
$('minus').onclick=()=>room?.zoom(-.25)
function ambient(){
 const on=document.body.classList.toggle('focus')
 $('exit').hidden=!on;$('ambient').setAttribute('aria-pressed',on)
 $(on?'exit':'ambient').focus({preventScroll:true})
}
$('ambient').onclick=$('exit').onclick=ambient
document.addEventListener('keydown',e=>{
 if(document.body.classList.contains('screening')||document.querySelector('dialog[open]')||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.target.tagName==='SELECT')return
 if(e.key==='f'||(e.key==='Escape'&&document.body.classList.contains('focus'))){ambient();return}
 if(overview&&e.key==='Escape')for(const a of links)a.classList.add('dismissed')
 if(current&&e.key==='ArrowLeft')$('back').click()
 if(current&&e.key==='ArrowRight')$('forward').click()
 if(current&&e.key==='Escape'&&!document.body.classList.contains('focus')&&!e.defaultPrevented)location.href='/'+floor+(demo?'#showcase':'')
 if(e.key==='0')focus('room')
 if(e.key==='+')$('plus').click()
 if(e.key==='-')$('minus').click()
})
let shift=null,cutTimer,shiftTimer,renderedSelection
const known=value=>Array.from($('theme').options).some(o=>o.value===value)
$('theme').onchange=()=>{
 try{localStorage.crew=$('theme').value}catch{}
 render()
}
const latest=()=>selected||relevant(snapshot,current)[0]
function replayTarget(){
 const r=latest()
 if(mail&&!selected&&r?.delivery!=='delivered')return snapshot?.runs.find(x=>x.delivery==='delivered'&&x.result==='ok')||r
 return r
}
function render(animate=false){
 const offline=stale(),r=latest(),s=runStatus(r),unavailable=offline&&!selected
 const stage=unavailable||!r?'stale':s
 const data=evidence(current||ground[3],snapshot,offline,selected)
 const status=demo?'Showcase':selected?'Replay':connection()
 const last=snapshot?.time?'Last update '+short(snapshot.time):'Waiting for first update'
 $('feed').textContent=status
 $('connection').className='tag '+(status==='Gateway offline'?'bad':status==='Live'?'good':'warn')
 $('connection').title=selected?'Recorded run':last
 $('time').textContent=short(selected?.at||snapshot?.time)
 $('film').hidden=!selected
 $('film').textContent=shift?'Replay · '+(shift.i+1)+' / '+shift.rows.length:'Replay'
 $('watch').disabled=!room||!data.runs.length
 if((offline||!snapshot?.ok)&&$('drawer').open){
  const retry=$('detail').querySelector('[data-retry]')
  if(retry)retry.disabled=true
 }
 $('context').textContent=(shift?'Shift replay '+(shift.i+1)+' / '+shift.rows.length:selected?'Replay':offline?'Last snapshot':'Latest run')+(r?'   /   '+when(r.at):'')
 $('job').textContent=r?.name||'No run recorded'
 $('outcome').textContent=r?(execution[r.result]||r.result||'Unknown')+' · '+(labels[r.delivery]||labels.unknown):offline?'Waiting for telemetry':'No delivery evidence'
 document.body.dataset.tone=unavailable?'':tone[s]||''
 $('live').hidden=!selected
 $('play').disabled=!r||!room
 if(!selected){
  const agents=evidence(ground[2],snapshot,offline)
  if(overview){
   $('context').textContent=offline?last:'Operations  /  '+data.jobs.length+' scheduled'
   $('job').textContent=offline?status:agents.active||agents.activity?.queued?workLine(agents):data.next?'Next · '+data.next.name:'No upcoming jobs'
   $('outcome').textContent=offline?'Waiting for fresh data':(snapshot.ok?'Gateway online':'Check gateway')+(data.next?'   ·   Next run '+clock(data.next.next):'')
   document.body.dataset.tone=offline?'':snapshot.ok?'good':'warn'
  }else if(current.floor){
   $('context').textContent=floorName+'  /  '+current.name
   $('job').textContent=data.label;$('outcome').textContent=data.description
  }else if(liveOnly){
   const host=data.host
   $('context').textContent=offline?'Last snapshot':current.name+'  /  '+short(snapshot.time)
   $('job').textContent=offline?'Telemetry unavailable':current.i===0?(snapshot.ok?'Gateway online':'Check gateway'):host?'Memory · '+host.ram+'%':'No host sample'
   $('outcome').textContent=host?'Load '+host.load+'  ·  '+host.cores+' cores  ·  Uptime '+host.uptime+'h':'No host metrics'
   document.body.dataset.tone=offline?'':snapshot.ok?'good':'warn'
  }else if(jobList){
   $('context').textContent=offline?'Last snapshot':department?countJobs(data.jobs.length)+' matched by name':data.jobs.length+' scheduled'
   $('job').textContent=data.next?'Next · '+data.next.name:'No upcoming jobs'
   $('outcome').textContent=offline?'Telemetry unavailable':(data.next?when(data.next.next)+'   ·   ':'')+(data.active?data.active+' running':'Idle')
   document.body.dataset.tone=offline?'':data.active?'good':''
  }else if(!mail){
   $('context').textContent=offline?last:'Now  /  '+data.runs.length+' recorded job runs'
   $('job').textContent=offline?status:workLine(data)
   $('outcome').textContent=offline?'Waiting for fresh data':'Last scheduled run · '+(r?.name||'None recorded')
   document.body.dataset.tone=offline?'':data.active?'good':''

  }
 }
 $('play').querySelector('span').textContent=shift?'Stop':playing?'Restart':replayTarget()!==r?'Replay delivery':'Replay'
 $('play').title=shift?'End replay and return to latest run':replayTarget()!==r?'Replay the latest confirmed delivery':'Replay this run without executing it'
 if(unavailable){
  $('context').textContent=last
  $('outcome').textContent=status==='Gateway offline'?'Health check failed · no listener':'Waiting for fresh data'
 }
 const active=!selected&&!offline&&snapshot?.ok&&data.active>0
 if(overview&&!selected){
  $('play').querySelector('span').textContent='Watch shift'
  $('play').title='Replay recorded jobs across the rooms'
 }else if(jobList&&!selected)$('play').querySelector('span').textContent='Replay last'
 room?.update(stage,$('theme').value,animate,!!active,renderedSelection!==selected?.id,data,selected,snapshot,offline)
 tower.sync(snapshot,offline,selected)
 desk?.sync(snapshot,offline)
 renderedSelection=selected?.id
}
function stopShift(){
 clearTimeout(shiftTimer);clearTimeout(cutTimer);shift=null
}
function nextScene(){
 if(!shift)return
 if(document.hidden){shiftTimer=setTimeout(nextScene,2000);return}
 if(shift.once&&shift.i===shift.rows.length-1){$('live').click();return}
 const {rows}=shift
 shift.i=(shift.i+1)%rows.length
 const r=rows[shift.i]
 selected=r
 const delivery=r.result!=='error'&&r.delivery!=='not-requested'
 const cut=delivery&&shift.i%2===0&&!matchMedia('(prefers-reduced-motion: reduce)').matches
 focus(cut?'mail':delivery?'room':'desk')
 render(true)
 if(cut)cutTimer=setTimeout(()=>focus('gate'),2770)
 shiftTimer=setTimeout(nextScene,overview?8800:delivery?7400:6000)
}
$('watch').onclick=()=>{
 const rows=relevant(snapshot,current).filter(r=>!mail||r.delivery!=='not-requested'||r.result==='error').slice(0,12).reverse()
 if(!rows.length)rows.push(...relevant(snapshot,current).slice(0,6).reverse())
 if(!rows.length)return
 clearTimeout(replayTimer);stopShift();playing=false
 shift={i:-1,rows};$('drawer').close();room.pause(false);nextScene()
}
function replay(r){
 if(!r)return
 stopShift();selected=r;playing=true;clearTimeout(replayTimer)
 if($('drawer').open)$('drawer').close()
 if(['desk','gate'].includes(cameras.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.view))focus('room')
 render(true)
 replayTimer=setTimeout(()=>{playing=false;render()},overview?8300:5700)
}
$('play').onclick=()=>shift?$('live').click():overview&&!selected?$('watch').click():replay(replayTarget())
$('live').onclick=()=>{if(shift)focus('room');stopShift();clearTimeout(replayTimer);playing=false;selected=null;render()}
let inspectRun
function details(r){
 inspectRun=r
 const history=snapshot?.runs||[]
 const index=history.findIndex(x=>x.id===r?.id)
 $('seek').hidden=!!liveOnly||jobList||index<0||history.length<2
 $('seek').max=Math.max(0,history.length-1)
 $('seek').value=history.length-1-index
 $('seek').setAttribute('aria-valuetext',r?when(r.at):'No run')
 const d=$('detail');d.replaceChildren()
 if(liveOnly){
  const h=snapshot?.host
  add(d,'small',stale()?'Last snapshot':when(snapshot.time))
  add(d,'h3',stale()?connection():snapshot?.ok?'Gateway health: OK':'Gateway health unknown')
  if(h)for(const item of ['Memory in use: '+h.ram+'% (includes cache)','One-minute load: '+h.load+' / '+h.cores+' cores','Uptime: '+h.uptime+' hours'])add(d,'p',item)
  add(d,'p','Host counters are snapshots. The animation is illustrative, not a hardware reading.')
  return
 }
 if(!r){add(d,'p','No recent run for this selection.');return}
 add(d,'small',when(r.at)+'  /  '+r.id);add(d,'h3',r.name)
 add(d,'div',(execution[r.result]||r.result||'Unknown')+(r.duration!=null?' in '+(r.duration/1000).toFixed(1)+'s':''),r.result==='error'?'bad':'')
 add(d,'div',labels[r.delivery]||labels.unknown,tone[r.delivery])
 add(d,'p',({
  delivered:'Delivery was reported. This does not confirm anyone read it.',
  'not-delivered':'No delivery was recorded. Some jobs intentionally stay quiet. Check the destination before retrying.',
  'not-requested':'This run did not request delivery. The conveyor stays idle.'
 })[r.delivery]||'No receipt was available. This does not prove delivery failed.')
 if(r.model)add(d,'p',r.model)
 const b=add(d,'button','Replay run');b.disabled=!room;b.onclick=()=>replay(r)

}
function list(){
 const l=$('list'),top=l.scrollTop;l.replaceChildren()
 if(liveOnly)return
 if(jobList){
  const jobs=byRoom(snapshot?.jobs||[],current).slice().sort((a,b)=>(a.next||Infinity)-(b.next||Infinity))
  if(department)add(l,'p','Matched by job name, not direct '+(current.i===7?'device':'service')+' status.')
  for(const j of jobs){
   if(!j.name.toLowerCase().includes($('filter').value.toLowerCase()))continue
   const b=add(l,'button',j.name)
   add(b,'span',(j.active&&!stale()?'Running · ':'')+'Next '+when(j.next)+' · '+(j.agent||'default'))
   b.onclick=()=>{
    details(snapshot.runs.find(r=>r.job===j.id))
    l.querySelector('[aria-current=true]')?.setAttribute('aria-current',false)
    b.setAttribute('aria-current',true)
    $('detail').scrollTop=0
   }
  }
  if(!l.querySelector('button'))add(l,'p','No matching jobs')
  l.scrollTop=top;return
 }
 for(const r of snapshot?.runs||[]){
  if(!r.name.toLowerCase().includes($('filter').value.toLowerCase()))continue
  const b=add(l,'button',r.name,tone[runStatus(r)])
  b.dataset.id=r.id
  b.setAttribute('aria-current',r.id===inspectRun?.id)
  add(b,'span',when(r.at)+' · '+(r.result==='error'?'Failed · ':'')+(labels[r.delivery]||labels.unknown))
  b.onclick=()=>{
   details(r);l.querySelector('[aria-current=true]')?.setAttribute('aria-current',false)
   b.setAttribute('aria-current',true);$('detail').scrollTop=0
  }
 }
 if(!l.children.length)add(l,'p','No matching runs')
 l.scrollTop=top
}
$('seek').oninput=()=>{
 const history=snapshot?.runs||[]
 details(history[history.length-1-Number($('seek').value)])
 for(const b of $('list').querySelectorAll('button')){
  b.setAttribute('aria-current',b.dataset.id===inspectRun?.id)
 }
 $('list').querySelector('[aria-current=true]')?.scrollIntoView({block:'nearest'})
}
$('filter').oninput=list
$('summary').onclick=$('inspect').onclick=()=>{
 if(shift){stopShift();render()}
 $('filter').value='';$('notice').textContent=''
 details(latest());list();$('drawer').showModal();room?.pause(true)
}
$('close').onclick=()=>$('drawer').close()
$('drawer').onclose=()=>room?.pause(false)
$('drawer').onclick=e=>{if(e.clientX<$('drawer').getBoundingClientRect().left)$('drawer').close()}
async function refresh(){
 try{
  const res=demo?{ok:true,json:samples}:await fetch('/state',{signal:AbortSignal.timeout(12000)})
  if(!res.ok)throw Error()
  const next=await res.json()
  if(!Array.isArray(next.runs))throw Error()
  if(!loaded){
   let pref
   try{pref=localStorage.crew}catch{}
   $('theme').value=known(pref)?pref:known(next.theme)?next.theme:'Claw'
   loaded=true
  }
  const contiguous=!stale()
  snapshot=next;received=Date.now();failed=false
  const id=relevant(next,current)[0]?.id
  const fresh=next.runs.filter(r=>!seen.has(r.id)).reverse()
  const animate=!!(contiguous&&!stale()&&!selected&&(overview?fresh.length:id&&!seen.has(id))&&!document.hidden&&!$('drawer').open)
  if(overview&&!upstairs&&room&&animate)room.enqueue(fresh)
  if(!stale())seen=new Set(next.runs.map(x=>x.id))
  render(animate&&!overview)
  if($('drawer').open){
   if(liveOnly)details()
   else if(!jobList&&previous!==id)details(inspectRun)
   if(previous!==id||jobList)list()
  }
  previous=id
 }catch{failed=true;render()}
 setTimeout(refresh,document.hidden?15000:5000)
}
setInterval(()=>{if(!demo&&!selected&&$('feed').textContent!==connection())render()},1500)
function nightPlay(rows){
 if(!room||!rows.length)return
 clearTimeout(replayTimer);stopShift();playing=false
 if(rows.length===1){replay(rows[0]);return}
 shift={i:-1,rows,once:true};room.pause(false);nextScene()
}
const desk=mountShift({play:nightPlay,canPlay:()=>!!room})
const tower=mount({current,rooms,overview,control:()=>room})
const panel=document.getElementById('shiftPanel')
if(panel)new MutationObserver(()=>room?.pause(panel.open)).observe(panel,{attributes:true,attributeFilter:['open']})
refresh()
try{
 if(overview){
  const {createCampus}=await import('./campus.js')
  room=await createCampus($('scene'),links)
 }else{
  const {createRoom}=await import('./room.js')
  room=await createRoom($('scene'),activeCam)
 }
 $('loading').hidden=true;activeCam('room');render()
 $('stage').dataset.ready='true'
 if(!demo&&location.hash==='#resume'&&location.pathname==='/overview'){
  history.replaceState(null,'',location.pathname)
  const ids=JSON.parse(sessionStorage.getItem('hq.replay')||'[]')
  sessionStorage.removeItem('hq.replay')
  fetch('/ledger/history').then(r=>r.json()).then(data=>{const map=new Map(data.runs.map(r=>[r.id,r]));nightPlay(ids.map(i=>map.get(i)).filter(Boolean))}).catch(()=>document.getElementById('shiftKey').click())
 }
 if(!demo&&document.getElementById('shiftPanel')?.open)room.pause(true)
 if(demo&&overview)room.enqueue(snapshot.runs.slice(0,1))
}catch(e){
 console.error(e)
 $('loading').textContent='3D unavailable. Enable WebGL 2 or open the run log.'
}
