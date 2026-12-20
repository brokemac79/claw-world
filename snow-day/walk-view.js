import {trip,landmarks} from './walk.mjs'
import {minutes} from './week.mjs'
import {stamp} from './plan.mjs'

const get=id=>document.getElementById(id)
const span=t=>t.start+'–'+t.end
const order=t=>t.error?'No fit':t.after?'After pickup':'Before pickup'
const button=(name,action)=>{
  const b=document.createElement('button')
  b.type='button'
  b.textContent=name
  b.onclick=action
  return b
}

export function compareWalks(input,original,replan){
  const dialog=get('walk-test')
  const range=get('trip-time')
  const use=get('apply-trip')
  const now=Date.now()
  const points=landmarks(input,now)
  const edge=points.find(t=>t.after)
  const label=get('trip-summary')
  label.textContent='Pickup at '+input.pickup+' · '+input.length+' min of work by '+input.deadline
  const limits=get('trip-limits')
  const busy=input.imported.slice()
  if(input.meetings)for(const part of input.meetings.split(','))busy.push(part.split('-').map(minutes))
  // The two bars share a time scale. Meetings are clipped to that interval.
  // The complete times appear in text too, including in reduced motion.
  function draw(t){
    const slots=[original.home,original.work,t.home,t.work].filter(Boolean)
    const start=Math.min(...slots.map(s=>minutes(s.start)))
    const end=Math.max(minutes(input.deadline),...slots.map(s=>minutes(s.end)))
    get('trip-from').textContent=stamp(start)
    get('trip-until').textContent=stamp(end)
    function row(id,plan){
      const track=get(id)
      track.replaceChildren()
      function bar(a,b,key){
        a=Math.max(a,start)
        b=Math.min(b,end)
        if(a>=b)return
        const unit=100/(end-start)
        const segment=document.createElement('i')
        segment.className=key
        segment.style.left=(a-start)*unit+'%'
        segment.style.width=(b-a)*unit+'%'
        track.append(segment)
      }
      for(const [a,b] of busy)bar(a,b,'busy')
      for(const key of ['home','work']){
        const item=plan[key]
        if(item)bar(minutes(item.start),minutes(item.end),key)
      }
    }
    row('trip-base',original)
    row('trip-alt',t)
  }
  function select(value){
    range.value=value
    const t=trip(input,value)
    range.setAttribute('aria-valuetext',value+' min each way')
    get('trip-minutes').textContent=value+' min'
    for(const b of limits.children)b.setAttribute('aria-pressed',b.value===String(value))
    draw(t)
    get('trip-result').textContent=t.error?'No fit':span(t.work)+' · '+order(t)
    get('trip-note').textContent=t.error || 'Out '+span(t.home)+'. '+
      (t.home.end===t.work.start || t.work.end===t.home.start ? 'Back to back, with no buffer.' :
       t.after ? 'The review fits after you return.' : 'The review fits before you leave.')
    get('trip-result').classList.toggle('blocked',!!t.error)
    use.disabled=!!t.error||value===input.walk
    use.textContent=t.error?'Choose a walk that fits':value===input.walk?'Current walk':'Replan with '+value+' min'
  }
  const option=(value,name)=>{
    const b=button(value+' min',()=>select(value))
    const hint=document.createElement('small')
    hint.textContent=name
    b.append(hint)
    b.value=String(value)
    return b
  }
  limits.replaceChildren(...points.map(t=>option(t.walk,order(t))))
  get('trip-original').textContent='Current · '+input.walk+' min · Work '+span(original.work)
  get('trip-caption').textContent=edge?
    'The review fits after pickup with a walk of at most '+edge.walk+' min each way.':
    'Try another walk. The meeting times stay fixed.'
  range.oninput=()=>select(range.valueAsNumber)
  get('trip-exit').onclick=()=>dialog.close()
  use.onclick=()=>{
    const value=range.valueAsNumber
    if(trip(input,value).error||value===input.walk)return select(value)
    dialog.close()
    replan(value)
  }
  dialog.onclose=()=>{
    range.oninput=use.onclick=dialog.onclose=null
    limits.replaceChildren()
    for(const id of ['trip-base','trip-alt','trip-note','trip-result','trip-original','trip-summary','trip-caption'])get(id).replaceChildren()
  }
  select(input.walk)
  dialog.showModal()
  dialog.scrollTop=0
}
