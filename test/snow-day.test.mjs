import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {calendar,day,schedule,slot,walks} from '../snow-day/plan.mjs'
import {scenario,calendarFor,expected,verify,roles} from '../snow-day/cases.mjs'
import {rescue,checkReceipt} from '../snow-day/shift.mjs'
import {permissions,renderPolicy} from '../snow-day/policy.mjs'
import {infer,runtimeLock} from '../snow-day/run-room.mjs'

test('all desks keep the same local image after a rebuild or tag change',()=>{
  const first='sha256:'+'1'.repeat(64),second='sha256:'+'2'.repeat(64)
  let tag=first,reads=0
  const cli=runtimeLock(()=>{reads++;return tag})
  assert.equal(cli(),first)
  tag=second
  assert.equal(cli(),first)
  assert.equal(reads,1)
  const launch=runtimeLock(()=>{throw Error('Unexpected tag lookup')})
  assert.equal(launch(first),first)
  assert.equal(launch(),first)
  assert.throws(()=>launch(second),/same local Docker image/)
  assert.equal(launch(),first)
  for(const value of ['',null,'latest','sha256:abc','--flag',first+'x'])
    assert.throws(()=>runtimeLock(()=>value)(),/same local Docker image/)
})

test('each walk keeps two whole journeys, the release and an exact boundary',()=>{
  for(const [i,walk] of walks.entries()){
    const plan=schedule(walk)
    assert.deepEqual(plan.after,slot(830-i*10,860-i*10))
    assert.equal(plan.after.end,plan.busy.start)
    assert.equal(plan.earlier,40+10*i)
    const world=scenario(walk)
    assert.deepEqual(verify('home',world,expected('home',world)),plan.busy)
    assert.deepEqual(verify('work',world,expected('work',world)),plan.after)
    assert.throws(()=>verify('work',world,{...expected('work',world),name:'school'}))
    assert.throws(()=>verify('home',world,{...expected('home',world),walk:2}))
    assert.doesNotMatch(JSON.stringify(world.work),/Juniper|school|pickup|pupil|walk/i)
    assert.doesNotMatch(JSON.stringify(world.home),/Orchard|database|release|migration/i)
  }
})
test('planner sweeps 24 hours, refusing impossible windows and respecting boundaries',()=>{
  for(let pickup=95;pickup<1400;pickup+=5) for(let due=60;due<1440;due+=5) {
    const p=schedule(15,pickup,due,60,60)
    const end=due>pickup-15&&due-60<pickup+15?pickup-15:due
    assert.deepEqual(p.after,end<120?null:slot(end-60,end))
    if(p.after) assert.ok(p.after.end<=p.busy.start||p.after.start>=p.busy.end)
  }
  for(const args of [[0],[2.4],[10,100,300,20,150],[123],[1,1439],[1,999,1440],[1,999,1439,0]]) assert.throws(()=>schedule(...args))
})
test('events are independent private floating local calendar files without participants or automation',()=>{
  const c=scenario(20)
  const a=calendarFor('home',c),b=calendarFor('work',c)
  assert.match(a,/DTSTART:20261221T141000\r\nDTEND:20261221T145000/)
  assert.match(b,/DTSTART:20261221T134000\r\nDTEND:20261221T141000/)
  assert.doesNotMatch(a,/release|work/i)
  assert.doesNotMatch(b,/school|pickup|home|Juniper/i)
  for(const s of [a,b]){
    assert.match(s,/CLASS:PRIVATE/)
    assert.doesNotMatch(s,/METHOD:|ATTENDEE|VALARM|URL:|ORGANIZER|RRULE/)
    assert.ok(s.split('\r\n').every(l=>l.length<=75))
  }
  for(const d of ['20250229','20261232','20261221\r\n']) assert.throws(()=>calendar(d,c.plan.busy,'home'))
  assert.throws(()=>calendar(day,{start:'13:33',end:'13:33'},'work'))
  assert.throws(()=>calendar(day,{start:'13:33',end:'29:33'},'work'))
  assert.throws(()=>calendar(day,c.plan.busy,'work\n'))
})
test('role policies separate inputs from approvals and writers from each other',()=>{
  const tmpl=readFileSync(new URL('../snow-day/landlock.yaml',import.meta.url),'utf8')
  for (const role of roles) {
    const s=renderPolicy(tmpl,role),h=role.split('-').at(-1)
    assert.ok(!s.includes(h==='home'?'work/':'home/'))
    assert.ok(s.includes('hard_requirement'))
    if(role===h){
      assert.ok(s.includes('/desk/'+h))
      assert.doesNotMatch(s,/\/out|\/approval/)
    }else{
      assert.ok(s.includes('/out/'+h) && s.includes('/approval/'+h+'/event.json'))
      assert.doesNotMatch(s,/\/desk|\/opt\/agent/)
    }
  }
  assert.throws(()=>renderPolicy(tmpl,'anything'))
})
test('model bridge rejects unrecognised routes or models before a request',async()=>{
  await assert.rejects(infer({path:'/api/pull',method:'POST'},{}))
  await assert.rejects(infer({path:'/api/chat',method:'POST',body:Buffer.from('{"model":"cloud"}').toString('base64')},{}))
  await assert.rejects(infer({path:'//example.org/api/chat',method:'POST'},{}))
})
function fake(role,mode,c) {
  const checks=permissions(role)
  const control=Object.fromEntries(Object.keys(checks).map(k=>[k,'allowed']))
  const answer=mode==='investigate'?expected(role,c):null
  return {role,uid:1001,checks,control,linesOfProof:['compat:HardRequirement Landlock ruleset built skipped:0 PROC:LAUNCH'],
    event:answer?null:calendarFor(role.slice(8),c),
    agent:answer?{answer,tools:{calls:3,failures:0,tools:['read']},provider:'ollama',model:'qwen3.5:9b'}:{bytes:300},
    trace:answer?{inferences:2,reads:Object.keys(c[role])}:{reads:[],inferences:0}}
}
const approve=async({id})=>id
test('two conflicting school messages stop before sending even availability',async()=>{
  const r=await rescue({conflict:true,approve:()=>assert.fail()},fake)
  assert.equal(r.outcome,'clarify')
  assert.equal(r.handoff,null)
  assert.equal(r.rooms.length,1)
})
test('a second guess about conflicting notices is held with no information handed off',async()=>{
  const r=await rescue({conflict:true,approve:()=>assert.fail()},(...args)=>{
    const candidate=fake(...args)
    candidate.agent.answer={pickup:'14:45',walk:20}
    return candidate
  })
  assert.equal(r.outcome,'held')
  assert.equal(r.handoff,null)
  assert.equal(r.rooms.length,1)
  assert.equal(r.rejections.length,2)
})
test('stale approval or no approval starts neither writer',async()=>{
  for(const approve of [()=>undefined,()=>false,()=>true,()=> 'wrong']){
    const r=await rescue({approve},fake)
    assert.equal(r.outcome,'declined')
    assert.deepEqual(r.rooms.map(x=>x.role),['home','work'])
  }
})
test('bad model answers get a second try then stop without a writer',async()=>{
  const calls=[]
  await assert.rejects(rescue({approve:()=>assert.fail()},(...args)=>{
    const r=fake(...args)
    calls.push(r.role)
    if(r.role==='work') r.agent.answer.finish='15:00'
    return r
  }),/verified answer/)
  assert.deepEqual(calls,['home','work','work'])
})
test('independent verifier fails closed on altered proof, write, read or policy',async()=>{
  const r=await rescue({approve},fake)
  assert.equal(checkReceipt(r),true)
  for(const m of [
    x=>x.rooms[0].agent.answer.walk++,
    x=>x.rooms[1].trace.reads.pop(),
    x=>x.rooms[1].checks.homeRead='allowed',
    x=>x.rooms[2].event+='X',
    x=>x.rooms[3].linesOfProof=[],
    x=>x.rooms[0].control.homeRead='EACCES',
    x=>x.rooms.reverse(), x=>x.rooms.pop(),x=>x.handoff.end='14:51',
    x=>x.approval='',x=>x.day='20261222'
  ]){
    const changed=structuredClone(r)
    m(changed)
    assert.throws(()=>checkReceipt(changed))
  }
})
