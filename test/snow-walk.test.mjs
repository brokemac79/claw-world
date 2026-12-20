import test from 'node:test'
import assert from 'node:assert/strict'
import {trip,landmarks} from '../snow-day/walk.mjs'
import {slot} from '../snow-day/plan.mjs'
import {minutes} from '../snow-day/week.mjs'

const sample={date:'2026-12-23',pickup:'14:35',earliest:'09:00',deadline:'15:12',walk:17,
  length:30,meetings:'10:10-10:45,13:43-14:00',imported:[]}
test('The filmed walk crosses a one-minute boundary, then a meeting',()=>{
  const copy=structuredClone(sample)
  assert.deepEqual(landmarks(sample,0).map(t=>t.walk),[7,8,36])
  assert.deepEqual(trip(sample,7,0).work,{start:'14:42',end:'15:12'})
  assert.deepEqual(trip(sample,8,0).work,{start:'13:13',end:'13:43'})
  assert.deepEqual(trip(sample,35,0).home,{start:'14:00',end:'15:10'})
  assert.match(trip(sample,36,0).error,/overlap/)
  assert.deepEqual(sample,copy)
})

test('Compare every walk to a minute search across meetings and two calendars',()=>{
  for(const extra of [[],[[790,830],[810,841]],[[900,911]],[[835,865],[844,873]]]){
    for(const length of [10,30,51,122]){
      const input={...sample,imported:extra,length}
      const due=minutes(input.deadline)
      const pickup=minutes(input.pickup)
      const first=minutes(input.earliest)
      const busy=[[610,645],[823,840],...extra]
      let lastAfter
      for(let n=1;n<=120;n++){
        const out=pickup-n,back=pickup+n
        const blocks=[...busy,[out,back]]
        const result=trip(input,n,0)
        let expected
        if(!busy.some(([a,b])=>a<back&&b>out)){
          for(let start=due-length;start>=first;start--){
            if(!blocks.some(([a,b])=>a<start+length&&b>start)){
              expected=slot(start,start+length)
              if(start>=back)lastAfter=n
              break
            }
          }
        }
        assert.deepEqual(result.work,expected)
        assert.equal(Boolean(result.error),!expected)
      }
      assert.equal(landmarks(input,0).find(t=>t.after)?.walk,lastAfter)
    }
  }
})

test('Out-of-day or expired trips cannot be applied',()=>{
  assert.throws(()=>trip(sample,0,0))
  assert.throws(()=>trip(sample,1.5,0))
  assert.throws(()=>trip(sample,121,0))
  for(const pickup of ['00:02','23:50'])assert.match(trip({...sample,pickup},17,0).error,/same day/)
  assert.equal(trip(sample,17,Date.parse('2026-12-23T13:13:00')).work,undefined)
  assert.ok(landmarks(sample,Date.parse('2026-12-24T00:00:00')).every(t=>!t.work))
})
