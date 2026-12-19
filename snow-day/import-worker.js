import {readBusy,BusyError,maxBytes} from './busy.mjs'

// A one-shot worker holds the export. Only numbers, selected dates or one of
// the fixed error messages can return to the page. The owner can cancel it.
self.onmessage=async({data:{file,dates,zone}})=>{
  try{
    if(file.size>maxBytes)throw new BusyError('Choose a smaller calendar, up to 2 MB.')
    const source=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
    self.postMessage({days:readBusy(source,dates,zone)})
  }catch(e){
    self.postMessage({error:e instanceof BusyError?e.message:'Choose a UTF-8 calendar export or enter the busy times by hand.'})
  }
}
