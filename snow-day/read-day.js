export function importBusy(file,date){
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
