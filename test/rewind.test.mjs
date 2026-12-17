import test from 'node:test'
import assert from 'node:assert/strict'
import { selectedStatus } from '../hq/atelier/incidents.js'
import { collect } from '../hq/atelier/events.js'
import { rewind, scheduleTracks, traceJob } from '../hq/atelier/rewind.js'
import { destinations, shift, training } from '../hq/atelier/shift.js'
import { londonStarter } from '../hq/atelier/sample.js'

const room = (...sources) => ({ name: 'Same', sources })
const run = (id, job, end, result, delivery) => ({ id, job, end, result, delivery, name: id })

test('arbitrary seeks preserve identity, isolate frames and never project a later finish or start', () => {
  const a = room('job:a'), b = room('job:b'), hidden = { ...a, hidden: true }
  const early = run('first', 'a', 10, 'error', 'delivered')
  const later = { ...run('later', 'b', 20, 'ok', 'not-delivered'), at: 1 }
  const last = run('last', 'a', 30, 'ok', 'not-requested')
  const rows = Object.freeze([last, early, later])
  const { steps, at } = rewind(rows, [a, b, hidden])
  assert.deepEqual(steps.map(s => s.time), [10, 20, 30])
  assert.equal(steps[0].rows[0], early)
  assert.equal(steps[0].rooms[0], a)
  assert.equal(at(2).get(a).label, 'Completed')
  const frame = at(0)
  assert.deepEqual([...frame.keys()], [a, b])
  assert.equal(frame.get(a).state, 'error')
  assert.equal(frame.get(a).incident, true)
  assert.equal(frame.get(a).top.delivery, 'delivered')
  assert.equal(frame.get(b).label, 'No finish yet')
  assert.equal(frame.get(b).top, null)
  assert.doesNotMatch(JSON.stringify([...frame.values()]), /later|last/)
  const saved = structuredClone(frame.get(a))
  frame.get(a).top.delivery = 'changed'
  frame.get(a).jobs.push('changed')
  assert.deepEqual(at(1).get(a).jobs, [])
  assert.equal(at(1).get(a).top.delivery, 'delivered')
  assert.equal(at(1).get(b).top.delivery, 'not-delivered')
  assert.deepEqual(at(0).get(a), saved)
  assert.equal(at(-1).get(a).state, 'idle')
  assert.equal(at(2).get(a).top.at, 30)
})

test('stable simultaneous groups, overlapping links and neutral shared-room conflicts', () => {
  const a = room('job:a', 'agent:x'), b = room('job:b'), shared = room('planner', 'receipts')
  const failed = { ...run('a', 'a', 12, 'error', 'not-delivered'), agent: 'x' }
  const ok = run('b', 'b', 12, 'ok', 'delivered')
  for (const rows of [[failed, ok], [ok, failed]]) {
    const { steps, at } = rewind(rows, [a, b, shared])
    assert.equal(steps.length, 1)
    assert.equal(steps[0].rows[0], rows[0])
    assert.equal(steps[0].rooms.length, 3)
    assert.equal(at(0).get(a).state, 'error')
    assert.equal(at(0).get(b).state, 'completed')
    const mixed = at(0).get(shared)
    assert.equal(mixed.mode, 'idle')
    assert.equal(mixed.label, 'Mixed finishes')
    assert.equal(mixed.top, null)
    assert.equal(mixed.incident, false)
  }
  const agreed = rewind([{ ...failed, result: 'ok' }, ok], [shared]).at(0).get(shared)
  assert.equal(agreed.state, 'completed')
  assert.equal(agreed.top.delivery, null)
  assert.equal(agreed.top.at, 12)
})

test('partial shifts keep unmapped finishes and never invent a link or a result', () => {
  const h = training()
  const t = h.runs[0].end
  const partial = shift({ at: h.at, complete: false, runs: [
    run('skip', 'a', t, 'skipped'), run('unmapped', 'b', t + 1, 'error'),
    run('unknown', 'a', t + 2, 'other'),
  ] }, true)
  const a = room('job:a')
  const { steps, at } = rewind(partial.rows, [a, { ...room('job:b'), hidden: true }])
  assert.deepEqual(steps[1].rooms, [])
  assert.equal(steps[1].rows[0], partial.rows[1])
  assert.equal(at(1).get(a).label, 'Skipped')
  assert.equal(at(2).get(a).state, 'idle')
  assert.equal(at(2).get(a).label, 'Unknown result')
  assert.equal(rewind([], [a]).at(0).get(a).label, 'No finish yet')
  assert.equal(rewind(partial.rows, []).steps.length, 3)
})

