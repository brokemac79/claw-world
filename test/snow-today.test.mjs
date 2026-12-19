import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {session} from '../snow-day/private-day.mjs'
import {privateDesk,request,inspectPlan} from '../snow-day/day-plan.mjs'
import {payload,readProgress} from '../snow-day/run-room.mjs'
import {describe,exampleDay} from '../snow-day/evidence.mjs'
import {readBusy} from '../snow-day/busy.mjs'

const r=exampleDay()
test('older private receipts keep their original three-file Work policy',()=>{
  const earlier=JSON.parse(readFileSync('snow-day/runs/first-planner.json','utf8'))
  assert.match(describe(earlier),/two three-file readers/)
  assert.throws(()=>describe({...earlier,version:3}))
})
const {settings,counts,head}=r
test('the three filmed downloads still match the four-role receipt byte for byte',()=>{
  const r=JSON.parse(readFileSync('snow-day/runs/filmed/private-day.json','utf8'))
  assert.match(describe(r),/Work reads two without pickup times/)
  const files={'home.ics':r.rooms[2].event,'work.ics':r.rooms[3].event,'release-review.md':inspectPlan(r).brief}
  for(const [file,value] of Object.entries(files))
    assert.deepEqual(readFileSync('snow-day/runs/filmed/'+file),Buffer.from(value))
})
const initial={counts,head}
test('local progress exposes fixed categories, not messages or success claims',()=>{
  const tool={role:'tool',content:'SECRET ERROR'}
  assert.deepEqual(readProgress('home',['diary.txt','inbox.txt'],[tool,{role:'user',content:'PRIVATE'}]),
    {desk:'home',requested:5,replies:1})
  assert.deepEqual(readProgress('work',['release.txt','handbook.txt'],[tool,tool]),
    {desk:'work',requested:3,replies:2})
  assert.equal(readProgress('work',['busy.json'],[tool]),undefined)
  assert.equal(readProgress('work',['inbox.txt'],[tool]),undefined)
  assert.equal(readProgress('work',['busy.json','busy.json'],[tool,tool]),undefined)
  assert.equal(readProgress('home',['unrecognised'],[]),undefined)
  assert.equal(readProgress('home',[],[tool]),undefined)
  assert.equal(readProgress('unknown',[],[]),undefined)
})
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
  assert.deepEqual(a.proof.map(row=>[row.role,row.reads,row.allowed,row.blocked]),[['home',3,1,8],['work',2,1,8]])
  assert.doesNotMatch(JSON.stringify(a.proof),/walk|pickup|14:35|14:52|answer|event/i)
  assert.deepEqual(calls.map(x=>x.role),['home','work'])
  const b=await approve(a.id)
  assert.equal(b.status,'approved')
  assert.equal(b.files.length,4)
  assert.deepEqual(b.sheet,{counts,work:r.work,date:settings.date})
  assert.equal(a.sheet,undefined)
  assert.deepEqual(b.proof.slice(0,2),a.proof)
  assert.deepEqual(b.proof.slice(2).map(row=>[row.role,row.reads,row.allowed,row.blocked]),
    [['publish-home',0,2,7],['publish-work',0,2,7]])
  assert.deepEqual(JSON.parse(b.files[3].body),r)
  const [home,work,homeWriter,workWriter]=calls.map(c=>c.fixture)
  assert.deepEqual(home.work,{'release.txt':'control'})
  assert.deepEqual(work.home,{'inbox.txt':'control'})
  assert.deepEqual(Object.keys(work.work),['release.txt','handbook.txt'])
  assert.doesNotMatch(JSON.stringify(work),/busy|14:18|14:35|14:52|pickup|13:13|13:43/)
  const c=privateDesk(r)
  c.work['busy.json']=JSON.stringify(a.home)
  assert.throws(()=>payload('work',c))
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
test('do not issue stale proposals or start a writer after the work slot has begun',async()=>{
  const start=Number(new Date(settings.date+'T13:13:00'))
  const offset=start-Date.parse(r.reviewed)
  const before=fixture()
  before.advance(offset)
  assert.match((await before.desk.action(plan)).reason,/has passed/)
  assert.equal(before.calls.length,0)
  const during=fixture(()=>during.advance(1000))
  during.advance(offset-1500)
  assert.match((await during.desk.action(plan)).reason,/has passed/)
  assert.equal(during.calls.length,2)
  const later=fixture()
  later.advance(offset-10000)
  const proposal=await later.desk.action(plan)
  assert.equal(proposal.status,'review')
  later.advance(10000)
  const stale=await later.desk.action(decide(proposal.id))
  assert.match(stale.reason,/has passed/)
  assert.equal(stale.files,undefined)
  assert.equal(later.calls.length,2)
  for(const f of [before,during,later])f.desk.close()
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
test('a newer commit requires an explicit selection, new review and one fresh decision',async()=>{
  let current=initial
  const {desk,calls,approve}=fixture(undefined,()=>current)
  const {id}=await desk.action(plan)
  current={head:'a'.repeat(40),counts:{...counts,storage:0}}
  const stopped=await approve(id)
  assert.equal(stopped.status,'blocked')
  assert.deepEqual([stopped.change.before.minutes,stopped.change.after.minutes],[30,10])
  assert.equal(stopped.change.range,'last')
  assert.ok(!JSON.stringify(stopped).includes(current.head))
  assert.equal(calls.length,2)
  assert.equal((await approve(id)).status,'blocked')
  const adopt={op:'adopt',id:stopped.change.id}
  current={...initial,head:'b'.repeat(40)}
  const second=await desk.action(adopt)
  assert.equal(second.status,'blocked')
  assert.equal(second.change.after.minutes,30)
  assert.notEqual(second.change.id,adopt.id)
  assert.equal((await desk.action(adopt)).status,'blocked')
  const answer=await desk.action({op:'adopt',id:second.change.id})
  assert.equal(answer.status,'updated')
  assert.notEqual(answer.revision,current.head)
  assert.equal((await desk.action({op:'adopt',id:second.change.id})).status,'blocked')
  // A stale tab still targets the initial checkout. An identical category
  // summary is never enough to replace the commit it saw.
  assert.equal((await desk.action(plan)).status,'blocked')
  assert.equal((await desk.action({...plan,revision:'1'.repeat(64)})).status,'blocked')
  assert.equal(calls.length,2)
  const fresh=await desk.action({...plan,revision:answer.revision})
  assert.equal(fresh.status,'review')
  assert.notEqual(fresh.id,id)
  assert.equal(calls.length,4)
  assert.equal((await approve(id)).status,'blocked')
  const outcome=await desk.action(decide(fresh.id,false))
  assert.deepEqual(outcome,{status:'declined'})
  assert.equal(calls.length,4)
  desk.close()
})
test('missing, stale or superseded Git comparisons never open a writer',async()=>{
  let current={...initial,head:'b'.repeat(40)}
  const {desk,advance,calls}=fixture(undefined,()=>current)
  const offer=async()=>({op:'adopt',id:(await desk.action(plan)).change.id})
  const first=await offer()
  advance(300000)
  assert.equal((await desk.action(first)).status,'blocked')
  const second=await offer()
  const third=await offer()
  assert.equal((await desk.action(second)).status,'blocked')
  current=initial
  assert.match((await desk.action(third)).reason,/original revision/)
  current={...initial,head:'c'.repeat(40)}
  const fourth=await offer()
  current=null
  assert.equal((await desk.action(fourth)).status,'blocked')
  assert.equal(calls.length,0)
  desk.close()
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
  for(const change of [a=>a.version=2,a=>a.rooms[1].trace.reads.splice(1,0,'busy.json'),a=>a.settings.walk++,a=>a.work.start='13:12',a=>a.head='f'.repeat(40),a=>a.counts.docs++,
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
