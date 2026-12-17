import test from 'node:test'
import assert from 'node:assert/strict'
import { collect, view, attentionRoom, handover } from '../hq/atelier/events.js'
import { histories, comparison } from '../hq/atelier/incidents.js'
import { sample } from '../hq/atelier/sample.js'

const now = Date.UTC(2026, 10, 13, 8)
const jobs = ['a', 'b'].map(id => ({ id, name: 'Same label' }))
const run = (minute, result, delivery, job = 'a') => ({
  job, id: job + minute, name: 'Earlier label', end: now - minute * 60000, result, delivery,
})
function read(runs, sources = ['job:a'], extra = {}) {
  const state = { time: now, jobs, runs, ...extra }
  const ledger = collect(state, now)
  return histories(view(sources, ledger), ledger, state, now)
}
const missed = run(4, 'error', 'delivered')

test('compare only selected, distinct finishes in one room, never by name', () => {
  const rows = [missed, run(9, 'ok', 'not-requested'), run(3, 'ok', 'not-delivered'),
    run(7, 'ok', 'not-delivered', 'b'), run(6, 'error', 'delivered', 'b')]
  const [current, recovered] = read(rows, ['planner'])
  const picks = comparison(recovered)
  assert.deepEqual(picks.map(r => [r.job, r.result, r.report]), [
    ['a', 'ok', 'Not requested'], ['a', 'error', 'Delivery reported'], ['a', 'ok', 'Not delivered'],
  ])
  assert.deepEqual(comparison(current).map(r => r.job), ['b', 'b'])
  assert.ok(picks.every(r => !('at' in r)))
  assert.deepEqual(comparison(read(rows, ['faults'])[0]), [])
  assert.deepEqual(comparison(read([missed, run(6, 'ok'), run(1, 'skipped')])[0]), [])
  assert.deepEqual(comparison(read([missed, run(6, 'ok'), run(2, 'ok'), run(2, 'error')])[0]), [])
  assert.deepEqual(comparison(read([missed, { ...missed, id: 'copy' }])[0]), [])
  assert.deepEqual(comparison(read([run(1440, 'error'), run(1490, 'ok')])[0]), [])
  const streak = [run(9, 'ok'), ...[8, 7, 6, 5, 4].map(i => run(i, 'error')), run(3, 'ok')]
  assert.deepEqual(comparison(read(streak)[0]).map(r => r.label),
    ['Prior success', 'Failed', 'Latest failure', 'Later success'])
})

test('latest episode: nearest known prior success, repeated failures, subsequent execution vs receipt', () => {
  const rows = [missed, run(20, 'error'), run(6, 'ok'), run(12, 'ok'), run(2, 'error')]
  const [failed] = read(rows)
  assert.ok(failed.pinned && failed.current)
  assert.equal(failed.before.at, now - 360000)
  assert.equal(failed.failed.length, 2)
  assert.equal(failed.failed[1].delivery, 'delivered')
  const [fixed] = read([...rows, run(1, 'ok', 'not-delivered')])
  assert.equal(fixed.status, 'Run recovered')
  assert.equal(fixed.latest.delivery, 'not-delivered')
  assert.ok(!fixed.pinned && !fixed.current)
  assert.equal(fixed.failed.length, 2)
})

test('names are not keys; overlapping sources, rooms and hidden bindings do not multiply evidence', () => {
  const rows = [missed, run(3, 'error', undefined, 'b'), run(1, 'ok', undefined, 'b')]
  const [a, b] = read(rows, ['job:a', 'planner', 'faults', 'receipts'])
  assert.notEqual(a.name, b.name)
  assert.equal(a.failed.length, 1)
  assert.ok(a.current && !b.current)
  assert.equal(read(rows, ['job:b'])[0].status, 'Run recovered')
  assert.equal(read(rows, ['faults']).length, 1)
  assert.deepEqual(read(rows, ['sessions']), [])
  assert.deepEqual(read(rows, ['job:a'], { jobs: [jobs[1]] }), [])
  const ledger = collect({ time: now, jobs, runs: rows }, now)
  const hide = { hidden: true, sources: ['job:a'] }
  const show = { sources: ['job:a', 'planner'] }
  assert.equal(attentionRoom([hide, show], handover(ledger).first), show)
  assert.equal(attentionRoom([hide], handover(ledger).first), undefined)
})

test('old errors, missing evidence and stale snapshots never imply an outstanding incident', () => {
  assert.deepEqual(read([]), [])
  assert.equal(read([missed])[0].before, undefined)
  const [old] = read([run(1440, 'error')])
  assert.equal(old.status, 'Historical only')
  assert.ok(!old.current)
  for (const state of [{ time: now - 75000 }, { offline: true }, { runs: undefined }])
    assert.deepEqual(read([missed], ['job:a'], state), [])
  for (const later of [run(1, 'skipped'), run(1, 'unknown'), run(-10, 'ok')]) {
    const [item] = read([missed, later])
    assert.equal(item.status, 'Latest outcome unknown')
    assert.ok(!item.current)
  }
})

test('conflicting simultaneous results or receipts cannot prove recovery in either order', () => {
  for (const result of ['ok', 'error']) {
    const other = { ...missed, id: 'another', result, delivery: 'not-delivered' }
    for (const rows of [[missed, other], [other, missed]]) {
      const [item] = read(rows)
      assert.ok(item.conflict && !item.current)
    }
  }
})

test('a partial reading with no earlier success never fills the gap from the demo', () => {
  const s = sample(now)
  const [item] = read(s.runs, ['planner'], s)
  assert.ok(item.pinned && item.current)
  assert.equal(item.before, undefined)
  assert.equal(item.failed.length, 1)
})

test('older disputes do not erase a distinct current failure; newer uncertainty blocks recovery', () => {
  const rows = [missed, run(15, 'ok'), { ...run(15, 'error'), id: 'other' }]
  const [top] = read(rows)
  assert.ok(top.pinned && top.current && top.conflict)
  const [unknown] = read([missed, run(3, 'ok'), run(1, 'skipped')])
  assert.equal(unknown.status, 'Latest outcome unknown')
  const [restricted] = read([missed, run(2, 'ok', 'not-requested')], ['receipts'])
  assert.equal(restricted.status, 'Latest outcome unknown')
  assert.equal(restricted.latest, restricted.failure)
})
