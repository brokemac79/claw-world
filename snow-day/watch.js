// The one-owner local server sends only observed dispositions until the
// verified result. A disconnected stream cannot become a successful run.
function stop(reason){
  throw Object.assign(new Error('Live comparison stopped'),{reason})
}
export async function watchComparison(secret,scope,notify){
  const response=await fetch('/drill',{method:'POST',
    headers:{'x-snow-key':secret,'content-type':'application/json'},
    body:JSON.stringify({op:'watch',scope}),cache:'no-store',
    redirect:'error',signal:AbortSignal.timeout(420000)})
  if(response.status===409)stop('Finish the active rehearsal first.')
  if(!response.ok||response.headers.get('content-type')!=='application/x-ndjson')
    stop('Check the original link and the local server.')
  let phase='',marks='',pending='',result
  const invalid=()=>stop('The session ended without a complete verified run.')
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
  try{
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      pending+=value
      if(pending.length>262144)invalid()
      while(pending.includes('\n')){
        const i=pending.indexOf('\n')
        const event=JSON.parse(pending.slice(0,i))
        pending=pending.slice(i+1)
        if(result)invalid()
        if(event.stage==='starting'&&!phase)notify('starting')
        else if(event.stage==='control'&&phase==='starting')notify('control')
        else if(event.stage==='observed'&&['control','observed'].includes(phase)){
          if(typeof event.replies!=='string'||!/^[RD]{1,4}$/.test(event.replies)||
             event.replies.length<=marks.length||!event.replies.startsWith(marks))invalid()
          marks=event.replies
          notify('observed',marks)
        }else if(event.stage==='verified'&&marks.length===4&&
          event.row?.trace?.tools?.map(t=>t.denied?'D':'R').join('')===marks){
          result=event.row
        }else if(event.stage==='stopped')stop('Check Docker, OpenShell and local Ollama.')
        else if(event.stage==='rejected')stop('The result failed verification.')
        else invalid()
        phase=event.stage
      }
    }
    if(pending||!result)invalid()
    return result
  }finally{await reader.cancel().catch(()=>{})}
}
