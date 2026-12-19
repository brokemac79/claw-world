import {fit,minutes} from './week.mjs'
import {calendar,slot} from './plan.mjs'
import {estimate,handover} from './change-set.mjs'

const fields=(value,names)=>value&&typeof value==='object'&&!Array.isArray(value)&&
  Object.keys(value).length===names.split(' ').length&&names.split(' ').every(k=>Object.hasOwn(value,k))
const prefs='date pickup walk earliest deadline'
export function preferences(input){
  if(!fields(input,prefs))throw Error('Check the date, pickup, walk and work hours.')
  const {date,pickup,walk,earliest,deadline}=input
  const t=new Date(typeof date==='string'?date+'T12:00Z':NaN)
  if(!/^20\d\d-\d\d-\d\d$/.test(date)||!Number.isFinite(+t)||t.toISOString().slice(0,10)!==date)
    throw Error('Choose a valid local date between 2000 and 2099.')
  if(![pickup,earliest,deadline].every(v=>typeof v==='string'))throw Error('Use 24-hour local times.')
  fit({pickup,walk,earliest,deadline,meetings:'',length:1})
  return {date,pickup,walk,earliest,deadline}
}
export function request(input,counts){
  if(!fields(input,prefs+' meetings imported'))throw Error('Unexpected input. Reopen the planner.')
  const {meetings,imported,...rest}=input
  if(typeof meetings!=='string'||meetings.length>4096||!Array.isArray(imported)||imported.length>1440||
    imported.some(pair=>!Array.isArray(pair)||pair.length!==2))throw Error('Check the busy times or use a smaller calendar.')
  const settings=preferences(rest)
  const {minutes:length}=estimate(counts)
  const result=fit({...settings,meetings,imported,length})
  // Meeting ranges affect the local fit but never enter the model, container, or receipt.
  if(result.error)return {reason:result.error}
  return {settings,home:result.home,work:result.work}
}
export function approvalTime(at){return at.slice(0,19).replace(/[-:]/g,'')+'Z'}
export function inspectPlan(p){
  const {date,pickup,walk,earliest,deadline}=preferences(p.settings)
  const {check,minutes:length}=estimate(p.counts)
  ensure(commitID(p.head))
  if(p.base!==null)ensure(commitID(p.base))
  const collect=minutes(pickup)
  const home=slot(collect-walk,collect+walk)
  const start=minutes(p.work.start),end=minutes(p.work.end)
  ensure(same(home,p.home))
  ensure(same(slot(start,end),p.work))
  ensure(end-start===length&&start>=minutes(earliest)&&end<=minutes(deadline))
  ensure(end<=collect-walk||start>=collect+walk)
  return {home:{pickup,walk},work:{check,minutes:length},brief:handover(p.counts,date,p.work)}
}
// A consistency binding for the private receipt. No secret, signature or identity.
export function commitment(p){
  const {date,pickup,walk,earliest,deadline}=p.settings
  return JSON.stringify([...(p.version===3?['snow-day/3']:[]),p.head,p.base,date,pickup,walk,earliest,deadline,
    p.home.start,p.home.end,p.work.start,p.work.end,Object.entries(p.counts).sort(),p.reviewed,p.approved])
}

const commitID=value=>typeof value==='string'&&/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(value)
function ensure(ok){if(!ok)throw Error('Inconsistent day receipt')}
// Compare to the finite shape expected here, never recurse through unexpected
// properties supplied by a file. Object key order does not matter.
function same(expected,actual){
  if(!expected||typeof expected!=='object')return Object.is(expected,actual)
  if(!actual||typeof actual!=='object'||Array.isArray(expected)!==Array.isArray(actual))return false
  const keys=Object.keys(expected)
  return keys.length===Object.keys(actual).length&&keys.every(k=>Object.hasOwn(actual,k)&&same(expected[k],actual[k]))
}
const iso=value=>typeof value==='string'&&new Date(value).toISOString()===value
function verifyLogs(lines,writer,readCount){
  ensure(Array.isArray(lines)&&lines.length===3)
  const [a,b,c]=lines.map((s,i)=>{
    ensure(typeof s==='string'&&iso(s.slice(0,24)))
    if(i)ensure(lines[i-1].slice(0,24)<=s.slice(0,24))
    return s.slice(24)
  })
  ensure(/^ OCSF CONFIG:APPLYING \[INFO\] Applying Landlock filesystem sandbox \[abi:V\d+ compat:HardRequirement ro:\d+ rw:\d+\]$/.test(a))
  ensure(a.endsWith(writer?' ro:9 rw:4]':' ro:'+(9+readCount)+' rw:3]'))
  ensure(b===' OCSF CONFIG:BUILT [INFO] Landlock ruleset built [rules_applied:'+(writer?13:12+readCount)+' skipped:0]')
  ensure(/^ OCSF PROC:LAUNCH \[INFO\] \/usr\/local\/bin\/node\([1-9]\d*\)$/.test(c))
}
export function checkRole(data,rule,event=null){
  const {role,policy,checks,control,reads}=rule
  const writer=role.startsWith('publish-')
  verifyLogs(data.linesOfProof,writer,reads.length)
  const expected={role,policy,checks,control,uid:1001,engine:'NVIDIA OpenShell v0.0.116',
    linesOfProof:data.linesOfProof,event}
  if(writer){
    ensure(typeof event==='string')
    expected.agent={bytes:new TextEncoder().encode(event).length}
    expected.trace={reads:[],inferences:0}
  }else{
    const inferences=data.trace.inferences
    ensure(event===null&&Number.isInteger(inferences)&&inferences>=2&&inferences<=10)
    expected.trace={reads,inferences}
    // The caller must independently compare the proposed answer to the plan.
    ensure(fields(data.agent,'answer model provider tools'))
    expected.agent={model:'qwen3.5:9b',provider:'ollama',tools:{calls:reads.length,tools:['read'],failures:0},answer:null}
  }
  ensure(same(expected,writer?data:{...data,agent:{...data.agent,answer:null}}))
}
// Both clients check the approval digest separately with their platform's
// SHA-256 library. No raw file content becomes an error message.
export function inspectDay(r,versions){
  ensure(fields(r,'version settings home work head base counts rooms reviewed approved approval attempts'))
  ensure((r.version===2||r.version===3)&&iso(r.reviewed)&&iso(r.approved))
  const rules=versions[r.version]
  const elapsed=Date.parse(r.approved)-Date.parse(r.reviewed)
  ensure(elapsed>=0&&elapsed<300000)
  ensure(Array.isArray(r.rooms)&&r.rooms.length===4&&rules.length===4)
  ensure(Array.isArray(r.attempts)&&r.attempts.length===2&&r.attempts.every(n=>n===1||n===2))
  const expected=inspectPlan(r)
  const event=side=>calendar(r.settings.date.replaceAll('-',''),r[side],side,approvalTime(r.approved))
  const files=[event('home'),event('work'),expected.brief]
  for(const [i,rule] of rules.entries()){
    const data=r.rooms[i]
    checkRole(data,rule,i<2?null:files[i-2])
    if(i<2)ensure(same(expected[rule.role],data.agent.answer))
  }
  return files
}
