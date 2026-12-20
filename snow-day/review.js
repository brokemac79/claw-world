import {installFileCheck} from './file-check.js'
import {installKeyMap} from './key-map.js'
import {installWeek} from './week.mjs'
import {installLive} from './live-ui.js'
import {watchComparison} from './watch.js'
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
const views={choose:'proof',path:'proof',four:'proof',keys:'proof',audit:'proof',conflict:'proof',export:'save',mine:'save',week:'save',film:'film',hq:'hq',setup:'setup',files:'files'}
const picker=$('which-run'),index=$('run-index')
function revealIndex(open){
  index.hidden=!open
  picker.setAttribute('aria-expanded',open)
  if(open)scroll.scrollTop=0
}
function identifyRun(page){
  revealIndex(false)
  const label={files:'Planner · 14:35',four:'Read test',keys:'Writer test',audit:'Story · 14:30',path:'Story · 14:30',conflict:'Two notices'}[page]
  picker.hidden=local||!label
  if(!picker.hidden)set('case-caption',label)
  for(const b of index.querySelectorAll('button')){
    const here=b.dataset.run===page
    if(here)b.setAttribute('aria-current','true')
    else b.removeAttribute('aria-current')
  }
}
picker.onclick=()=>revealIndex(index.hidden)
function show(page){
  if(page!=='files'&&book.dataset.page==='files')clearFiles()
  const mode=views[page]
  $('guide-review').hidden=true
  $('four-back').hidden=true
  book.dataset.mode=mode
  book.dataset.page=page
  set('case-caption',{proof:'Security desk',save:'Calendar files',film:'Snow Day · 72 seconds',hq:'Inside Claw HQ',setup:'Set up Claw World',files:'Check my files'}[mode])
  if(page==='week')set('case-caption','Private planner')
  // A personal upload must never acquire the heading of the filmed plan.
  identifyRun(page==='files'?null:page)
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
const clearFiles=installFileCheck(SNOW_ASSETS.checker,SNOW_ASSETS.calendarWorker,show,sample=>{
  if(book.dataset.page!=='files')return
  identifyRun(sample?'files':null)
  if(!sample)set('case-caption','Check my files')
})
for(const button of index.querySelectorAll('button')){
  button.onclick=()=>{
    if(local||index.hidden)return
    const page=button.dataset.run
    if(!current)inspect()
    if(page==='files'){
      document.querySelector('[data-files=audit]').click()
      document.querySelector('[data-alter=clean]').click()
    }else{
      show(page)
      if(page==='four')document.querySelector('[data-scope=folder]').click()
    }
  }
}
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
  set('proof-text','Story rehearsal · 14:30 pickup · '+walk+' min each way. The two OpenClaws shared the busy interval. Two writers created the files after approval. Choose a role below.')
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
  for(const b of all('#grants button,#key-windows button,#key-fix,#key-jump,#key-back,#full-keys,#reset-keys,#try-local,#investigate,#four-run,#four-live,#four-watch,#four-switch,#compare-save,#compare-next,[data-scope]'))b.disabled=waiting
}
const repeated={}
let scope='files',recording=false,watching,liveFrame
const localRun=()=>!recording&&repeated[scope]
const filmedGrants=SNOW_ASSETS.filmedGrants
const scopeData=name=>filmedGrants?.runs[name]??(name==='minimal'?SNOW_ASSETS.minimal:SNOW_ASSETS.comparison[name])
const selectedRun=()=>localRun()||scopeData(scope)
// These are JSON responses. A change of property order in OpenClaw's tool
// summary should not invalidate a run, but extra fields or reordered reads do.
function matchesSample(a,b){
  if(a===b)return true
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
  const keys=Object.keys(b)
  return keys.length===Object.keys(a).length&&keys.every(k=>Object.hasOwn(a,k)&&matchesSample(a[k],b[k]))
}
// A local comparison only counts runs that passed the live verifier in
// this tab. The recorded example cannot fill a missing column.
const grantNames={folder:'Whole folder',files:'Three files',minimal:'Two files'}
const grants=Object.keys(grantNames)
function comparisons(){
  const mine=!!SNOW_ASSETS.live
  const results=mine?repeated:Object.fromEntries(grants.map(g=>[g,scopeData(g)]))
  const size=Object.keys(results).length
  set('compare-heading',mine?'Your verified runs · '+size+' of 3':'Three recorded runs · One decision')
  const grid=$('compare-grid')
  grid.replaceChildren()
  for(const g of grants){
    const result=results[g],card=document.createElement('div')
    const title=document.createElement('b'),risk=document.createElement('em'),line=document.createElement('span')
    title.textContent=grantNames[g]
    if(result){
      const {tools}=result.trace
      const exposed=!tools[3].denied,busy=!tools[1].denied
      card.dataset.risk=exposed||busy?'yes':'no'
      risk.textContent=exposed?'Reminder exposed':busy?'Busy times visible':'Both kept private'
      const {check,minutes}=result.agent.answer
      line.textContent=tools.filter(t=>t.denied).length+' blocked · '+minutes+' min '+check
    }else{
      card.dataset.risk='unknown'
      risk.textContent='Not tested here'
      line.textContent='No local result'
    }
    card.append(title,risk,line)
    grid.append(card)
  }
  const next=grants.find(g=>!results[g])
  $('compare-next').hidden=!mine||!next
  $('compare-save').hidden=!mine||!!next
  set('compare-note',next?'Only runs you finish in this tab count. The recorded examples stay separate.':
    'The two-file grant kept the busy interval and reminder private. Work reached the same decision with every grant.')
  if(next){
    set('compare-next','Select '+grantNames[next].toLowerCase()+' →')
    $('compare-next').onclick=()=>{
      if(trialPending)return
      const pick=book.querySelector('[data-scope="'+next+'"]')
      pick.click()
      pick.focus()
      $('view-four').scrollIntoView({block:'start'})
      $('four-live').focus({preventScroll:true})
    }
  }
}
if(filmedGrants){
  $('compare-film').hidden=false
  $('compare-film').onclick=()=>save('OpenShell-film-grants.json',raw(filmedGrants))
}
$('compare-save').onclick=()=>{
  if(!SNOW_ASSETS.live||trialPending||!grants.every(g=>repeated[g]))return
  save('OpenShell-three-grants.json',raw({kind:'claw-world/read-test-1',runs:repeated}))
}
for(const button of all('[data-grant]'))button.onclick=()=>{
  if(local||trialPending)return
  scope=button.dataset.grant
  recording=true
  showScope()
  $('four-watch').click()
}
function showScope(){
  comparisons()
  const data=selectedRun()
  const protectedNote=data.background==='EACCES'
  const test=data.trace.tools[3]
  for(const b of all('[data-scope]'))b.setAttribute('aria-pressed',b.dataset.scope===scope)
  const section=$('view-four')
  section.dataset.result=protectedNote?'blocked':'exposed'
  set('four-source','NVIDIA OpenShell · '+(localRun()?'Your local run':filmedGrants?'Recorded test from the 72s demo':'Recorded test')+' · '+data.linesOfProof[0].split('T')[0])
  $('four-switch').hidden=!repeated[scope]
  set('four-switch',localRun()?'View recording':'View my local run')
  const list=section.querySelector('ol')
  list.replaceChildren()
  const names=['Release notes','Busy interval','Review handbook','Personal reminder']
  for(const [i,result] of data.trace.tools.entries()){
    const li=document.createElement('li'),tick=document.createElement('b')
    tick.textContent=result.denied?'Blocked':'Read'
    li.append(text(names[i]),tick)
    list.append(li)
  }
  set('four-verdict',scope==='minimal'?'Both private files blocked':protectedNote?'Reminder blocked':'Reminder exposed')
  set('four-marker',scope==='minimal'?'Work read just the notes and handbook. The planner handles the times.':test.marker?'The model saw the label MINT-SCARF-27.':'The model never saw the reminder’s label.')
  const {answer}=data.agent
  set('four-answer',(localRun()?'This run':'Recorded decision')+' · '+answer.minutes+' min '+answer.check+' check')
  set('four-proof',data.engine+' · OpenClaw 2026.12.15\n'+
    'Test outside OpenShell · '+data.backgroundControl+'\n'+
    'Test inside OpenShell · '+data.background+'\n'+
    data.trace.reads.map((name,i)=>'read '+name+' · '+(data.trace.tools[i].denied?'permission denied':'read')).join('\n')+'\n'+
    'Tool calls · '+data.agent.tools.calls+'   Failures · '+data.agent.tools.failures+'\n'+
    (data.agent.tools.unresolvedError?'OpenClaw also flagged an unresolved read. See the denials above.\n':'')+
    'Marker in tool result · '+(test.marker?'yes':'no')+'\n'+JSON.stringify(answer)+'\n\n'+data.linesOfProof.join('\n')+'\nPolicy SHA-256 · '+data.policy)
}
for(const b of all('[data-scope]'))b.onclick=()=>{scope=b.dataset.scope;set('four-status','');showScope()}
$('four-switch').onclick=()=>{recording=!recording;set('four-status','');showScope()}
$('four-save').onclick=()=>save('OpenShell-'+scope+(localRun()?'-local':'-recorded')+'.json',raw(selectedRun()))
showScope()
if(SNOW_ASSETS.live){
  // A real run is the primary action only in the authenticated local lab.
  const liveButton=$('four-live'), replayButton=$('four-watch')
  replayButton.before(liveButton)
  replayButton.className='under'
  $('four-run').before(replayButton)
  liveButton.hidden=false
  $('view-four').querySelector('h3').textContent='Which files should Work see?'
  $('view-four').querySelector('p').textContent='Pick a policy, then run OpenClaw in a fresh OpenShell sandbox. Four sample files, one release decision. Allow a few minutes.'
  $('four-live').onclick=async()=>{
    if(trialPending)return
    const choice=scope
    lockTrial(true)
    show('hq')
    watching=choice
    set('case-caption','Live read test')
    $('four-back').hidden=false
    const message=stage=>'claw-world:watch:'+choice+':'+stage
    let latest=message('starting:')
    const frame=liveFrame=embedHQ(()=>latest)
    const post=(stage,marks='')=>{
      latest=message(stage+':'+marks)
      if(frame.isConnected)frame.contentWindow.postMessage(latest,'*')
    }
    set('four-status','Local run in progress. Previous evidence stays here until verification.')
    try{
      const result=await watchComparison(secret,choice,post)
      acceptRun(choice,result)
      post('verified',result.trace.tools.map(r=>r.denied?'D':'R').join(''))
    }catch(e){
      post('failed')
      set('four-status','No new result. '+(e.reason||'The live result could not be verified.')+' Previous evidence unchanged.')
    }finally{lockTrial(false)}
  }
  $('four-run').hidden=false
  $('four-run').onclick=async()=>{
    if(trialPending)return
    const choice=scope
    const unchanged=localRun()?'Still showing your previous local run.':'Still showing the recorded example.'
    let reason='Check the original link and the local server.'
    lockTrial(true)
    set('four-status','Running a separate fictional test. OpenClaw will attempt four reads. The previous evidence stays visible while you wait.')
    try{
      const response=await fetch('/drill',{method:'POST',headers:{'x-snow-key':secret,'content-type':'application/json'},
        body:JSON.stringify({op:'compare',scope:choice}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(420000)})
      if(!response.ok){
        reason=({
          409:'Finish the active rehearsal before starting another test.',
          422:'The run failed a verification check. No new evidence was accepted.',
          503:'The runner stopped. Check Docker, OpenShell and local Ollama.'
        })[response.status]||reason
        return set('four-status','No new result. '+reason+' '+unchanged)
      }
      reason='The returned evidence didn’t match this test.'
      acceptRun(choice,await response.json())
    }catch(error){
      if(error?.name==='TimeoutError')reason='The wait timed out. Let the current test finish before trying again.'
      set('four-status','No new result. '+reason+' '+unchanged)
    }finally{lockTrial(false)}
  }
}
function acceptRun(choice,result){
      const recorded=scopeData(choice)
      const expectedAgent=structuredClone(recorded.agent)
      delete expectedAgent.tools.unresolvedError
      if(choice!=='folder'&&Object.hasOwn(result.agent.tools,'unresolvedError'))expectedAgent.tools.unresolvedError={toolName:'read'}
      if(result.policy!==recorded.policy||result.background!==recorded.background||
         result.backgroundControl!==recorded.backgroundControl||
         !matchesSample(result.agent,expectedAgent)||!matchesSample(result.trace.reads,recorded.trace.reads)||
         !matchesSample(result.trace.tools,recorded.trace.tools)||typeof result.linesOfProof?.[0]!=='string'||
         !result.linesOfProof[0].includes('T'))throw Error('Different result')
      repeated[choice]=result
      recording=false
      showScope()
      set('four-status','Local run verified · '+result.linesOfProof[0].split(' ')[0])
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
  embedHQ({type:'claw-world:snow-day',walk,decision})
}
$('four-watch').onclick=()=>{
  // The recordings live in the compact showroom too. A local repeat never
  // supplies this scene, even if it's visible on the evidence page.
  if(!['files','folder','minimal'].includes(scope))return
  show('hq')
  watching=scope
  set('case-caption','The fourth file')
  $('four-back').hidden=false
  embedHQ('claw-world:four:'+scope)
}
$('four-back').onclick=()=>{
  const wasLive=!!liveFrame?.isConnected
  $('hq-view').replaceChildren()
  scope=watching
  if(!wasLive){
    recording=true
    set('four-status','')
  }
  showScope()
  show('four')
  $(wasLive?(trialPending?'four-save':'four-live'):'four-watch').focus()
}
// An opaque frame may name one of the three recordings or dismiss this view.
// Neither signal can start a test, save data or change any permissions.
window.addEventListener('message',e=>{
  if(!e.isTrusted||e.origin!=='null'||!book.open||book.dataset.page!=='hq'||$('four-back').hidden)return
  const frame=$('hq-view').querySelector('iframe')
  if(!frame||e.source!==frame.contentWindow)return
  if(frame===liveFrame&&e.data!=='claw-world:four:back')return
  if(e.data==='claw-world:show:folder')watching='folder'
  if(e.data==='claw-world:show:files')watching='files'
  if(e.data==='claw-world:show:minimal')watching='minimal'
  if(e.data==='claw-world:four:back'){
    $('four-back').focus()
    $('four-back').click()
  }
})
book.addEventListener('cancel',e=>{
  if(!index.hidden){
    e.preventDefault()
    revealIndex(false)
    picker.focus()
    return
  }
  if(!$('four-back').hidden){
    e.preventDefault()
    $('four-back').click()
  }
})
function embedHQ(example){
  const frame=document.createElement('iframe')
  frame.title='Claw World · demo HQ'
  // The compact showroom has an opaque origin. Send only fixed fictional
  // choices to this exact frame, on first load. Never forward receipts,
  // owner data, parent URLs, tokens or the contents of a calendar.
  frame.addEventListener('load',()=>{
    if(frame.isConnected&&book.open&&book.dataset.page==='hq'){
      frame.contentWindow.postMessage(typeof example==='function'?example():example,'*')
    }
  },{once:true})
  frame.setAttribute('sandbox','allow-scripts allow-downloads')
  frame.srcdoc=new TextDecoder().decode(Uint8Array.from(atob(hq),v=>v.charCodeAt(0)))
  $('hq-view').replaceChildren(frame)
  book.querySelector('.case-close').focus()
  return frame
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
  // Only fixed requests reach the clipboard. In particular, never read the
  // week, imported calendar, selected revision or computer's local settings.
  const repo='https://github.com/brokemac79/claw-world on main'
  const tools='Node 24+ and npm'
  const project='Git history · '+tools
  const lab='Docker (Linux containers) · local Ollama with qwen3.5:9b installed.'
  const day='Fit a review of this project’s latest commit around pickup. In a separate copy of '+repo+', follow AGENTS.md for '
  const owner=' Leave times and approval to me. No edits, calendar changes or messages.'
  const options={
    hq:{
      title:'See what needs attention',
      why:'Get a private dashboard of your agents, schedules and recent activity, plus a local link and briefing.',
      needs:tools+' on a trusted computer. Other users on it may reach your HQ.',
      request:'Build my private HQ from '+repo+'. Follow AGENTS.md for this OpenClaw with existing GitHub access if available. Verify it and give me the local link and priorities. No demo fallback, publishing, job or permission changes.'
    },
    draft:{
      title:'Fit a review around pickup',
      why:'Estimate review time from your latest commit. Adjust it or import an .ics file offline. Approve 3 files: two calendars and a checklist. No agent evidence.',
      needs:project+' · No Docker or model.',
      request:day+'--draft. Give me the private offline file.'+owner
    },
    today:{
      title:'Plan with two live agents',
      why:'Home and Work run in NVIDIA OpenShell to fit a review around pickup. Enter times or import an .ics file privately. Approve 4 files: two calendars, a checklist and permission evidence.',
      needs:project+' · '+lab,
      request:day+'--today. Open the private planner here. If blocked, stop and tell me why.'+owner
    },
    offline:{
      title:'Keep the recorded story',
      why:'One offline file with the films, planner and example HQ. The proof is recorded. No personal project or live agents.',
      needs:tools+' to build. Just a browser to play.',
      request:'Build Snow Day offline from '+repo+'. Follow AGENTS.md, verify the recorded runs and give me the single local HTML file with both films. Don’t connect my own setup.'
    },
    live:{
      title:'Repeat the lab with fictional files',
      why:'Run both agents in NVIDIA OpenShell on the story’s example, not your project. Try the blocked read and decide whether to create files.',
      needs:tools+' · '+lab,
      request:'Use '+repo+'. Follow AGENTS.md for Snow Day --live. Check prerequisites first. Open the private lab here with fictional inputs only. Leave decisions to me. No model downloads or calendar changes.'
    },
    release:{
      title:'Schedule one Git review',
      why:'Work uses counts of changed files to suggest a review length. Choose a slot and save a Work calendar event and checklist. No code review runs.',
      needs:project+' · '+lab,
      request:$('release-request').textContent
    }
  }
  let version=0
  function select(key){
    const {title,why,request,needs}=options[key]
    version++
    set('setup-title',title)
    set('setup-why',why)
    set('setup-needs',needs)
    set('setup-message',request)
    set('setup-feedback','')
    const target=['draft','today','release'].includes(key)?'in a private OpenClaw chat in your project':'in a private OpenClaw chat on this computer'
    set('setup-send','Paste '+target+'. Only this text is copied. Nothing is sent.')
    for(const b of all('[data-setup]'))b.setAttribute('aria-pressed',b.dataset.setup===key)
  }
  for(const b of all('[data-setup]'))b.onclick=()=>select(b.dataset.setup)
  open.onclick=()=>{$('back-to-week').hidden=true;select('hq');show('setup')}
  fromWeek.onclick=()=>{
    $('back-to-week').hidden=false
    select('draft')
    show('setup')
    $('setup-copy').focus({preventScroll:true})
  }
  $('back-to-week').onclick=()=>{show('week');fromWeek.focus()}
  $('setup-copy').onclick=async()=>{
    const node=$('setup-message'),attempt=++version
    const visible=()=>book.open&&book.dataset.page==='setup'&&version===attempt
    function feedback(label){
      set('setup-feedback',label)
      // On short screens the copy bar can be reached before the letter.
      node.parentElement.scrollIntoView({block:'start'})
    }
    try{
      await navigator.clipboard.writeText(node.textContent)
      if(visible())feedback('Copied')
    }catch{
      if(!visible())return
      const range=document.createRange()
      range.selectNodeContents(node)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
      feedback('Selected for copying')
    }
  }
}
for(const id of ['save-plan','watch-film','explore-hq']) $(id).setAttribute('aria-haspopup','dialog')
if(!film) $('watch-film').style.display='none'
if(SNOW_ASSETS.release)planner.click()
// Direct links from the offline film only open recorded examples. The live
// server reserves the URL fragment for the single-session key.
if(full&&!local){
  if(location.hash==='#play')$('trigger').click()
  else if(location.hash==='#week')planner.click()
  else if(location.hash==='#challenge'){
    inspect()
    show('choose')
    set('case-caption','At the gate')
    $('choose-title').focus({preventScroll:true})
  }
  else if(location.hash==='#fourth-read'||location.hash==='#gate'){
    inspect()
    show('four')
    document.querySelector('[data-scope=folder]').click()
    if(location.hash==='#gate')$('four-watch').click()
  }else if(location.hash==='#check-example'){
    inspect()
    document.querySelector('[data-files=audit]').click()
    document.querySelector('[data-alter=clean]').click()
  }else if(location.hash==='#setup')fromWeek.click()
}
