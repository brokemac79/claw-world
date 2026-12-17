import assert from 'node:assert/strict'
import test from 'node:test'
import { collect, view, handover, attentionRoom } from '../hq/atelier/events.js'
import { sample } from '../hq/atelier/sample.js'

test('a room with competing jobs shows the same current problem as the agent brief', () => {
  const now = Date.now()
  const snapshot = sample(now)
  const sources = ['job:sample2', 'job:sample6', 'job:sample4', 'sessions', 'gateway']
  const room = { sources }
  const ledger = collect(snapshot, now)
  const { first } = handover(ledger)
  const selected = attentionRoom([room], first)
  assert.equal(selected, room)
  const result = view(selected.sources, ledger)
  assert.equal(result.state, 'error')
  assert.equal(result.top, first)
  assert.equal(result.active, 1)
  assert.ok(result.events.some(e => e.state === 'pending'))
  assert.equal(view(['job:sample2'], ledger).state, 'running')
  assert.equal(view(['planner'], ledger).top, first)
  assert.equal(view(['job:sample6', 'job:sample4'], ledger).top, first)
  assert.equal(view(['gateway', 'planner'], collect({ ...snapshot, ok: false }, now)).top.id, 'health')
})

test('a newer success restores normal priority and history remains chronological', () => {
  const now = Date.now()
  const snapshot = sample(now)
  const failure = snapshot.runs.find(r => r.result === 'error')
  snapshot.runs.push({ ...failure, id: 'recovered', end: now, result: 'ok', delivery: 'delivered' })
  const ledger = collect(snapshot, now)
  const jobs = ['job:sample6', 'job:sample2']
  assert.equal(view(jobs, ledger).state, 'running')
  assert.equal(view([...jobs, 'sessions'], ledger).state, 'pending')
  const history = view(['job:sample6'], ledger)
  assert.deepEqual(history.events.map(e => e.state), ['completed', 'error'])
  assert.equal(history.state, 'completed')
  assert.equal(view(jobs, collect(snapshot, now + 76000)).state, 'unavailable')
})
