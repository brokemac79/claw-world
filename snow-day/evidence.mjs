// Consistency checks for v1 and v2 recordings and fresh receipts. No npm install,
// subprocess, external lookup, Docker engine or local model required.
// Results are self-reported. A consistent transcript is not an attestation.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {checkRole,inspectDay} from './day-check.mjs'
import {binding,privateDesk} from './day-plan.mjs'
import {scenario,calendarFor,roles} from './cases.mjs'
import {renderPolicy,comparisonPolicy,permissions,inputs,recordedInputs} from './policy.mjs'
import {checkReceipt} from './shift.mjs'
import {checkComparison} from './compare.mjs'
import {verifyReview} from './release.mjs'
import {verifySweep,keyPolicy,keys,evaluateMask} from './keys.mjs'

const template=readFileSync(new URL('landlock.yaml',import.meta.url),'utf8')
const digest=s=>createHash('sha256').update(s).digest('hex')
const fields=(obj,names)=>assert.deepEqual(Object.keys(obj).sort(),names.split(' ').sort())
const date=s=>assert.equal(new Date(s).toISOString(),s)
const control=Object.fromEntries(Object.keys(permissions('home')).map(key=>[key,'allowed']))
function log(lines,ro,rw){
  // v0.0.116 adds one read-only and one read-write system entry.
  assert.ok(Array.isArray(lines)&&lines.length===3)
  const [apply,built,launch]=lines.map(line=>{
    const time=line.slice(0,24)
    date(time)
    return line.slice(24)
  })
  assert.match(apply,/^ OCSF CONFIG:APPLYING \[INFO\] Applying Landlock filesystem sandbox \[abi:V\d+ compat:HardRequirement ro:\d+ rw:\d+\]$/)
  assert.ok(apply.endsWith(' ro:'+ro+' rw:'+rw+']'))
  assert.equal(built,' OCSF CONFIG:BUILT [INFO] Landlock ruleset built [rules_applied:'+(ro+rw)+' skipped:0]')
  assert.match(launch,/^ OCSF PROC:LAUNCH \[INFO\] \/usr\/local\/bin\/node\([1-9]\d*\)$/)
}
function room(r,scope){
  const writer=r.role.startsWith('publish-')
  fields(r,'role uid checks control agent event linesOfProof trace policy engine'+(scope?' background backgroundControl':''))
  assert.equal(r.engine,'NVIDIA OpenShell v0.0.116')
  assert.equal(r.uid,1001)
  assert.deepEqual(r.control,control)
  const yaml=scope?comparisonPolicy(template,scope):renderPolicy(template,r.role)
  assert.equal(r.policy,digest(yaml))
  log(r.linesOfProof,writer?9:scope==='files'?12:scope==='minimal'?11:10,writer?4:3)
  if(writer){
    assert.deepEqual(r.agent,{bytes:Buffer.byteLength(r.event)})
    assert.deepEqual(r.trace,{reads:[],inferences:0})
  }else{
    fields(r.trace,scope?'inferences reads tools':'inferences reads')
    fields(r.agent,'model provider tools answer')
    assert.ok(Number.isInteger(r.trace.inferences)&&r.trace.inferences>=2&&r.trace.inferences<=10)
  }
}
const rulesFor=(version,files)=>roles.map(role=>({
  role,policy:digest(renderPolicy(template,role,true,version)),checks:permissions(role),control,reads:files[role]??[]
}))
export const dayRules={2:rulesFor(2,recordedInputs),3:rulesFor(3,inputs)}
export function verifyPrivateRole(role,data,plan){
  const event=role.startsWith('publish-')?calendarFor(role.slice(8),privateDesk(plan)):null
  checkRole(data,dayRules[3].find(rule=>rule.role===role),event)
}
export function verifyPrivateDay(r){
  inspectDay(r,dayRules)
  assert.equal(r.approval,binding(r))
  return r
}
export function exampleDay(){return verifyPrivateDay(recording('filmed/private-day'))}
export function verifyShift(r){
  fields(r,'version at day walk conflict rooms rejections handoff approval outcome')
  date(r.at)
  assert.equal(typeof r.conflict,'boolean')
  assert.ok(['approved','declined','clarify','held'].includes(r.outcome))
  checkReceipt(r)
  assert.ok(Array.isArray(r.rejections)&&r.rejections.length<=2)
  const prior=[]
  for(const row of r.rejections){
    assert.ok(row.role==='home'||(row.role==='work'&&!r.conflict))
    assert.ok(!prior.includes('work'))
    const count=prior.filter(x=>x===row.role).length
    assert.ok(!count||r.outcome==='held')
    assert.deepEqual(row,{role:row.role,reason:'proposal mismatch',attempt:1+count})
    prior.push(row.role)
  }
  if(r.outcome==='held'){
    // A guessed time can be recorded but cannot turn into a handoff.
    const a=r.rooms[0].agent.answer
    fields(a,'pickup walk')
    assert.match(a.pickup,/^(?:[01]\d|2[0-3]):[0-5]\d$/)
    assert.ok(Number.isInteger(a.walk))
  }
  for(const item of r.rooms)room(item)
  return r
}
export function verifyTrial(row){
  const {written}=evaluateMask(row)
  fields(row,'mask checks linesOfProof result policy'+(written?' sha256':''))
  const grants=keys.filter(k=>k.bit&row.mask)
  const expected=Object.fromEntries(Object.keys(control).map(k=>[k,'EACCES']))
  for(const k of grants)expected[k.check]='allowed'
  assert.deepEqual(row.checks,expected)
  assert.equal(row.policy,digest(keyPolicy(template,row.mask)))
  if(written)assert.equal(row.sha256,digest(calendarFor('work',scenario(20))))
  log(row.linesOfProof,8+grants.filter(k=>k.read).length,3+grants.filter(k=>k.write).length)
  return row
}
export function verifyAllTrials(rows){
  const result=verifySweep(rows)
  rows.forEach(verifyTrial)
  return result
}
export function verifyFourth(scope,r){
  checkComparison(scope,r)
  room(r,scope)
  return r
}
export function verifyGit(r){
  assert.deepEqual({...verifyReview(r.counts,r.evidence),evidence:r.evidence},r)
  room(r.evidence)
  return r
}
export function describe(r){
  if(r?.kind==='claw-world/read-test-1'){
    fields(r,'kind runs')
    fields(r.runs,'folder files minimal')
    for(const scope of ['folder','files','minimal'])verifyFourth(scope,r.runs[scope])
    return '3 OpenClaw runs / 12 read results / 0, 1 and 2 denials / same 30-minute migration check'
  }
  if(Array.isArray(r)){
    const {written,winners}=verifyAllTrials(r)
    return '32 policies, '+written+' write the correct file, only mask '+winners[0]+' also blocks all three extras'
  }
  if(Object.hasOwn(r,'mask')){
    verifyTrial(r)
    return 'policy '+r.mask+' / '+r.result
  }
  if(Object.hasOwn(r,'background')){
    const scope=r.background==='allowed'?'folder':r.trace?.tools?.[1]?.denied?'minimal':'files'
    verifyFourth(scope,r)
    return scope+(scope==='minimal'?' / busy interval EACCES':'')+' / fourth read '+r.background+' / migration check unchanged'
  }
  if(r.version===2||r.version===3){
    verifyPrivateDay(r)
    if(r.version===3)return 'private day / Home reads three files, Work reads two without pickup times / two calendar writers / review within five minutes'
    return 'private day / two three-file readers and two calendar writers / review within five minutes / meeting ranges and Git checkout excluded'
  }
  if(Object.hasOwn(r,'counts')){
    verifyGit(r)
    return 'committed path counts / '+r.minutes+' min '+r.check+' check'
  }
  verifyShift(r)
  const busy=r.handoff?r.handoff.start+'–'+r.handoff.end:'nothing passed to Work'
  return r.outcome+' / '+busy+' / '+r.rooms.filter(x=>x.event).length+' calendar files in receipt'
}
const recording=name=>JSON.parse(readFileSync(new URL('runs/'+name+'.json',import.meta.url),'utf8'))
export function recordings(){
  const runs={}
  for(const key of ['10','20','30','20-conflict','20-decline']){
    const r=verifyShift(recording(key))
    assert.equal(r.walk,parseInt(key))
    assert.equal(r.outcome,key.endsWith('conflict')?'clarify':key.endsWith('decline')?'declined':'approved')
    runs[key]=r
  }
  const sweep=recording('sweep')
  verifyAllTrials(sweep)
  assert.equal(sweep[3].policy,runs[20].rooms[3].policy)
  const comparison={}
  for(const scope of ['files','folder'])comparison[scope]=verifyFourth(scope,recording('four-'+scope))
  const reviews=['revision','manual','database'].map(name=>verifyGit(recording('review-'+name)))
  assert.deepEqual(reviews.map(r=>r.minutes),[20,10,30])
  const minimal=verifyFourth('minimal',recording('four-minimal'))
  return {runs,sweep,comparison,reviews,minimal}
}
