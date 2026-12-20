import test from 'node:test'
import assert from 'node:assert/strict'
import {snapshot,compare,minus,checklist} from '../snow-day/week-changes.mjs'
import {weeklyFit,weekdays} from '../snow-day/week.mjs'

const dates=weekdays('2027-01-11')
function week(changes={}){
  return snapshot(dates.map((date,i)=>{
    const options={pickup:'15:30',walk:20,earliest:'09:00',deadline:'15:00',length:30,
      meetings:'',imported:[],...changes[i]}
    return {date,pickup:{value:options.pickup},preview:options.off?null:weeklyFit(options,options.buffer||0),
      title:'NEVER-COPY'}
  }))
}
const original=week()
const last={home:original,work:original,latest:'work'}

test('only changed minutes, never overlapping duplicates or a boundary touch',()=>{
  assert.deepEqual(minus([[60,120],[140,160],[180,200]],[[0,60],[90,145],[155,162],[170,190]]),
    [[60,90],[145,155],[190,200]])
  const a=week({0:{meetings:'10:00-12:00,11:00-11:45'}})
  const b=week({0:{imported:[[600,690]],meetings:'10:00-11:30'}})
  const [row]=compare({home:a,latest:'home'},b,0)
  assert.deepEqual(row.freed,[[690,720]])
  assert.deepEqual(row.added,[])
  assert.equal(row.work,undefined)
  assert.equal(row.home,undefined)
  assert.deepEqual(compare(last,week({0:{meetings:'14:00-14:30'}}),0)[0].work,undefined)
})

test('separate edit lists omit other side, busy times, unchanged days and labels',()=>{
  const next=week({0:{meetings:'14:30-14:55'},1:{pickup:'15:55'},2:{meetings:'09:00-09:20'},4:{off:true}})
  const rows=compare(last,next,0)
  const home=checklist(rows,'home'),work=checklist(rows,'work')
  assert.match(home,/2027-01-12  15:10–15:50 → 15:35–16:15/)
  assert.match(work,/2027-01-11  14:30–15:00 → 14:00–14:30/)
  assert.match(home,/2027-01-15  Remove 15:10–15:50/)
  assert.match(work,/2027-01-15  Remove 14:30–15:00/)
  assert.doesNotMatch(home,/work|release|14:30|2027-01-11/i)
  assert.doesNotMatch(work,/home|pickup|school|15:10|2027-01-12/i)
  assert.doesNotMatch(home+work,/14:55|09:20|NEVER-COPY|2027-01-1[34]|VEVENT|UID/)
  assert.match(checklist(rows,'home',true),/^FICTIONAL EXAMPLE/)
  assert.equal(checklist(compare(last,week(),0),'home'),'')
  assert.equal(checklist(compare(last,week(),0),'work'),'')
})

test('independent revisions: later Home export cannot erase a Work change',()=>{
  const later=week({0:{meetings:'14:30-15:00'},1:{pickup:'15:55'},4:{off:true}})
  const mixed={...last,home:later,latest:'home'}
  const rows=compare(mixed,later,0)
  assert.equal(checklist(rows,'home'),'')
  assert.match(checklist(rows,'work'),/14:00–14:30/)
  assert.deepEqual(rows[0].added,[])
  assert.match(checklist(compare(mixed,original,0),'home'),/Add 15:10–15:50/)
  assert.equal(compare(mixed,week().reverse(),0),null)
  assert.equal(compare(mixed,week().slice(1),0),null)
})

test('a blocked or invalid day is not a removal; no partial checklist',()=>{
  const rows=compare(last,week({0:{meetings:'15:15-15:25'},2:{meetings:'09:00-15:00'},4:{off:true}}),0)
  for(const i of [0,2]){
    assert.ok(rows[i].blocked)
    assert.equal(rows[i].work,undefined)
    assert.equal(rows[i].home,undefined)
    assert.equal(rows[i].off,false)
  }
  assert.equal(checklist(rows,'work'),'')
  assert.equal(checklist(rows,'home'),'')
  const past=compare(last,week({0:{off:true}}),Infinity)
  assert.match(checklist(past,'home'),/check manually/)
  assert.doesNotMatch(checklist(past,'home'),/Remove/)
})

test('pickup itself can move without changing the protected event',()=>{
  // 15:30 ±20 and 15:35 ±15 with 10 minutes of buffer both protect 15:10–15:50.
  const rows=compare(last,week({1:{pickup:'15:35',walk:15,buffer:10}}),0)
  assert.equal(rows[1].pickup,'15:30 → 15:35')
  assert.equal(rows[1].home,undefined)
  assert.equal(checklist(rows,'home'),'')
})

test('snapshot copies only effective times; no mutable source or private values',()=>{
  const preview=weeklyFit({pickup:'15:30',walk:20,earliest:'09:00',deadline:'15:00',
    length:30,meetings:'',imported:[[600,630]]},0)
  preview.title='SECRET'
  const copy=snapshot([{date:dates[0],preview,pickup:{value:'15:30'}}])
  preview.busy[0][0]=0
  preview.work.start='SECRET'
  assert.deepEqual(copy[0].busy,[[600,630]])
  assert.doesNotMatch(JSON.stringify(copy),/SECRET/)
})