test('the real showroom rewinds Engineering from 07:49 to 02:06 UTC across all 17 rooms', () => {
  const rooms = londonStarter()
  const engineering = rooms.find(r => r.type === 'engineering')
  const { steps, at } = rewind(shift(training(), true).rows, rooms)
  assert.equal(steps.length, 11)
  assert.equal(steps[0].time, Date.UTC(2026, 11, 12, 22, 17))
  assert.equal(steps[10].time, Date.UTC(2026, 11, 13, 7, 49))
  assert.deepEqual(steps[10].rooms.map(r => r.type), ['engineering', 'scheduler', 'maintenance', 'mailroom'])
  assert.equal(at(10).get(engineering).state, 'error')
  assert.equal(at(10).get(engineering).top.delivery, 'not-delivered')
  assert.equal(at(9).get(engineering).top.at, Date.UTC(2026, 11, 13, 2, 6))
  assert.equal(at(9).get(engineering).state, 'completed')
  assert.equal(at(0).get(engineering).label, 'No finish yet')
  for (const i of [10, 3, 0, 9, 2, 4, 1, 8, 5, 7, 6, 10]) {
    const step = steps[i]
    const frame = at(i)
    assert.equal(frame.size, 17)
    for (const [room, d] of frame) {
      const last = steps.slice(0, i + 1).flatMap(s => s.rows)
        .findLast(r => destinations(r, rooms).includes(room))
      assert.equal(d.top?.id, last?.id)
      assert.equal(d.mode, d.state)
      assert.equal(d.active, 0)
      assert.deepEqual([d.jobs, d.staff, d.signals], [[], [], {}])
      assert.ok(!d.top || d.top.at <= step.time)
    }
  }
})

test('a sibling recovery cannot clear the selected finish when its schedule falls out of view', () => {
  const time = Date.now()
  const jobs = ['a', 'b'].map(id => ({ id, name: 'Report' }))
  const failure = { ...run('a1', 'a', time - 1000, 'error', 'not-delivered'), name: 'Report' }
  const sibling = [run('b2', 'b', time - 10, 'ok', 'delivered'),
    run('b1', 'b', time - 500, 'error', 'not-delivered')]
  const read = (more, override) => selectedStatus(failure,
    collect({ jobs, runs: sibling.concat(more), time, ...override }, time))
  assert.equal(read([]).name, 'Report · 1 of 2')
  const ok = run('a2', 'a', time - 100, 'ok', 'not-delivered')
  const error = { ...ok, id: 'a3', result: 'error' }
  for (const value of [
    read([]), read([failure]), read([ok], { runsPartial: true }),
    read([ok], { time: time - 75000 }), read([ok, error]),
    read([ok], { jobs: jobs.concat(jobs[0]) }),
    read([{ ...ok, id: failure.id }]), read([ok, { ...error, result: 'skipped', end: time }]),
  ]) {
    assert.match(value.status, /Recovery unknown/)
    assert.equal(value.latest, undefined)
  }
  assert.equal(read([ok]).status, 'Run recovered')
  assert.equal(read([ok]).latest.delivery, 'not-delivered')
  assert.equal(read([error]).status, 'Later run failed')
})

test('schedule selection follows IDs across shared, hidden and missing rooms at the same instant', () => {
  const jobs = ['a', 'b', 'c'].map(id => ({ id, name: 'Same' }))
  const rows = [
    run('b1', 'b', 3, 'ok'), run('a1', 'a', 3, 'error'), run('a2', 'a', 4, 'ok'),
    run('lost', 'past', 8, 'skipped'),
  ].map(r => ({ ...r, name: 'Same' }))
  const summary = scheduleTracks(rows, jobs)
  assert.deepEqual(summary.map(t => [t.job, t.label]),
    [['a', 'Same · 1 of 3'], ['b', 'Same · 2 of 3'], ['past', 'Unlisted · Same']])
  assert.equal(scheduleTracks([rows[0]], [{id: 'b', name: '<tag>'}])[0].label, 'Same')
  const shared = room('planner'), direct = room('job:a'), faults = room('faults')
  const hidden = { ...room('job:b'), hidden: true }
  const order = [shared, hidden, direct, faults]
  const reel = rewind(rows, order)
  const steps = reel.steps.map((step, index) => ({ ...step, index }))
  const a = traceJob(steps, 'a', order)
  assert.deepEqual(a[0].rows, [rows[1]])
  assert.deepEqual(a[0].rooms, [direct, shared, faults])
  assert.deepEqual(a[1].rooms, [direct, shared])
  assert.deepEqual(a.map(s => s.index), [0, 1])
  assert.deepEqual(traceJob(steps, 'b', order)[0].rooms, [shared])
  assert.deepEqual(traceJob(steps, 'past', [direct])[0].rooms, [])
  assert.deepEqual(traceJob(steps, 'absent', order), [])
  assert.equal(reel.at(0).get(shared).label, 'Mixed finishes')
  assert.equal(steps[0].rows.length, 2)
})
