import {readRoutine,onDates} from './routine.mjs'
import {stamp} from './plan.mjs'
import {weekStyle} from './week-style.mjs'

// Only suggest a pairing when BOTH names have opposing, unambiguous labels.
// No inference from event content, file size, pick order or busy times.
export function workIndex(names){
  const roles=names.map(name=>{
    const words=name.toLowerCase().split(/[^a-z0-9]+/)
    return Number(words.includes('work'))-Number(words.includes('home'))
  })
  return roles[0]*roles[1]===-1?roles.indexOf(1):-1
}

export function nextMonday(today){
  const d=new Date(today+'T12:00Z')
  d.setUTCDate(d.getUTCDate()+7-(d.getUTCDay()+6)%7)
  return d.toISOString().slice(0,10)
}

export function weekPreview(pattern,dates,pair,fit,now){
  return onDates(pattern,dates).map((pickup,i)=>{
    if(pickup===null)return 'Off'
    const result=fit({walk:pattern.walk,pickup:stamp(pickup),length:pattern.length,
      earliest:stamp(pattern.earliest),deadline:stamp(pattern.deadline),meetings:'',
      imported:pair.flatMap(calendar=>calendar[i])},pattern.buffer,dates[i],now)
    if(result.timeIssue&&!result.choices?.length)return 'Check date'
    return result.error?(result.choices?.length?'Choose hours':'Check conflict'):'Fits'
  })
}

