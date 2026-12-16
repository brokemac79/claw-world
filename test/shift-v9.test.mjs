import test from 'node:test'
import assert from 'node:assert/strict'
import { shift, training, outcome, destinations, frames, highlights } from '../hq/atelier/shift.js'
import { ledger } from '../world/client/loft/sample.js'
test('same fictional finishes as Classic regardless of machine time zone', () => {
  const a = shift(training(), true),
    b = shift(ledger.history, true)
  assert.equal(a.rows.length, 11)
  assert.equal(a.delivered, 9)
  assert.equal(a.failed.length, 1)
  const values = (rows) =>
    rows.map(({ name, end, at, result, delivery }) => [name, end, at, result, delivery])
  assert.deepEqual(values(a.rows), values(b.rows))
  assert.equal(a.failed[0].end, Date.UTC(2026, 11, 13, 7, 49))
  assert.equal(outcome(a.failed[0]).receipt, 'Not delivered')
  assert.ok(highlights([...a.rows, ...a.rows]).includes(a.failed[0]))
})
test('partial and missing are not empty; failures can have receipts; never manufacture starts', () => {
  assert.throws(() => shift(null))
  const h = { at: Date.now(), runs: [], complete: false }
  assert.ok(shift(h).partial)
  assert.ok(!shift({ ...h, complete: true }).partial)
  const r = { id: 'x', job: '123', result: 'error', delivery: 'delivered', end: shift(h).to }
  assert.equal(shift({ ...h, runs: [r, r] }).rows.length, 1)
  assert.deepEqual(outcome(r), { result: 'Failed', receipt: 'Delivered' })
  assert.equal(frames([r]).length, 1)
  const direct = { sources: ['job:123', 'planner'] }
  assert.deepEqual(destinations(r, [{ ...direct, hidden: true }, direct]), [direct])
})
import { daylight, storeys } from '../hq/atelier/house.js'
test('building follows floor order, pages and local lighting', () => {
  const rows = storeys([0, 1, 0, -1, 0, 0, 0].map((floor) => ({ floor })))
  assert.deepEqual(
    rows.map((s) => [s.floor, s.wing, s.row.length]),
    [
      [1, 0, 1],
      [0, 0, 4],
      [0, 1, 1],
      [-1, 0, 1],
    ],
  )
  assert.equal(daylight('Local', 6), false)
  assert.equal(daylight('Local', 7), true)
  assert.equal(daylight('Night', 12), false)
  assert.equal(daylight('Day', 23), true)
})
import { project, visual, copyRoom } from '../hq/atelier/visual.js'
import { room } from '../hq/atelier/catalogue.js'
test('one-room exhibit strips owner state, rejects extra fields and never applies default sources', () => {
  const original = room('operations')
  original.name = 'PRIVATE'
  original.sources.push('job:PRIVATE')
  original.theme = 'Bordeaux'
  const safe = project(original)
  assert.equal(JSON.stringify(safe).includes('PRIVATE'), false)
  assert.ok(!JSON.stringify(safe).includes(original.key))
  for (const extra of [
    { id: 'sample' },
    { source: null },
    { script: 'x' },
    { design: 'https://example.org' },
    { crew: 'unknown' },
    { name: 'secret' },
  ])
    assert.throws(() => visual({ ...safe, ...extra }))
  const r = copyRoom(safe)
  assert.notEqual(r.key, original.key)
  assert.equal(r.theme, original.theme)
  assert.deepEqual(r.sources, [])
})
