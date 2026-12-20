import {stamp} from './plan.mjs'

const sides=['home','work']
const names={home:'Home',work:'Work'}
const range=slot=>slot?slot.start+'–'+slot.end:null

// Snapshot only the five planned dates. No input files, titles, free text,
// proposed fixes or references to the mutable editor. Busy blocks are the
// planner's already merged union (typed + both calendars).
export function snapshot(days){
  return days.map(({date,preview:r,pickup})=>({
    date,blocked:!!r?.error,
    busy:r?.busy?.map(([a,b])=>[a,b]),
    pickup:r&&/^\d\d:\d\d$/.test(pickup.value)?pickup.value:null,
    home:r?.error?null:range(r?.home),work:r?.error?null:range(r?.work),
  }))
}

// Subtract sorted disjoint half-open intervals. A shorter meeting frees
// only its missing tail, not the entire old block.
export function minus(left,right){
  const result=[]
  let j=0
  for(const [start,end] of left){
    let at=start
    while(j<right.length&&right[j][1]<=start)j++
    for(let i=j;i<right.length&&right[i][0]<end;i++){
      const [a,b]=right[i]
      if(a>at)result.push([at,a])
      at=Math.max(at,b)
    }
    if(at<end)result.push([at,end])
  }
  return result
}

function difference(before,after){
  if(before===after)return null
  if(!before)return 'Add '+after
  if(!after)return 'Remove '+before
  return before+' → '+after
}

// Each side keeps its own most recent request. An unsaved side is compared
// to the last preview, never treated as evidence of calendar contents.
export function compare(last,current,now){
  const previous=last[last.latest]
  if(!previous||current.length!==5||[previous,last.home,last.work].some(rows=>
    rows&&(rows.length!==current.length||rows.some((r,i)=>r.date!==current[i].date))))return null
  return current.map((day,i)=>{
    const prior=previous[i],home=(last.home||previous)[i]
    const row={date:day.date,blocked:day.blocked,off:!day.blocked&&!day.work,added:[],freed:[]}
    if(day.busy&&prior.busy){
      row.added=minus(day.busy,prior.busy)
      row.freed=minus(prior.busy,day.busy)
    }
    if(day.pickup&&home.pickup)row.pickup=difference(home.pickup,day.pickup)
    // An invalid or blocked selection is not a cancellation, even when
    // weeklyFit has a provisional interval for one side.
    if(day.blocked)return row
    for(const side of sides){
      const before=(last[side]||previous)[i][side],after=day[side]
      const change=difference(before,after)
      if(!change)continue
      const started=before&&Date.parse(day.date+'T'+before.slice(0,5)+':00')<=now
      row[side]={change,started:!!started,moved:!!(before&&after)}
    }
    return row
  })
}

// A text checklist cannot import, update or cancel anything. Project just
// one side's changed events: even an unaffected date stays out of the list.
export function checklist(rows,side,example){
  if(!sides.includes(side)||rows.some(r=>r.blocked))return ''
  const events=rows.filter(r=>r[side])
  if(!events.length)return ''
  return [(example?'FICTIONAL EXAMPLE · ':'')+names[side]+' · '+(side==='home'?'School pickup and return':'Final release check'),
    'Local times · Check against your calendar. A download is not an import.',
    'If already imported, edit only matching events. Add missing events once. Do not import the full file again.',
    ...events.map(r=>r.date+'  '+(r[side].started?'Already started — check manually':r[side].change)),
  ].join('\n')+'\n'
}

function periods(label,blocks){
  return label+' '+blocks.slice(0,2).map(([a,b])=>stamp(a)+'–'+stamp(b)).join(', ')+
    (blocks.length>2?' +'+(blocks.length-2)+' more':'')
}

