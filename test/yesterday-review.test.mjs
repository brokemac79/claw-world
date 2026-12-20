import test from 'node:test'
import assert from 'node:assert/strict'
import { dayBook, dayHandover } from '../hq/atelier/yesterday.js'

process.env.TZ = 'Europe/London'
const hour = 3600000
const midnight = +new Date(2030, 0, 3)
const now = midnight + 12 * hour
const jobs = ['left', 'right'].map(id => ({ id, name: 'Private marker' }))
const run = (id, offset, result, delivery = 'unknown', job = 'left') => ({
  id, end: midnight + offset * hour, result, delivery, job, name: 'Sensitive', agent: 'secret',
})
const failed = run('first', -6, 'error', 'not-delivered')
const success = run('next', 0, 'ok', 'delivered')
const book = (runs, extra = {}, at = now) => dayBook({ jobs, runs, time: at, ok: true, ...extra }, at,
  [{ name: 'Hidden', hidden: true, sources: ['job:left'] },
   { name: 'Private space', sources: ['job:left','job:right'] }])

test('latest yesterday failure per schedule, even for shared names, retries and cross-midnight receipts', () => {
  const second = run('second', -1, 'error', 'not-requested')
  const b = book([success, second, run('other', -1, 'error', 'delivered', 'right'), failed, second])
  assert.equal(b.failed.length, 3)
  assert.deepEqual(b.issues.map(i => [i.row.id, i.count, i.verdict, i.last.delivery]), [
    ['other', 1, 'error', 'delivered'], ['second', 2, 'ok', 'delivered'],
  ])
  assert.match(b.issues[0].row.title, /2 of 2/)
  assert.match(b.issues[1].row.title, /1 of 2/)
  assert.equal(b.issues[1].row.linked.length, 1)
  assert.equal(b.issues[1].last.end, midnight)
  assert.equal(b.issues[1].row.delivery, 'not-requested')
  assert.equal(b.rows.length, 3)
})

test('failure after a success wins; a skip, dispute, missing schedule or incomplete success cannot settle recovery', () => {
  const later = run('final', 1, 'error', 'unknown')
  const item = book([failed, success, later]).issues[0]
  assert.equal(item.verdict, 'error')
  assert.equal(item.success.id, success.id)
  assert.equal(item.last.id, later.id)
  for (const b of [
    book([failed, success, run('last', 2, 'skipped')]),
    book([failed, success, { ...success, result: 'error', id: 'tie' }]),
    book([failed, success, { ...success, delivery: 'not-delivered' }]),
    book([failed, success, run('last', 1, 'unclear')]),
    book([failed, success, null]), book([failed, success], { jobs: [] }),
    book([failed, success], { jobsPartial: true }), book([failed, success], { runsPartial: true }),
    book([run('old', -12, 'error')]),
  ]) assert.equal(b.issues[0].verdict, 'unknown')
  assert.equal(book([failed], { runsPartial:true }).issues[0].verdict, 'error')
  assert.equal(book([failed, success], { jobs: [...jobs, jobs[0]] }).issues.length, 0)
})

test('handover is aggregate-only, distinguishes all receipt states and includes cap and missing history', () => {
  const runs = [failed, success, ...Array.from({length: 98}, (_, i) => run('other'+i, i/100, 'ok', 'unknown', 'right'))]
  const text = dayHandover(book(runs))
  assert.match(text, /Partial snapshot.*100/)
  assert.match(text, /Last failure per schedule: 1 not delivered/)
  assert.match(text, /Recoveries: 1 delivery reported/)
  assert.doesNotMatch(text, /left|right|Private|marker|first|secret|Sensitive|next|https?:|\d\d:\d\d|2030|Hidden/)
  const labels = ['delivered', 'not-delivered', 'not-requested', 'unknown']
  const reports = labels.map(delivery => dayHandover(book([failed, { ...success, delivery }])))
  assert.equal(new Set(reports).size, 4)
  for (const r of reports) assert.match(r, /1 recovered/)
  assert.match(dayHandover(book([])), /gaps possible/)
  assert.match(dayHandover(book([failed], { time:now-75000 })), /unknown/)
  assert.equal(book([failed], { time:midnight-1 }, midnight), null)
})

test('on a 25-hour day an early success is visible evidence, not a current recovery', () => {
  const today = +new Date(2026, 9, 25)
  const failure = { ...failed, end: today - hour }
  const at = today + 24.5 * hour
  const item = book([failure, { ...success, end: today }], {}, at).issues[0]
  assert.equal(item.verdict, 'unknown')
  assert.equal(item.success?.end, today)
})
