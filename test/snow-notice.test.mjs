import test from 'node:test'
import assert from 'node:assert/strict'
import {extractNotice,noticeLines,proposedTime,updateDesk} from '../snow-day/notice.mjs'
import {session} from '../snow-day/private-day.mjs'
import {payload} from '../snow-day/run-room.mjs'
import {syntheticDay} from './snow-private-fixture.mjs'

const raw='Hi Sample Name! Usual dismissal at 15:30. Due to snow, the office confirms early pickup at 2:35 p.m. Bus leaves at 14:10. Staff sample@example.invalid https://example.invalid/12:30'
const lines=extractNotice(raw)
const question={op:'notice',lines,walk:17}
const r=syntheticDay()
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
    'Pickup 14:00. New pickup 3 pm.', 'Pickup 14:00. Collection now 3.15pm.','Pickup 14:00?','a'.repeat(2001)])
    assert.throws(()=>extractNotice(input),input)
  for(const bad of [['pickup 16:04 <b>'],['today 15:12\npickup 12:17'],['pickup 12:10 private'],['pickup 24:00'],
    null,{},new Array(6).fill('pickup 14:35')])assert.throws(()=>updateDesk(bad,17))
  assert.throws(()=>updateDesk(lines,121))
})
test('common local formats normalise only after checking the selected school day in the browser',()=>{
  const selected='2026-12-23',now=new Date(2026,11,22,23,59)
  for(const [text,clock] of [
    ['Pickup at 2.35 pm on Wednesday.','14:35'],
    ['School closes on 23rd December 2026 at 2.35 p.m.','14:35'],
    ['Collection 23 Dec at 2pm','14:00'],
    ['Tomorrow school finishes at 12 pm.','12:00'],
    ['Pickup on Wed 2026-12-23 at 9am.','09:00'],
    ['Pickup 14:00. New pickup 2 pm.','14:00'],
    ['Pickup now at 2 p.m. instead of 3.15 pm.','14:00'],
    ['Dismissal moved from 3.30 pm to 2.35pm.','14:35']
  ]){
    const lines=extractNotice(text,selected,now)
    assert.deepEqual(noticeLines(lines),[clock])
    assert.doesNotMatch(lines.join(' '),/wed|dec|2026|tomorrow|today/)
  }
  assert.deepEqual(extractNotice('Today pickup 2pm','2026-12-22',now),['pickup 14:00'])
  for(const word of ['Friday','Thu','24 December','23 December 2025','2026-12-24','12/23/26','today','next Wednesday','Mon 23 December','Dec 24','the 24th']){
    assert.throws(()=>extractNotice('Pickup '+word+' at 2pm.',selected,now),word)
  }
})
test('never choose a stale time after dropping a clock, range or ambiguous follow-up',()=>{
  for(const bad of [
    'Pickup from 14:15 to 14:35.','Pickup between 14:00 and 14:30.',
    'Pickup at 14:00. Now 15:00.','Pickup was 14:00. Now TBC.',
    'Pickup 14:35. Collection at noon.','Pickup 14:35. Please collect at half past two.',
    'Pickup 14:35. Collection at 15.30.','Collection 14:35 GMT.',
    'Pickup 14:35 or 2.35pm','Pickup 14:35. Dismissal moved to 1500.',
    'Pickup 14:35. New pickup 3:3pm.','School office closes at 14:00.',
    'Club finishes at 13:00 and pickup at 14:35.','Gates close at 14:00.',
    'School pickup before 14:00, possibly later.','Pick up at 23pm.'
  ])assert.throws(()=>extractNotice(bad,'2026-12-23'),bad)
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
  assert.deepEqual(Object.keys(calls[1].work),['release.txt','handbook.txt'])
  assert.doesNotMatch(JSON.stringify(calls[1]),/14:18|14:52|14:35|busy|pickup/)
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
