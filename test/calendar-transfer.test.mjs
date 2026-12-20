import test from 'node:test'
import assert from 'node:assert/strict'
import {sendCalendar,maxBytes} from '../snow-day/calendar-transfer.mjs'

test('calendar reader transfers a bounded buffer, not a file handle or name',async()=>{
  const file=new File(['fictional'],'name.ics')
  let received
  const worker={postMessage(message,transfer){
    assert.equal(transfer[0],message.bytes)
    received=structuredClone(message,{transfer})
    assert.equal(message.bytes.byteLength,0)
  }}
  await sendCalendar(worker,file,{dates:['2027-01-04']},()=>true,assert.fail)
  assert.deepEqual(Object.keys(received),['dates','bytes'])
  assert.equal(new TextDecoder().decode(received.bytes),'fictional')
})

test('oversized, failed and cancelled reads cannot reach the worker',async()=>{
  let opened=0,sent=0
  const worker={postMessage(){sent++}}
  const errors=[]
  const fail=e=>errors.push(e.error)
  const file={size:maxBytes+1,async arrayBuffer(){opened++;throw Error('private name')}}
  await sendCalendar(worker,file,{},()=>true,fail)
  assert.equal(opened,0)
  assert.match(errors[0],/2 MB/)
  await sendCalendar(worker,{...file,size:1},{},()=>true,fail)
  assert.doesNotMatch(errors[1],/private name/)
  await sendCalendar(worker,new Blob(['ok']),{},()=>false,fail)
  await sendCalendar(worker,{...file,size:1},{},()=>false,fail)
  assert.equal(errors.length,2)
  assert.equal(sent,0)
})
