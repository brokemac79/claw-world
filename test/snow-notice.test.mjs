import test from 'node:test'
import assert from 'node:assert/strict'
import {extractNotice,noticeLines,proposedTime,updateDesk} from '../snow-day/notice.mjs'
import {session} from '../snow-day/private-day.mjs'
import {payload} from '../snow-day/run-room.mjs'
import {exampleDay} from '../snow-day/evidence.mjs'

const raw='Hi Sample Name! Usual dismissal at 15:30. Due to snow, the office confirms early pickup at 2:35 p.m. Bus leaves at 14:10. Staff sample@example.invalid https://example.invalid/12:30'
const lines=extractNotice(raw)
const question={op:'notice',lines,walk:17}
const r=exampleDay()
const plan={op:'plan',input:{...r.settings,meetings:'',imported:[[823,840]]}}
function fixture(change=()=>{}){
  const calls=[]
  const initial={head:r.head,counts:r.counts}
  let time=Date.parse(r.reviewed)
  const run=fn=>fn(async(role,mode,c,events,note)=>{
    const row=structuredClone(r.rooms.find(item=>item.role===role))
    calls.push(payload(role,c,events,note))
    await change(row,calls)
    return row
  })
  return {calls,advance:ms=>time+=ms,...session({initial,settings:r.settings,run,read:()=>initial,now:()=>time})}
}

test('only a closed timing vocabulary and normalised clock times enter the Home prompt',()=>{
  assert.deepEqual(lines,['usual dismissal at 15:30','due to snow office confirms early pickup at 14:35','bus at 14:10'])
  for(const [text,want] of [
    ['Pickup moved from 15:00 to 14:35.','14:35'],['Pick-up at 2:35 pm instead of 15:00.','14:35'],
    ['Collection at 12:15 am.','00:15'],['Dismissal at 12:30 pm.','12:30'],['School closes at 09:00.','09:00']
  ])assert.deepEqual(noticeLines(extractNotice(text)),[want])
  assert.deepEqual(noticeLines(lines),['14:35'])
  assert.equal(proposedTime(lines,17,{pickup:'14:35',walk:17}),'14:35')
  for(const input of ['','Pickup at 2:30.','Office update: 09:00','Bus at 15:00.','Former pickup was cancelled at 13:45.',
    'Pickup today 13:15 or 14:00.','Pickup at 16:00. Possibly 15:00.','Usual pickup 14:00.',
    'Pickup at 15:00. Pickup at 14:10.','Pickup at 15:60.','Collection at 24:00.',
    'Pickup 14:00. New pickup 2 pm.', 'Pickup 14:00. Collection now 3.15pm.','Pickup 14:00?','a'.repeat(2001)])
    assert.throws(()=>extractNotice(input),input)
  for(const bad of [['pickup 16:04 <b>'],['today 15:12\npickup 12:17'],['pickup 12:10 private'],['pickup 24:00'],
    null,{},new Array(6).fill('pickup 14:35')])assert.throws(()=>updateDesk(bad,17))
  assert.throws(()=>updateDesk(lines,121))
})
test('one verified Home read can precede the Work request, with no pasted text, timing extract or identifier in the receipt',async()=>{
  const {action,calls,advance,close}=fixture()
  const choice=await action(question)
  assert.equal(choice.status,'suggested')
  assert.equal(choice.pickup,'14:35')
  assert.equal(calls.length,1)
  assert.doesNotMatch(JSON.stringify(choice),/15:30|14:10|bus|notice/i)
  const a=await action({...plan,source:choice.id})
  assert.equal(a.status,'review')
  assert.equal(calls.length,2)
  assert.match(calls[0].home['inbox.txt'],/usual dismissal/)
  assert.deepEqual(calls[0].work,{'release.txt':'control'})
  assert.deepEqual(JSON.parse(calls[1].work['busy.json']),r.home)
  advance(Date.parse(r.approved)-Date.parse(r.reviewed))
  const files=await action({op:'decide',id:a.id,approve:true})
  assert.equal(files.status,'approved')
  assert.deepEqual(JSON.parse(files.files[3].body),r)
  assert.doesNotMatch(JSON.stringify(calls.slice(1)),/15:30|14:10|office confirms|usual dismissal/)
  assert.equal((await action({...plan,source:choice.id})).status,'blocked')
  assert.equal(calls.length,4)
  close()
})
test('clarification, conflicting results, a wrong walk or an altered probe cannot supply a time',async()=>{
  for(const answer of [{action:'clarify'},{pickup:'15:30',walk:17},{pickup:'14:10',walk:17},
    {pickup:'14:35',walk:16},{pickup:'14:35',walk:17,notes:'SECRET'},null]){
    const f=fixture(row=>{
      if(answer)row.agent.answer=answer
      else row.checks.workRead='allowed'
    })
    const a=await f.action(question)
    assert.equal(a.status,'blocked')
    assert.equal(a.id,undefined)
    assert.equal(f.calls.length,1)
    assert.doesNotMatch(JSON.stringify(a),/SECRET/)
    f.close()
  }
})
test('stale, replaced, mismatched or concurrent suggestions do not send a busy interval to Work',async()=>{
  for(const test of ['expired','backwards','changed','replaced','walk','parallel']){
    const f=fixture()
    const a=await f.action(question)
    const req=structuredClone({...plan,source:a.id})
    if(test==='expired')f.advance(300000)
    if(test==='backwards')f.advance(-1)
    if(test==='changed')req.input.pickup='14:36'
    if(test==='walk')req.input.walk=16
    if(test==='replaced')await f.action(question)
    if(test==='parallel'){
      const pending=f.action(question)
      assert.equal((await f.action(req)).status,'blocked')
      await pending
    }
    assert.equal((await f.action(req)).status,'blocked')
    assert.ok(f.calls.every(c=>c.home['inbox.txt'].includes('usual dismissal')))
    f.close()
  }
})
