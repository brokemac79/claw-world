import test from 'node:test'
import assert from 'node:assert/strict'
import { showroomSnapshot, showroomAt, releaseAt, londonStarter } from '../hq/atelier/sample.js'
import { shift, training } from '../hq/atelier/shift.js'
import { histories, incidentPrompt } from '../hq/atelier/incidents.js'
import { itinerary } from '../hq/atelier/rounds.js'
import { collect, handover, view } from '../hq/atelier/events.js'
import { trace } from '../hq/voyage/trace.js'

test('the same 07:49 London failure is frozen before both of the later Tokyo checks', () => {
  const reading = showroomSnapshot()
  const { summary, first } = handover(collect(reading, showroomAt))
  const shiftData = training()
  const history = shift(shiftData, true)
  assert.equal(shiftData.at, showroomAt)
  assert.equal(shiftData.at, Date.parse('2026-12-13T08:12:00Z'))
  assert.equal(releaseAt, Date.parse('2026-12-13T07:49:00Z'))
  assert.equal(history.failed.length, 1)
  const [failure] = history.failed
  assert.equal(failure.end, releaseAt)
  assert.equal(failure.end, first.at)
  assert.ok(first.keys.includes('job:' + failure.job))
  assert.equal(failure.delivery, first.delivery)
  assert.equal(first.delivery, trace[0].tokyo)
  assert.equal(first.at, trace[0].at)
  assert.equal(first.state, 'error')
  assert.equal(summary.failedLastRuns24h, 1)
  assert.ok(trace[0].at < shiftData.at && shiftData.at < trace[1].at && trace[1].at < trace[2].at)
  const releases = reading.runs.filter(run => run.job === failure.job)
  assert.deepEqual(releases.map(r => [new Date(r.end).toISOString().slice(11, 16), r.result, r.delivery]), [
    ['23:50', 'ok', 'delivered'], ['02:06', 'ok', 'delivered'], ['07:49', 'error', 'not-delivered'],
  ])
  assert.equal(reading.runs.some(run => run.end > showroomAt), false)
})

test('Find, Activity, Ask and the morning tour share one night without duplicate runs', () => {
  const reading = showroomSnapshot()
  const { runs } = reading
  assert.equal(runs.length, 18)
  assert.equal(new Set(runs.map(r => r.id)).size, runs.length)
  assert.deepEqual(shift({ at: reading.time, complete: true, runs }, true), shift(training(), true))
  for (const run of runs) {
    const job = reading.jobs.find(j => j.id === run.job)
    assert.equal(job.name, run.name)
    assert.equal(job.agent, run.agent)
  }
  const ledger = collect(reading, showroomAt)
  const room = view(['job:sample6'], ledger)
  const [item] = histories(room, ledger, reading, showroomAt)
  assert.equal(item.failure, handover(ledger).first)
  assert.equal(item.before.at, Date.parse('2026-12-13T02:06:00Z'))
  assert.equal(item.failed.length, 1)
  assert.ok(item.current && item.pinned && !item.conflict)
  const prompt = incidentPrompt(item, true)
  assert.match(prompt, /Prior success — Delivery reported\nFailed — Not delivered/)
  assert.doesNotMatch(prompt, /02:06|07:49|Release build|sample6|ash/)
  const stops = itinerary(londonStarter(), ledger, showroomAt)
  assert.deepEqual(stops.map(x => x.room?.type), [undefined, 'studio', 'agents', 'engineering'])
  runs[0].name = 'changed'
  reading.agents.length = 0
  assert.equal(training().runs[0].name, 'Weather brief')
  assert.equal(showroomSnapshot().runs[0].name, 'Weather brief')
  assert.equal(showroomSnapshot().agents.length, 3)
})
