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

export function installWeek(file,workerSource,recordings,personal,save) {
  const by=id=>document.getElementById(id)
  const fields=by('week-fields')
  const output=by('week-out')
  const days=[]
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
  const notice=by('week-feedback')
  let imported=null,hold='',active=null,example=true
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
    by('week-title').textContent=single?'Choose a review slot.':'One week. Two calendars.'
    by('week-intro').textContent=single?'Pick one available day. Your schedule stays in this tab.':'Keep pickup clear. Pick a day to edit it, or import your meetings. Only this tab sees your times.'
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
  function clearImport(){
    selection=''
    active?.cancel()
    active=null
    imported=null
    hold=''
    by('week-remove').hidden=true
    notice.textContent=''
    by('week-ics').value=''
  }
  function importCalendar(input){
    clearImport()
    if(!input){update();return}
    for(const d of days){
      if(d.meetings.dataset.sample){d.meetings.value='';delete d.meetings.dataset.sample}
      if(d.use.dataset.sample){d.use.checked=true;delete d.use.dataset.sample}
    }
    example=false
    by('week-remove').hidden=false
    let dates
    try{dates=weekdays(by('week-start').value)}
    catch{hold='Choose a date before importing.';update();return}
    hold='Reading busy times on this device…'
    update()
    const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
    let worker,timer
    const request=active={cancel(){
      clearTimeout(timer)
      worker?.terminate()
      URL.revokeObjectURL(url)
    }}
    function finish(data){
      if(request!==active)return
      request.cancel()
      active=null
      imported=data.days||null
      hold=data.error||''
      update()
    }
    try{
      worker=new Worker(url)
      timer=setTimeout(()=>finish({error:'The file took too long. Try a shorter calendar export.'}),8000)
      worker.onerror=e=>{e.preventDefault();finish({error:'Your browser could not open this file locally. Enter the times by hand.'})}
      worker.onmessage=e=>finish(e.data)
      worker.postMessage({file:input,dates,zone})
    }catch{finish({error:'The calendar reader could not start. Try a different browser.'})}
  }
  by('week-load').onclick=()=>by('week-ics').click()
  by('week-ics').onchange=e=>importCalendar(e.target.files[0])
  by('week-remove').onclick=()=>{clearImport();update()}
  by('week-return').onclick=()=>by('week-kind').scrollIntoView({block:'start'})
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
    div.innerHTML='<label class="wd-on"><input type="checkbox" checked><span></span></label><label>Pickup<input type="time" value="15:30"></label><label>Meetings<input type="text" maxlength="120" placeholder="None" spellcheck="false"></label><div class="fit"></div>'
    const [use,pickup,meetings]=div.querySelectorAll('input')
    const caption=div.querySelector('span'),result=div.querySelector('.fit')
    for(const el of [use,pickup,meetings])el.autocomplete='off'
    by('week-grid').append(div)
    days.push({use,pickup,meetings,caption,result})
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
      lbl.textContent=d.caption.textContent.split(' ')[0]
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
        bar(item.out,item.back,'school')
        if(item.work)bar(minutes(item.work.start),minutes(item.work.end),'job')
      }
      line.dataset.state=!item?'off':item.error?'conflict':'fits'
      note.textContent=!item?'Off':item.error?'Review':item.work.start
      line.setAttribute('aria-label',d.caption.textContent+' · '+d.result.textContent+' · Edit')
      line.title=d.result.textContent
      line.onclick=()=>{const el=d.use.checked?d.pickup:d.use;el.focus({preventScroll:true});el.scrollIntoView({block:'center'})}
      if(releasing&&item?.work){
        line.setAttribute('aria-pressed',selection===d.date)
        line.setAttribute('aria-label',d.caption.textContent+' · '+item.work.start+'–'+item.work.end+' · Choose for review')
        line.onclick=()=>{
          selection=d.date
          update()
          chart.querySelectorAll('button')[index].focus({preventScroll:true})
        }
      }
      line.append(lbl,band,note)
      chart.append(line)
    }
  }
  function update(){
    if(releasing)releaseInfo()
    const protect=reserves()
    by('view-week').classList.toggle('work-only',!protect)
    by('week-walk').disabled=!protect
    by('week-downloads').replaceChildren()
    by('week-kind').textContent=(example?'Example week':'Your week')+' · Local time'
    by('week-copied').textContent=''
    file('week-home',null)
    file('week-work',null)
    file('release-brief',null)
    by('week-bars').replaceChildren()
    by('work-brief').textContent=''
    by('week-share').hidden=true
    by('release-pick').hidden=!releasing
    notice.textContent=hold
    notice.dataset.problem=!!hold
    const rows=[]
    let blocked=0
    for(const d of days){d.preview=null;d.result.textContent='';d.result.dataset.error=false;d.caption.textContent='Day'}
    try{
      const dates=weekdays(by('week-start').value)
      if(hold){output.textContent='Export paused until the calendar is checked or cleared.';return}
      if(imported){
        if(imported.some((item,i)=>item.date!==dates[i])){
          notice.textContent='Dates changed. Choose the file again or clear the import.'
          notice.dataset.problem=true
          output.textContent='Check the new dates before exporting.'
          return
        }
        const count=imported.reduce((n,d)=>n+d.blocks.length,0)
        notice.textContent=(count?count+' busy block'+(count===1?'':'s')+' found.':'No busy blocks found on these dates.')+' '+zone+' · Times only.'
      }
      for(const [i,d] of days.entries()){
        const date=dates[i]
        const label=new Date(date+'T12:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})
        d.caption.textContent=label
        d.date=date
        d.meetings.setAttribute('aria-label','Meetings on '+label)
        d.pickup.setAttribute('aria-label','Pickup on '+label)
        d.pickup.disabled=!protect||!d.use.checked
        d.meetings.disabled=!d.use.checked
        if(!d.use.checked){d.result.textContent='Skipped';continue}
        let candidate
        try{
          candidate=fit({walk:by('week-walk').valueAsNumber,earliest:by('week-first').value,
            length:by('week-size').valueAsNumber,deadline:by('week-by').value,pickup:d.pickup.value,meetings:d.meetings.value,
            imported:imported?.[i].blocks,protect})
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
              d.pickup.focus()
            }
            d.result.append(earlier)
          }
          continue
        }
        rows.push({...candidate,date})
        const {work,home}=candidate
        d.result.textContent='Work '+work.start+'–'+work.end+(home?'  ·  Out '+home.start+'–'+home.end:'')
        if(imported?.[i].blocks.length){
          const detail=document.createElement('small')
          detail.textContent='Imported busy times · '+imported[i].blocks.map(([a,b])=>stamp(a)+'–'+stamp(b)).join(', ')
          d.result.append(detail)
        }
      }
      draw()
      if(releasing){
        const row=rows.find(r=>r.date===selection)
        const options=rows.length+(rows.length===1?' day fits':' days fit')
        if(!row){
          selection=''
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
        const n=rows.filter(r=>r.moved).length
        output.textContent=rows.length+(rows.length===1?' day fits':' days fit')+' · '+n+' moved earlier · '+(rows.length*by('week-size').valueAsNumber)+' minutes of work scheduled.'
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
    if(e.target===by('week-ics'))return
    delete e.target.dataset.sample
    selection=''
    if(![source,by('release-protect')].includes(e.target))example=false
    update()
  }
  function reset(sample) {
    clearImport()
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
  }
  by('week-reset').onclick=()=>reset(false)
  by('week-example').onclick=()=>reset(true)
  reset(!personal)
  mode(!!personal)
}
