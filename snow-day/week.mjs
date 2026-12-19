import {calendar,slot} from './plan.mjs'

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
export function fit({walk,pickup,earliest,deadline,length,meetings}){
  const collect=minutes(pickup),first=minutes(earliest)
  let end=minutes(deadline)
  if(!Number.isInteger(walk)||walk<1||walk>120||!Number.isInteger(length)||length<1||length>240)
    throw Error('Use 1–120 minutes each way and 1–240 minutes for work.')
  const out=collect-walk,back=collect+walk
  if(out<0||back>=1440||first>=end)throw Error('Check your hours and keep both walks on this day.')
  const blocks=existing(meetings)
  if(blocks.some(([s,e])=>s<back&&e>out))return {error:'Pickup overlaps a meeting.'}
  blocks.push([out,back])
  for(const [s,e] of blocks.sort((a,b)=>b[0]-a[0]))if(s<end&&e>end-length)end=s
  if(end-length<first)return {error:'No uninterrupted work slot.'}
  return {home:slot(out,back),work:slot(end-length,end),moved:end!==minutes(deadline)}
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

export function installWeek(file) {
  const by=id=>document.getElementById(id)
  const fields=by('week-fields')
  const output=by('week-out')
  const days=[]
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
  function update(){
    by('week-downloads').replaceChildren()
    by('work-brief').textContent=''
    by('week-share').hidden=true
    const rows=[]
    let blocked=0
    for(const d of days){d.result.textContent='';d.result.dataset.error=false;d.caption.textContent='Day'}
    try{
      const dates=weekdays(by('week-start').value)
      for(const [i,d] of days.entries()){
        const date=dates[i]
        const label=new Date(date+'T12:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})
        d.caption.textContent=label
        d.meetings.setAttribute('aria-label','Meetings on '+label)
        d.pickup.setAttribute('aria-label','Pickup on '+label)
        d.pickup.disabled=d.meetings.disabled=!d.use.checked
        if(!d.use.checked){d.result.textContent='Skipped';continue}
        let candidate
        try{
          candidate=fit({walk:by('week-walk').valueAsNumber,earliest:by('week-first').value,
            length:by('week-size').valueAsNumber,deadline:by('week-by').value,pickup:d.pickup.value,meetings:d.meetings.value})
        }catch(e){candidate={error:e.message}}
        d.result.dataset.error=!!candidate.error
        if(candidate.error){blocked++;d.result.textContent=candidate.error;continue}
        rows.push({...candidate,date})
        const {work,home}=candidate
        d.result.textContent='Work '+work.start+'–'+work.end+'  ·  Out '+home.start+'–'+home.end
      }
      if(blocked){output.textContent='Check '+blocked+(blocked===1?' day':' days')+' above. Resolve or untick before exporting.';return}
      if(!rows.length){output.textContent='Choose at least one day.';return}
      const n=rows.filter(r=>r.moved).length
      output.textContent=rows.length+(rows.length===1?' day fits':' days fit')+' · '+n+' moved earlier · '+(rows.length*by('week-size').valueAsNumber)+' minutes of work scheduled.'
      by('work-brief').textContent=workBrief(rows,by('week-by').value)
      for(const side of ['home','work']){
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
  fields.oninput=update
  function reset(sample) {
    const now=new Date()
    by('week-start').value=sample?'2026-12-21':now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0')
    by('week-walk').value=20
    by('week-by').value='15:00'
    by('week-first').value='09:00'
    by('week-size').value=30
    for(const [i,d] of days.entries()){
      d.use.checked=!sample||i!==4
      d.meetings.value=sample&&i===2?'13:30-13:50, 14:50-15:00':''
      d.pickup.value=sample&&!(i%2)?'14:30':'15:30'
    }
    update()
  }
  by('week-reset').onclick=()=>reset(false)
  by('week-example').onclick=()=>reset(true)
  reset(true)
}
