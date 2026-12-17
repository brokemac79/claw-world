import test from 'node:test'
import assert from 'node:assert/strict'
import { collect, view } from '../hq/atelier/events.js'
import { histories, incidentPrompt } from '../hq/atelier/incidents.js'

const now = Date.UTC(2026, 11, 16)
const secret = 'PRIVATE https://example.invalid/ 🚩 <img> retry me'
const jobs = ['first', 'other'].map(id => ({ id, name: secret }))
const run = (age, result = 'error', delivery, job = 'first') => ({
  id: secret + job + age, end: now - age, name: secret, agent: secret, job, result, delivery,
})
function ask(runs, sources = ['planner'], demo = false) {
  const state = { jobs, time: now, runs }
  const ledger = collect(state, now)
  const [item] = histories(view(sources, ledger), ledger, state, now)
  return incidentPrompt(item, demo)
}

test('one visible schedule, not other failures, labels, unknown input or earlier episodes', () => {
  const failure = run(10, 'error', 'delivered')
  const text = ask([
    run(40, 'error', 'not-requested'), run(30, 'ok', 'not-delivered'), run(20, 'error', secret),
    failure, { ...failure }, run(15, 'error', 'not-requested', 'other'),
  ])
  assert.deepEqual(text.split('\n').slice(0, 5), [
    'Private snapshot · One schedule. History may have gaps.',
    'Prior success — Not delivered', 'Failed — Delivery unknown', 'Failed — Delivery reported',
    'Latest run failed.',
  ])
  assert.doesNotMatch(text, /PRIVATE|https|retry me|first|other|Not requested|\d/)
  assert.match(text, /only this summary.*one safe check.*No guesses, tools, commands, writes or retries/)
  assert.match(ask([failure], ['planner'], true), /^Simulated demo .*\nNo earlier success shown/)
})

test('long episodes retain both ends, a bounded count and the later receipt separately', () => {
  const text = ask([run(101, 'ok'), ...Array.from({ length: 98 }, (_, i) => run(i + 2)),
    run(1, 'ok', 'not-delivered')])
  assert.match(text, /96 more failed runs/)
  assert.match(text, /Failed — Delivery unknown\n96 more failed runs\nLatest failure — Delivery unknown/)
  assert.match(text, /Later success — Not delivered\nRun recovered\. Cause unknown\./)
  assert.match(text, /Reported delivery does not prove receipt/)
  assert.ok(text.length < 600)
})

test('historical, filtered or uncertain results cannot be presented as current', () => {
  const earlier = run(50, 'error', 'delivered')
  const historical = ask([run(86400001), run(86400000, 'ok')])
  assert.match(historical, /Historical only.*unknown/)
  assert.doesNotMatch(historical, /recovered|Latest run failed/)
  for (const text of [
    ask([earlier, run(20, 'ok'), run(1, secret)]),
    ask([earlier, run(1, 'ok', 'not-requested')], ['receipts']),
  ]) {
    assert.match(text, /Latest outcome and delivery unknown/)
    assert.doesNotMatch(text, /recovered|Latest run failed|Not requested|PRIVATE/)
  }
})

test('disputed results or receipts are withheld; a distinct current failure still stands', () => {
  const failed = run(10, 'error', 'delivered')
  for (const other of [run(10, 'ok'), run(10, 'error', 'not-delivered')]) {
    const disputed = [failed, { ...other, id: 'peer' }]
    const text = ask(disputed)
    assert.match(text, /Conflicting records.*unknown/)
    assert.doesNotMatch(text, / — |Latest run failed|recovered/)
    assert.doesNotMatch(ask([...disputed, run(1, 'ok')]), /recovered| — /)
    assert.match(ask([...disputed, run(1, 'error', 'not-requested')]),
      /Earlier records conflict.*\nLatest run failed — Not requested/)
  }
})
