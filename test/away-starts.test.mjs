import test from 'node:test'
import assert from 'node:assert/strict'
import { compareStarts } from '../hq/atelier/away.js'

const now = Date.UTC(2026, 11, 21, 14, 40)
const time = now - 30000
const saved = {
  readAt: time - 10000, until: now + 10000,
  starts: [{ job:'first', name:'Digest · 1 of 2', time }, { job:'second', name:'Digest · 2 of 2', time: now + 5000 }]
}
const jobs = [{ id:'second', name:'Digest', next:now+5000 }, { id:'first', name:'Renamed' }]
const run = { id:'finish', job:'first', at:time, end:now-1, result:'ok', delivery:'not-delivered' }
const check = (runs, patch = {}, at = now) =>
  compareStarts(saved, { time:now, ok:true, jobs, runs, ...patch }, at)
const first = (...args) => check(...args).rows[0]

test('compare by stable ID across rename and reorder, not by title, room or receipt', () => {
  const report = check([run, { ...run, job:'second', id:'other', name:'Digest', result:'error' }])
  assert.equal(report.rows[0].succeeded, 1)
  assert.equal(report.rows[1].due, true)
  assert.deepEqual(first([{ ...run, job:'third', name:'Digest' }]), first([]))
  assert.equal(first([run], { jobs:[jobs[0]] }).reason, 'No unique schedule match')
  assert.equal(first([run], { jobs:[...jobs,jobs[1]] }).reason, 'No unique schedule match')
  assert.equal(check([], { jobs:[{ ...jobs[0],next:now+6000 }] }).rows[1].due, undefined)
  assert.doesNotMatch(JSON.stringify(report), /first|second|not-delivered|Renamed/)
})
test('finish must follow the expected time, before return and not a known earlier start', () => {
  for (const patch of [{ at:time-1 }, { at:undefined, end:time }, { result:'skipped' },
    { id:'' }, { result:'unknown' }, { end:now+1 }, { at:now+1 }]) {
    assert.ok(!first([{ ...run,...patch }]).succeeded)
  }
  const back = saved.until
  assert.equal(first([{ ...run,end:back }], { time:back }, back).succeeded, 0)
  assert.equal(first([{ ...run,end:back-1 }], { time:back }, back).succeeded, 1)
  assert.equal(first([{ ...run,at:undefined }]).unknownStart, true)
  assert.equal(first([{ ...run,at:run.end }]).unknownStart, true)
})
test('no winner on conflicting IDs or times; separate repeats, deduplicate exact copies', () => {
  const failure = { ...run,id:'later',result:'error' }
  for (const conflict of [failure, { ...failure,id:run.id,end:now }, { ...run,job:'second' }]) {
    const result = check([run,conflict,run])
    assert.equal(result.partial,true)
    assert.equal(result.rows[0].succeeded,0)
    assert.equal(result.rows[0].failed,0)
  }
  assert.equal(first([run,run]).multiple,false)
  const row = first([run,{ ...failure,end:now }])
  assert.deepEqual([row.failed,row.succeeded,row.multiple],[1,1,true])
})
test('bounded fresh observations only; a rolled-off finish is not remembered', () => {
  for (const patch of [{ time:now-75000 },{ time:saved.readAt-1 },{ time:now+5001 },{ ok:false },
    { offline:true },{ runs:undefined },{ jobs:[{id:' '}] }]) assert.ok(check([run],patch).error)
  for (const patch of [{ jobsPartial:true }, { runsPartial:true }])
    assert.equal(check([run],patch).partial,true)
  const other = Array.from({length:100},(_,i)=>({ ...run,id:'other-'+i,job:'second',end:now }))
  assert.equal(check(other).partial,true)
  assert.equal(first([run,...other]).succeeded,0)
  assert.equal(first([run]).succeeded,1)
  assert.equal(first([]).succeeded,0)
})
