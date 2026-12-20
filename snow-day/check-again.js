import {calendarReader,overlapMinutes,minutes} from './week.mjs'
import {clockRisk} from './local-clock.mjs'

// The four-file check and a calendar overlap are independent results.
// Keep only the approved windows in memory, never the receipt or event text.
export function newTimeCheck(anchor,workerSource){
  const root=document.createElement('details')
  root.id='check-again'
  root.hidden=true
  anchor.before(root)
  const read=calendarReader(workerSource)
  let stop=()=>{}
  function clear(){
    stop()
    stop=()=>{}
    root.ontoggle=null
    root.open=false
    root.hidden=true
    root.replaceChildren()
  }
  function add(parent,tag,text='',name=''){
    const e=document.createElement(tag)
    if(name)e.className=name
    e.textContent=text
    parent.append(e)
    return e
  }
  function offer(date,home,work,sample){
    clear()
    root.hidden=false
    add(root,'summary','Does the plan still fit?')
    const wrap=add(root,'div','','again-body')
    const intro=add(wrap,'p')
    const actions=add(wrap,'div','','again-actions')
    const feedback=add(wrap,'div','','again-result')
    feedback.setAttribute('role','status')
    feedback.setAttribute('aria-atomic','true')
    const note=add(wrap,'p','','again-note')
    const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone
    function reset(line=''){
      feedback.replaceChildren()
      delete feedback.dataset.state
      if(line)add(feedback,'strong',line)
    }
    function show(blocks,n){
      const h=overlapMinutes(home,blocks),w=overlapMinutes(work,blocks)
      const hit=h+w>0
      reset(hit?'Check before importing':'No overlap shown')
      feedback.dataset.state=hit?'busy':'none'
      for(const [label,count] of [['Home',h],['Work',w]]){
        const row=add(feedback,'div','','again-row')
        add(row,'span',label)
        const text=add(row,'b',count?count+' min overlap':'No overlap')
        if(count)text.className='again-hit'
      }
      if(sample){
        note.textContent=hit?'The meeting now takes the first minute of the 30-minute review. The four approved files still match.':'The meeting ends exactly when the review starts. Try adding a minute.'
      }else{
        const passed=clockRisk(date,home,work)?' A planned start has already passed.':''
        const caution=hit?' An event you already imported can count. Check the entries before you move anything.':' A snapshot cannot prove you are free.'
        note.textContent=n+(n===1?' export checked.':' exports checked.')+passed+caution
        if(root.open&&root.contains(document.activeElement))note.scrollIntoView({block:'nearest'})
      }
    }
    if(sample){
      intro.textContent='Try a new meeting before the filmed 13:13 review. What happens if it runs over?'
      const choices=['Ends at 13:13','Ends at 13:14'].map((label,i)=>{
        const b=add(actions,'button',label)
        b.onclick=()=>{
          choices.forEach(c=>c.setAttribute('aria-pressed',String(c===b)))
          show([[minutes('13:00'),minutes(work.start)+i]],1)
          if(root.open)note.scrollIntoView({block:'nearest'})
        }
        return b
      })
      choices[0].click()
    }else{
      const local=zone()
      if(!local||clockRisk(date,home,work,-Infinity)){
        reset('Cannot compare these times in the current time zone.')
        return
      }
      intro.textContent='Choose one or two current .ics exports. Both slots use this computer’s time zone ('+local+'). Use the original zone. Files stay in this tab.'
      const input=add(actions,'input')
      input.type='file'
      input.accept='.ics'
      input.multiple=true
      input.hidden=true
      input.setAttribute('aria-label','Current calendar exports')
      let pending
      function forget(){
        const last=pending
        pending=null
        for(const cancel of last?.cancels??[])cancel()
        input.value=''
        reset()
        note.textContent=''
      }
      stop=forget
      const choose=add(actions,'button','Compare calendars')
      choose.onclick=()=>{forget();input.click()}
      input.oncancel=forget
      function unknown(){
        forget()
        reset('No comparison. Check the time zone and select one or two valid exports up to 2 MB each.')
      }
      input.onchange=()=>{
        const files=[...input.files]
        forget()
        if(zone()!==local||files.length<1||files.length>2||files.some(f=>f.size>2097152||!f.size))return unknown()
        reset('Reading busy times on this computer…')
        const job={cancels:[],results:[]}
        pending=job
        for(const file of files){
          const cancel=read(file,[date],local,({ranges,error})=>{
            if(pending!==job)return
            if(error||zone()!==local)return unknown()
            job.results.push(ranges[0])
            if(job.results.length===files.length){
              const blocks=job.results.flat()
              forget()
              show(blocks,files.length)
            }
          },false)
          if(pending!==job){cancel();break}
          job.cancels.push(cancel)
        }
      }
    }
    root.ontoggle=()=>{
      if(root.open)root.scrollIntoView({block:'nearest'})
      else if(!sample)stop()
    }
  }
  return {offer,clear}
}
