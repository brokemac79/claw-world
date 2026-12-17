import test from 'node:test'
import assert from 'node:assert/strict'
import { sample, showroomAt, releaseAt } from '../hq/atelier/sample.js'
import { shift, training } from '../hq/atelier/shift.js'
import { collect, handover } from '../hq/atelier/events.js'
import { trace } from '../hq/voyage/trace.js'

test('the same 07:49 London failure is frozen before both of the later Tokyo checks', () => {
  const reading = sample(showroomAt)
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
  assert.equal(reading.runs.filter(run => run.job === failure.job).length, 1)
  assert.equal(reading.runs.some(run => run.end > showroomAt), false)
})
