import assert from 'node:assert/strict'
import test from 'node:test'
import { recent, destinations, frames } from '../hq/atelier/shift.js'
import { rewind } from '../hq/atelier/rewind.js'
import { showroomAt, showroomSnapshot } from '../hq/atelier/sample.js'

const time = Date.UTC(2026, 11, 13, 14)
const from = time - 86400000
const run = (id, end, extra) => ({ id, job: 'a', name: 'Report', end, result: 'ok', delivery: 'unknown', ...extra })
const snapshot = (runs, extra) => ({ time, ok: true, jobs: [{ id: 'a', name: 'Report' }], runs, ...extra })
const read = (runs, extra) => recent(snapshot(runs, extra), time)

test('a fresh empty reading is not stale, offline or unusable; use the supplied clock', () => {
  const empty = snapshot([])
  for (const bad of [null, undefined, {}, { ...empty, offline: true }, { ...empty, ok: 'yes' },
    { ...empty, jobs: null }, { ...empty, runs: {} }, { ...empty, time: NaN },
    { ...empty, time: time + 0.5 }, { ...empty, time: time + 5001 }, { ...empty, time: time - 75000 }])
    assert.equal(recent(bad, time), null)
  for (const now of [undefined, NaN, Infinity, time - 5001, time + 75000])
    assert.equal(recent(empty, now), null)
  for (const now of [time - 5000, time + 74999])
    assert.deepEqual(recent(empty, now), { from, to: time, rows: [], failed: [], delivered: 0, partial: false })
  for (const flag of ['jobsPartial', 'runsPartial'])
    assert.equal(read([], { [flag]: true }).partial, true)
})

test('window ends at the snapshot, inclusive; keep orphan, skipped, tied and finish-only rows', () => {
  const oldest = run('first', from, { at: from - 500, agent: 'ash' })
  const skipped = run('skip', time, { at: time, result: 'skipped', delivery: 'not-requested' })
  const failure = run('last', time, { job: 'retired', result: 'error', delivery: 'delivered' })
  const runs = Object.freeze([skipped, run('old', from - 1), failure, oldest].map(Object.freeze))
  const result = recent(snapshot(runs, { ok: false }), time + 12000)
  assert.deepEqual(result, {
    from, to: time, rows: [oldest, run('skip', time, { result: 'skipped', delivery: 'not-requested' }), failure],
    failed: [failure], delivered: 1, partial: false,
  })
  assert.equal(result.failed[0], result.rows[2])
  assert.deepEqual(destinations(result.rows[2], [{ sources: ['job:a'] }]), [])
  assert.deepEqual(frames(result.rows).map(f => f.start), [true, false, false, false])
  assert.deepEqual(rewind(result.rows, []).steps.map(s => s.rows.length), [1, 2])
})

test('select the newest 100 distinct usable finishes, then count only those shown', () => {
  const runs = Array.from({ length: 102 }, (_, i) => run(String(i), time - i, {
    result: i === 0 || i === 100 ? 'error' : 'ok', delivery: i >= 99 ? 'delivered' : 'unknown',
  }))
  const result = read([runs[0], ...runs.slice(50), ...runs.slice(0, 50)])
  assert.deepEqual(result.rows, runs.slice(0, 100).reverse())
  assert.deepEqual(result.failed, [runs[0]])
  assert.equal(result.delivered, 1)
  assert.equal(result.partial, true)
})

test('invalid records and post-snapshot finishes never displace usable evidence', () => {
  const good = run('good', time - 1)
  for (const bad of [null, {}, run('', time), run(' ', time), run('x', time, { job: '' }),
    run('x', time, { job: {} }), run('x', time, { id: 'x'.repeat(1000) }),
    run('x', time, { job: 'x'.repeat(1000) }), run('x', NaN), run('x', time - 0.1),
    run('x', time + 1), run('x', time, { result: 'constructor' }), run('x', time, { result: {} })]) {
    const r = read([good, bad])
    assert.deepEqual(r.rows, [good])
    assert.equal(r.partial, true)
  }
})

test('project only bounded scalar replay fields without coercing or copying private extras', () => {
  const secret = { toString() { throw Error('Do not coerce') } }
  const clean = run('r', time, { agent: 'ash', at: time - 100, result: 'error' })
  const source = Object.freeze({ ...clean, model: secret, get privateData() { throw Error('Do not read') } })
  const result = read([source])
  assert.deepEqual(result.rows, [clean])
  assert.notEqual(result.rows[0], source)
  for (const value of [secret, 'x'.repeat(2000), 'bad\nname', '<tag>']) {
    const r = read([run('r', time, { agent: value, name: value, at: value, delivery: value })])
    assert.deepEqual(r.rows, [run('r', time, { name: 'Schedule' })])
    assert.equal(r.partial, true)
  }
})

test('collapse identical copies; quarantine conflicting IDs and disputed same-job finishes in either order', () => {
  const a = run('a1', time, { result: 'error', delivery: 'delivered' })
  const sibling = run('b1', time, { job: 'b' })
  assert.deepEqual(read([a, { ...a, model: 'ignored' }]).rows, [a])
  for (const change of [{ job: 'other' }, { end: time - 1 }, { agent: 'ash' }, { at: time - 1 },
    { name: 'Different' }, { result: 'ok' }, { delivery: 'not-delivered' }, { result: null },
    { id: 'a2', result: 'ok' }, { id: 'a2', delivery: 'not-delivered' }]) {
    const other = { ...a, ...change }
    for (const runs of [[a, other, a, sibling], [sibling, other, a]]) {
      const r = read(runs)
      assert.deepEqual(r.rows, [sibling])
      assert.equal(r.partial, true)
      assert.deepEqual(r.failed, [])
      assert.equal(r.delivered, 0)
    }
  }
})

test('showroom includes real fictional morning finishes and the original 07:49 error', () => {
  const r = recent(showroomSnapshot(), showroomAt)
  assert.equal(r.partial, false)
  assert.equal(r.rows.length, 18)
  assert.equal(r.delivered, 15)
  assert.deepEqual(r.failed.map(x => x.end), [Date.UTC(2026, 11, 13, 7, 49)])
  assert.equal(r.rows.at(-1).end, showroomAt - 60000)
})

test('ambiguous roster or malformed peer cannot select a winner; unrelated finishes survive', () => {
  const a = run('a1', time)
  const b = run('b1', time, { job: 'b' })
  for (const result of [
    read([a, b], { jobs: [{ id: 'a' }, { id: 'a' }] }),
    read([a, b, { ...a, id: 'a2', result: 'invalid' }]),
    read([{ ...a, id: '', result: 'error' }, a, b]),
  ]) {
    assert.equal(result.partial, true)
    assert.deepEqual(result.rows, [b])
  }
})