export function installChanges({by,part,days,file,focusDay,fresh,practice=false}){
  const box=part(by('view-week'),'section','','week-changes')
  box.id='week-changes'
  by('week-share').after(box)
  const detail=part(box,'details','')
  const summary=part(detail,'summary','')
  const body=part(detail,'div','')
  const clear=part(box,'button','Clear comparison','under')
  const jump=part(by('week-fields'),'button','See changes since export ↑','under')
  jump.id='week-see-changes'
  jump.onclick=()=>{
    if(!fresh()||box.hidden)return
    detail.open=true
    summary.focus({preventScroll:true})
    box.scrollIntoView({block:'start'})
  }
  let last
  function hide(){
    for(const side of sides)file('week-diff-'+side,null)
    body.replaceChildren()
    summary.textContent=''
    box.hidden=jump.hidden=true
  }
  function forget(){
    last=null
    detail.open=false
    hide()
  }
  clear.onclick=()=>{
    forget()
    by('week-title').focus()
  }
  // Clearing an import also discards old combined busy ranges. Replacing
  // it can still compare the new union with the one used for the export.
  function forgetBusy(){
    if(!last)return
    for(const side of sides)for(const row of last[side]||[])delete row.busy
  }
  function show({date,zone,example,releasing,ready,now}){
    hide()
    if(!last)return
    if(date!==last.date||zone!==last.zone||example!==last.example)return forget()
    if(releasing)return
    box.hidden=jump.hidden=false
    if(!ready){
      summary.textContent='Comparison paused · Check inputs'
      return
    }
    const rows=compare(last,snapshot(days),example?-Infinity:now)
    if(!rows)return forget()
    const count=predicate=>rows.filter(predicate).length
    const blocked=count(r=>r.blocked)
    const moved=count(r=>r.work?.moved)
    const off=count(r=>r.off)
    const busy=count(r=>r.added.length||r.freed.length)
    const edits=sides.map(s=>count(r=>r[s]))
    const missing=sides.find(s=>!last[s])
    const fit=rows.length-blocked-off
    const headline=[fit+(fit===1?' day fits':' days fit')]
    if(blocked)headline.push(blocked+' to check')
    if(off)headline.push(off+' off')
    if(count(r=>r.pickup))headline.push('Pickup changed')
    if(moved)headline.push(moved+(moved===1?' review moved':' reviews moved'))
    if(busy)headline.push('Busy time changed on '+busy+(busy===1?' day':' days'))
    summary.textContent='Since export · '+headline.join(' · ')
    const hint=blocked?'Check conflicts before editing calendars.':
      !edits.some(Boolean)?'Event times unchanged':
      'Event changes · '+sides.map((s,i)=>names[s]+' '+edits[i]).join(' · ')
    part(summary,'small',hint+(missing?' · '+names[missing]+' preview only':''))
    part(body,'p','Last .ics requests in this tab, not proof of download or import. '+
      (missing?names[missing]+' not requested; preview only. ':'')+
      (last[last.latest].some(r=>r.busy)?'Busy time vs last '+names[last.latest]+' request.':'Previous busy times cleared.'))
    for(const [i,r] of rows.entries()){
      const day=days[i]
      const button=part(body,'button','','week-delta')
      button.dataset.state=r.blocked?'blocked':r.off?'off':'fits'
      button.onclick=()=>{if(button.isConnected&&fresh())focusDay(day)}
      part(button,'b',day.caption.textContent+' · '+(r.blocked?'Needs attention':r.off?'Off':'Fits'))
      const lines=[]
      if(r.blocked)lines.push(day.preview.error)
      if(r.pickup)lines.push('Pickup '+r.pickup)
      for(const side of sides)if(r[side]){
        const item=r[side]
        const title=side==='home'?'Home':'Work review'
        lines.push(title+(last[side]?'':' preview')+' · '+(item.started?'Already started; check manually':item.change))
      }
      if(!r.blocked&&!r.off&&!r.home&&!r.work)lines.push('Event times unchanged')
      if(r.added.length)lines.push(periods('Busy added',r.added))
      if(r.freed.length)lines.push(periods('Busy removed',r.freed))
      for(const line of lines)part(button,'span',line)
    }
    part(body,'p','Already imported? Edit or remove only matching events. Add missing events once. Never import a whole file twice. If not imported, use the latest full file once.')
    if(blocked)return
    for(const side of sides){
      if(!last[side])continue
      const text=checklist(rows,side,example||practice)
      if(!text)continue
      const link=part(body,'a',names[side]+' changes · .txt ↓','under')
      link.download=(example||practice?'Example-':'')+'Claw-World-'+side+'-changes.txt'
      link.href=file('week-diff-'+side,text,'text/plain;charset=utf-8')
      link.onclick=link.onauxclick=link.oncontextmenu=e=>{
        if(!link.isConnected||!fresh())e.preventDefault()
      }
    }
  }
  function remember(side,context){
    if(!last)last={date:context.date,zone:context.zone,example:context.example}
    // Only the most recent busy union is a comparison input.
    forgetBusy()
    last[side]=snapshot(days)
    last.latest=side
    show(context)
  }
  hide()
  function expiry(now){
    let until=Infinity
    if(last&&!last.example)for(const side of sides)for(const row of last[side]||[]){
      if(!row[side])continue
      const start=Date.parse(row.date+'T'+row[side].slice(0,5)+':00')
      if(start>now)until=Math.min(until,start)
    }
    return until
  }
  return {show,remember,forget,forgetBusy,expiry}
}
