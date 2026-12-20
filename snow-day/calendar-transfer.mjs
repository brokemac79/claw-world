// A Blob cloned into a worker can become unreadable in WebKit on file URLs.
// Check the size before allocating, then transfer the buffer without copying it.
// Only the worker decodes and parses calendar contents.
export const maxBytes=2*1024*1024

export async function sendCalendar(worker,file,request,active,finish){
  try{
    if(file.size>maxBytes){
      finish({error:'Choose a smaller calendar, up to 2 MB.'})
      return
    }
    const bytes=await file.arrayBuffer()
    if(!active())return
    if(!(bytes instanceof ArrayBuffer)||bytes.byteLength!==file.size||bytes.byteLength>maxBytes)
      throw Error()
    worker.postMessage({...request,bytes},[bytes])
  }catch{
    if(active())finish({error:'Cannot read this file locally. Choose it again or enter the busy times by hand.'})
  }
}
