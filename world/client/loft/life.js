import {box,group,light,gold,teal,cyl,ink,ring,glow,oval,sign,bar} from './kit.js'
import {readout} from './fittings.js'
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
export function enrich(c,d,s,offline,selected){
 const f=d.signals=offline||selected?{}:s?.signals||{}
 d.role=c.id;d.replaying=!!selected
 d.staff=(d.activity?.staff||[]).concat(d.jobs.filter(j=>j.active).map(j=>({role:j.agent==='codex'?'Codex':'Scheduler',id:j.id,since:j.active,task:j.name})))
 d.sun=daylight(f.weather)
 if(offline||selected)return d
 const h=f.hardware
 const broken=f.builds?.find(b=>['failure','timed_out'].includes(b.status))
 const badPR=f.pulls?.find(p=>p.failed)
 const fresh=new Set()
 const failure=d.runs.find(r=>{
  if(fresh.has(r.job))return false
  fresh.add(r.job)
  return r.result==='error'&&d.jobs.some(j=>j.id===r.job)&&s.serverTime-r.end<86400000
 })
 d.incident=({
  gateway:s?.gatewayDownAt?'Gateway unreachable':s?.ok===false?'Health check negative':null,
  agents:failure?.name,
  engineering:badPR?'PR #'+badPR.number+' · checks failed':broken?'Main · '+broken.workflow:failure?.name,
  home:['Error','Charge fault'].includes(f.vacuum?.label)?'Vacuum · '+f.vacuum.label:failure?.name,
  library:failure?.name,
  servers:h?.disk>=95?'Disk at '+h.disk+'%':h?.temp>=90?'Thermal warning':null,
  mailroom:d.r?.result==='error'?d.r.name:null
 })[c.id]
 if(d.incident){d.status='error';d.label='Check';return d}
 if(c.id==='mailroom'&&d.r?.delivery==='not-delivered'&&d.r.result==='ok'){
  d.label='No receipt';d.status='idle'
 }
 if(!d.active){
  if(c.id==='library'&&f.books)d.label=f.books.count+' books'
  if(c.id==='home'&&f.vacuum)d.label=f.vacuum.label
  if(c.id==='engineering'&&f.pulls)d.label=f.pulls.length+' open PRs'
 }
 if(c.id==='home'&&f.bell?.press&&Math.abs(s.serverTime-f.bell.press)<40000)d.ring=true
 return d
}
export function daylight(w){
 const now=Date.now()
 const day=new Date().setHours(0,0,0,0)
 const rise=w?.rise??day+7*36e5,set=w?.set??day+18*36e5
 return Math.max(0,Math.min(1,.5+Math.min(now-rise,set-now)/36e5))
}
// Both sizes use the same glass and clock. Never extinguish the lens between
// pulses; a frozen frame must still read as a warning. No additional lights.
export function alarmLamp(base){
 cyl(base,0,.07,0,.35,.14,ink)
 cyl(base,0,.16,0,.32,.055,gold)
 const lens=light(0xff3618)
 cyl(base,0,.36,0,.28,.37,lens,'y',.25)
 oval(base,0,.54,0,.5,.23,.5,lens)
 ring(base,0,.31,0,.274,.025,light(0xffb249),'y')
 const halo=glow(base,0,.43,.32,3.5,0xff1b0d)
 return (t,quiet)=>{
  const level=(quiet||reduce.matches) ? .65 : .5-.5*Math.cos(Math.PI*t) // 0.5 Hz
  lens.color.setRGB(1,.006+.072*level,.008)
  halo.material.opacity=.42+.55*level
  halo.scale.setScalar(2.6+1.6*level)
 }
}
export function atmosphere(scene,c){
 // A single bracket-mounted incident lamp. No implied fire, damage or repair.
 const alarm=group(scene,4.87,3.92,-2.04)
 box(alarm,0,-.04,-.57,.37,.11,1.28,ink)
 box(alarm,0,-.16,-1.08,.43,.45,.16,gold)
 alarm.name='room-alarm'
 const pulse=alarmLamp(alarm)
 alarm.traverse(o=>o.userData.beacon=true)
 const winter=new Date().getMonth()===11
 if(winter){
  for(let i=-4;i<=4;i++){
   const x=i*.91,y=4.57-.24*Math.cos(i*.78)
   if(i<4)bar(scene,[x,y,-2.76],[x+.91,4.57-.24*Math.cos((i+1)*.78),-2.76],.018,teal)
   oval(scene,x,y-.08,-2.76,.125,.185,.125,light([0xff9066,0x93ffd2,0xffda79][(i+6)%3]))
  }
 }
 let shelves=[],badge,dais
 if(c.id==='agents'){
  dais=group(scene,1.09,.055,1.88)
  cyl(dais,0,.035,0,.75,.08,ink)
  ring(dais,0,.09,0,.68,.036,light(0x7fe7eb),'y')
  sign(dais,0,.096,.1,.92,.32,'LIFT','#ffe392','',true).rotation.x=-Math.PI/2
 }
 if(c.id==='library'){
  box(scene,-.2,.37,2,2.95,.11,.7,0x954828)
  for(const x of [-1.46,1.06])box(scene,x,.2,2,.12,.4,.49,gold)
  for(let j=0;j<10;j++){
   const book=group(scene,-1.38+j*.256,.43,2)
   const h=.59+.09*(j%3)
   box(book,0,h/2,0,.228,h,.48,[0x118986,0xd95437,0x314e89,0x916aab][j%4],.021)
   box(book,0,h-.12,.245,.19,.035,.02,gold)
   sign(book,0,h/2,.252,.18,.17,String(j+1),'#ffeec5','',true)
   book.traverse(o=>o.userData.book=j);shelves.push(book)
  }
 }
 // Omit the optional device plate when no reading is available.
 let plate
 if(c.id==='home'||c.id==='servers'){
  plate=group(scene,0,.39,3.2)
  badge=readout(plate,0,0,0,3.24,.47)
 }
 return (d,t,quiet)=>{
  alarm.visible=!!d.incident&&!d.offline&&!d.replaying&&!d.postcard
  if(alarm.visible)pulse(t,quiet)
  shelves.forEach((b,j)=>{b.visible=!!d.signals?.books?.latest[j];b.position.y=.43+(j===0?.05+.05*Math.cos(t*2):0)})
  if(c.id==='servers'){
   const h=d.signals?.hardware
   plate.visible=h?.disk!=null
   if(plate.visible)badge('DISK '+h.disk+'%'+(h.temp==null?'':'   '+h.temp+'°C'))
  }
  if(c.id==='home'){
   const message=d.ring?'DING DONG':d.signals?.vacuum?.label
   plate.visible=!!message
   if(message)badge(message.toUpperCase())
  }
 }
}
export function stations(crew,clerk){
 const desks=[clerk,...crew.operators]
 for(const [i,who] of desks.entries()){
  const tag=readout(who.root,0,1.985,0,1.35,.34,['#ffde85','#a8f2ff','#80ffcd'][i])
  who.tag=tag;who.home=who.root.position.clone();who.amount=i===2?0:1
 }
 return (data,t,dt)=>{
  const staff=data.staff||[],helper=staff.find(x=>x.helper)
  const assignments=[staff.find(x=>!x.helper&&x.role!=='Codex'),staff.find(x=>!x.helper&&x.role==='Codex'),helper]
  // Keep the helper in the lift bay, even when its agent type is Codex.
  const overflow=staff.filter(x=>!assignments.includes(x))
  for(const i of [2,1,0])if(!assignments[i])assignments[i]=overflow.shift()
  desks.forEach((who,i)=>{
   const row=assignments[i]
   who.staff=row
   who.name=row?.role||['Ant','Codex','Helper'][i]
   if(row&&staff.filter(x=>x.role===row.role).length>1)who.name+=' '+(1+staff.filter(x=>x.role===row.role).indexOf(row))
   who.tag(who.name.toUpperCase()+(row?' •':''))
   if(i===2){
    const u=who.amount=reduce.matches?Number(!!row):Math.max(0,Math.min(1,who.amount+(row?1:-1)*dt*.73))
    // Sink into the lift, emerge at the chair. Never walk through the CRTs.
    const lift=u<.5
    const size=lift?Math.sin(2*Math.PI*u):.5-.5*Math.cos((u-.5)*2*Math.PI)
    who.root.visible=size>.01
    if(lift)who.root.position.set(1.09,.13,1.88)
    else who.root.position.copy(who.home)
    who.root.scale.setScalar(.82*size)
   }
   who.pose(t+i*1.83,{work:row||data.replaying?1:0})
  })
 }
}