// Staging never touches the editor. Discard all file labels, worker handles
// and comparison tokens when the preview ends, even on mode or tab changes.
export function installSet({by,part,weekdays,weeklyFit,today,zone,read,apply,unchanged,practice}){
  const view=by('view-week')
  part(document.head,'style',weekStyle)
  const box=document.createElement('section')
  box.id='week-set'
  box.innerHTML=`<button id="week-open-set">Open saved week <small>Choose a routine + two calendars</small></button>
    <input type="file" multiple hidden accept=".json,.ics,.ifb" id="week-set-files">
    <div id="week-set-message" role="status"></div>`
  view.querySelector('.plan-type').after(box)
  const sheet=part(view,'section','','week-set-sheet')
  sheet.hidden=true
  sheet.innerHTML=`<div class="week-set-top"><span></span>
      <button class="under" id="week-set-cancel">Cancel</button></div>
    <div class="week-set-dates"><label>From <input id="week-set-date" type="date" max="2099-12-31" autocomplete="off"></label>
      <span id="week-set-zone"></span><button id="week-set-refresh" hidden>Check dates</button></div>
    <div id="week-set-status" role="status"></div><div id="week-set-days"></div>
    <p>Files stay in this preview for date changes. No uploads or storage. Only your routine and busy times carry into the plan.</p>
    <div id="week-set-list"></div><div id="week-set-pair"></div>
    <p id="week-set-warning">Replaces this plan, including typed meetings, calendars and one-day changes. Your files stay unchanged.</p>
    <button id="week-set-apply" class="gold" aria-describedby="week-set-warning" hidden>Replace week</button>`
  const get=id=>by('week-set-'+id)
  const start=get('date'),picker=get('files'),open=by('week-open-set'),confirm=get('apply')
  const list=get('list'),pair=get('pair'),status=get('status'),message=get('message'),strip=get('days')
  const refresh=get('refresh')
  let draft=null,selected=-1,opener=open
  // In the standalone exercise the first choice is a fictional week.
  // Keep the blank editor out of the way until a preview is approved.
  const welcome=practice&&by('practice-welcome')
  const layout=view.querySelector('.week-layout')
  if(welcome){
    by('practice-play').append(box)
    layout.hidden=by('week-header').hidden=true
  }
  const active=()=>!view.hidden&&!box.hidden&&by('casebook').matches('main, dialog[open]')
  function dates(){
    start.min=today()
    if(start.value<start.min)return null
    try{return weekdays(start.value)}catch{return null}
  }
  function clear(){
    for(const item of draft?.items||[])item.cancel?.()
    draft=null
    if(welcome&&layout.hidden)welcome.hidden=false
    selected=-1
    sheet.hidden=confirm.hidden=refresh.hidden=true
    start.value=get('zone').textContent=''
    view.classList.remove('checking-set')
    picker.value=message.textContent=status.textContent=''
    for(const node of [list,pair,strip])node.replaceChildren()
  }
  function cancel(){
    clear()
    opener.focus()
  }
  function show(){
    if(!draft)return
    strip.replaceChildren()
    confirm.hidden=true
    get('warning').hidden=true
    refresh.hidden=start.value===draft.date
    if(!refresh.hidden){
      refresh.disabled=!dates()
      status.textContent=refresh.disabled?'Choose today or later, with five weekdays before 2100.':'Check both files again for the new dates.'
      return
    }
    const [pattern,...cal]=draft.items
    if(draft.items.some(i=>i.pending)){status.textContent='Checking locally…';return}
    if(draft.items.some(i=>!i.value)){status.textContent='Replace the marked file. Your week hasn’t changed.';return}
    if(cal[0].check===cal[1].check){
      status.textContent='Duplicate export. Replace one calendar with a different file.'
      return
    }
    const results=weekPreview(pattern.value,draft.dates,cal.map(c=>c.value),weeklyFit,Date.now())
    const need=[]
    const pickups=onDates(pattern.value,draft.dates)
    for(const [i,date] of draft.dates.entries()){
      const day=new Date(date+'T12:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})
      const tile=part(strip,'div','')
      part(tile,'b',day)
      part(tile,'span',pickups[i]===null?'—':stamp(pickups[i])+' pickup')
      part(tile,'strong',results[i])
      if(results[i]==='Off')tile.dataset.off='true'
      else if(results[i]!=='Fits'){
        need.push(day)
        tile.dataset.review='true'
      }
    }
    if(results.includes('Check date')){
      status.textContent='A time has passed or the clock changes. Please change the start date.'
      return
    }
    status.textContent=need.length?'Review '+need.join(' · '):'All selected days fit.'
    if(selected<0){status.textContent+=' Choose which calendar is Work.';return}
    confirm.textContent=need.length?'Replace week & review '+need.length+(need.length===1?' day':' days'):'Replace week & see calendars'
    get('warning').hidden=confirm.hidden=false
  }
  function roles(){
    pair.replaceChildren()
    const cal=draft.items.slice(1)
    selected=workIndex(cal.map(c=>c.name))
    const label=part(pair,'label','Work calendar')
    const select=part(label,'select','')
    select.add(new Option('Choose Work…',''))
    cal.forEach((c,i)=>select.add(new Option((i+1)+' · '+c.name,String(i))))
    select.selectedIndex=selected+1
    const home=part(pair,'span','')
    function identify(){
      selected=select.selectedIndex-1
      home.textContent=selected<0?'The other file will be Home.':'Home · '+(2-selected)+' · '+cal[1-selected].name
    }
    identify()
    select.onchange=()=>{identify();show()}
  }
  function replace(i,file){
    const item={name:file.name,pending:true,file}
    draft.items[i]?.cancel?.()
    draft.items[i]=item
    const row=list.children[i]
    const caption=row.querySelector('b'),detail=row.querySelector('small')
    caption.textContent=(i?'Calendar '+i:'Routine')+' · '+file.name
    detail.textContent='Checking…'
    row.dataset.bad='false'
    function finish(value,note,check){
      if(draft?.items[i]!==item)return
      item.pending=false
      item.cancel=null
      item.value=value
      item.check=check
      row.dataset.bad=String(!value)
      detail.textContent=note
      show()
    }
    if(!(i?/\.(ics|ifb)$/i:/\.json$/i).test(file.name)){
      finish(null,i?'Choose a calendar (.ics or .ifb).':'Choose a saved routine (.json).')
      return
    }
    const blob=file.slice()
    if(!i)readRoutine(blob).then(r=>finish(r,stamp(r.earliest)+'–'+stamp(r.deadline)+' · '+r.length+
      ' min check · '+r.walk+' min walk · '+r.buffer+' min buffer'),()=>finish(null,'Choose a valid saved routine (.json).'))
    else item.cancel=read(blob,draft.dates,draft.zone,({ranges,error,check})=>{
      if(!ranges||!check)return finish(null,error||'Cannot verify calendar. Use separate imports.')
      const n=ranges.flat().length
      finish(ranges,n?n+' busy block'+(n===1?'':'s'):'No busy times on these dates. Check the export.',check)
    })
  }
  function begin(files){
    clear()
    start.value=nextMonday(today())
    const days=dates()
    if(!days){message.textContent='Choose dates manually before 2100.';return}
    draft={items:[],dates:days,zone:zone(),date:start.value}
    get('zone').textContent=draft.zone
    view.classList.add('checking-set')
    if(welcome)welcome.hidden=true
    sheet.hidden=false
    for(const [i,file] of files.entries()){
      const row=part(list,'div','')
      const text=part(row,'div','')
      part(text,'b','')
      part(text,'small','')
      const input=part(row,'input','')
      input.hidden=true
      input.type='file'
      input.accept=i?'.ics,.ifb':'.json'
      const button=part(row,'button','Replace','under')
      button.setAttribute('aria-label','Replace '+(i?'calendar '+i:'routine'))
      button.onclick=()=>input.click()
      input.onchange=()=>{
        const next=input.files[0]
        input.value=''
        if(!next||!row.isConnected||!draft)return
        replace(i,next)
        if(i)roles()
        show()
      }
      replace(i,file)
    }
    roles()
    show()
    // This shared panel sits under a dialog heading, under a page heading,
    // or on its own during the first practice choice.
    const top=sheet.querySelector('.week-set-top')
    const level=by('casebook').matches('main')?(welcome&&layout.hidden?'h1':'h2'):'h3'
    const title=document.createElement(level)
    title.tabIndex=-1
    title.textContent='Check your week'
    top.firstElementChild.replaceWith(title)
    title.focus({preventScroll:true})
    const scroll=by('casebook').querySelector('.book-scroll')||document.scrollingElement
    scroll.scrollTop=0
  }
  if(practice){
    const tryWeek=part(box,'button','Try next week','gold')
    tryWeek.id='week-practice'
    open.querySelector('small').textContent='Use three practice files'
    tryWeek.onclick=()=>{
      if(!active()||draft)return
      opener=tryWeek
      try{begin(practice())}catch{
        clear()
        message.textContent='Could not build a practice week. Check the local date.'
      }
    }
    box.prepend(tryWeek)
  }
  open.onclick=()=>{
    if(!active()||draft)return
    opener=open
    picker.click()
  }
  picker.onchange=()=>{
    const files=[...picker.files]
    picker.value=''
    if(!active()||!files.length||draft)return
    const patterns=files.filter(f=>/\.json$/i.test(f.name))
    const calendars=files.filter(f=>/\.(ics|ifb)$/i.test(f.name))
    if(files.length!==3||patterns.length>1||calendars.length>2||patterns.length+calendars.length<2){
      message.textContent='Select one routine (.json) and two calendars (.ics or .ifb) together.'
      return
    }
    // Keep the two good files when one has the wrong extension. Do not read it.
    const routine=patterns[0]||files.find(f=>!calendars.includes(f))
    begin([routine,...files.filter(f=>f!==routine)])
  }
  start.oninput=show
  refresh.onclick=()=>{
    const days=dates()
    if(!active()||!draft||!days||refresh.hidden)return
    draft.date=start.value
    draft.dates=days
    for(const i of [1,2])replace(i,draft.items[i].file)
    show()
    start.focus()
  }
  get('cancel').onclick=cancel
  confirm.onclick=()=>{
    const current=draft
    if(!current||!active()||confirm.hidden)return
    if(!dates()||current.date!==start.value||current.zone!==zone()||!unchanged()||draft!==current){
      cancel()
      message.textContent='Dates, zone or plan changed. Choose the files again.'
      return
    }
    // A suggested start may have passed while this sheet was open.
    const previous=strip.textContent
    show()
    if(confirm.hidden||strip.textContent!==previous){
      status.textContent='Times changed. '+status.textContent
      status.scrollIntoView({block:'center'})
      return
    }
    const [routine,...cal]=current.items
    const ranges=[cal[selected].value,cal[1-selected].value]
    clear()
    if(welcome&&layout.hidden){
      welcome.hidden=true
      view.querySelector('.plan-type').after(box)
      layout.hidden=by('week-header').hidden=false
    }
    apply(routine.value,current.date,ranges)
  }
  // Browsers can make the dialog's native cancel event non-cancellable
  // after repeated Escapes. Close just this sheet on the key itself.
  by('casebook').addEventListener('keydown',event=>{
    if(draft&&event.key==='Escape'&&!event.defaultPrevented){
      event.preventDefault()
      cancel()
    }
  })
  by('casebook').addEventListener('cancel',event=>{
    if(draft){event.preventDefault();cancel()}
  })
  by('casebook').addEventListener('close',clear)
  new MutationObserver(()=>{
    if(!active())clear()
  }).observe(view,{attributes:true,attributeFilter:['hidden']})
  return {sync(single){
    box.hidden=single
    if(draft){
      clear()
      message.textContent='Week changed. Choose the files again.'
    }
  }}
}
