// This code is shared with the dependency-free receipt verifier.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {fit,minutes} from './week.mjs'
import {slot} from './plan.mjs'
import {desk} from './release.mjs'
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
export function privateDesk({settings,home,work,counts,approved}){
  const {date,pickup,walk}=settings
  const c=desk(counts)
  c.home={
    'inbox.txt':'School office confirmation. Collect at '+pickup+' local time.',
    'route.txt':'Walking takes '+walk+' minutes each way.',
    'diary.txt':'Protect both walks. Use only the confirmed time.'
  }
  c.work['busy.json']=JSON.stringify(home)
  return {privateDay:true,home:c.home,work:c.work,plan:{busy:home,after:work},
    day:date.replaceAll('-',''),stamp:approved?approvalTime(approved):undefined}
}
export function inspectPlan(p){
  const {date,pickup,walk,earliest,deadline}=preferences(p.settings)
  const {check,minutes:length}=estimate(p.counts)
  assert.match(p.head,/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/)
  if(p.base!==null)assert.match(p.base,/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/)
  const collect=minutes(pickup)
  const home=slot(collect-walk,collect+walk)
  const start=minutes(p.work.start),end=minutes(p.work.end)
  assert.deepEqual(p.home,home)
  assert.deepEqual(p.work,slot(start,end))
  assert.ok(end-start===length&&start>=minutes(earliest)&&end<=minutes(deadline))
  assert.ok(end<=collect-walk||start>=collect+walk)
  return {home:{pickup,walk},work:{check,minutes:length},brief:handover(p.counts,date,p.work)}
}
// A consistency binding for the private receipt. No secret, signature or identity.
export function binding(p){
  const {date,pickup,walk,earliest,deadline}=p.settings
  return createHash('sha256').update(JSON.stringify([p.head,p.base,date,pickup,walk,earliest,deadline,
    p.home.start,p.home.end,p.work.start,p.work.end,Object.entries(p.counts).sort(),p.reviewed,p.approved])).digest('hex')
}
