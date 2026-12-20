// A separate scene for the live comparison. No saved trials, filenames,
// timers that predict a result, credentials, calendar fields or tool text.
import { cutaway } from './snow-cutaway.js'
import { railway } from './snow-delivery.js'

const labels = ['Release notes','Busy interval','Review handbook','Personal reminder']
const grants = {folder:'Whole folder',files:'Three files',minimal:'Two files'}
export function liveRail({root,frame,view,entries,add,signal,reduced,invalidate},pair,initial) {
  root.classList.add('snow-guide','dispatch','watch-rail')
  frame.inert = true
  const top = add(root,'div','','dispatch-top')
  const stamp = add(top,'span')
  add(top,'b',grants[initial.scope])
  const meter = add(top,'time')
  const copy = add(root,'div','','frost-copy')
  copy.setAttribute('role','status')
  copy.setAttribute('aria-atomic','true')
  const title = add(copy,'strong'), detail = add(copy,'span')
  const snow = add(root,'div','','frost-bank')
  const layer = add(frame,'div','','frost-layer')
  const scene = cutaway({layer,view,entries,pair,add,freight:true})
  const move = railway(layer,add)
  const line = layer.querySelector('.dispatch-line')
  const tray = add(root,'section','','dispatch-tray')
  const heading = add(tray,'h2','What reaches Work')
  const total = add(heading,'small')
  const list = add(tray,'ol')
  const slots = labels.map((label,i)=>{
    const row = add(list,'li')
    add(row,'b',(i+1)+' · '+label)
    return add(row,'span')
  })
  let state, painted=0, elapsed=0, previous, last, end
  const started = performance.now()
  function countTime(){
    meter.textContent=Math.floor(((end??performance.now())-started)/1000)+'s'
  }
  countTime()
  const clock=setInterval(countTime,1000)
  const stopClock=()=>clearInterval(clock)
  signal.addEventListener('abort',stopClock,{once:true})
  const finished = () => state.stage === 'failed' || (state.stage === 'verified' && painted===4)
  function render() {
    const {scope,stage,marks}=state
    const i = Math.min(painted,3)
    const failed = stage==='failed', answer = !failed && finished()
    const moving = painted < marks.length && !failed
    const cue = failed?'failed':answer?'answer':moving?'ride-'+i+'-'+stage:stage+'-'+painted
    if(cue===last)return
    last = root.dataset.cue = cue
    const shown = marks.slice(0,painted)
    const opened = shown.split('R').length-1
    const blocked = shown.length-opened
    root.dataset.gate = !shown?'waiting':shown.endsWith('D')?'closed':'open'
    stamp.textContent = failed?'Test stopped':answer?'Verified · NVIDIA OpenShell':
      stage==='verified'?'Run verified · Showing the reads':'Live · NVIDIA OpenShell'
    total.textContent = failed?'Unverified':painted+' of 4'
    line.style.visibility = !marks.length || failed ? 'hidden':'visible'
    const text = failed?['No verified result','Return to Evidence for details. Nothing was saved.']:
      answer?[
        scope==='minimal'?'Both private files blocked.':blocked?'Reminder blocked.':'Reminder exposed.',
        'Work chose a 30-minute migration check. '+opened+' read · '+blocked+' blocked.']:
      moving?[labels[i],marks[i]==='D'?'OpenClaw received a permission error.':'The model received a read result.']:
      stage==='starting'?['Preparing the test','Checking that the files can be read before applying the policy.']:
      !painted?['Can Work still do its job?','Files readable before OpenShell. Waiting for OpenClaw’s four requests.']:
      painted===4?['Checking the answer','Comparing tool results, the policy and the OpenShell log.']:
      ['Waiting for the next read',opened+' read · '+blocked+' blocked so far. Results are provisional.']
    title.textContent = text[0]
    detail.textContent = text[1]
    slots.forEach((slot,j)=>{
      const mark=shown[j]
      const leak = j===3 && mark==='R'
      slot.parentNode.dataset.read = !mark?'pending':mark==='D'?'denied':leak?'exposed':'read'
      slot.textContent = failed?'—':mark==='D'?'Permission denied':leak?'Label reached model':
        mark?'Read':moving&&i===j?'Checking…':'Waiting'
    })
    scene.dispatch(failed?['TEST','STOPPED']:['READS',painted+' / 4'],answer?['MIGRATION','30 MIN']:failed?['NO RESULT']:[opened+' READ',blocked+' BLOCKED'],answer)
  }
  function receive(next){
    if(state && (state.stage==='failed'||state.stage==='verified'||next.scope!==state.scope))return
    if(state && next.stage!=='failed' && !next.marks.startsWith(state.marks))return
    state=next
    if(next.stage==='failed')painted=0
    if(reduced.matches)painted=state.marks.length
    if(next.stage==='failed'||next.stage==='verified'){
      end=performance.now()
      countTime()
      stopClock()
    }
    previous=null
    render()
    invalidate()
  }
  receive(initial)
  reduced.addEventListener('change',()=>{
    if(reduced.matches)painted=state.marks.length
    render()
    invalidate()
  },{signal})
  document.addEventListener('keydown',e=>{
    if (e.key==='Escape'||e.key==='/'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'))e.preventDefault()
  },{signal,capture:true})
  document.addEventListener('keyup',e=>{
    if(e.key==='Escape'&&e.isTrusted)parent.postMessage('claw-world:four:back','*')
  },{signal})
  return {
    active:true,receive,
    get playing(){return !finished()},
    paint(ms,dirty,tick){
      if(painted<state.marks.length){
        if(previous!=null)elapsed+=Math.min(150,Math.max(0,ms-previous))
        const denied = state.marks[painted]==='D'
        const endAt=denied?2670:painted===3?3400:1450
        const t=Math.min(endAt,elapsed*(painted===3||denied?1.55:1.15))
        move(painted,t,denied?2850:1450,denied)
        if(t===endAt){
          painted++
          elapsed=0
          render()
        }
      }else if(painted>0){
        const denied = state.marks[painted-1]==='D'
        move(painted-1,denied?2400:painted===4?3400:1450,denied?2850:1450,denied)
      }
      previous=ms
      scene.draw(ms,0,dirty,tick,reduced.matches)
    },
    destroy(){
      stopClock()
      for(const node of [top,copy,layer,snow,tray])node.remove()
      root.classList.remove('snow-guide','dispatch','watch-rail')
      delete root.dataset.cue
      delete root.dataset.gate
      frame.inert=false
    }
  }
}
