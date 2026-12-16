export const day=86400000
export function watches(s,threshold,now){
 const notes=[]
 for(const job of s.jobs){
  const prior=s.runs.find(r=>r.job===job.id)
  if(job.active){
   const times=s.runs.filter(r=>r.job===job.id&&r.result==='ok'&&r.duration>0).map(r=>r.duration).sort((a,b)=>a-b)
   const limit=Math.max(threshold*60000,times.length>=3?times[Math.floor(times.length/2)]*2:0)
   if(now-job.active>limit)notes.push({what:job.name,why:'Long run · '+Math.floor((now-job.active)/60000)+'m · check progress',kind:'slow',job})
  }else if(prior?.result==='error')notes.push({what:job.name,why:'Last run failed',kind:'fail',run:prior})
 }
 for(const p of s.activity?.staff||[]){
  if(p.waiting||p.updated&&now-p.updated>threshold*60000)notes.push({what:p.role+' · '+p.id.slice(-4),kind:'slow',why:p.waiting?'Permission pending':'No recent signal · check session'})
 }
 return notes
}
export function night(now){
 const d=new Date(now)
 if(d.getHours()<22)d.setDate(d.getDate()-1)
 const from=d.setHours(22,0,0,0)
 d.setDate(d.getDate()+1)
 return [from,Math.min(now,d.setHours(8,0,0,0))]
}
// Only aggregate numbers cross into the share renderer. Monday = 0.
export function wrap(history,prev=false){
 const date=new Date(history.at),midnight=Math.floor(history.at/day)*day
 const monday=midnight-((date.getUTCDay()+6)%7)*day
 const start=prev?monday-7*day:midnight-6*day
 const until=prev?monday:history.at+1
 const days=Array(7).fill(0)
 let completed=0,delivered=0,ms=0,measured=0
 for(const r of history.runs){
  if(!(r.end>=start&&r.end<until)||r.result!=='ok')continue
  days[Math.floor((r.end-start)/day)]++
  completed++;if(r.delivery==='delivered')delivered++
  if(Number.isFinite(r.duration)&&r.duration>0){ms+=r.duration;measured++}
 }
 return {days,completed,delivered,minutes:Math.round(ms/60000),measured,start,partial:!history.complete}
}

export function weekly(h,previous){
 if(!Array.isArray(h.days))return wrap(h,previous)
 const {start}=wrap({...h,runs:[]},previous)
 const result={start,days:[],completed:0,delivered:0,measured:0,minutes:0,partial:false}
 let ms=0
 for(let i=0;i<7;i++){
  const entry=h.days.find(d=>d.t===start+i*day)
  result.days.push(entry?.count||0)
  if(!entry||entry.partial)result.partial=true
  if(entry){
   result.completed+=entry.count;result.delivered+=entry.receipts
   result.measured+=entry.measured;ms+=entry.ms
  }
 }
 result.minutes=Math.round(ms/60000)
 return result
}

// User-supplied labels, not inferred from private conversations or job names.
export function tagged(h,start,labels={}){
 const projects=new Set(),skills=new Set(),jobs=new Set()
 for(const r of h.runs){
  if(r.end<start||r.end>=start+7*day||r.result!=='ok')continue
  jobs.add(r.job)
  const fields=labels[r.job]
  if(!fields)continue
  for(const [name,target] of [['project',projects],['skill',skills]]){
   const val=fields[name]
   if(typeof val==='string'&&val.trim())target.add(val.trim().toLowerCase())
  }
 }
 return {projects:projects.size,skills:skills.size,jobs:jobs.size}
}
export function pulse({completed,start,partial}){
 if(!Number.isSafeInteger(completed)||completed<=0)return null
 const i=completed<10?0:completed<50?1:completed<200?2:3
 const end=new Date(start+6*day).toISOString().slice(0,10)
 return {code:'CW1:'+end+':'+'ABCD'[i]+(partial?'P':''),band:['1–9','10–49','50–199','200+'][i],end}
}
