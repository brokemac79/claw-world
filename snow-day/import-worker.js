import {readBusy,BusyError,maxBytes} from './busy.mjs'

// Keep event data in this one-shot worker. Only the three-file preview
// also asks for a temporary equality check, discarded with the preview.
self.onmessage=async({data:{bytes,dates,zone,pair}})=>{
  try{
    if(!(bytes instanceof ArrayBuffer)||bytes.byteLength>maxBytes)throw new BusyError('Choose a smaller calendar, up to 2 MB.')
    const source=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
    const days=readBusy(source,dates,zone)
    if(!pair)return self.postMessage({days})
    if(!self.crypto?.subtle)return self.postMessage({error:'Cannot compare files here. Use separate imports.'})
    const check=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)).join('.')
    self.postMessage({days,check})
  }catch(e){
    self.postMessage({error:e instanceof BusyError?e.message:'Choose a UTF-8 calendar export or enter the busy times by hand.'})
  }
}
