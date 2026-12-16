// Narrow reads only. No message, summary, session key, auth or account details.
const day=86400000
const finite=v=>Number.isFinite(v)&&v>=0?v:null
export function cost(source){
 if(!Array.isArray(source.daily))throw Error('No usage')
 const daily=source.daily.filter(d=>/^\d{4}-\d\d-\d\d$/.test(d.date)).map(d=>({
  date:d.date,tokens:finite(d.totalTokens),usd:finite(d.totalCost),missing:finite(d.missingCostEntries),input:finite(d.input),output:finite(d.output),cache:finite(d.cacheRead)
 }))
 return {daily,at:finite(source.updatedAt),status:['fresh','refreshing','stale'].includes(source.cacheStatus?.status)?source.cacheStatus.status:'unknown'}
}
export function quota(data){
 if(!Array.isArray(data.providers))throw Error()
 return {at:finite(data.updatedAt),windows:data.providers.flatMap(p=>(p.windows||[]).filter(w=>finite(w.usedPercent)!=null).map(w=>({
  provider:String(p.provider).replace(/[^a-z0-9_-]/gi,'').slice(0,30),label:String(w.label).slice(0,32),used:w.usedPercent,reset:finite(w.resetAt)
 })))}
}
export async function ledger(cli,normalise,now=Date.now()){
 const since=Math.floor(now/day)*day-13*day,seen=new Map()
 let offset=0,complete=false,head=null
 for(let i=0;i<8;i++){
  const r=await cli('cron','runs','--all','--limit','200','--offset',String(offset),'--sort','desc')
  if(!Array.isArray(r.entries))throw Error()
  if(i===0)head=r.total
  for(const item of r.entries){
   const v=normalise(item)
   if(Number.isFinite(v.end)&&v.end>=since&&v.end<=now)seen.set(v.id,v)
  }
  if(r.hasMore===false||r.entries.at(-1)?.ts<since){
   complete=head===r.total;break
  }
  if(!(r.nextOffset>offset))break
  offset=r.nextOffset
 }
 return {at:now,complete,runs:[...seen.values()].sort((a,b)=>b.end-a.end)}
}
export function reader(cli,normalise){
 const cache=new Map()
 const sources={
  history:[120,()=>ledger(cli,normalise)],
  usage:[300,async()=>cost(await cli('gateway','usage-cost','--days','7','--all-agents'))],
  quota:[300,async()=>quota(await cli('gateway','call','usage.status'))]
 }
 return function report(key){
  const [age,get]=sources[key]
  let slot=cache.get(key)
  if(!slot||Date.now()>slot.next){
   slot={next:Infinity}
   slot.promise=get().then(data=>{slot.next=Date.now()+age*1000;return data},()=>{slot.next=Date.now()+30000;return null})
   cache.set(key,slot)
  }
  return slot.promise
 }
}

import {mkdir,readFile,writeFile,rename} from 'node:fs/promises'
import {homedir} from 'node:os'
import {join} from 'node:path'
export function aggregate(runs,at,previous={},complete=true){
 const today=Math.floor(at/day)*day
 const first=Math.min(at,...runs.map(r=>r.end))
 const data=[]
 for(let t=today-34*day;t<=today;t+=day){
  const old=previous.days?.find(d=>d.t===t)
  const rows=runs.filter(r=>r.end>=t&&r.end<t+day)
  const ok=rows.filter(r=>r.result==='ok')
  const measured=ok.filter(r=>Number.isFinite(r.duration)&&r.duration>=0)
  let entry={t,n:rows.length,count:ok.length,ms:measured.reduce((s,r)=>s+r.duration,0),measured:measured.length,receipts:ok.filter(r=>r.delivery==='delivered').length,partial:!complete||t<first}
  if(old&&(old.n>entry.n||old.n===entry.n&&!old.partial))entry=old
  if(entry.n||t>=first)data.push(entry)
 }
 return {at,days:data}
}
export function archive(report){
 const dir=process.env.HQ_ARCHIVE_DIR||join(homedir(),'.local','state','claw-hq')
 const path=join(dir,'daily-v1.json')
 let running=null
 async function update(){
  const h=await report('history')
  if(!h)return null
  try{
   await mkdir(dir,{recursive:true,mode:0o700})
   const old=await readFile(path,'utf8').then(JSON.parse).catch(()=>({}))
   const fresh=aggregate(h.runs,h.at,old,h.complete)
   if(old.at!==fresh.at){
    await writeFile(path+'.'+process.pid,JSON.stringify(fresh),{mode:0o600})
    await rename(path+'.'+process.pid,path)
   }
   return {...h,days:fresh.days,saved:true}
  }catch{return {...h,days:aggregate(h.runs,h.at,{},h.complete).days,saved:false}}
 }
 return ()=>running??(running=update().finally(()=>{running=null}))
}
