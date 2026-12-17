import assert from 'node:assert/strict'
import test from 'node:test'
import { followFailure } from '../hq/atelier/compare.js'
import { collect } from '../hq/atelier/events.js'

const t = Date.UTC(2026, 11, 17, 7, 50)
const jobs = ['a', 'b'].map(id => ({ id, name: 'Same name' }))
const failed = { id: 'first', job: 'a', result: 'error', end: t - 1000, delivery: 'delivered' }
const passed = { id: 'next', job: 'a', result: 'ok', end: t + 5000, delivery: 'not-delivered' }
const other = { ...passed, id: 'other', job: 'b' }
function read(runs, at=t, fields={}) {
  return { at, state: { jobs, runs, time: at, ok: true, ...fields } }
}
function start(runs=[failed], extra={}) {
  const first = read(runs, t, extra)
  const event = collect(first.state, t).events.find(e => e.keys.includes('faults'))
  return followFailure(first, event)
}
test('watch only a single known, unambiguous latest failure', () => {
  assert.equal(start([]), null)
  assert.equal(start([failed, failed]), null)
  assert.equal(start([failed], { offline: true }), null)
  assert.equal(start([failed, { ...failed, result: 'ok' }]), null)
  assert.equal(start([{ ...failed, result: 'ok' }]), null)
  assert.equal(start([{ ...failed, end: t + 1000 }]), null)
})

test('same names cannot divert a watch and a later finish never implies delivery', () => {
  const check = start()
  assert.equal(check(read([failed])).status, 'waiting')
  assert.equal(check(read([other, failed], t + 10000)).status, 'waiting')
  assert.deepEqual(check(read([other, passed, failed], t + 10000)), {
    status: 'passed', at: passed.end, delivery: 'not-delivered',
  })
  const again = { ...passed, id: 'third', result: 'error', delivery: 'delivered', end: t + 12000 }
  assert.deepEqual(check(read([passed, failed, again], t + 13000)), {
    status: 'failed', at: again.end, delivery: 'delivered',
  })
  assert.deepEqual(check(read([failed, { ...passed, delivery: 'PRIVATE' }], t + 10000)), {
    status: 'passed', at: passed.end, delivery: 'unknown',
  })
})

test('a watch never claims success from stale, disputed, changed or missing evidence', () => {
  const check = start()
  const at = t + 10000
  for (const reading of [
    read([passed], at),
    read([failed, passed], at, { jobs: [jobs[1]] }),
    read([failed, passed], at, { time: t }),
    read([failed, passed], at, { offline: true }),
    read([failed, passed], at, { time: t - 80000 }),
    read([failed, passed], at, { ok: null }),
    read([failed, { ...passed, end: t-10 }], at),
    read([failed, { ...passed, id: failed.id }], at),
    read([failed, { ...passed, result: 'aborted' }], at),
    read([failed, passed, passed], at),
    read([failed, { ...other, id: passed.id }, passed], at),
    read([{ ...failed, delivery: 'not-delivered' }, passed], at),
    read([failed, { ...passed, result: 'error' }, passed], at),
    read([], at),
    {state: {offline:true}, at},
  ]) assert.deepEqual(check(reading), { status:'unknown' })
})
