// This script is bundled into the private loopback page. Keep the token in
// memory, remove it from history and never put it in a request URL.
const token=location.hash.slice(1)
history.replaceState(null,'','/')
let proposal
const links=[]
function clear(){
  proposal=undefined
  for(const url of links)URL.revokeObjectURL(url)
  links.length=0
}
addEventListener('pagehide',clear)
async function call(message,onPhase){
  const error=new Error('Reopen the original private link on this computer. If it expired, ask OpenClaw to start again.')
  try{
    if(!/^[a-f0-9]{64}$/.test(token))throw error
    const res=await fetch('/today',{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',
      headers:{'Content-Type':'application/json','X-Day-Key':token},body:JSON.stringify(message)})
    if(!res.ok)throw error
    const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
    let line=''
    for(;;){
      const {value,done}=await reader.read()
      if(done)throw error
      const pieces=(line+value).split('\n')
      line=pieces.pop()
      for(const s of pieces){
        const row=JSON.parse(s)
        if(row.result)return row.result
        if(row.phase)onPhase?.(row.phase)
      }
    }
  }catch{throw error}
}
function importBusy(file,date){
  return new Promise((resolve,reject)=>{
    const src=URL.createObjectURL(new Blob([DAY_WORKER],{type:'text/javascript'}))
    let worker,timer
    function finish(result){
      worker?.terminate()
      clearTimeout(timer)
      URL.revokeObjectURL(src)
      if(result?.days?.[0]?.date===date)resolve(result.days[0].blocks)
      else reject(new Error(result?.error||'Cannot read this file locally. Enter the busy times by hand.'))
    }
    try{
      worker=new Worker(src)
      worker.onmessage=e=>finish(e.data)
      worker.onerror=e=>{e.preventDefault();finish()}
      timer=setTimeout(finish,10000)
      worker.postMessage({file,dates:[date],zone:Intl.DateTimeFormat().resolvedOptions().timeZone})
    }catch{finish()}
  })
}
window.dayDesk=Object.freeze({
  open:()=>call({op:'open'}),
  importBusy,
  async plan(input,onPhase){
    clear()
    const {id,...result}=await call({op:'plan',input},onPhase)
    if(result.status==='review')proposal=id
    return result
  },
  async decide(approve,onPhase){
    if(!proposal||typeof approve!=='boolean')throw Error('Review a new plan first.')
    const id=proposal
    clear()
    const result=await call({op:'decide',approve,id},onPhase)
    if(result.status==='approved')result.files=result.files.map(({label,download,body})=>{
      const type=download.endsWith('.ics')?'text/calendar':download.endsWith('.json')?'application/json':'text/markdown'
      const href=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}))
      links.push(href)
      return {label,download,href}
    })
    return result
  }
})
