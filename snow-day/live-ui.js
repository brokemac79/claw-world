import {schedule} from './plan.mjs'
// Optional mode, served only by the one-owner loopback rehearsal.
export function installLive(key){
  const $=id=>document.getElementById(id)
  const title=document.querySelector('#snow .note')
  const old=Object.fromEntries(['investigate','decline','approve','restart','trigger'].map(id=>[id,$(id).onclick]))
  const walkButtons=[...document.querySelectorAll('[data-walk]')]
  let current=null, results=null, selected=20, waiting=false, busy=false
  const tag=document.querySelector('#snow header small')
  if(tag) tag.textContent='Local rehearsal'
  title.textContent='Local agents · Sample only'
  const overlay=document.createElement('dialog')
  overlay.id='winter-run'
  overlay.setAttribute('aria-labelledby','live-heading')
  overlay.innerHTML='<div class="tiny">OpenClaw · Local rehearsal</div><h2 id="live-heading" tabindex="-1"></h2><p id="live-details" role="status"></p><div id="live-choices" role="group" aria-label="Minutes each way"></div><ol id="live-journey"></ol><div id="live-buttons"></div>'
  document.body.append(overlay)
  overlay.oncancel=e=>{if(busy)e.preventDefault()}
  const button=(target,label,id,fn)=>{
    const b=document.createElement('button')
    b.type='button';b.id=id;b.textContent=label;b.onclick=fn
    $(target).append(b)
    return b
  }
  function panel(h,p){
    $('live-heading').textContent=h
    $('live-details').textContent=p
    for(const id of ['live-buttons','live-choices','live-journey']) $(id).replaceChildren()
    if(!overlay.open) overlay.showModal()
    $('live-heading').focus()
  }
  function reset(){
    current=null
    results=null
    waiting=false
    busy=false
    overlay.close()
    old.restart()
    $('walk-label').textContent='Walk each way (min)'
    for(const b of walkButtons)b.disabled=false
    $('again').textContent='Another rehearsal'
    $('revise').textContent='Try again'
    $('restart').disabled=false
  }
  async function api(fields) {
    const resp=await fetch('/drill',{method:'POST',headers:{'x-snow-key':key,'content-type':'application/json'},
      body:JSON.stringify(fields),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)})
    if(!resp.ok)throw Error('Request unavailable')
    return resp.json()
  }
  function fail(){
    busy=false
    panel('Rehearsal stopped','No verified result is available here. Check the local terminal. An expired session requires a fresh link. No calendar was connected.')
    button('live-buttons','Return to the city','live-back',reset)
  }
  const phases={
    home:'Home reads the school and route notes',handoff:'The two times cross to Work',
    work:'Work checks the build against its handbook',rejected:'Verifier stopped a proposal. Checking again',
    review:'Both proposals checked',checking:'Checking your decision',
    'publish-home':'Home writer makes the pickup file','publish-work':'Work writer makes the release file',
    approved:'Both files verified',declined:'Writers stayed closed',held:'Conflicting information blocked',clarify:'Home asked for clarification'
  }
  async function follow(){
    for(;;){
      const data=await api({op:'status',id:current})
      if(data.done){
        if(!data.receipt) return fail()
        results=data.receipt
        busy=waiting=false
        $('restart').disabled=false
        if(results.outcome==='approved'){
          overlay.close()
          old.approve()
          $('dateline').textContent='Local run · files verified'
          $('narrative').textContent='Back by '+results.handoff.end+'. Both files were verified. No calendar was changed.'
          $('again').textContent='Another rehearsal'
          return
        }
        if(results.outcome==='declined'){
          overlay.close()
          old.decline()
          $('revise').textContent='Run again'
          return
        }
        panel('We need a human.',results.outcome==='clarify'?'Home asked for clarification. The office sent two different pickup times. No information passed to Work.':'The verifier rejected a guessed pickup time. No information passed to Work.')
        const proof=document.createElement('pre')
        proof.textContent=JSON.stringify(results.rooms[0].agent.answer)
        $('live-journey').append(proof)
        button('live-buttons','Back to the city','live-back',reset)
        return
      }
      if(data.preview){
        const p=schedule(selected)
        const evt=data.preview.events
        if(evt.home.start!==p.busy.start||evt.home.end!==p.busy.end||evt.work.start!==p.after.start||evt.work.end!==p.after.end) throw Error('Unexpected times')
        waiting=data.preview.id
        busy=false
        overlay.close()
        old.investigate()
        walkButtons.find(b=>+b.dataset.walk===selected).click()
        for(const b of walkButtons)b.disabled=true
        $('restart').disabled=true
        $('walk-label').textContent='Walk each way · fixed'
        $('reason').textContent='Both agents finished. Review within five minutes or the writers stay closed.'
        return
      }
      $('live-journey').replaceChildren(...data.steps.map(step=>{
        const l=document.createElement('li')
        l.textContent=step.sec+'s · '+(phases[step.phase]||'Preparing the lab')
        return l
      }))
      $('live-details').textContent=(phases[data.phase]||'Preparing OpenShell')+'. Please keep this tab open.'
      await new Promise(resolve=>setTimeout(resolve,700))
    }
  }
  async function start(conflict){
    if(busy)return
    busy=true
    panel('Two rooms. Separate keys.','Starting the local model. A cold run may take several minutes.')
    try{
      const {id}=await api({op:'start',walk:selected,conflict})
      current=id
      await follow()
    }catch{fail()}
  }
  async function decide(op){
    if(busy||!waiting)return
    busy=true
    panel(op==='approve'?'Verifying both files…':'Closing both writers…','Only the two sample times in this plan were reviewed.')
    try {
      await api({op,id:current,plan:waiting})
      waiting=false
      await follow()
    }catch{fail()}
  }
  $('investigate').onclick=()=>{
    if(!/^[a-f0-9]{48}$/.test(key))return fail()
    panel('Choose the walk','Run two real OpenClaw turns with the local model. Only sample files enter these disposable sandboxes. Pick the minutes each way.')
    const select=n=>{
      selected=n
      for(const b of $('live-choices').children)b.setAttribute('aria-pressed',Number(b.value)===n)
    }
    for(const n of [10,20,30])button('live-choices',n+' min','choose-'+n,()=>select(n)).value=n
    select(selected)
    button('live-buttons','Run Snow Day','run-local',()=>start(false))
    button('live-buttons','Try two conflicting notices','run-conflict',()=>start(true))
    button('live-buttons','Cancel','live-cancel',()=>overlay.close())
  }
  $('approve').onclick=()=>decide('approve')
  $('decline').onclick=()=>decide('decline')
  $('revise').onclick=$('again').onclick=()=>{reset();old.trigger()}
  $('restart').onclick=reset
  return ()=>results
}
