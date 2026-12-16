import {night,weekly,watches,tagged,pulse} from './metrics.js'
import {ground,current} from './rooms.js'
import {annex} from './wings.js'
import {demo} from './show.js'
import {showReel} from './wrap.js'
const $=id=>document.getElementById(id)
const rooms=[...ground,...annex], skins=['Claw','Robot','Ant','Minimal']
const fmt=n=>n==null?'—':n.toLocaleString('en-GB')
const date=t=>!t?'—':new Date(t).toLocaleString('en-GB',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
const duration=ms=>ms==null?'—':ms>=3600000?Math.floor(ms/3600000)+'h '+Math.floor(ms/60000%60)+'m':ms>60000?Math.floor(ms/60000)+'m':Math.max(0,Math.floor(ms/1000))+'s'
const usd=d=>!d||d.usd==null||(!d.usd&&d.missing)?'Unpriced':(d.missing?'≥ ':'')+d.usd.toLocaleString('en-US',{style:'currency',currency:'USD'})
function add(p,tag,text,cls=''){const el=document.createElement(tag);el.className=cls;if(text!=null)el.textContent=text;p.append(el);return el}
function button(p,text,fn,cls=''){const el=add(p,'button',text,cls);el.onclick=fn;return el}
function pick(p,label,opts,value){
 const l=add(p,'label',label),sel=add(l,'select')
 for(const [val,str] of opts)sel.add(new Option(str,val))
 sel.value=value;return sel
}
const options=a=>a.map(v=>[v,v])
function row(el,name,note,act,fn){
 const item=add(el,'div','','sRow'),words=add(item,'div')
 add(words,'b',name);add(words,'p',note)
 if(fn)button(item,act,fn);else if(act)add(item,'strong',act)
 return item
}
const accents={Tide:'#8defc9',Peach:'#ffa080',Ice:'#97dcff',Honey:'#ffda82'}
let prefs={}
if(!demo)try{prefs=JSON.parse(localStorage.getItem('hq.shift.v1'))||{}}catch{}
export const threshold=()=>[5,10,20,30,60].includes(prefs.limit)?prefs.limit:20
if(!demo){
 for(const c of rooms){
  const pref=prefs.rooms?.[c.id]
  if(!pref)continue
  if(typeof pref.name==='string'&&pref.name.trim())c.name=pref.name.trim().slice(0,18)
  if(skins.includes(pref.skin))c.skin=pref.skin
 }
 const brand=document.querySelector('.brand')
 if(typeof prefs.name==='string'&&prefs.name.trim())brand.lastChild.textContent=prefs.name.slice(0,17)
 if(Object.hasOwn(accents,prefs.accent))document.documentElement.style.setProperty('--mint',accents[prefs.accent])
 if(['roof','upper','basement','overview'].includes(prefs.floor)&&location.pathname==='/'&&!location.hash)location.replace('/'+prefs.floor)
}
export function mountShift({play,canPlay}){
 if(demo||window.__film)return
 const key=button(document.querySelector('header'),'Shift',()=>open('shift'))
 key.id='shiftKey';$('connection').before(key)
 const dlg=add(document.body,'dialog');dlg.id='shiftPanel';dlg.setAttribute('aria-label','Your shift')
 const nav=add(dlg,'nav'),body=add(dlg,'section')
 const items={shift:'Now',night:'Overnight',usage:'Usage',wrapped:'Wrapped',tailor:'Customise'}
 let tab,seq=0,s,off,watch=[],dispose=()=>{}
 for(const [k,v] of Object.entries(items))button(nav,v,()=>open(k)).dataset.tab=k
 button(nav,'×',()=>dlg.close(),'sClose').setAttribute('aria-label','Close shift')
 dlg.onclose=()=>{dispose();seq++;if(Object.hasOwn(items,location.hash.slice(1)))history.replaceState(null,'',location.pathname)}
 function heading(kicker,title){add(body,'small',kicker);add(body,'h2',title)}
 function note(text){return add(body,'p',text)}
 function open(k){
  if(!Object.hasOwn(items,k))return
  document.getElementById('switch')?.close()
  if(!dlg.open)dlg.showModal()
  tab=k;dispose();dispose=()=>{};const version=++seq
  body.replaceChildren();body.scrollTop=0
  for(const b of nav.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',b.dataset.tab===k)
  if(k==='shift')live()
  if(k==='tailor')tailor()
  if(k==='usage')usage(version)
  if(k==='night'||k==='wrapped')historyPage(version,k)
 }
 function live(){
  const y=body.scrollTop,focus=body.contains(document.activeElement)?document.activeElement.dataset.id:null
  body.replaceChildren()
  heading('01    /    OPERATIONS    ·    PRIVATE',!s?'Connecting…':off?'Waiting for a new reading':watch.length?'Check '+watch.length+(watch.length===1?' item':' items'):'On the floor')
  if(off||!s){note('Last snapshot: '+date(s?.time)+'. No current activity inferred.');return}
  const a=s.activity
  note('Schedule '+date(s.time)+'   /   '+(a?'Sessions '+date(a.time):'Session feed unavailable')+'   /   '+(s.ok?'Online':'Check gateway'))
  const launch=add(body,'div','','sQuick')
  button(launch,'Replay last night',()=>open('night'),'sPrimary').dataset.id='night'
  button(launch,'My week ↗',()=>open('wrapped')).dataset.id='week'
  if(s.worldPort){
   const a=add(launch,'a','World wire ↗')
   a.href=location.protocol+'//'+location.hostname+':'+s.worldPort+'/#wire';a.target='_blank';a.rel='noopener noreferrer'
  }
  for(const w of watch){
   const el=row(body,w.what,w.why,w.run?'Replay':'Inspect',w.run?()=>start([w.run]):()=>{location.href=w.job?'/scheduler#history':'/agents#history'})
   el.classList.add(w.kind);el.querySelector('button').dataset.id=w.run?.id||w.job?.id||w.what
  }
  add(body,'small','IN PROGRESS    /    '+(a?a.queued+' QUEUED':'SESSION COUNT UNKNOWN'))
  for(const p of a?.staff||[])row(body,p.role+'  /  '+p.id.slice(-4),[p.model||'Model not reported',p.updated?'Signal '+date(p.updated):'In session'].join(' · '),p.since?duration(s.serverTime-p.since):'Active')
  for(const j of s.jobs.filter(j=>j.active))row(body,j.name,'Scheduled · '+date(j.active),duration(s.serverTime-j.active))
  if(!a?.staff.length&&!s.jobs.some(j=>j.active))note(a?'No running work in this sample.':'No scheduled jobs running.')
  add(body,'small','RECENT   /   SCHEDULED JOBS')
  for(const r of s.runs.slice(0,5)){
   row(body,r.name,date(r.end)+' · '+(r.result==='ok'?'Completed':r.result)+' · '+duration(r.duration),'Replay',()=>start([r])).querySelector('button').dataset.id='r'+r.id
  }
  note('Long run = over '+threshold()+' min and twice its median when 3+ successes are available. No recent signal is a prompt to check, not proof of a stall. Last failure per enabled job in the 100-run sample.')
  if(focus)Array.from(body.querySelectorAll('button')).find(b=>b.dataset.id===focus)?.focus({preventScroll:true})
  body.scrollTop=y
 }
 function start(rows){
  if(current||!['/','/overview'].includes(location.pathname)||document.body.classList.contains('exploring')){
   try{sessionStorage.setItem('hq.replay',JSON.stringify(rows.map(r=>r.id)));if(location.pathname==='/overview'){history.replaceState(null,'','/overview#resume');location.reload()}else location.assign('/overview#resume');return}catch{}
  }
  if(!canPlay()){note('Waiting for the 3D rooms. Try again shortly.');return}
  dlg.close();play(rows)
 }
 async function read(k){
  try{const r=await fetch('/ledger/'+k,{signal:AbortSignal.timeout(75000)});if(!r.ok)throw Error();return await r.json()}catch{return null}
 }
 async function historyPage(v,k){
  const isNight=k==='night'
  heading(isNight?'02    /    RUN ARCHIVE':'04    /    PRIVATE PREVIEW',isNight?'Night shift':'Claw Wrapped')
  const pending=note('Reading scheduled runs…')
  const h=await read('history')
  if(v!==seq)return
  pending.remove()
  if(!h){note('Run history unavailable.');button(body,'Try again',()=>open(k));return}
  if(!h.complete)note('Partial history. Totals may be lower than the actual counts.')
  if(!isNight){
   const period=pick(body,'Recap',[['rolling','Last 7 UTC dates'],['last','Previous Mon – Sun']],'rolling')
   const view=add(body,'div')
   period.onchange=()=>{
    dispose();view.replaceChildren()
    const stats=weekly(h,period.value==='last')
    if(stats.partial&&stats.completed)add(view,'p','Partial week · only retained scheduled runs are counted.')
    if(h.saved===false)add(view,'p','Daily archive unavailable · using current history.')
    const counts=tagged(h,stats.start,prefs.labels)
    dispose=showReel(view,{...stats,...counts},{add,button})
    const entry=pulse(stats)
    if(!entry)return
    const d=add(view,'details')
    add(d,'summary','Opt in to a group pulse')
    add(d,'p','This code contains only the week end, an activity range and a partial-data flag. A recipient may still know who sent it. No direct connection or automatic sharing.')
    button(d,'Show my code',()=>{
     d.querySelector('button').remove()
     add(d,'p',entry.band+' recorded successes · seven UTC dates ending '+entry.end+(stats.partial?' · partial':''))
     const field=add(d,'input');field.value=entry.code;field.readOnly=true;field.setAttribute('aria-label','Weekly pulse code');field.onclick=()=>field.select()
     add(d,'p','Select to copy. World → Wire → Group pulse combines five or more codes locally. Only share if comfortable.')
    })
   }
   period.onchange()
   return
  }
  const [from,to]=night(h.at)
  const rows=h.runs.filter(r=>r.end>=from&&r.end<=to).reverse()
  note(date(from)+' – '+date(to)+' · '+Intl.DateTimeFormat().resolvedOptions().timeZone+' · finished runs')
  if(!rows.length){note('No scheduled finishes recorded in this window.');return}
  const fails=rows.filter(r=>r.result==='error')
  const metrics=add(body,'div','','sStats')
  for(const [num,l] of [[rows.length,'Finished'],[fails.length,'Failed'],[rows.filter(r=>r.delivery==='delivered').length,'Delivered']]){
   const cell=add(metrics,'div');add(cell,'b',num);add(cell,'span',l)
  }
  const buttons=add(body,'div','','sQuick')
  button(buttons,'Play night  ▶',()=>start(rows),'sPrimary')
  if(fails.length)button(buttons,'Failures only',()=>start(fails))
  note('22:00–08:00 local, or the night so far. Replay follows the original order once, without executing anything.')
  for(const r of rows)row(body,r.name,date(r.end)+' · '+r.result+' · '+r.delivery,'Replay',()=>start([r]))
 }
 async function usage(v){
  heading('03    /    ALL AGENTS','Usage & limits')
  const pending=note('Checking local cost records and provider windows…')
  const [u,q]=await Promise.all([read('usage'),read('quota')])
  if(v!==seq)return
  pending.remove()
  if(q?.windows.length){
   add(body,'small','QUOTA USED   /   '+date(q.at))
   for(const w of q.windows){
    row(body,w.provider+' · '+w.label,w.reset?'Resets '+date(w.reset):'No reset reported',w.used+'%')
    const bar=add(body,'progress');bar.max=100;bar.value=w.used
   }
  }else note('No provider quota reported.')
  if(!u?.daily.length){note('No usage data available.');return}
  add(body,'small','7 DAYS   /   UTC    ·    '+u.status.toUpperCase()+'    ·    '+date(u.at))
  const total=u.daily.reduce((a,d)=>({tokens:a.tokens+d.tokens,usd:a.usd+d.usd,missing:a.missing+d.missing+(d.usd==null?1:0)}),{tokens:0,usd:0,missing:0})
  row(body,fmt(total.tokens)+' tokens','Recorded value · USD',usd(total)).classList.add('total')
  const highest=Math.max(1,...u.daily.map(d=>d.tokens))
  for(const d of [...u.daily].sort((a,b)=>b.date.localeCompare(a.date))){
   row(body,d.date+'   /   '+fmt(d.tokens),fmt(d.input)+' in · '+fmt(d.output)+' out · '+fmt(d.cache)+' cached',usd(d))
   const b=add(body,'progress');b.max=highest;b.value=d.tokens||0
  }
  note('Estimates from local usage records, not subscription charges. ≥ means some calls were unpriced. Bars compare token counts. Missing or stale records may understate totals.')
 }
 function tailor(){
  heading('05    /    THIS BROWSER','Make it yours')
  const label=add(body,'label','Building name'),name=add(label,'input');name.maxLength=17;name.value=prefs.name||'Claw HQ'
  const accent=pick(body,'Accent',options(Object.keys(accents)),prefs.accent||'Tide')
  const floor=pick(body,'Start floor',[['overview','Ground'],['upper','Upper'],['roof','Roof'],['basement','Basement']],prefs.floor||'overview')
  const crew=pick(body,'Default crew',options(skins),$('theme').value)
  const limit=pick(body,'Check long runs after', [5,10,20,30,60].map(n=>[n,n+' minutes']),threshold())
  const tags=add(body,'details')
  add(tags,'summary','Optional project & skill labels')
  add(tags,'p','Assign a project and a primary skill to a schedule. Wrapped shows counts of distinct labels on successful jobs, never the names. These labels apply to retained runs too; they are not proof a skill ran.')
  const editsByJob={}
  if(!s?.jobs?.length)add(tags,'p','No active schedules loaded. Reopen Customise when connected.')
  for(const job of s?.jobs||[]){
   const line=add(tags,'div')
   add(line,'b',job.name)
   const values=editsByJob[job.id]={}
   for(const k of ['project','skill']){
    const l=add(line,'label',k==='project'?'Project':'Primary skill')
    const input=values[k]=add(l,'input');input.maxLength=48;input.value=prefs.labels?.[job.id]?.[k]||''
   }
  }
  add(body,'small','ROOM DIRECTORY    /    NAME & CREW OVERRIDE')
  const actions=add(body,'div','','sQuick')
  const edits={}
  for(const room of rooms){
   const row=add(body,'div','','roomEdit')
   const l=add(row,'label',room.number+' · '+room.title)
   const alias=add(l,'input');alias.maxLength=18;alias.value=room.name
   const skin=pick(row,'Crew',[['','Default'],...options(skins)],room.skin||'')
   edits[room.id]={alias,skin}
  }
  function save(reset){
   try{
    if(reset){localStorage.removeItem('hq.shift.v1');localStorage.removeItem('crew')}
    else{
     const rooms={}
     for(const [id,{alias,skin}] of Object.entries(edits))rooms[id]={name:alias.value.trim(),skin:skin.value}
     const labels={...prefs.labels}
     for(const [key,fields] of Object.entries(editsByJob)){
      const project=fields.project.value.trim(),skill=fields.skill.value.trim()
      if(project||skill)labels[key]={project,skill}
      else delete labels[key]
     }
     localStorage.setItem('hq.shift.v1',JSON.stringify({labels,rooms,accent:accent.value,limit:Number(limit.value),name:name.value.trim(),floor:floor.value}))
     localStorage.crew=crew.value
    }
    const target='/'+(reset?'overview':floor.value)
    if(location.pathname===target){history.replaceState(null,'',target);location.reload()}
    else location.assign(target)
   }catch{note('Settings could not be stored in this browser.')}
  }
  for(const group of [actions,add(body,'div','','sQuick')]){
   button(group,'Save & open HQ',()=>save(false),'sPrimary')
   button(group,'Restore defaults',()=>save(true))
  }
 }
 window.addEventListener('hq:shift',e=>open(e.detail))
 window.addEventListener('hashchange',()=>open(location.hash.slice(1)))
 open(location.hash.slice(1))
 return {sync(state,offline){
  s=state;off=offline;watch=(!s||off)?[]:watches(s,threshold(),s.serverTime)
  key.textContent='Shift'+(watch.length?' · '+watch.length:'')
  key.classList.toggle('attention',watch.length>0)
  if(tab==='shift'&&dlg.open)live()
  const i=ground.findIndex(c=>c.id==='agents')
  if(location.pathname==='/'||location.pathname==='/overview'){
   const agent=document.querySelectorAll('.bay')[i]
   const slow=watch.filter(n=>n.kind==='slow')
   if(agent){
    const paused=!!document.querySelector('#live:not([hidden])')
    const show=slow.length&&!paused
    agent.classList.toggle('sDelay',!!show)
    if(show){
     agent.querySelector('.quip').textContent=slow[0].why
     agent.classList.add('speaking')
     agent.querySelector('em').textContent='Check · '+slow.length
    }
   }
  }
 }}
}
