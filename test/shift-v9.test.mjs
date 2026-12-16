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

import { sample, londonStarter } from '../hq/atelier/sample.js'
import { wings } from '../hq/atelier/wings.js'
test('showroom uses six real fixture bindings, with no fallback when removed', () => {
  const rooms = londonStarter()
  assert.equal(rooms.length, 17)
  assert.deepEqual(
    wings(rooms)[0].decks.map((d) => d.rooms.length),
    [2, 3, 8, 4],
  )
  const { rows } = shift(training(), true)
  const jobs = sample().jobs
  for (const r of rows) assert.equal(jobs.find((j) => j.id === r.job)?.name, r.name)
  assert.deepEqual(
    rows.map((r) => destinations(r, rooms)[0].type),
    [
      'weather',
      'research',
      'engineering',
      'research',
      'engineering',
      'home',
      'library',
      'weather',
      'comms',
      'research',
      'engineering',
    ],
  )
  rooms.find((r) => r.type === 'engineering').sources = []
  // Broad feeds remain, but never silently restore the missing assignment.
  assert.deepEqual(
    destinations(rows.at(-1), rooms).map((r) => r.type),
    ['scheduler', 'maintenance', 'mailroom'],
  )
})
test('overlaps, missing or invalid starts and stable ties play chronologically', () => {
  const a = { id: 'a', at: 3, end: 5 },
    b = { id: 'b', at: 2, end: 13 }
  assert.deepEqual(
    frames([a, b]).map((f) => f.time),
    [2, 3, 5, 13],
  )
  const tied = frames([
    { id: 'c', at: 5, end: 13 },
    a,
    b,
    { id: 'd', end: 5 },
    { id: 'e', at: 5, end: 5 },
    { id: 'f', at: 7, end: 5 },
  ])
  assert.deepEqual(
    tied.map((f) => [f.time, f.r.id, f.start]),
    [
      [2, 'b', true],
      [3, 'a', true],
      [5, 'a', false],
      [5, 'd', false],
      [5, 'e', false],
      [5, 'f', false],
      [5, 'c', true],
      [13, 'c', false],
      [13, 'b', false],
    ],
  )
})
test('faults and receipts never give away an outcome at a recorded start', () => {
  const rooms = [{ sources: ['faults'] }, { sources: ['receipts'] }]
  const failed = shift(training(), true).failed[0]
  assert.deepEqual(destinations(failed, rooms, true), [])
  assert.deepEqual(destinations(failed, rooms), rooms)
})

import { levelAt, streetHeight } from '../hq/atelier/house.js'
test('both wings follow the angled floors, rooftop sign and street are not hit targets', () => {
  for (const x of [195, 488, 640, 792, 1085]) {
    assert.equal(levelAt(x, 246, 2), 0)
    assert.equal(levelAt(x, 408, 2), 1)
    assert.equal(levelAt(x, streetHeight(2) - 180, 2), -1)
  }
  assert.equal(levelAt(640, 112, 2), -1)
  assert.equal(levelAt(64, 255, 2), -1)
})

import { playbackMs } from '../hq/atelier/shift.js'
test('duration ends at the last cue, including finish-only shifts', () => {
  assert.equal(playbackMs(highlights(shift(training(), true).rows)), 41800)
  assert.equal(playbackMs([{ end: 1 }]), 0)
  assert.equal(playbackMs([{ end: 1 }, { end: 2 }]), 3200)
  assert.equal(playbackMs([{ at: 1, end: 2 }]), 1800)
})

test('district projects visible instance keys once, even with hidden duplicates and overflow', () => {
  const all = Array.from({ length: 100 }, (_, i) => ({
    key: 'k' + i,
    floor: i < 20 ? 0 : (i % 26) - 1,
    hidden: i % 9 === 0,
  }))
  const pages = wings(all)
  const keys = pages.flatMap((p) => p.faces.flat(2)).filter(Boolean)
  assert.deepEqual(
    keys.sort(),
    all
      .filter((r) => !r.hidden)
      .map((r) => r.key)
      .sort(),
  )
  for (const p of pages) for (const d of p.decks) assert.ok(d.rooms.every((r) => r.floor === d.floor))
  assert.deepEqual(wings([]), [])
  const rooms = londonStarter()
  const byKey = (k) => rooms.find((r) => r.key === k)?.type || null
  assert.deepEqual(
    wings(rooms)[0].faces.map((f) => f.flat().map(byKey)),
    [
      ['infrastructure', null, 'power', null, null, 'storage', null, 'maintenance'],
      ['gateway', 'scheduler', 'agents', 'mailroom', 'servers', 'library', 'engineering', 'home'],
      ['research', null, 'studio', null, 'comms', null],
      ['satellite', null, null, 'weather'],
    ],
  )
})
