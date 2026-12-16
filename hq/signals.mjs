import {readFile,statfs} from 'node:fs/promises'
export async function hardware(){
 const s=await statfs('/')
 const temp=await readFile('/sys/class/thermal/thermal_zone0/temp','utf8').then(x=>Math.round(Number(x)/1000)).catch(()=>null)
 const watts=await readFile('/sys/class/hwmon/hwmon0/power1_input','utf8').then(x=>Math.round(Number(x)/1e6)).catch(()=>null)
 return {disk:Math.round((1-s.bfree/s.blocks)*100),free:Math.floor(s.bavail*s.bsize/2**30),temp,watts}
}
const sources={hardware:[hardware,30]}
const cache=new Map()
export function signals(){
 const now=Date.now(),out={}
 for(const [key,[probe,seconds]] of Object.entries(sources)){
  if(!cache.has(key))cache.set(key,{at:0,next:0})
  const slot=cache.get(key)
  if(now>=slot.next&&!slot.busy){
   slot.busy=true
   probe().then(value=>{slot.value=value;slot.at=Date.now()}).catch(()=>{slot.value=null})
     .finally(()=>{slot.busy=false;slot.next=Date.now()+seconds*1000})
  }
  if(slot.value!=null&&now-slot.at<(seconds+30)*1000){out[key]=slot.value;out[key+'At']=slot.at}
 }
 return out
}
