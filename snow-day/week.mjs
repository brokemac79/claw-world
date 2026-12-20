import {sendCalendar} from './calendar-transfer.mjs'
import {installChanges} from './week-changes.mjs'
import {installSet} from './week-set.mjs'
import {routine,onDates,readRoutine} from './routine.mjs'
import {calendar,slot,stamp} from './plan.mjs'
import {clockRisk} from './local-clock.mjs'
import {estimate,handover} from './change-set.mjs'

export function minutes(value) {
  if(!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value))throw Error('Use 24-hour times such as 13:30.')
  return +value.slice(0,2)*60+Number(value.slice(3))
}
function existing(value) {
  if(!value.trim())return []
  return value.split(',').map(pair=>{
    const times=pair.trim().split(/\s*[-–]\s*/)
    if(times.length!==2)throw Error('Use a range like 13:30-14:00.')
    const [start,end]=times.map(minutes)
    if(start>=end)throw Error('Meetings must end later on the same day.')
    return [start,end]
  })
}
export function weekdays(start) {
  const date=new Date(start+'T12:00Z')
  if(!/^20\d\d-\d\d-\d\d$/.test(start)||!Number.isFinite(+date)||date.toISOString().slice(0,10)!==start)
    throw Error('Choose a valid first date.')
  const result=[]
  while(result.length<5){
    if(date.getUTCFullYear()>2099)throw Error('Keep the week in 2000–2099.')
    if(date.getUTCDay()%6)result.push(date.toISOString().slice(0,10))
    date.setUTCDate(date.getUTCDate()+1)
  }
  return result
}

// Equal boundaries are allowed. The latest contiguous interval wins.
// Keep checking earlier commitments whenever one moves the deadline back.
export function fit({walk,pickup,earliest,deadline,length,meetings,imported=[],protect=true}){
  const first=minutes(earliest),collect=protect?minutes(pickup):first
  let end=minutes(deadline)
  if(protect&&(!Number.isInteger(walk)||walk<1||walk>120)||!Number.isInteger(length)||length<1||length>240)
    throw Error('Use 1–120 minutes each way and 1–240 minutes for work.')
  const out=protect?collect-walk:first,back=protect?collect+walk:first
  if(out<0||back>=1440||first>=end)throw Error('Check your hours and keep both walks on this day.')
  const blocks=[...existing(meetings),...imported]
  for(const [s,e] of blocks)if(!Number.isInteger(s)||!Number.isInteger(e)||s<0||e>1440||s>=e)throw Error('Check the meeting times.')
  const clash=protect&&blocks.find(([s,e])=>s<back&&e>out)
  const meta={busy:blocks.slice(),out,back,first,deadline:end}
  if(clash)return {...meta,error:'Pickup overlaps the '+stamp(clash[0])+'–'+stamp(clash[1])+' meeting. Arrange cover or change the meeting.'}
  if(protect)blocks.push([out,back])
  for(const [s,e] of blocks.sort((a,b)=>b[0]-a[0]))if(s<end&&e>end-length)end=s
  if(end-length<first){
    const earlier=end-length
    return {...meta,error:earlier<0?'No uninterrupted slot before the deadline.':'An earlier start at '+stamp(earlier)+' would fit.',earlier:earlier>=0?earlier:null}
  }
  return {...meta,home:protect?slot(out,back):null,work:slot(end-length,end),moved:end!==minutes(deadline)}
}
export function calendarSet(rows,side,example=false) {
  if(!rows.length||!['home','work'].includes(side))throw Error('Choose days and check the plan.')
  const events=rows.map(r=>calendar(r.date.replaceAll('-',''),r[side],side))
  const data=events[0].split('BEGIN:VEVENT')[0]+events.map(s=>'BEGIN:VEVENT'+s.split('BEGIN:VEVENT')[1].split('END:VCALENDAR')[0]).join('')+'END:VCALENDAR\r\n'
  return example?data.replaceAll('SUMMARY:', 'SUMMARY:Example - ').replaceAll('UID:snow-', 'UID:example-snow-'):data
}
export function workBrief(rows,deadline) {
  minutes(deadline)
  if(!rows.length)throw Error('No days selected.')
  const common=rows.every(r=>r.work.end<=deadline)
  return ['Proposed release checks · local time'+(common?' · due by '+deadline:''),
    ...rows.map(r=>r.date+'   '+r.work.start+'–'+r.work.end),
    'Please confirm these slots before changing any meetings.'].join('\n')
}

function validDays(rows,dates){
  return Array.isArray(rows)&&rows.length===dates.length&&dates.every((date,i)=>{
    const row=rows[i]
    return row?.date===date&&Array.isArray(row.blocks)&&row.blocks.every(pair=>
      Array.isArray(pair)&&pair.length===2&&pair.every(Number.isInteger)&&
      pair[0]>=0&&pair[0]<pair[1]&&pair[1]<=1440)
  })
}
function union(blocks){
  const result=[]
  for(const [a,b] of blocks.slice().sort((x,y)=>x[0]-y[0])){
    const last=result.at(-1)
    if(last&&last[1]>=a)last[1]=Math.max(last[1],b)
    else result.push([a,b])
  }
  return result
}
const span=([a,b])=>stamp(a)+'–'+stamp(b)
const duration=(blocks,from=0,to=1440)=>blocks.reduce((n,[a,b])=>n+Math.max(0,Math.min(to,b)-Math.max(from,a)),0)
const elapsed=m=>m<60?m+'m':Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'')
const intersects=([a,b],start,end)=>a<end&&b>start

// A window may grow, never slide. In each free interval the last check
// finishing by the deadline is the cheapest early start; the first check
// starting within/after the window is the cheapest late finish. The end of
// a downloadable same-day event cannot be 24:00.
function alternatives({busy,out,back,first,deadline},length){
  const fixed=union(out<back?[...busy,[out,back]]:busy)
  const best=new Map()
  let cursor=0,longest=0,gap=''
  function offer(side,start){
    const end=start+length
    const from=Math.min(first,start),to=Math.max(deadline,end)
    const cost=first-from+to-deadline
    if(cost && (!best.has(side)||best.get(side).cost>cost))
      best.set(side,{side,cost,earliest:stamp(from),deadline:stamp(to),work:slot(start,end)})
  }
  for(const [a,b] of [...fixed,[1439,1440]]){
    const end=Math.min(a,deadline),start=Math.max(cursor,first)
    if(end-start>longest){
      longest=end-start
      gap=span([start,end])
    }
    if(a-cursor>=length){
      if(end-cursor>=length)offer('Start earlier',end-length)
      if(a-start>=length)offer('Finish later',start)
      // Very narrow window inside a gap that needs both edges extended.
      if(end-cursor<length&&a-start<length)offer('Extend both ends',cursor)
    }
    cursor=b
  }
  const choices=[...best.values()].sort((a,b)=>a.cost-b.cost)
  const error=(longest?'Longest gap: '+gap+' ('+longest+' min)':'No gap in '+span([first,deadline]))+
    '. Need '+length+' min together.'
  return {error,choices}
}

