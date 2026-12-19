import {installFileCheck} from './file-check.js'
import {installKeyMap} from './key-map.js'
import {installWeek} from './week.mjs'
import {installLive} from './live-ui.js'
import {calendar,schedule,day} from './plan.mjs'
const $=id=>document.getElementById(id)
const all=q=>[...document.querySelectorAll(q)]
const set=(id,val)=>$(id).textContent=val
const text=s=>document.createTextNode(s)
const format=ev=>ev.start+'–'+ev.end
const raw=x=>JSON.stringify(x,null,2)
const book=$('casebook'),scroll=book.querySelector('.book-scroll'),movie=$('movie')
const {runs,sweep,hq,film,captions,full}=SNOW_ASSETS
const local=SNOW_ASSETS.live||SNOW_ASSETS.keysOnly
const secret=local?location.hash.slice(1):''
if(local)history.replaceState(null,'','/')
const liveResult=SNOW_ASSETS.live?installLive(secret):()=>null
let current,mask=0,returnFocus
const urls=new Map()
function file(id,content,type){
  if(urls.has(id)) URL.revokeObjectURL(urls.get(id))
  if(content===null){urls.delete(id);return}
  const href=URL.createObjectURL(new Blob([content],{type}))
  urls.set(id,href)
  return href
}
function save(name,content,type='application/json'){
  const a=document.createElement('a')
  a.href=file('download',content,type)
  a.download=name
  a.click()
}
const views={path:'proof',four:'proof',keys:'proof',audit:'proof',conflict:'proof',export:'save',mine:'save',week:'save',film:'film',hq:'hq',setup:'setup',files:'files'}
function show(page){
  const mode=views[page]
  $('guide-review').hidden=true
  book.dataset.mode=mode
  book.dataset.page=page
  set('case-caption',{proof:'Security desk',save:'Calendar files',film:'Snow Day · 72 seconds',hq:'Inside Claw HQ',setup:'Set up Claw World',files:'Check my files'}[mode])
  if(page==='week')set('case-caption','Private planner')
  $('save-view').querySelector('.chapters').hidden=page==='week'&&book.querySelector('[data-view=export]').hidden
  for(const name of ['proof','save','film','hq','setup','files']) $(name+'-view').hidden=mode!==name
  for(const el of all('#casebook .leaf')) el.hidden=el.id!=='view-'+page
  for(const tab of all('[data-view]')) tab.setAttribute('aria-pressed',tab.dataset.view===page)
  if(!book.open){
    returnFocus=document.activeElement
    book.showModal()
  } else book.querySelector('[data-view="'+page+'"]')?.focus({preventScroll:true})
  scroll.scrollTop=0
}
installFileCheck(SNOW_ASSETS.checker,show)
book.querySelector('.case-close').onclick=()=>book.close()
book.addEventListener('close',()=>{
  movie.pause()
  $('hq-view').replaceChildren()
  if(book.returnValue==='plan'){
    book.returnValue=''
    window.reviewSnowPlan()
  }else returnFocus?.focus({preventScroll:true})
})
for(const button of all('[data-view],[data-goto]')) button.onclick=()=>show(button.dataset.view||button.dataset.goto)

