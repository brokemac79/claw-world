// Public room URLs, status semantics and camera marks live together.
// Coordinates are in model metres. A room is a view of evidence, never a new data source.
import {enrich} from './life.js'
import {annex,reading,lifts} from './wings.js'
export const ground=[
 ['gateway','Gateway','Signal station','Radio console','Relay dish',[-3.27,.63,-1.61], [3.29,2.07,.12],0x4ef2da],
 ['scheduler','Scheduler','Clockwork station','Departures','Clock tower',[-3.62,.54,-1.47],[2.86,2.55,-1.83],0xffbb45],
 ['agents','Agents','The operations pit','Console bank','Compute core',[-4.226,.806,-1.592],[3.32,1.72,.26],0x72d5ff],
 ['mailroom','Delivery','The mailroom','Sorting desk','Delivery scanner',[-3.245,.747,-1.92],[2.82,1.56,.87],0xff8661],
 ['servers','Servers','The engine room','Server racks','Cooling system',[-4.522,0,-.667],[3.06,1.82,-.35],0x979aff],
 ['library','Library','The stacks','Reading nook','Atlas table',[-3.29,.57,-1.44],[3.04,1.91,.36],0xf9b556,/knowledge|memory|research|wiki|radar/i],
 ['engineering','Engineering','The workshop','Tool bench','Assembly arm',[-3.17,.61,-1.53],[3.19,1.66,.42],0xff9152,/github|codex|clawsweeper|build|pull request|release|openclaw/i],
 ['home','Home','The lodge','The fireside','Model house',[-3.2,.72,-.94],[3.41,1.49,.36],0x94e58a,/nest|roborock|sonos|octopus|energy|home|camera/i]
].map(([id,name,title,left,right,seat,hero,accent,match],i)=>({id,name,title,left,right,seat,hero,accent,match,i,number:String(i+1).padStart(2,'0')}))
const path=location.pathname.slice(1).replace(/\.html$/,'')
export const current=[...ground,...annex].find(r=>r.id===path)
export const floor=current?.floor||lifts.find(x=>x[0]===path)?.[0]||'overview'
export const upstairs=floor!=='overview'
export const rooms=upstairs?annex.filter(r=>r.floor===floor):ground
export const floorName=lifts.find(x=>x[0]===floor)[2]
export const countJobs=n=>n+(n===1?' job':' jobs')
export const byRoom=(rows,config)=>config?.match?rows.filter(r=>config.match.test(r.name)):rows
export const relevant=(snapshot,config)=>byRoom(snapshot?.runs||[],config)
export const clock=t=>t?new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):'—'
export function evidence(config,snapshot,offline=false,selected=null){
 const jobs=byRoom(snapshot?.jobs||[],config)
 const runs=relevant(snapshot,config)
 const next=jobs.filter(j=>j.next).sort((a,b)=>a.next-b.next)[0]
 const scheduled=jobs.filter(j=>j.active).length
 const activity=offline||selected?null:snapshot?.activity
 const active=scheduled+(config.id==='agents'&&activity?activity.sessions+activity.helpers:0)
 const r=selected||runs[0],host=snapshot?.host
 const reply={jobs,runs,next,active,scheduled,activity,r,host,ok:snapshot?.ok,offline:offline&&!selected}
 if(config.floor){
  const [label,description]=reading(config,snapshot)
  return {...reply,active:config.match?scheduled:0,signals:offline?{}:snapshot?.signals||{},label:offline?'No feed':label,description,status:offline?'stale':'delivered'}
 }
 const status=active?'running':!r?'idle':r?.result==='error'?'error':r?.result==='ok'?'delivered':'unknown'
 const info=[
  [snapshot?.ok?'Online':'Check gateway',snapshot?.ok?'delivered':'error'],
  [next?'Next '+clock(next.next):countJobs(jobs.length),next?'delivered':'idle'],
  [active?active+' running':activity?.queued?activity.queued+' queued':activity?'Idle':'Checking',active?'running':'idle'],
  [({'delivered':'Delivered','not-delivered':'Not delivered',unknown:'Unconfirmed','not-requested':'Not requested'})[r?.delivery]||'No record',r?.result==='error'?'error':r?.delivery],
  [host?host.ram+'% RAM':'No sample',host?'running':'idle'],
 ][config.i]||[active?active+' running':countJobs(jobs.length),status]
 return enrich(config,{...reply,label:reply.offline?'No feed':info[0],status:reply.offline?'stale':info[1]||'idle'},snapshot,offline,selected)
}