const localDate=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const starts=(date,event)=>Date.parse(date+'T'+event.start+':00')

// Exclude ambiguous, skipped and clock-spanning minutes from the gap search,
// not from the user's calendar. Only transition dates need this scan. Checking
// the minute ending at a jump matters as much as checking the next start.
const transitions=new Map()
function clockBlocks(date){
  const noon=Date.parse(date+'T12:00:00Z')
  if(new Date(noon-86400000).getTimezoneOffset()===new Date(noon+86400000).getTimezoneOffset())return []
  const key=Intl.DateTimeFormat().resolvedOptions().timeZone+date
  if(!transitions.has(key)){
    const bad=[]
    for(let i=0;i<1439;i++){
      const minute=slot(i,i+1)
      if(clockRisk(date,minute,minute,0))bad.push([i,i+1])
    }
    if(transitions.size>=5)transitions.clear()
    transitions.set(key,union(bad))
  }
  return transitions.get(key)
}

// The weekly buffer is fixed as part of the Home reservation. Keep fit()
// and its one-day callers independent of optional changes to weekly hours.
export function weeklyFit(options,buffer,date,now=Date.now()){
  if(!Number.isInteger(buffer)||buffer<0||buffer>120)throw Error('Use 0–120 whole minutes of breathing room.')
  if(options.meetings.length>4096)throw Error('Too many typed times. Import a calendar or combine ranges.')
  const busy=union([...existing(options.meetings),...options.imported])
  const imported=busy.slice()
  if(buffer){
    const leave=minutes(options.pickup)-options.walk
    if(leave<buffer)throw Error('Keep breathing room and both walks on this day.')
    imported.push([leave-buffer,leave])
  }
  const item=fit({...options,meetings:'',imported})
  const leave=item.out,out=leave-buffer
  const row={...item,busy,out,leave}
  const clashes=[]
  for(const [name,start,end] of [['Breathing room',out,leave],['Pickup',leave,item.back]]){
    if(start===end)continue
    for(const block of busy)if(intersects(block,start,end)){
      const overlap=span([Math.max(start,block[0]),Math.min(end,block[1])])
      clashes.push(name+' overlaps '+(name==='Pickup'?'the ':'')+span(block)+' busy block at '+overlap+'.')
    }
  }
  if(clashes.length)return {...row,error:clashes[0],clashes,choices:[]}
  const unavailable=[]
  let reason=''
  if(date){
    const today=localDate(new Date(now))
    const stop=error=>({...row,work:null,home:null,error,timeIssue:true})
    if(date<today)return stop('This date has passed. Choose a later day.')
    if(out<item.back){
      const home=slot(out,item.back)
      if(clockRisk(date,home,home,0))return stop('A clock change affects pickup. Check the times or choose another date.')
      if(starts(date,home)<=now)return stop((buffer?'Pickup buffer':'Pickup walk')+' starts at '+home.start+'. That time has passed.')
    }
    if(date===today){
      const clock=new Date(now)
      const next=clock.getHours()*60+clock.getMinutes()+1
      unavailable.push([0,next])
      if(next>=item.first)reason='Only future starts count. '
    }
    const changes=clockBlocks(date)
    unavailable.push(...changes)
    if(changes.some(r=>intersects(r,item.first,item.deadline)))reason+='Clock change in this window. '
  }
  const constraints={...options,meetings:'',imported:[...imported,...unavailable]}
  const result=unavailable.length?fit(constraints):item
  const safe=work=>work&&(!date||!clockRisk(date,work,work,now))
  if(!safe(result.work)){
    const problem=alternatives({...row,busy:[...busy,...unavailable]},options.length)
    problem.choices=problem.choices.filter(({earliest,deadline,work})=>{
      const check=fit({...constraints,earliest,deadline}).work
      return safe(check)&&check.start===work.start&&check.end===work.end
    })
    return {...row,...problem,work:null,home:null,error:reason+problem.error,timeIssue:!!reason}
  }
  return {...row,work:result.work,moved:result.moved,home:item.home?slot(out,item.back):null,
    clockMoved:result.work.end!==item.work?.end}
}

// All gaps after the chosen check must be shorter than the requested length.
// Measure the actual gaps, not the sum of scattered free minutes.
function explanation({work,deadline,busy,out,leave,back,moved,clockMoved}){
  if(clockMoved)return {short:'Clock change',detail:'Moved earlier to avoid a local clock change.'}
  if(!moved)return {short:'',detail:'Ends at the '+stamp(deadline)+' deadline.'}
  const end=minutes(work.end),length=end-minutes(work.start)
  const later=busy.filter(block=>intersects(block,end,deadline))
  const causes=[]
  if(later.length)causes.push('Busy')
  if(out<back&&out<deadline&&back>end){
    causes.push(out<leave?'Pickup + buffer':'Pickup')
    later.push([out,back])
  }
  let cursor=end,longest=0
  for(const [a,b] of union(later)){
    longest=Math.max(longest,a-cursor)
    cursor=Math.max(cursor,b)
  }
  longest=Math.max(longest,deadline-cursor)
  const why=causes.join(' + ').toLowerCase()
  return {short:elapsed(deadline-end)+' earlier · '+why,
    detail:'Moved from '+stamp(deadline-length)+' because of '+why.replace('busy','busy time').replaceAll(' + ',' and ')+'. '+(longest?
      'Longest gap from '+work.end+' to '+stamp(deadline)+': '+longest+' min. Need '+length+' min.':
      'No gap from '+work.end+' to the '+stamp(deadline)+' deadline.')}
}

export function overlapMinutes(slot,blocks){
  return duration(union(blocks),minutes(slot.start),minutes(slot.end))
}
export function calendarReader(workerSource){
  return function readCalendar(file,dates,zone,done,pair=true){
    let url,worker,timer,ended=false
    function cancel(){
      ended=true
      clearTimeout(timer)
      worker?.terminate()
      if(url)URL.revokeObjectURL(url)
    }
    function finish(data){
      if(ended)return
      cancel()
      if(data?.error||!validDays(data?.days,dates))
        done({error:data?.error||'Incomplete calendar. Try again or clear it.'})
      else done({ranges:data.days.map(d=>d.blocks),check:data.check})
    }
    try{
      url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
      worker=new Worker(url)
      timer=setTimeout(()=>finish({error:'Reading timed out. Try a shorter export.'}),8000)
      worker.onerror=e=>{e.preventDefault();finish({error:'Cannot read locally. Try again or clear it.'})}
      worker.onmessageerror=()=>finish(null)
      worker.onmessage=e=>finish(e.data)
      sendCalendar(worker,file,{dates,zone,pair},()=>!ended,finish)
    }catch{finish({error:'Cannot start the local reader. Try another browser.'})}
    return cancel
  }
}

