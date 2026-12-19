import test from 'node:test'
import assert from 'node:assert/strict'
import { bounds, homeTimes, checkAway } from '../hq/atelier/away.js'
import { collect } from '../hq/atelier/events.js'
import { showroomAt as now, showroomSnapshot } from '../hq/atelier/sample.js'
import { calendar } from '../snow-day/plan.mjs'

const check = (s, a = now, b = now + 900000) => checkAway(collect(s, now), s, now, a, b)

test('the first unambiguous failure points back to the same job once', () => {
  const sample = showroomSnapshot()
  const plan = check(sample)
  assert.equal(plan.due.length, 11)
  assert.deepEqual(plan.due.filter(r => r.failed).map(r => r.name), ['Release build'])
  assert.equal(check(sample, now - 3600000, now).finished.filter(j => j.failed).length, 1)
  const failure = sample.runs.find(r => r.result === 'error')
  sample.runs.push({ ...failure, id: 'other', result: 'ok' })
  assert.equal(check(sample).due.find(j => j.name === 'Release build').latest, null)
})
test('half-open windows, duplicate names, unknown starts and a bounded past', () => {
  const sample = { time: now, ok: true, runs: [], jobs: [60,60,10,75,0,null].map((m,i) => ({
    id: String(i), name: 'Schedule', next: m && now + m * 60000 })) }
  const span = check(sample, now + 3600000, now + 4500000)
  assert.deepEqual(span.due.map(r => r.name), ['Schedule · 1 of 6', 'Schedule · 2 of 6'])
  assert.equal(span.missing, 2)
  assert.equal(span.earlier, 1)
  assert.equal(check(sample, now - 87000000, now - 86000000).old, true)
  sample.jobs.push(sample.jobs[0])
  assert.match(check(sample).error, /Duplicate/)
})
test('a stale reading, missing gateway or partial page cannot give an all-clear', () => {
  const s = showroomSnapshot()
  for (const patch of [{ time: now - 75000 }, { time: now + 5001 }, { offline:true }, { ok:false }])
    assert.match(check({ ...s, ...patch }).error, /No fresh/)
  assert.equal(check({ ...s, jobsPartial:true }).partial, true)
  assert.equal(check({ ...s, runsPartial:true }).due.some(j => j.latest === 'completed'), false)
})
test('only the original Home schema yields a pair of floating times', () => {
  const home = calendar('20261221', { start: '14:18', end: '14:52' }, 'home')
  assert.deepEqual(homeTimes(home), { from: '2026-12-21T14:18', to: '2026-12-21T14:52' })
  for (const other of [home.replace('pickup','visit'), home.repeat(2), home + 'url',
    home.replaceAll('20261221', '20260231'), home.replace('T141800\r','T241800\r'),
    home.replace('CLASS:', 'URL:https://example.org\r\nCLASS:'),
    calendar('20261221', { start: '14:18', end: '14:52' }, 'work')]) {
    assert.equal(homeTimes(other), undefined)
  }
})
test('allow crossing midnight but reject invalid, ambiguous or skipped local time', () => {
  const tz = process.env.TZ
  try {
    process.env.TZ = 'America/New_York'
    assert.ok(bounds('2026-03-08T02:10','2026-03-08T04:10').error)
    assert.ok(bounds('2026-11-01T01:30','2026-11-01T02:30').error)
    assert.ok(bounds('2026-11-01T00:30','2026-11-01T02:30').error)
    assert.ok(bounds('2026-02-31T01:30','2026-02-31T02:30').error)
    assert.ok(bounds('2026-11-01T01:30','2026-11-01T02:30',true).a)
    assert.ok(bounds('2026-12-21T23:30','2026-12-22T00:30').a)
    assert.ok(bounds('2026-12-21T23:30','2026-12-23T00:30').error)
  } finally {
    if (tz) process.env.TZ = tz
    else delete process.env.TZ
  }
})