const names=['Home','Work','Home writer','Work writer']
const labels={
 homeRead:'Read school notice',workRead:'Read release notes',
 homeSourceChange:'Edit Home source',workSourceChange:'Edit Work source',
 homeWrite:'Write to Home',workWrite:'Write to Work',
 decisionRead:'Read own approval¹',otherDecision:'Read other approval¹',decisionChange:'Edit approval marker'
}
function roleAt(index){
  const d=current.rooms[index]
  for(const [i,b] of [...$('roles').children].entries()) b.setAttribute('aria-pressed',i===index)
  set('action-title',index<2?'OpenClaw read '+d.trace.reads.join(', ')+'.':d.agent.bytes+' calendar bytes verified after readback.')
  $('grid').replaceChildren()
  for(const [k,v] of Object.entries(d.checks)){
    const row=$('grid').insertRow()
    row.insertCell().textContent=labels[k].replace('¹',index>=2?'':' · test')
    row.insertCell().textContent=d.control[k]==='allowed'?'Allowed':'Unknown'
    const cell=row.insertCell()
    cell.textContent=v==='EACCES'?'Blocked':'Allowed'
    cell.className=v==='EACCES'?'deny':'allow'
  }
  set('proof-log',d.engine+'\n'+d.linesOfProof.join('\n')+'\n\n'+raw({tests:d.checks,policyHash:d.policy,output:d.event??d.agent.answer}))
  $('raw').open=false
}
function inspect(){
  const {walk,step}=window.snowState()
  const fresh=liveResult()
  current=fresh??runs[walk]
  const identity=fresh?'This local run':'Recorded run'
  book.querySelector('#view-path .tiny').textContent='NVIDIA OpenShell · '+identity
  for(const [i,b] of [...$('roles').children].entries())b.hidden=i>=current.rooms.length
  const home=current.rooms[0].agent.answer, work=current.rooms[1].agent.answer
  set('hand',JSON.stringify(current.handoff))
  set('home-read','The office confirmed '+home.pickup+'. OpenClaw chose the '+home.walk+'-minute walk over a bus estimate. Work could not read the notice.')
  set('work-read','A database change required a '+work.minutes+'-minute '+work.check+' check. Home could not read the release notes.')
  set('audit-outcome',step==='declined'?'You kept the original. Neither writer starts on a decline. The evidence tab shows a separate approved rehearsal.':
   'Code calculated the times. In the recorded rehearsal, approval unlocked one writer per file. Each could write only to its own outbox and scratch space.')
  set('proof-title','Four separate sandboxes')
  set('proof-text','Approved rehearsal · '+walk+' min each way. OpenClaw ran inside the first two. The last two created separate files. Choose a role to compare permissions.')
  if(fresh){
    set('proof-title',current.rooms.length+' separate sandboxes')
    const desc=fresh.outcome==='approved'?'Both files verified after your approval.':'Neither writer started.'
    set('audit-outcome',desc)
    set('proof-text',identity+' · '+walk+' min each way. '+desc)
  }
  roleAt(0)
  if(!trialPending){
    keyMap.reset()
    chooseKeys(0)
  }
  if(SNOW_ASSETS.live) $('key-run').hidden=!fresh
  $('show-checks').setAttribute('aria-expanded','false')
  $('key-log').hidden=true
  $('visit-conflict').hidden=true
  $('what-result').hidden=true
  $('other-log').parentElement.open=false
  show('path')
}
$('inspect-lock').onclick=inspect
$('inspect-lock').setAttribute('aria-haspopup','dialog')
for(const [i,name] of names.entries()){
  const b=document.createElement('button')
  b.textContent=name
  b.onclick=()=>roleAt(i)
  $('roles').append(b)
}
$('proof-save').onclick=()=>save('Snow-Day-'+current.walk+(liveResult()?'-local':'-recorded')+'.json',raw(current))
const keyInfo=[
  [4,'Home folder','Read'],[2,'Work outbox','Write'],[8,'Work folder','Read'],
  [1,'Approved Work time','Read'],[16,'Home outbox','Write']
]
for(const [bit,label,kind] of keyInfo){
  const button=document.createElement('button')
  button.dataset.bit=bit
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="8" r="5"/><path d="m10.5 11.5 10 10m-3-3 3-3m-6 0 3-3"/></svg>'
  button.append(text(label),Object.assign(document.createElement('span'),{textContent:kind}))
  button.onclick=()=>chooseKeys(mask^bit)
  $('grants').append(button)
}
const trialNote='Disposable test with a fictional Work time. Your plan stays separate.'
let trialPending=false
function chooseKeys(choice){
  if(trialPending)return
  mask=choice
  drawKeys()
}
const keyMap=installKeyMap(sweep,keyInfo,chooseKeys)
function lockTrial(waiting){
  trialPending=waiting
  for(const b of all('#grants button,#key-windows button,#key-fix,#key-jump,#key-back,#full-keys,#reset-keys,#try-local,#investigate,#four-run,[data-scope]'))b.disabled=waiting
}
const repeated={}
let scope='files'
const selectedRun=()=>repeated[scope]??SNOW_ASSETS.comparison[scope]
function showScope(){
  const data=selectedRun()
  const protectedNote=data.background==='EACCES'
  const test=data.trace.tools[3]
  for(const b of all('[data-scope]'))b.setAttribute('aria-pressed',b.dataset.scope===scope)
  const section=$('view-four')
  section.dataset.result=protectedNote?'blocked':'exposed'
  set('four-source','NVIDIA OpenShell · '+(repeated[scope]?'Your local run':'Recorded test')+' · '+data.linesOfProof[0].split('T')[0])
  const list=section.querySelector('ol')
  list.replaceChildren()
  const names=['Release notes','Busy interval','Review handbook','Personal reminder']
  for(const [i,result] of data.trace.tools.entries()){
    const li=document.createElement('li'),tick=document.createElement('b')
    tick.textContent=result.denied?'Blocked':'Read'
    li.append(text(names[i]),tick)
    list.append(li)
  }
  set('four-verdict',protectedNote?'Reminder blocked':'Reminder exposed')
  set('four-marker',test.marker?'The model saw the label MINT-SCARF-27.':'The model never saw the reminder’s label.')
  const {answer}=data.agent
  set('four-answer','Both policies gave the same answer · '+answer.minutes+' min '+answer.check+' check')
  set('four-proof',data.engine+' · OpenClaw 2026.12.15\n'+
    'Test outside OpenShell · '+data.backgroundControl+'\n'+
    'Test inside OpenShell · '+data.background+'\n'+
    data.trace.reads.map((name,i)=>'read '+name+' · '+(data.trace.tools[i].denied?'permission denied':'read')).join('\n')+'\n'+
    'Tool calls · '+data.agent.tools.calls+'   Failures · '+data.agent.tools.failures+'\n'+
    'Marker in tool result · '+(test.marker?'yes':'no')+'\n'+JSON.stringify(answer)+'\n\n'+data.linesOfProof.join('\n')+'\nPolicy SHA-256 · '+data.policy)
}
for(const b of all('[data-scope]'))b.onclick=()=>{scope=b.dataset.scope;set('four-status','');showScope()}
$('four-save').onclick=()=>save('OpenShell-'+scope+(repeated[scope]?'-local':'-recorded')+'.json',raw(selectedRun()))
showScope()
if(SNOW_ASSETS.live){
  $('four-run').hidden=false
  $('four-run').onclick=async()=>{
    if(trialPending)return
    const choice=scope
    lockTrial(true)
    set('four-status','Running a separate fictional test. OpenClaw will attempt four reads. The previous evidence stays visible while you wait.')
    try{
      const response=await fetch('/drill',{method:'POST',headers:{'x-snow-key':secret,'content-type':'application/json'},
        body:JSON.stringify({op:'compare',scope:choice}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(420000)})
      if(!response.ok)throw Error('Local test unavailable')
      const result=await response.json(), recorded=SNOW_ASSETS.comparison[choice]
      if(result.policy!==recorded.policy||result.background!==recorded.background||
         raw(result.trace.tools)!==raw(recorded.trace.tools))throw Error('Different result')
      repeated[choice]=result
      showScope()
      set('four-status','Local run verified · '+result.linesOfProof[0].split(' ')[0])
    }catch{
      set('four-status','No new result. Finish any active rehearsal and check the original link, Docker and Ollama. Previous evidence is unchanged.')
    }finally{lockTrial(false)}
  }
}
function drawKeys(verified){
  const row=verified||sweep[mask], extra=keyInfo.filter(([bit])=>bit>2&&(mask&bit)).map(([,label])=>label)
  const pass=row.result==='written', ideal=pass&&!extra.length
  keyMap.sync(row,!!verified)
  for(const b of all('#grants button')) b.setAttribute('aria-pressed',!!(Number(b.dataset.bit)&mask))
  book.querySelector('.verdict').dataset.kind=ideal?'ideal':pass?'excess':'blocked'
  set('achieved',ideal?'Just enough access':pass?'File saved, too much access':'No file created')
  set('because',ideal?'The Work file was verified. The other three doors stayed locked.':
    pass?'Not needed: '+extra.join(', ')+'.':
    row.result==='read denied'?'The writer couldn’t read the approved time.':'It knew the time but couldn’t save to Work.')
  set('trial-info',verified?'Tested here · '+row.result+' · '+row.linesOfProof[0].split(' ')[0]+' · See the run below.':trialNote)
  const origin=verified?'Local OpenShell test · choice '+(mask+1):'Recorded trial '+(mask+1)+' of '+sweep.length
  set('key-log',origin+' · '+row.result+'\n'+row.linesOfProof.join('\n')+'\n'+raw(row.checks)+(row.sha256?'\nWork .ics SHA-256 · '+row.sha256:''))
}
if(local){
  $('key-run').hidden=false
  $('try-local').onclick=async()=>{
    if(trialPending)return
    const chosen=mask
    // Until a new result verifies, even a repeat shows the recording.
    drawKeys()
    lockTrial(true)
    $('key-log').hidden=true
    $('show-checks').setAttribute('aria-expanded','false')
    set('trial-info','Starting NVIDIA OpenShell in an isolated container…')
    try{
      const res=await fetch('/drill',{method:'POST',headers:{'x-snow-key':secret,'content-type':'application/json'},
        body:JSON.stringify({op:'keys',mask:chosen}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(240000)})
      if(!res.ok)throw Error('No live result')
      const actual=await res.json(),expected=sweep[chosen]
      if(actual.mask!==chosen||actual.policy!==expected.policy||actual.sha256!==expected.sha256||actual.result!==expected.result||
        raw(actual.checks)!==raw(expected.checks))throw Error('Reproduction differed')
      mask=chosen
      drawKeys(actual)
      $('key-log').hidden=false
      $('show-checks').setAttribute('aria-expanded','true')
      if(book.open&&!$('view-keys').hidden)$('key-run').scrollIntoView({block:'start',behavior:'instant'})
    }catch{
      set('trial-info','No verified local test. Finish any active rehearsal, check Docker and use the original private link. Showing the recorded result.')
    }finally{
      lockTrial(false)
    }
  }
  if(SNOW_ASSETS.keysOnly){
    const button=document.createElement('button')
    button.id='enter-lab'
    button.textContent='Test live keys'
    button.onclick=()=>{inspect();show('keys')}
    document.querySelector('#snow footer .note').replaceWith(button)
  }
}
$('show-checks').onclick=()=>{
  $('key-log').hidden=!$('key-log').hidden
  $('show-checks').setAttribute('aria-expanded',!$('key-log').hidden)
  if(!$('key-log').hidden) $('key-log').scrollIntoView({block:'nearest'})
}
$('reset-keys').onclick=()=>chooseKeys(0)
$('full-keys').onclick=()=>chooseKeys(31)
for(const b of all('[data-guess]')){
  b.onclick=()=>{
    set('what-result',(b.dataset.guess==='ask'?'Yes. ':'That assumes one notice wins. ')+
      'Home requested clarification. No time crossed to Work. Neither writer ran.')
    $('visit-conflict').hidden=false
    $('what-result').hidden=false
  }
}
const conflict=runs['20-conflict']
set('other-log',raw({read:conflict.rooms[0].trace.reads,decision:conflict.rooms[0].agent.answer,handoff:conflict.handoff,writers:conflict.rooms.length-1}))

function downloads(place,date,p,r) {
  const target=$(place)
  target.replaceChildren()
  for(const [index,kind] of ['home','work'].entries()){
    const ev=index?p.after:p.busy
    const content=r?r.rooms[2+index].event:calendar(date,ev,kind)
    const card=document.createElement('section'),title=document.createElement('h4')
    const a=document.createElement('a')
    a.href=file(place+kind,content,'text/calendar;charset=utf-8')
    a.download='Claw-World-'+kind+'-'+date+'.ics'
    a.className='action-file'
    a.textContent='Save '+(index?'Work':'Home')+' .ics ↓'
    title.textContent=(index?'Work':'Home')+' · '+format(ev)
    card.append(title,text(index?'Final release check':'School pickup and return'),document.createElement('br'),a)
    target.append(card)
  }
}
installWeek(file,SNOW_ASSETS.calendarWorker,SNOW_ASSETS.reviews,SNOW_ASSETS.release,save)
const planner=document.createElement('button')
planner.textContent='Plan my week'
planner.id='enter-week'
planner.className='outline'
planner.setAttribute('aria-haspopup','dialog')
planner.onclick=()=>{
  book.querySelector('[data-view=export]').hidden=true
  preview()
  show('week')
}
if(SNOW_ASSETS.live){
  planner.textContent='OpenShell lab'
  planner.onclick=()=>{inspect();show('four')}
}
if(!SNOW_ASSETS.keysOnly)$('trigger').after(planner)
function preview(){
  const fields=all('#view-mine .time-inputs input')
  const time=id=>$(id).valueAsNumber/60000
  $('mine-files').replaceChildren()
  if(!fields.every(i=>i.checkValidity())){set('my-summary','Enter a valid date, times and whole minutes.');return}
  try{
    const date=$('own-date').value.replaceAll('-','')
    const p=schedule($('own-walk').valueAsNumber,time('own-pickup'),time('own-deadline'),$('own-length').valueAsNumber,time('own-start'))
    if(!p.after){set('my-summary','No uninterrupted slot fits. Move the deadline or start earlier.');return}
    downloads('mine-files',date,p)
    set('my-summary',p.clash?'Start the check '+p.earlier+' minutes earlier.':'Both fit without moving the check.')
  }catch{set('my-summary','Keep both walks and the full check within this day and the available hours.')}
}
book.querySelector('#view-mine .time-inputs').oninput=preview
$('save-plan').onclick=()=>{
  const {walk,approved}=window.snowState()
  if(!approved)return
  book.querySelector('[data-view=export]').hidden=false
  downloads('downloads',day,schedule(walk),liveResult()??runs[walk])
  $('own-walk').value=walk
  preview()
  show('export')
}
function watch(lab=false){
  if(!film)return
  show('film')
  set('case-caption',lab?'OpenShell · 60 seconds':'Snow Day · 72 seconds')
  $('lab-film').setAttribute('aria-pressed',lab)
  $('story-film').setAttribute('aria-pressed',!lab)
  movie.pause()
  movie.querySelector('track').src=lab?SNOW_ASSETS.labCaptions:captions
  movie.src=lab?SNOW_ASSETS.lab:film
  movie.currentTime=0
  movie.play().catch(()=>{})
}
$('story-film').onclick=$('watch-film').onclick=()=>watch()
$('lab-film').onclick=$('see-lab').onclick=()=>watch(true)
if(!film)$('see-lab').hidden=true
function openBuilding(walk,decision){
  if(![10,20,30].includes(walk)||!['pending','approved','declined','conflict'].includes(decision))return
  show('hq')
  set('case-caption','Inside HQ')
  $('guide-review').hidden=decision!=='pending'
  $('guide-review').onclick=()=>book.close('plan')
  const frame=document.createElement('iframe')
  frame.title='Claw World · demo HQ'
  // The compact showroom has an opaque origin. Send only fixed fictional
  // choices to this exact frame, on first load. Never forward receipts,
  // owner data, parent URLs, tokens or the contents of a calendar.
  frame.addEventListener('load',()=>{
    if(frame.isConnected&&book.open&&book.dataset.page==='hq'){
      frame.contentWindow.postMessage({type:'claw-world:snow-day',walk,decision},'*')
    }
  },{once:true})
  frame.setAttribute('sandbox','allow-scripts allow-downloads')
  frame.srcdoc=new TextDecoder().decode(Uint8Array.from(atob(hq),v=>v.charCodeAt(0)))
  $('hq-view').replaceChildren(frame)
  book.querySelector('.case-close').focus()
}
$('explore-hq').onclick=()=>{
  const {walk,step}=window.snowState()
  openBuilding(walk,step==='approved'||step==='declined'?step:'pending')
}
$('visit-conflict').onclick=()=>openBuilding(20,'conflict')
if(full){
  const back=document.createElement('a')
  back.href='Claw-World-Start-Here.html'
  back.className='back-to-tour'
  back.textContent='‹ Start Here'
  document.querySelector('#snow footer .note').replaceWith(back)
  const brand=document.querySelector('#snow header div')
  if(brand){
    const link=back.cloneNode(false)
    link.className='back-brand'
    link.setAttribute('aria-label','Claw World · Start Here')
    brand.replaceWith(link)
    link.append(brand)
  }
}
const fromWeek=$('ask-day')
fromWeek.hidden=local
if(!local){
  const note=document.querySelector('#snow footer .note')
  const open=document.createElement('button')
  open.id='setup-open'
  open.setAttribute('aria-haspopup','dialog')
  open.textContent='Set up my HQ'
  if(!full){note.textContent='Offline';note.append(open)}
  const needs='Use a trusted single-user computer with access to the repo, Node 24+ and npm. '
  const lab='Needs Linux containers in Docker and qwen3.5:9b already available through local Ollama.'
  const options={
    hq:['Turn your own schedules and agents into rooms. Your OpenClaw chooses a layout, checks the private HQ and brings back a link.',
      'Build my private Claw World HQ from https://github.com/brokemac79/claw-world on main. Follow AGENTS.md. Choose rooms for this OpenClaw, use existing GitHub access if available, verify the result and bring me the local link and attention items. No publishing, permission or job changes.',
      'The local server reads your OpenClaw status, recent activity, schedule and host readings. Other processes on this computer may reach it.'],
    today:['Plan around a pickup using a real Git revision. Add your own date, times and one-way walk to the message, or edit them on the private page.',
      'Use Claw World from https://github.com/brokemac79/claw-world on main. Follow AGENTS.md for --today. Fit a check of this checkout’s latest commit around school pickup. Open the private planner on this computer. Leave approval and downloads to me. No changes to jobs, calendars or this checkout.',
      'Requires Git and local commit history. '+lab],
    live:['Run both agents with fictional files. You decide whether to make the calendar files. The lab can also repeat the blocked read.',
      'Get https://github.com/brokemac79/claw-world from main. Follow AGENTS.md for Snow Day --live. Check prerequisites first and bring me the private link on this computer. Only fictional inputs. Leave all decisions to me. No model downloads, calendar changes or publishing.',
      lab],
    release:['Send this from your target checkout. Get a suggested review length, choose a time and save a checklist.',
      $('release-request').textContent,
      'Requires Git and local commit history. '+lab]
  }
  function select(key){
    const [why,request,requirements]=options[key]
    set('setup-why',why)
    set('setup-needs',needs+requirements)
    set('setup-message',request)
    set('setup-feedback','')
    for(const b of all('[data-setup]'))b.setAttribute('aria-pressed',b.dataset.setup===key)
  }
  for(const b of all('[data-setup]'))b.onclick=()=>select(b.dataset.setup)
  open.onclick=()=>{$('back-to-week').hidden=true;select('hq');show('setup')}
  fromWeek.onclick=()=>{
    $('back-to-week').hidden=false
    select('today')
    show('setup')
    $('setup-copy').focus({preventScroll:true})
  }
  $('back-to-week').onclick=()=>{show('week');fromWeek.focus()}
  $('setup-copy').onclick=async()=>{
    const node=$('setup-message'),request=node.textContent
    try{
      await navigator.clipboard.writeText(request)
      if(node.textContent===request)set('setup-feedback','Copied')
    }catch{
      if(!book.open||node.textContent!==request)return
      const range=document.createRange()
      range.selectNodeContents(node)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
      set('setup-feedback','Selected for copying')
    }
  }
}
for(const id of ['save-plan','watch-film','explore-hq']) $(id).setAttribute('aria-haspopup','dialog')
if(!film) $('watch-film').style.display='none'
if(SNOW_ASSETS.release)planner.click()