export function installWeek(file,workerSource,recordings,personal,save,{startToday=false,practice=null}={}) {
  const by=id=>document.getElementById(id)
  const fields=by('week-fields')
  const output=by('week-out')
  const days=[]
  const timeZone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone
  let zone=timeZone(),example=true,reused=false
  const forward=document.createElement('div')
  forward.id='week-forward'
  output.after(forward)
  function clearChanges(){
    for(const d of days)d.change=null
  }
  // A calendar can replace the example on its displayed dates. Never carry
  // its pretend meetings or days off into a real plan or overwrite edits.
  function leaveExample(){
    example=false
    for(const d of days){
      if(d.meetings.dataset.sample)d.meetings.value=''
      if(d.use.dataset.sample)d.use.checked=true
      if(d.pickup.dataset.sample)d.pickup.value='15:30'
      for(const el of [d.meetings,d.use,d.pickup])delete el.dataset.sample
    }
  }
  let releasing=!!personal,selection='',routineSize='30'
  const source=by('release-case')
  const runs=personal?[personal,...recordings]:recordings
  const labels=['Claw World · calendar import','Example · documentation','Example · database change']
  if(personal)labels.unshift('Your selected Git revision')
  labels.forEach((label,i)=>source.add(new Option(label,i)))
  const current=()=>runs[source.selectedIndex]
  const reserves=()=>!releasing||by('release-protect').checked
  by('release-log').onclick=()=>save('Claw-World-Work.json',JSON.stringify(current(),null,2))
  function mode(single){
    reuse.close()
    if(!releasing)routineSize=by('week-size').value
    clearChanges()
    if(single)guided=false
    releasing=single
    selection=''
    by('plan-regular').setAttribute('aria-pressed',!single)
    by('plan-release').setAttribute('aria-pressed',single)
    by('release-panel').hidden=by('release-pick').hidden=!single
    by('view-week').classList.toggle('single-release',single)
    by('week-summary').textContent=single?'Preview the review checklist':'Preview the work-only update'
    by('week-details').open=false
    by('week-size').disabled=single
    by('week-size').value=single?current().minutes:routineSize
    update()
  }
  by('plan-regular').onclick=()=>mode(false)
  by('plan-release').onclick=()=>mode(true)
  function releaseInfo(){
    const {counts,evidence,minutes,check}=current()
    const plan=estimate(counts)
    by('release-source').textContent=(current()===personal?'Your run':'Recorded run')+' · OpenClaw in OpenShell'
    by('release-counts').textContent=plan.total+(plan.total===1?' changed path · ':' changed paths · ')+plan.summary
    by('release-reason').textContent=check==='migration'?'Database changes take priority. Allow 30 minutes to plan for a migration.':check==='copy'?'Only documentation changed. Allow 10 minutes for a copy check.':'These changes need a regression check. Allow 20 minutes.'
    by('release-answer').textContent='Work read '+evidence.trace.reads.join(', ')+'\n'+JSON.stringify(evidence.agent.answer)+'\nHome files · '+evidence.checks.homeRead+'\nWork calendar · '+evidence.checks.workWrite
    by('week-title').textContent=minutes+' min · '+check+' check'
    by('week-size').value=minutes
  }
  const readCalendar=calendarReader(workerSource)
  // Each reader owns one short-lived worker. Replacing one calendar never
  // cancels the other or falls back to its own previous successful reading.
  function calendarInput(prefix,name){
    const get=part=>by(prefix+'-'+part)
    const input=get('ics'),load=get('load'),remove=get('remove'),feedback=get('feedback')
    input.accept='.ics,.ifb,text/calendar'
    load.title='Calendar events or a published free/busy file with full day coverage'
    let active=null,ranges=null,start='',paused=false
    function reset(){
      clearChanges()
      active?.cancel()
      active=null
      ranges=null
      start=''
      paused=false
      selection=''
      input.value=''
      remove.hidden=true
      load.textContent=name+' · Import busy times · .ics'
      feedback.textContent=''
      feedback.dataset.problem=false
    }
    function pause(message){
      paused=true
      remove.hidden=false
      load.textContent='Replace '+name+' · .ics'
      feedback.textContent=message
      feedback.dataset.problem=!active
    }
    function checkDate(zoneChanged){
      if(start&&(zoneChanged||start!==by('week-start').value)){
        reset()
        pause((zoneChanged?'Time zone':'Dates')+' changed. Choose '+name+' again or clear it.')
      }
    }
    function adopt(date,blocks,replacing=false){
      reset()
      start=date
      ranges=blocks
      remove.hidden=false
      load.textContent='Replace '+name+' · .ics'
      const count=ranges.reduce((n,b)=>n+b.length,0)
      feedback.textContent=(replacing?'Replaced · ':'')+(count?count+' busy block'+(count===1?'':'s'):'No busy blocks on these dates')
    }
    function read(blob){
      if(zone!==timeZone())update()
      const replacing=!!ranges||!!active
      reset()
      if(example)leaveExample()
      start=by('week-start').value
      let dates
      try{dates=weekdays(start)}
      catch{pause('Choose a valid date and import again.');update();return}
      const request=active={}
      pause('Reading '+name+' locally…')
      update()
      request.cancel=readCalendar(blob,dates,zone,({ranges,error})=>{
        if(request!==active)return
        active=null
        if(error)pause((replacing?'Previous times removed. ':'')+error)
        else adopt(start,ranges,replacing)
        update()
      },false)
    }
    load.onclick=()=>input.click()
    input.onchange=()=>{
      const blob=input.files[0]
      input.value=''
      if(blob)read(blob.slice())
    }
    remove.onclick=()=>{
      changes.forgetBusy()
      reset()
      feedback.textContent=name+' cleared.'
      update()
      load.focus()
    }
    reset()
    function newWeek(){
      const replace=!!ranges||paused
      reset()
      if(replace)pause('New week. Import current '+name+' times or clear this calendar.')
    }
    return {name,reset,adopt,newWeek,checkDate,get paused(){return paused},get ranges(){return ranges}}
  }
  const calendars=[calendarInput('week','Work'),calendarInput('home','Home')]
  by('week-return').onclick=()=>{
    by('week-title').focus({preventScroll:true})
    by('week-kind').scrollIntoView({block:'start'})
  }
  by('week-edit').onclick=()=>{
    by('week-start').focus({preventScroll:true})
    fields.scrollIntoView({block:'start'})
  }
  by('week-copy').onclick=async()=>{
    const node=by('work-brief'),message=node.textContent
    if(!message||by('week-share').hidden||!fresh())return
    try{
      await navigator.clipboard.writeText(message)
      if(node.textContent===message&&fresh())by('week-copied').textContent='Copied'
    }catch{
      if(node.textContent!==message||!fresh())return
      const range=document.createRange()
      range.selectNodeContents(node)
      getSelection().removeAllRanges()
      getSelection().addRange(range)
      by('week-copied').textContent='Selected for copying'
    }
  }
  for(let i=0;i<5;i++){
    const div=document.createElement('div')
    div.className='wd'
    div.innerHTML='<label class="wd-on"><input type="checkbox" checked><span></span></label><label>Pickup<input type="time" value="15:30"></label><label>Meetings<input type="text" placeholder="None" spellcheck="false"></label><div class="fit"></div>'
    const [use,pickup,meetings]=div.querySelectorAll('input')
    const caption=div.querySelector('span'),result=div.querySelector('.fit')
    for(const el of [use,pickup,meetings])el.autocomplete='off'
    by('week-grid').append(div)
    days.push({use,pickup,meetings,caption,result})
  }
  // Snapshot even uncommitted field edits. A detached action never applies
  // to a replacement preview, including after a calendar worker replies.
  const controls=[...fields.querySelectorAll('input:not([type=file]),select')]
  const inputs=()=>JSON.stringify(controls.map(el=>el.type==='checkbox'?el.checked:el.value))
  // The preview is outside the planner input snapshot. No date, appointment,
  // attachment or accepted one-day exception enters the preferences object.
  function installRoutine(){
    const box=document.createElement('details')
    box.id='week-routine'
    box.innerHTML=`<summary>Reuse my routine</summary>
      <div class="routine-body">
        <p>Private · Pickup times are sensitive. Only hours, walks, buffer, check length and weekday pickups. No dates, meetings or calendars.</p>
        <div class="routine-tools">
          <button id="routine-load">Open routine file</button>
          <input id="routine-file" type="file" accept=".json,application/json" hidden>
          <button id="routine-save" hidden>Save private file ↓</button>
        </div>
        <div id="routine-status" role="status"></div>
        <div id="routine-preview" hidden>
          <strong id="routine-hours"></strong>
          <label>New start date<input type="date" id="routine-date" max="2099-12-31" autocomplete="off"></label>
          <div id="routine-days" aria-live="polite"></div>
          <div id="routine-warning" role="status"></div>
        </div>
        <div class="routine-tools"><button id="routine-apply" class="gold" aria-describedby="routine-warning" hidden>Replace week</button>
          <button id="routine-cancel" class="under">Cancel</button></div>
      </div>`
    fields.querySelector('.underrow').after(box)
    const get=key=>by('routine-'+key)
    const date=get('date'),input=get('file'),apply=get('apply'),status=get('status')
    let pattern,shown,revision=0
    const active=()=>box.open&&!releasing&&!by('view-week').hidden
    function clear(){
      revision++
      pattern=shown=null
      date.value=input.value=''
      get('preview').hidden=get('save').hidden=apply.hidden=true
      get('days').replaceChildren()
      get('hours').textContent=get('warning').textContent=status.textContent=''
    }
    function preview(){
      shown=null
      apply.hidden=true
      const list=get('days'),warning=get('warning')
      list.replaceChildren()
      warning.textContent=''
      if(!pattern)return
      const {earliest,deadline,walk,buffer,length,monToFri}=pattern
      const now=Date.now()
      date.min=localDate(new Date(now))
      let dates
      if(date.value){
        try{
          dates=weekdays(date.value)
          if(date.value<date.min)throw Error()
        }catch{warning.textContent='Choose today or a later date with five weekdays before 2100.';return}
      }
      const pickups=dates?onDates(pattern,dates):monToFri
      let unsafe=false
      part(list,'strong','Pickup · local time')
      pickups.forEach((pickup,i)=>{
        const day=dates?new Date(dates[i]+'T12:00Z').toLocaleDateString('en-GB',
          {weekday:'short',day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}):['Mon','Tue','Wed','Thu','Fri'][i]
        const row=part(list,'div','')
        part(row,'span',day)
        part(row,'b',pickup===null?'Off':stamp(pickup))
        if(!dates||pickup===null)return
        const check=weeklyFit({earliest:stamp(earliest),deadline:stamp(deadline),walk,length,
          pickup:stamp(pickup),meetings:'',imported:[]},buffer,dates[i],now)
        if(check.error){
          part(row,'small',check.error)
          if(check.timeIssue)unsafe=true
        }
      })
      if(!dates)return
      if(unsafe){warning.textContent='Choose another start date. Your current week hasn’t changed.';return}
      warning.textContent='Replaces this week, including typed meetings, imports and day changes. Import current calendars afterwards.'
      shown=date.value
      apply.hidden=false
    }
    function show(value,loaded){
      pattern=value
      get('save').hidden=loaded
      get('preview').hidden=false
      status.textContent=loaded?'File preview · Nothing applied.':'Check these are your usual times, not one-offs.'
      get('hours').textContent=span([value.earliest,value.deadline])+' · '+value.walk+' min each way · '+
        value.buffer+' min buffer · '+value.length+' min check'
      preview()
    }
    function currentPattern(){
      clear()
      if(!active())return
      if(example){
        status.textContent='Fictional example. Open a private file or start from today to create your own.'
        return
      }
      try{
        const extra=by('week-buffer')
        show(routine({earliest:minutes(by('week-first').value),deadline:minutes(by('week-by').value),
          walk:by('week-walk').valueAsNumber,buffer:extra.value||extra.validity.badInput?extra.valueAsNumber:0,
          length:by('week-size').valueAsNumber},weekdays(by('week-start').value),
          days.map(d=>d.use.checked?minutes(d.pickup.value):null)),false)
      }catch{status.textContent='Check your hours, pickups and at least one working day before saving.'}
    }
    // Native toggle events are queued and coalesced. Initialise on the
    // actual open change, before the next input can start a file read.
    new MutationObserver(currentPattern).observe(box,{attributes:true,attributeFilter:['open']})
    function close(){
      clear()
      box.open=false
    }
    by('casebook').addEventListener('close',close)
    get('cancel').onclick=()=>{close();box.querySelector('summary').focus()}
    date.oninput=preview
    get('load').onclick=()=>input.click()
    input.onchange=async()=>{
      const blob=input.files[0]
      if(!blob||!active())return
      clear()
      const token=revision
      status.textContent='Reading locally…'
      try{
        const value=await readRoutine(blob)
        if(token!==revision||!active())return
        show(value,true)
        date.focus()
      }catch{
        if(token===revision)status.textContent='Not a valid v1 routine. Choose a private routine file (512 bytes max).'
      }
    }
    get('save').onclick=()=>{
      if(active()&&!example&&pattern&&!get('save').hidden&&fresh())
        save('Private-Claw-World-routine.json',JSON.stringify(pattern))
    }
    apply.onclick=()=>{
      if(!active()||!shown||!fresh())return
      const requested=shown
      preview()
      if(shown!==requested)return
      const value=pattern
      close()
      replaceRoutine(value,requested)
    }
    return {box,close,sync(){
      box.hidden=releasing
      if(releasing)close()
      else if(box.open){
        clear()
        status.textContent='Week changed. Reopen the routine or choose a file to preview again.'
      }
    }}
  }
  const reuse=installRoutine()
  let guided=false
  const intake=installSet({by,part,weekdays,weeklyFit,practice,today:()=>localDate(new Date()),zone:timeZone,
    read:readCalendar,apply:replaceRoutine,unchanged:fresh})
  function replaceRoutine(value,start,pair){
    reuse.close()
    guided=!!pair
    const pickups=onDates(value,weekdays(start))
    calendars.forEach((c,i)=>pair?c.adopt(start,pair[i]):c.newWeek())
    selection=''
    example=false
    reused=true
    by('week-details').open=false
    by('week-start').value=start
    by('week-first').value=stamp(value.earliest)
    by('week-by').value=stamp(value.deadline)
    by('week-walk').value=value.walk
    by('week-size').value=value.length
    by('week-buffer').value=value.buffer
    days.forEach((d,i)=>{
      d.use.checked=pickups[i]!==null
      d.pickup.value=pickups[i]===null?'15:30':stamp(pickups[i])
      d.meetings.value=''
      for(const el of [d.use,d.pickup,d.meetings])delete el.dataset.sample
    })
    update()
    if(!advance())by('week-return').click()
  }

  // Moving focus must not turn one held key into two approvals or a download.
  by('view-week').addEventListener('keydown',event=>{
    if(event.key==='Enter'&&event.repeat&&event.target.matches('#week-set-apply,.window-choice,#week-downloads a'))
      event.preventDefault()
  })

  function advance(){
    if(!guided||releasing)return false
    const issue=days.find(d=>d.preview?.error)
    if(issue){
      focusDay(issue)
      return true
    }
    const first=by('week-downloads').querySelector('a')
    if(!first)return false
    first.focus({preventScroll:true})
    by('week-share').scrollIntoView({block:'center'})
    return true
  }

  // One timer for the first displayed start (including a proposed change).
  // Background tabs can suspend timers: check again on resume and activation.
  let rendered,renderedDate,until=Infinity,timer
  function refresh(){
    if(example&&zone===timeZone())return
    if(Date.now()>=until||zone!==timeZone())update()
    else armTimer()
  }
  function armTimer(){
    clearTimeout(timer)
    if(Number.isFinite(until))timer=setTimeout(refresh,Math.max(1,until-Date.now()))
  }
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('pageshow',refresh)
  window.addEventListener('focus',refresh)
  function expireAt(date,row){
    if(example)return
    // A blocked day has no Home export yet. Its later Work offer still
    // depends on leaving for pickup (including the buffer) in the future.
    const pickup=row.choices?.length&&row.out<row.back?slot(row.out,row.back):row.home
    for(const event of [pickup,row.work,...(row.choices??[]).map(c=>c.work)]){
      if(event)until=Math.min(until,starts(date,event))
    }
  }
  function fresh(){
    if(rendered===inputs()){
      if((example||Date.now()<until)&&zone===timeZone())return true
      update()
      return false
    }
    clearChanges()
    selection=''
    if(by('week-start').value!==renderedDate)leaveExample()
    update()
    return false
  }
  function focusDay(d){
    const action=d.result.querySelector('.window-choice,.window-undo,.window-ask summary')
    const el=action||(!d.use.checked?d.use:d.pickup.disabled?d.meetings:d.pickup)
    el.focus({preventScroll:true})
    const target=action?d.result:el
    target.scrollIntoView({block:'center'})
  }
  function changeWindow(d,button,choice){
    if(!button.isConnected||!fresh())return
    d.change=choice
    selection=''
    update()
    if(!choice||!advance())focusDay(d)
  }
  function part(parent,tag,value,style){
    const node=document.createElement(tag)
    if(style)node.className=style
    node.textContent=value
    parent.append(node)
    return node
  }
  function reschedule(parent){
    const request='Could we find another time? I have a scheduling conflict. Please suggest an alternative that works for you.'
    const box=part(parent,'details','','window-ask')
    part(box,'summary','Ask to reschedule · Work only')
    const message=part(box,'div',request)
    message.tabIndex=0
    const copy=part(box,'button','Copy request','under')
    const note=part(box,'small','No dates or personal details. Nothing sent.')
    note.setAttribute('role','status')
    copy.onclick=async()=>{
      const focused=document.activeElement
      try{
        await navigator.clipboard.writeText(request)
        note.textContent='Copied · nothing sent'
      }catch{
        if(!copy.isConnected||!box.open||document.activeElement!==focused)return
        message.focus()
        getSelection().selectAllChildren(message)
        note.textContent='Text selected · use Copy'
      }
    }
  }
  function problem(d,row,options,imports,i){
    const wrap=part(d.result,'div','','window-problem')
    const day=d.caption.textContent
    part(wrap,'strong',(example?'Example · ':'')+day+' · '+row.error)
    if(row.timeIssue&&!row.choices){
      if(d.change)accepted(d)
      return
    }
    if(!row.choices)return
    const {first,deadline,out,leave,back,clashes,choices}=row
    const fixed=[]
    // Include commitments just outside the original window that prevent
    // a cheaper extension (e.g. another meeting five minutes after work).
    const from=choices.length?Math.min(first,...choices.map(c=>minutes(c.earliest))):0
    const to=choices.length?Math.max(deadline,...choices.map(c=>minutes(c.deadline))):1440
    const relevant=block=>clashes?intersects(block,out,back):intersects(block,from,to)
    const list=(name,blocks)=>{
      const times=blocks.filter(relevant).map(span)
      if(times.length)fixed.push(name+' '+times.join(', '))
    }
    list('Typed',existing(options.meetings))
    for(const c of imports)list(c.name,c.ranges[i])
    if(out<leave)list('Buffer',[[out,leave]])
    if(leave<back)list('Pickup',[[leave,back]])
    const reasons=fixed.join(' · ')
    if(reasons.length>110||clashes?.length>1){
      const details=part(wrap,'details','')
      part(details,'summary','See all fixed times and overlaps')
      part(details,'small',[...(clashes?.slice(1)??[]),reasons].join('\n'))
    }else if(reasons)part(wrap,'small',reasons)
    if(!choices.length){
      part(wrap,'small',clashes?'Longer hours won’t fix this. Arrange cover or reschedule before planning again.':
        'No full check fits on this date. Choose another day or reschedule a commitment.')
    }
    if(choices.length)part(wrap,'small','Change hours for '+day+' only:')
    for(const c of choices){
      const button=part(wrap,'button','','window-choice')
      const label=c.side+' · +'+c.cost+' min'
      const hours=span([first,deadline])+' → '+c.earliest+'–'+c.deadline
      const check='Check '+c.work.start+'–'+c.work.end
      part(button,'b',label)
      part(button,'span',hours)
      part(button,'span',check)
      part(button,'b','Apply','apply')
      button.dataset.best=c.cost===choices[0].cost
      button.setAttribute('aria-label','Apply to '+day+' only: '+label+'. '+hours+'. '+check)
      button.onclick=()=>changeWindow(d,button,{...c,key:JSON.stringify([d.date,row.leave-row.out,options])})
    }
    if(d.change)accepted(d)
    reschedule(wrap)
  }
  function accepted(d){
    const c=d.change
    part(d.result,'small','Hours for this day only: '+c.earliest+'–'+c.deadline)
    const row=part(d.result,'div','','window-actions')
    const undo=part(row,'button','Undo '+d.caption.textContent+' · +'+c.cost+' min','window-undo')
    undo.setAttribute('aria-label',undo.textContent+' · Restore '+by('week-first').value+'–'+by('week-by').value)
    const back=part(row,'button','↑ See week','under')
    back.onclick=by('week-return').onclick
    undo.onclick=()=>changeWindow(d,undo,null)
  }
  function totals(rows){
    const {first,deadline}=rows[0]
    const varied=rows.some(r=>r.first!==first||r.deadline!==deadline)
    const checked=rows.reduce((n,r)=>n+r.deadline-r.first,0)
    const busy=rows.reduce((n,r)=>n+duration(r.busy,r.first,r.deadline),0)
    // Only complete daily plans reach here. Home starts at out, but the
    // trip starts at leave. Clip each interval to that day's accepted hours.
    const trips=by('week-trips')
    function interval(label,start,end){
      const total=rows.reduce((n,r)=>n+r[end]-r[start],0)
      if(!total)return 0
      const inside=rows.reduce((n,r)=>n+duration([[r[start],r[end]]],r.first,r.deadline),0)
      const row=part(trips.tBodies[0],'tr','')
      part(row,'th',label).scope='row'
      part(row,'td',elapsed(total))
      part(row,'td',elapsed(inside))
      return inside
    }
    const pickup=interval(rows.length+(rows.length===1?' pickup':' pickups'),'leave','back')
    const buffer=interval('Buffer','out','leave')
    trips.hidden=false
    const reserved=pickup+buffer
    by('week-reserved').hidden=!reserved
    if(buffer)by('week-reserved').textContent='Reserved'
    const work=rows.length*by('week-size').valueAsNumber
    const times=[work,reserved,busy,checked-busy-reserved-work]
    by('week-scope').textContent=(buffer?'Reserved = pickup + buffer. ':'')+'Open is unplanned work time.'
    by('week-scope').hidden=false
    by('week-totals').textContent=elapsed(checked)+' checked · '+(varied?'hours vary by day':span([first,deadline])+' × '+rows.length+(rows.length===1?' day':' days'))
    by('view-week').querySelectorAll('.week-legend span').forEach((el,i)=>{
      const value=document.createElement('strong')
      value.textContent=elapsed(times[i])
      el.append(value)
    })
  }
  function draw(){
    const chart=by('week-bars')
    const ranges=days.map(d=>d.preview).filter(d=>d?.busy)
    if(!ranges.length)return
    const lo=Math.floor(Math.min(...ranges.map(r=>Math.min(r.out,r.first)))/60)*60
    const hi=Math.ceil(Math.max(...ranges.map(r=>Math.max(r.back,r.deadline)))/60)*60
    const axis=document.createElement('div')
    axis.className='week-axis'
    for(const t of [lo,Math.floor((lo+hi)/2),hi]){
      const tick=document.createElement('span')
      tick.textContent=stamp(t)
      axis.append(tick)
    }
    const start=document.createElement('strong')
    start.textContent='Start'
    axis.append(start)
    chart.append(axis)
    for(const [index,d] of days.entries()){
      const line=document.createElement('button'),lbl=document.createElement('span')
      const item=d.preview
      line.className='week-line'
      lbl.textContent=d.caption.textContent.split(' ').slice(0,2).join(' ')
      const band=document.createElement('span'),note=document.createElement('span')
      band.className='week-band'
      function bar(from,to,type){
        const start=Math.max(lo,from),end=Math.min(hi,to)
        if(end<=start)return
        const el=document.createElement('i')
        el.className='week-'+type
        el.style.left=(start-lo)*100/(hi-lo)+'%'
        el.style.width=(end-start)*100/(hi-lo)+'%'
        band.append(el)
      }
      if(item?.busy){
        for(const [s,e] of item.busy)bar(s,e,'busy')
        bar(item.out,item.leave,'buffer')
        bar(item.leave,item.back,'school')
        band.style.setProperty('--first',(item.first-lo)*100/(hi-lo)+'%')
        band.style.setProperty('--deadline',(item.deadline-lo)*100/(hi-lo)+'%')
        if(item.work)bar(minutes(item.work.start),minutes(item.work.end),'job')
      }
      line.dataset.state=!item?'off':item.error?'conflict':'fits'
      note.textContent=!item?'Off':item.error?'Review':item.work.start
      line.title=item?.error||d.result.firstChild.textContent+(item?.reason?' · '+item.reason.detail:'')
      line.setAttribute('aria-label',d.caption.textContent+' · '+line.title+(item?.choices?' · Review options':' · Edit day'))
      line.onclick=()=>focusDay(d)
      if(releasing&&item?.work){
        line.setAttribute('aria-pressed',selection===d.date)
        line.setAttribute('aria-label',d.caption.textContent+' · '+line.title+' · Choose for review')
        line.onclick=()=>{
          if(!line.isConnected||!fresh())return
          selection=d.date
          update()
          chart.querySelectorAll('button')[index].focus({preventScroll:true})
        }
      }
      line.append(lbl,band,note)
      if(item?.moved||item?.error||d.change){
        const why=document.createElement('small')
        const offer=item.choices?.[0]
        why.textContent=d.change&&!item.error?'Hours '+span([item.first,item.deadline])+' · +'+d.change.cost+' min':
          item.error?(offer?'See options · from +'+offer.cost+' min':item.error.split('.')[0]):item.reason.short
        line.append(why)
      }
      chart.append(line)
    }
  }
  function offerForward(dates,now){
    if(example||!days[0].preview?.timeIssue)return
    const today=new Date(now)
    const todayBlocked=days.some(d=>d.date===localDate(today)&&d.preview?.timeIssue)
    const start=new Date(today.getFullYear(),today.getMonth(),today.getDate()+Number(todayBlocked),12)
    let next
    try{next=weekdays(localDate(start))[0]}catch{return}
    if(next<=dates[0])return
    const label=new Date(next+'T12:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})
    // Never roll an imported or customised day onto a different date.
    const fixed=calendars.some(c=>c.ranges)||days.some(d=>d.change||d.meetings.value||d.pickup.value!=='15:30'||!d.use.checked)
    const skipped=days.filter(d=>d.date<next&&d.use.checked)
    if(fixed&&!days.some(d=>d.use.checked&&d.date>=next)){
      part(forward,'small','Choose new dates above the calendar imports. Check your commitments before replanning.')
      return
    }
    const reason=days[0].preview.error
    part(forward,'small',fixed?'Keep the other dates and commitments in place.':
      (days[0].preview.choices?'Prefer another day?':reason)+' Plan five weekdays from '+label+'.')
    const button=part(forward,'button',fixed?'Skip '+(skipped.length===1?skipped[0].caption.textContent:skipped.length+' elapsed dates'):'Start '+label,'gold')
    button.onclick=()=>{
      if(!button.isConnected||!fresh())return
      if(fixed)for(const d of skipped)d.use.checked=false
      else by('week-start').value=next
      selection=''
      update()
      by('week-return').click()
    }
  }
  const changes=installChanges({by,part,days,file,focusDay,fresh,practice:!!practice})
  function update(){
    clearTimeout(timer)
    const now=Date.now(),today=new Date(now)
    until=example?Infinity:+new Date(today.getFullYear(),today.getMonth(),today.getDate()+1)
    const zoneChanged=zone!==timeZone()
    if(zoneChanged){
      zone=timeZone()
      selection=''
      clearChanges()
    }
    forward.replaceChildren()
    by('week-copy').disabled=true
    if(releasing)releaseInfo()
    rendered=inputs()
    renderedDate=by('week-start').value
    // Keep real clock checks in the practice kit, while marking every export as fictional.
    const fictional=example||!!practice
    const comparison={date:renderedDate,zone,example,releasing,ready:false,now}
    reuse.sync()
    intake.sync(releasing)
    by('week-review').hidden=true
    by('week-example-files').hidden=!fictional
    const protect=reserves()
    by('view-week').classList.toggle('work-only',!protect)
    by('week-walk').disabled=by('week-buffer').disabled=!protect
    by('buffer-label').hidden=by('buffer-help').hidden=!protect
    const extra=by('week-buffer')
    const buffer=protect&&(extra.value||extra.validity.badInput)?extra.valueAsNumber:0
    if(!releasing)by('week-title').textContent='Plan my week'
    by('week-overlap').textContent=''
    by('week-totals').textContent=''
    by('week-trips').hidden=true
    by('week-trips').tBodies[0].replaceChildren()
    by('week-reserved').hidden=false
    by('week-reserved').textContent='Pickup'
    by('week-scope').hidden=true
    for(const el of by('view-week').querySelectorAll('.week-legend strong'))el.remove()
    by('week-downloads').replaceChildren()
    by('week-kind').textContent=(fictional?'Fictional example':'Your week')+' · Local time'
    by('week-intro').textContent=releasing?'Choose one Work slot.':reused?'Routine applied · Import current calendars.':'Select a day to edit.'
    by('week-copied').textContent=''
    file('week-home',null)
    file('week-work',null)
    file('release-brief',null)
    by('week-bars').replaceChildren()
    by('work-brief').textContent=''
    by('week-share').hidden=true
    by('release-pick').hidden=true
    for(const c of calendars)c.checkDate(zoneChanged)
    const rows=[]
    let blocked=0
    for(const d of days){
      d.preview=null
      d.result.textContent=''
      d.result.dataset.error=false
      d.caption.textContent='Day'
      d.pickup.disabled=!protect||!d.use.checked
      d.meetings.disabled=!d.use.checked
    }
    try{
      const dates=weekdays(by('week-start').value)
      const labelDate=date=>new Date(date+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
      if(!releasing)by('week-title').textContent=labelDate(dates[0])+' – '+labelDate(dates[4])+' '+dates[4].slice(0,4)
      const paused=calendars.filter(c=>c.paused)
      const imports=calendars.filter(c=>c.ranges)
      if(imports.length)by('week-intro').textContent=imports.map(c=>c.name).join(' + ')+' · Imported locally'
      const imported=dates.map((_,i)=>union(imports.flatMap(c=>c.ranges[i])))
      if(imports.length){
        const overlap=imports.reduce((n,c)=>n+c.ranges.reduce((m,b)=>m+duration(b),0),0)-
          imported.reduce((n,b)=>n+duration(b),0)
        by('week-overlap').textContent=zone+(imports.length===2?' · '+(overlap?elapsed(overlap)+' on both across five dates, counted once.':'No overlap between calendars.'):' · Times only.')
      }
      for(const [i,d] of days.entries()){
        const date=dates[i]
        const label=new Date(date+'T12:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})
        d.caption.textContent=label
        d.date=date
        d.meetings.setAttribute('aria-label','Meetings on '+label)
        d.pickup.setAttribute('aria-label','Pickup on '+label)
        if(paused.length){d.result.textContent='Waiting for calendar review';continue}
        if(!d.use.checked){d.result.textContent='Skipped';continue}
        let candidate,options
        try{
          options={walk:by('week-walk').valueAsNumber,earliest:by('week-first').value,
            length:by('week-size').valueAsNumber,deadline:by('week-by').value,pickup:d.pickup.value,meetings:d.meetings.value,
            imported:imported[i],protect}
          if(d.change&&d.change.key!==JSON.stringify([date,buffer,options]))d.change=null
          if(d.change){
            options.earliest=d.change.earliest
            options.deadline=d.change.deadline
          }
          candidate=weeklyFit(options,buffer,example?null:date,now)
          expireAt(date,candidate)
        }catch(e){candidate={error:e.message}}
        d.preview=candidate
        d.result.dataset.error=!!candidate.error
        if(candidate.error){
          blocked++
          problem(d,candidate,options,imports,i)
        }else{
          candidate.reason=explanation(candidate)
          rows.push({...candidate,date})
          const {work,home,leave,reason}=candidate
          d.result.textContent='Work '+work.start+'–'+work.end+(home?'  ·  Home '+home.start+'–'+home.end:'')
          const detail=document.createElement('small')
          detail.textContent=(buffer?'Leave at '+stamp(leave)+' after '+buffer+' min buffer. ':'')+reason.detail
          d.result.append(detail)
          if(d.change)accepted(d)
        }
        if(imported[i].length){
          const detail=document.createElement('details'),summary=document.createElement('summary')
          summary.textContent='Imported busy times · '+elapsed(duration(imported[i]))
          detail.append(summary)
          for(const c of imports){
            const times=c.ranges[i]
            if(!times.length)continue
            const line=document.createElement('small')
            line.textContent=c.name+' · '+times.map(span).join(', ')
            detail.append(line)
          }
          d.result.append(detail)
        }
      }
      if(paused.length){
        output.textContent='Export paused. Check or clear '+paused.map(c=>c.name).join(' and ')+'.'
        return
      }
      comparison.ready=true
      const selected=days.filter(d=>d.use.checked)
      if(blocked&&selected.every(d=>!d.preview.busy&&d.preview.error===selected[0].preview.error)){
        output.textContent=selected[0].preview.error
        return
      }
      draw()
      offerForward(dates,now)
      const firstIssue=selected.find(d=>d.preview.choices)
      if(firstIssue){
        const jump=by('week-review')
        jump.hidden=false
        jump.textContent='Review '+firstIssue.caption.textContent+' · '+(firstIssue.preview.choices.length?'See options':'Check conflict')+' ↓'
        jump.onclick=()=>focusDay(firstIssue)
      }
      if(releasing){
        const row=rows.find(r=>r.date===selection)
        const options=rows.length+(rows.length===1?' day fits':' days fit')
        if(!row){
          selection=''
          by('release-pick').hidden=!rows.length
          output.textContent=rows.length?options+' · Choose one start time above.':'No available days. Check the dates, commitments and hours.'
          return
        }
        rows.splice(0,rows.length,row)
        by('release-pick').hidden=true
        const brief=(fictional?'Fictional example · not a real schedule\n\n':'')+handover(current().counts,row.date,row.work)
        output.textContent='Selected '+row.date+' · '+row.work.start+'–'+row.work.end+' · '+options
        by('work-brief').textContent=brief
        const a=document.createElement('a')
        a.href=file('release-brief',brief+'\n','text/markdown;charset=utf-8')
        a.download=(fictional?'Example-':'')+'Claw-World-review-'+row.date+'.md'
        a.className='action-file'
        a.textContent='Save checklist ↓'
        by('week-downloads').append(a)
      }else{
        if(blocked&&guided){
          const pending=selected.filter(d=>d.preview.error)
          output.textContent=rows.length+' ready · Review '+pending.map(d=>d.caption.textContent).join(' and ')+'.'
          return
        }
        if(blocked){output.textContent='Review '+blocked+(blocked===1?' day':' days')+'. Resolve or untick before exporting.';return}
        if(!rows.length){output.textContent='Choose at least one day.';return}
        totals(rows)
        const n=rows.filter(r=>r.moved).length
        output.textContent=rows.length+(rows.length===1?' day fits':' days fit')+' · '+n+' moved earlier.'
        by('work-brief').textContent=(fictional?'Fictional example · not a real schedule\n':'')+workBrief(rows,by('week-by').value)
      }
      for(const side of releasing?['work']:['home','work']){
        const a=document.createElement('a')
        a.href=file('week-'+side,calendarSet(rows,side,fictional),'text/calendar;charset=utf-8')
        a.download=(fictional?'Example-':'')+'Claw-World-'+side+'-'+rows[0].date+'.ics'
        a.className='action-file'
        a.textContent='Save '+(side==='work'?'Work':'Home')+' .ics ↓'
        if(!releasing)a.dataset.weekSide=side
        by('week-downloads').append(a)
      }
      for(const link of by('week-downloads').children){
        link.onclick=link.onauxclick=link.oncontextmenu=e=>{
          if(!link.isConnected||!fresh())return e.preventDefault()
          if(link.dataset.weekSide&&e.type==='click'&&e.button===0&&!e.defaultPrevented&&
              !e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey)
            changes.remember(link.dataset.weekSide,{...comparison,now:Date.now()})
        }
      }
      by('week-copy').disabled=false
      by('week-share').hidden=false
    }catch(e){output.textContent=e.message}
    finally{
      changes.show(comparison)
      until=Math.min(until,changes.expiry(now))
      armTimer()
    }
  }
  fields.oninput=e=>{
    if(e.target.type==='file'||reuse.box.contains(e.target))return
    delete e.target.dataset.sample
    selection=''
    const edited=days.find(d=>[d.pickup,d.meetings,d.use].includes(e.target))
    if(edited)edited.change=null
    else clearChanges()
    if(by('week-start').value!==renderedDate)leaveExample()
    update()
  }
  function reset(sample) {
    changes.forget()
    reuse.close()
    reused=guided=false
    const cleared=calendars.filter(c=>c.ranges||c.paused)
    for(const c of calendars)c.reset()
    by('week-buffer').value=0
    selection=''
    routineSize='30'
    example=sample
    const now=new Date()
    by('week-start').value=sample?'2026-12-21':localDate(now)
    by('week-walk').value=20
    by('week-by').value='15:00'
    by('week-first').value='09:00'
    by('week-size').value=30
    for(const [i,d] of days.entries()){
      d.use.checked=!sample||i!==4
      d.meetings.value=sample&&i===2?'13:30-13:50, 14:50-15:00':''
      for(const el of [d.use,d.meetings,d.pickup]){
        if(sample)el.dataset.sample='yes'
        else delete el.dataset.sample
      }
      d.pickup.value=sample&&!(i%2)?'14:30':'15:30'
    }
    update()
    if(cleared.length)by('week-overlap').textContent=cleared.map(c=>c.name).join(' and ')+' cleared.'
  }
  by('week-reset').onclick=()=>{
    reset(false)
    const next=forward.querySelector('button')
    if(next){
      next.focus({preventScroll:true})
      forward.scrollIntoView({block:'center'})
    }
  }
  by('week-example').onclick=()=>reset(true)
  reset(!personal&&!startToday)
  mode(!!personal)
}
