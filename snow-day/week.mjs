import {calendar,slot,stamp} from './plan.mjs'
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
export function calendarSet(rows,side) {
  if(!rows.length||!['home','work'].includes(side))throw Error('Choose days and check the plan.')
  const events=rows.map(r=>calendar(r.date.replaceAll('-',''),r[side],side))
  return events[0].split('BEGIN:VEVENT')[0]+events.map(s=>'BEGIN:VEVENT'+s.split('BEGIN:VEVENT')[1].split('END:VCALENDAR')[0]).join('')+'END:VCALENDAR\r\n'
}
export function workBrief(rows,deadline) {
  minutes(deadline)
  if(!rows.length)throw Error('No days selected.')
  return ['Proposed release checks · local time · due by '+deadline,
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

// A weekly reservation starts before departure; it doesn't lengthen either
// walk. Pass the extra interval to the shared solver like any other block.
function weeklyFit(options,buffer){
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
  const clash=buffer&&busy.find(block=>intersects(block,out,leave))
  if(clash){
    return {busy,out,leave,back:item.back,first:item.first,deadline:item.deadline,error:'Breathing room overlaps '+span(clash)+'. Check the meeting or reduce the buffer.',earlier:null}
  }
  if(item.home)item.home=slot(out,item.back)
  return {...item,busy,out,leave}
}

// All gaps after the chosen check must be shorter than the requested length.
// Measure the actual gaps, not the sum of scattered free minutes.
function explanation({work,deadline,busy,out,leave,back,moved}){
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

export function installWeek(file,workerSource,recordings,personal,save) {
  const by=id=>document.getElementById(id)
  const fields=by('week-fields')
  const output=by('week-out')
  const days=[]
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
  let example=true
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
    if(!releasing)routineSize=by('week-size').value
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
  // Each reader owns one short-lived worker. Replacing one calendar never
  // cancels the other or falls back to its own previous successful reading.
  function calendarInput(prefix,name){
    const get=part=>by(prefix+'-'+part)
    const input=get('ics'),load=get('load'),remove=get('remove'),feedback=get('feedback')
    input.accept='.ics,.ifb,text/calendar'
    load.title='Calendar events or a published free/busy file with full day coverage'
    let active=null,ranges=null,start='',paused=false
    function reset(){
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
    function checkDate(){
      if(start&&start!==by('week-start').value){
        reset()
        pause('Dates changed. Choose '+name+' again or clear it.')
      }
    }
    function read(blob){
      const replacing=!!ranges||!!active
      reset()
      example=false
      for(const d of days){
        if(d.meetings.dataset.sample){d.meetings.value='';delete d.meetings.dataset.sample}
        if(d.use.dataset.sample){d.use.checked=true;delete d.use.dataset.sample}
      }
      start=by('week-start').value
      let dates
      try{dates=weekdays(start)}
      catch{pause('Choose a valid date and import again.');update();return}

      let url,worker,timer
      const request=active={cancel(){
        clearTimeout(timer)
        worker?.terminate()
        if(url)URL.revokeObjectURL(url)
      }}
      pause('Reading '+name+' locally…')
      update()
      function finish(data){
        if(request!==active)return
        request.cancel()
        active=null
        if(data?.error||!validDays(data?.days,dates)){
          pause((replacing?'Previous times removed. ':'')+(data?.error||'Incomplete calendar. Try again or clear it.'))
        }else{
          ranges=data.days.map(d=>d.blocks)
          paused=false
          const count=ranges.reduce((n,blocks)=>n+blocks.length,0)
          feedback.textContent=(replacing?'Replaced · ':'')+(count?count+' busy block'+(count===1?'':'s'):'No busy blocks on these dates')
        }
        update()
      }
      try{
        url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
        worker=new Worker(url)
        timer=setTimeout(()=>finish({error:'Reading timed out. Try a shorter export.'}),8000)
        worker.onerror=e=>{e.preventDefault();finish({error:'Cannot read locally. Try again or clear it.'})}
        worker.onmessageerror=()=>finish(null)
        worker.onmessage=e=>finish(e.data)
        worker.postMessage({file:blob,dates,zone})
      }catch{finish({error:'Cannot start the local reader. Try another browser.'})}
    }
    load.onclick=()=>input.click()
    input.onchange=()=>{
      const blob=input.files[0]
      input.value=''
      if(blob)read(blob.slice())
    }
    remove.onclick=()=>{
      reset()
      feedback.textContent=name+' cleared.'
      update()
      load.focus()
    }
    reset()
    return {name,reset,checkDate,get paused(){return paused},get ranges(){return ranges}}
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
    if(!message||by('week-share').hidden)return
    try{
      await navigator.clipboard.writeText(message)
      if(node.textContent===message)by('week-copied').textContent='Copied'
    }catch{
      if(node.textContent!==message)return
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
  function totals(rows){
    const first=rows[0].first,deadline=rows[0].deadline
    const checked=(deadline-first)*rows.length
    const busy=rows.reduce((n,r)=>n+duration(r.busy,first,deadline),0)
    const pickup=rows.reduce((n,r)=>n+duration([[r.out,r.back]],first,deadline),0)
    const work=rows.length*by('week-size').valueAsNumber
    const times=[work,pickup,busy,checked-busy-pickup-work]
    by('week-scope').hidden=false
    by('week-totals').textContent=elapsed(checked)+' checked · '+span([first,deadline])+' × '+rows.length+(rows.length===1?' day':' days')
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
      line.title=d.result.firstChild.textContent+(item?.reason?' · '+item.reason.detail:'')
      line.setAttribute('aria-label',d.caption.textContent+' · '+line.title+' · Edit day')
      line.onclick=()=>{const el=d.use.checked?(d.pickup.disabled?d.meetings:d.pickup):d.use;el.focus({preventScroll:true});el.scrollIntoView({block:'center'})}
      if(releasing&&item?.work){
        line.setAttribute('aria-pressed',selection===d.date)
        line.setAttribute('aria-label',d.caption.textContent+' · '+line.title+' · Choose for review')
        line.onclick=()=>{
          selection=d.date
          update()
          chart.querySelectorAll('button')[index].focus({preventScroll:true})
        }
      }
      line.append(lbl,band,note)
      if(item?.moved||item?.error){
        const why=document.createElement('small')
        why.textContent=item.error?(item.error.split('.')[0]):item.reason.short
        line.append(why)
      }
      chart.append(line)
    }
  }
  function update(){
    if(releasing)releaseInfo()
    const protect=reserves()
    by('view-week').classList.toggle('work-only',!protect)
    by('week-walk').disabled=by('week-buffer').disabled=!protect
    by('buffer-label').hidden=by('buffer-help').hidden=!protect
    const extra=by('week-buffer')
    const buffer=protect&&(extra.value||extra.validity.badInput)?extra.valueAsNumber:0
    if(!releasing)by('week-title').textContent='Plan my week'
    by('week-overlap').textContent=''
    by('week-totals').textContent=''
    by('week-scope').hidden=true
    for(const el of by('view-week').querySelectorAll('.week-legend strong'))el.remove()
    by('week-downloads').replaceChildren()
    by('week-kind').textContent=(example?'Example':'Your week')+' · Local time'
    by('week-intro').textContent=releasing?'Choose one Work slot.':'Select a day to edit.'
    by('week-copied').textContent=''
    file('week-home',null)
    file('week-work',null)
    file('release-brief',null)
    by('week-bars').replaceChildren()
    by('work-brief').textContent=''
    by('week-share').hidden=true
    by('release-pick').hidden=true
    for(const c of calendars)c.checkDate()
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
        let candidate
        try{
          candidate=weeklyFit({walk:by('week-walk').valueAsNumber,earliest:by('week-first').value,
            length:by('week-size').valueAsNumber,deadline:by('week-by').value,pickup:d.pickup.value,meetings:d.meetings.value,
            imported:imported[i],protect},buffer)
        }catch(e){candidate={error:e.message}}
        d.preview=candidate
        d.result.dataset.error=!!candidate.error
        if(candidate.error){
          blocked++
          d.result.textContent=candidate.error
          if(Number.isInteger(candidate.earlier)){
            const earlier=document.createElement('button')
            earlier.textContent='Set earliest start to '+stamp(candidate.earlier)
            earlier.className='under'
            earlier.onclick=()=>{
              example=false
              selection=''
              by('week-first').value=stamp(candidate.earlier)
              update()
              const target=protect?d.pickup:d.meetings
              target.focus()
            }
            d.result.append(earlier)
          }
        }else{
          candidate.reason=explanation(candidate)
          rows.push({...candidate,date})
          const {work,home,leave,reason}=candidate
          d.result.textContent='Work '+work.start+'–'+work.end+(home?'  ·  Home '+home.start+'–'+home.end:'')
          const detail=document.createElement('small')
          detail.textContent=(buffer?'Leave at '+stamp(leave)+' after '+buffer+' min buffer. ':'')+reason.detail
          d.result.append(detail)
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
      const selected=days.filter(d=>d.use.checked)
      if(blocked&&selected.every(d=>!d.preview.busy&&d.preview.error===selected[0].preview.error)){
        output.textContent=selected[0].preview.error
        return
      }
      draw()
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
        const brief=handover(current().counts,row.date,row.work)
        output.textContent='Selected '+row.date+' · '+row.work.start+'–'+row.work.end+' · '+options
        by('work-brief').textContent=brief
        const a=document.createElement('a')
        a.href=file('release-brief',brief+'\n','text/markdown;charset=utf-8')
        a.download='Claw-World-review-'+row.date+'.md'
        a.className='action-file'
        a.textContent='Save checklist ↓'
        by('week-downloads').append(a)
      }else{
        if(blocked){output.textContent='Review '+blocked+(blocked===1?' day':' days')+'. Resolve or untick before exporting.';return}
        if(!rows.length){output.textContent='Choose at least one day.';return}
        totals(rows)
        const n=rows.filter(r=>r.moved).length
        output.textContent=rows.length+(rows.length===1?' day fits':' days fit')+' · '+n+' moved earlier.'
        by('work-brief').textContent=workBrief(rows,by('week-by').value)
      }
      for(const side of releasing?['work']:['home','work']){
        const a=document.createElement('a')
        a.href=file('week-'+side,calendarSet(rows,side),'text/calendar;charset=utf-8')
        a.download='Claw-World-'+side+'-'+rows[0].date+'.ics'
        a.className='action-file'
        a.textContent='Save '+(side==='work'?'Work':'Home')+' .ics ↓'
        by('week-downloads').append(a)
      }
      by('week-share').hidden=false
    }catch(e){output.textContent=e.message}
  }
  fields.oninput=e=>{
    if(e.target.type==='file')return
    delete e.target.dataset.sample
    selection=''
    if(![source,by('release-protect')].includes(e.target))example=false
    update()
  }
  function reset(sample) {
    const cleared=calendars.filter(c=>c.ranges||c.paused)
    for(const c of calendars)c.reset()
    by('week-buffer').value=0
    selection=''
    routineSize='30'
    example=sample
    const now=new Date()
    by('week-start').value=sample?'2026-12-21':now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')
    by('week-walk').value=20
    by('week-by').value='15:00'
    by('week-first').value='09:00'
    by('week-size').value=30
    for(const [i,d] of days.entries()){
      d.use.checked=!sample||i!==4
      d.meetings.value=sample&&i===2?'13:30-13:50, 14:50-15:00':''
      for(const el of [d.use,d.meetings]){
        if(sample)el.dataset.sample='yes'
        else delete el.dataset.sample
      }
      d.pickup.value=sample&&!(i%2)?'14:30':'15:30'
    }
    update()
    if(cleared.length)by('week-overlap').textContent=cleared.map(c=>c.name).join(' and ')+' cleared.'
  }
  by('week-reset').onclick=()=>reset(false)
  by('week-example').onclick=()=>reset(true)
  reset(!personal)
  mode(!!personal)
}
