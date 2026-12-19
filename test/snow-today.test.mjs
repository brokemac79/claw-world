import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {session} from '../snow-day/private-day.mjs'
import {privateDesk,request,inspectPlan} from '../snow-day/day-plan.mjs'
import {payload} from '../snow-day/run-room.mjs'
import {describe} from '../snow-day/evidence.mjs'
import {readBusy} from '../snow-day/busy.mjs'

const r=JSON.parse(readFileSync('snow-day/runs/filmed/private-day.json','utf8'))
const {settings,counts,head}=r
test('the three filmed downloads still match the four-role receipt byte for byte',()=>{
  const files={'home.ics':r.rooms[2].event,'work.ics':r.rooms[3].event,'release-review.md':inspectPlan(r).brief}
  for(const [file,value] of Object.entries(files))
    assert.deepEqual(readFileSync('snow-day/runs/filmed/'+file),Buffer.from(value))
})
const initial={counts,head}
const input={...settings,meetings:'10:10-10:45',imported:[[823,840]]}
const plan={op:'plan',input}
const decide=(id,approve=true)=>({op:'decide',id,approve})
// Replay a synthetic Git repo + real four-role receipt. This does not run Docker.
function fixture(modify=()=>{},read=()=>initial){
  let time=Date.parse(r.reviewed)
  const calls=[]
  const run=fn=>fn(async(role,mode,c,events,note)=>{
    const row=structuredClone(r.rooms.find(item=>item.role===role))
    calls.push({role,mode,fixture:payload(role,c,events,note)})
    await modify(row,calls)
    return row
  })
  const desk=session({initial,settings,run,read,now:()=>time})
  return {desk,calls,advance:ms=>time+=ms,approve:id=>{time=Date.parse(r.approved);return desk.action(decide(id))}}
}
test('private day, single-date import, exact scheduling and four isolated outputs',async()=>{
  const {desk,calls,approve}=fixture()
  const source=['BEGIN:VCALENDAR','VERSION:2.0','BEGIN:VEVENT','UID:secret','SUMMARY:very private',
    'DTSTART:20261223T134300','DTEND:20261223T140000','END:VEVENT','END:VCALENDAR'].join('\r\n')
  assert.deepEqual(readBusy(source,[settings.date])[0].blocks,input.imported)
  const a=await desk.action(plan)
  assert.equal(a.status,'review')
  assert.deepEqual(a.home,{start:'14:18',end:'14:52'})
  assert.deepEqual(a.work,{start:'13:13',end:'13:43'})
  assert.equal(a.files,undefined)
  assert.deepEqual(a.proof.map(row=>[row.role,row.reads,row.allowed,row.blocked]),[['home',3,1,8],['work',3,1,8]])
  assert.doesNotMatch(JSON.stringify(a.proof),/walk|pickup|14:35|14:52|answer|event/i)
  assert.deepEqual(calls.map(x=>x.role),['home','work'])
  const b=await approve(a.id)
  assert.equal(b.status,'approved')
  assert.equal(b.files.length,4)
  assert.deepEqual(b.proof.slice(0,2),a.proof)
  assert.deepEqual(b.proof.slice(2).map(row=>[row.role,row.reads,row.allowed,row.blocked]),
    [['publish-home',0,2,7],['publish-work',0,2,7]])
  assert.deepEqual(JSON.parse(b.files[3].body),r)
  const [home,work,homeWriter,workWriter]=calls.map(c=>c.fixture)
  assert.deepEqual(home.work,{'release.txt':'control'})
  assert.deepEqual(work.home,{'inbox.txt':'control'})
  assert.deepEqual(JSON.parse(work.work['busy.json']),a.home)
  for(const [side,writer] of [['home',homeWriter],['work',workWriter]]){
    assert.deepEqual(Object.keys(writer.events),[side])
    assert.deepEqual(writer.home,{'inbox.txt':'control'})
    assert.deepEqual(writer.work,{'release.txt':'control'})
    assert.equal(writer.events[side].date,'20261223')
  }
  assert.doesNotMatch(JSON.stringify([calls,b]),/10:10|10:45|very private|secret/)
  assert.doesNotMatch(JSON.stringify([work,workWriter,b.files[1],b.files[2]]),/14:35|school|walk|pickup|inbox contents/i)
  assert.equal((await approve(a.id)).status,'blocked')
  assert.equal(calls.length,4)
})
test('wrong tab, decline, time limit, edited and invalid plans never dispatch writers',async()=>{
  const {desk,advance,calls}=fixture()
  const first=await desk.action(plan)
  assert.equal((await desk.action(decide('0'.repeat(64)))).status,'blocked')
  assert.equal((await desk.action(decide(first.id,false))).status,'declined')
  assert.equal((await desk.action(decide(first.id))).status,'blocked')
  const second=await desk.action(plan)
  advance(300000)
  assert.equal((await desk.action(decide(second.id))).status,'blocked')
  const third=await desk.action(plan)
  const fourth=await desk.action(plan)
  assert.equal((await desk.action(decide(third.id))).status,'blocked')
  for(const overrides of [{date:'2026-02-29'},{walk:'17'},{walk:121},{pickup:'16:66'},{extra:1},{earliest:'14:00'},
    {imported:[[1,2,3]]},{imported:[[830,870]]},{meetings:'11:05'},{meetings:'bad'.repeat(2800)},{meetings:'14:18-14:19'}]){
    assert.equal((await desk.action({op:'plan',input:{...input,...overrides}})).status,'blocked')
  }
  assert.equal((await desk.action(decide(fourth.id))).status,'blocked')
  assert.equal(calls.length,8)
})
test('stop on revision changes before reading, review, approval and output',async()=>{
  for(const [when,n] of [[1,0],[2,2],[3,2],[4,4]]){
    let i=0
    const {desk,calls,approve}=fixture(undefined,()=>++i===when?{...initial,head:'0'.repeat(40)}:initial)
    const a=await desk.action(plan)
    const b=a.id?await approve(a.id):a
    assert.equal(b.status,'blocked')
    assert.match(b.reason,/revision/)
    assert.equal(b.files,undefined)
    assert.equal(calls.length,n)
  }
})
test('retry only a rejected proposal, never retry a failed permission check',async()=>{
  for(const [modify,n,status] of [
    [(row,calls)=>{if(calls.length===1)row.agent.answer.walk++},3,'review'],
    [row=>row.agent.answer.walk++,2,'blocked'],
    [row=>row.checks.workRead='allowed',1,'blocked'],
    [row=>row.policy='changed',1,'blocked'],
    [()=>{throw Error('unexpected private CLI output')},1,'blocked']
  ]){
    const {desk,calls}=fixture(modify)
    const a=await desk.action(plan)
    assert.equal(a.status,status)
    assert.equal(calls.length,n)
    assert.doesNotMatch(JSON.stringify(a),/private CLI/)
    desk.close()
  }
})
test('concurrent decisions are single-use and a partial writer failure releases nothing',async()=>{
  const {desk,calls,approve}=fixture(row=>{if(row.role==='publish-work')row.event+='changed'})
  const a=await desk.action(plan)
  for(const b of await Promise.all([approve(a.id),approve(a.id)])){
    assert.equal(b.status,'blocked')
    assert.equal(b.files,undefined)
  }
  assert.equal(calls.length,4)
})
test('private receipt consistency covers four policies, both event files and approved scope',()=>{
  assert.match(describe(r),/private day/)
  for(const change of [a=>a.settings.walk++,a=>a.work.start='13:12',a=>a.head='f'.repeat(40),a=>a.counts.docs++,
    a=>a.approved=a.reviewed,a=>a.rooms[1].trace.reads.reverse(),a=>a.rooms[0].checks.workRead='allowed',
    a=>a.rooms[2].event=a.rooms[3].event,a=>a.rooms[3].event+='x',a=>a.rooms[1].agent.answer.minutes=50,
    a=>a.approval='a'.repeat(64),a=>a.rooms.pop(),a=>a.rooms[2].policy='changed',a=>a.notes='extra']){
    const copy=structuredClone(r)
    change(copy)
    assert.throws(()=>describe(copy))
  }
  assert.deepEqual(privateDesk(r).plan,{busy:r.home,after:r.work})
  assert.deepEqual(request(input,counts),{settings,home:r.home,work:r.work})
})