// The guide is also the accessible description on each room link.
export const guide={
 gateway:'Checks whether OpenClaw is responding. A missed HQ refresh is not a gateway outage.',
 scheduler:'Shows upcoming scheduled jobs and their next start times.',
 agents:'Counts active OpenClaw sessions, helpers and scheduled jobs. The run log covers scheduled jobs only.',
 mailroom:'Shows the latest scheduled delivery result. A delivery receipt doesn’t mean someone read it.',
 servers:'Samples VPS memory, CPU load and uptime. The fans illustrate load, not measured speed.',
 library:'Groups knowledge, memory and research jobs by name. Open the new arrivals shelf to read a source.',
 engineering:'Groups development, GitHub and release jobs by name. Station details show OpenClaw PRs and main builds.',
 home:'Groups home, camera and energy jobs by name. Station details show available home signals.',
 research:'Counts sources in the local knowledge mirror. Open the station to see related research schedules.',
 studio:'Shows media and creative jobs. Showcase records a short MP4 or GIF with demo activity instead of private data.',
 comms:'Counts scheduled runs with a delivery receipt in the last 24 hours, from the latest 100 runs.',
 infrastructure:'Checks gateway health. Station details include work waiting in the queue.',
 power:'Shows power in watts when a sensor is available. Otherwise, Load is the one-minute server load, not electricity use.',
 storage:'Shows free space on the server’s root disk in GiB. Station details show the percentage used.',
 maintenance:'Counts scheduled jobs whose latest run failed in the past 24 hours, from the latest 100 runs.',
 satellite:'Tracks active OpenClaw sessions. The dish is an illustration, not a network signal meter.',
 weather:'Shows local temperature and weather conditions from Open-Meteo.'
}
export function workLine(data){
 const a=data.activity
 const parts=[]
 if(a?.sessions)parts.push(a.sessions+' session'+(a.sessions===1?'':'s'))
 if(a?.helpers)parts.push(a.helpers+' helper'+(a.helpers===1?'':'s'))
 if(data.scheduled)parts.push(countJobs(data.scheduled))
 if(a?.queued)parts.push(a.queued+' queued')
 if(!a)parts.push('Session count unavailable')
 return parts.join(' · ')||'No active work'
}

// Short captions are generated from measurements, never from chat or tool text.
export function caption(c,d,run,desk=false){
 if(c.floor)return d.label
 if(d.incident)return 'Check '+c.name+' · see station details.'
 if(d.ring)return 'Ding dong!'
 if(run){
  if(c.id==='scheduler')return 'Run started at '+clock(run.at)+'.'
  if(c.id==='mailroom')return receipt(run)
  return ({ok:'Run complete!',error:'This run failed.',skipped:'This one was skipped.'})[run.result]||'Replaying a run.'
 }
 if(d.offline)return 'Waiting for fresh data…'
 switch(c.id){
  case 'gateway':return d.ok?'Gateway responding.':'Check the gateway.'
  case 'scheduler':return desk?countJobs(d.jobs.length)+' on the books.':d.next?'Next up at '+clock(d.next.next)+'.':'Nothing queued.'
  case 'agents':{
   const a=d.activity
   if(d.scheduled&&(desk||!a?.sessions))return countJobs(d.scheduled)+' running.'
   if(a?.helpers&&(desk||!a.sessions))return a.helpers===1?'A helper is working.':a.helpers+' helpers working.'
   if(a?.sessions)return a.sessions===1?'One session active.':a.sessions+' active sessions.'
   if(a?.queued)return a.queued+' waiting.'
   return a?'All caught up.':'Checking sessions…'
  }
  case 'mailroom':return receipt(d.r)
  case 'servers':return !d.host?'Waiting for a reading.':desk?'Load: '+d.host.load+' on '+d.host.cores+' cores.':d.host.ram+'% memory in use.'
  default:return d.active?countJobs(d.active)+' running.':desk&&d.next?'Next up at '+clock(d.next.next)+'.':countJobs(d.jobs.length)+' on my list.'
 }
}
function receipt(r){
 if(!r)return 'No receipt yet.'
 if(r.result==='error')return 'This run failed.'
 return ({delivered:'Delivery confirmed!', 'not-delivered':'No delivery recorded.', 'not-requested':'No delivery requested.'})[r.delivery]||'No confirmation yet.'
}
