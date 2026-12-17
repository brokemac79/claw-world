import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { check, options } from '../scripts/hq-check.mjs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { collect, view, handover } from '../hq/atelier/events.js'
import { histories } from '../hq/atelier/incidents.js'
import { itinerary } from '../hq/atelier/rounds.js'

const now = Date.UTC(2026, 11, 15, 10)
const room = { sources: ['job:a'] }
const state = { time: now, ok: true, jobs: [{ id: 'a', name: 'Fixture' }] }
const fail = { job: 'a', id: '1', end: now - 5000, result: 'error' }
const pass = { ...fail, id: '2', end: now - 3000, result: 'ok', delivery: 'not-delivered' }
const latest = { ...fail, id: '3', end: now - 1000 }

function read(runs, overrides = {}, target = room) {
  const snapshot = { ...state, runs, ...overrides }
  const ledger = collect(snapshot, now)
  const light = view(target.sources, ledger)
  const [trace] = histories(light, ledger, snapshot, now)
  const tour = itinerary([target], ledger, now)
  return {
    light: light.state,
    pinned: !!(trace?.pinned && trace.current),
    recovered: trace?.status === 'Run recovered',
    brief: handover(ledger).summary,
    stops: tour.slice(1).map(s => s.title),
    intro: tour[0].text,
  }
}

function uncertain(rows, overrides) {
  const r = read(rows, overrides)
  assert.deepEqual(r.stops, [])
  assert.equal(r.light, 'unavailable')
  assert.equal(r.brief.priority, null)
  assert.equal(r.brief.failedLastRuns24h, null)
  assert.doesNotMatch(r.intro, /0 failure|null failure/)
  assert.ok(!r.pinned && !r.recovered)
}

test('later skipped or unknown outcomes cannot resurrect an older success or failure', () => {
  for (const result of ['skipped', 'new-status', undefined]) {
    uncertain([fail, pass, { ...latest, result }])
    uncertain([fail, { ...latest, result }])
  }
})
test('ties in result or receipt do not depend on input order', () => {
  for (const other of [{ ...latest, end: pass.end }, { ...pass, id:'3', delivery:'delivered' }]) {
    uncertain([fail, pass, other])
    uncertain([fail, other, pass])
  }
})
test('duplicate IDs cannot conceal conflicting results, times or attribution', () => {
  for (const other of [{ ...pass, result: 'error' }, { ...latest, id: pass.id }, { ...pass, job: 'b' }]) {
    uncertain([fail, pass, other])
    uncertain([fail, other, pass])
  }
  uncertain([fail, pass], { jobs: [...state.jobs, ...state.jobs] })
})
test('unordered or incomplete evidence never becomes an all-clear', () => {
  for (const row of [{ ...latest, end: null }, { ...latest, end: now+6000 }, { ...latest, id: undefined },
    { ...latest, job: undefined }, null]) uncertain([fail, pass, row])
  for (const rows of [null, undefined, {}, 'bad']) uncertain(rows)
})
test('stale, offline, malformed and orphaned readings cannot light a room', () => {
  for (const overrides of [{ time: now-75000 }, { offline: true }, { jobs: [null] }, { ok:'yes' }])
    uncertain([fail, pass], overrides)
  assert.notEqual(read([fail], {jobs:[]}, {sources:['planner']}).light, 'error')
  const old = read([{...fail, end:now-86400000}])
  assert.notEqual(old.light, 'error')
  assert.equal(old.brief.failedLastRuns24h, 0)
})
test('exact repeats collapse; execution and delivery stay separate', () => {
  const failed = read([fail, { ...fail }])
  assert.equal(failed.brief.failedLastRuns24h, 1)
  assert.ok(failed.pinned)
  const fixed = read([fail, pass, { ...pass }])
  assert.equal(fixed.light, 'completed')
  assert.deepEqual(fixed.stops, ['Back on track'])
  assert.ok(fixed.recovered && !fixed.pinned)
  assert.equal(fixed.brief.failedLastRuns24h, 0)
})
test('past disputes cannot prove recovery or hide a strictly newer failure', () => {
  const disputed = [fail, { ...fail, id:'other', result:'ok' }]
  const after = read([...disputed, pass])
  assert.ok(!after.stops.includes('Back on track') && !after.recovered)
  const failed = read([...disputed, latest])
  assert.equal(failed.light, 'error')
  assert.equal(failed.brief.priority, 'failed run')
  assert.equal(failed.brief.failedLastRuns24h, 1)
  assert.deepEqual(failed.stops, ['Latest run failed'])
  assert.ok(failed.pinned)
})
test('independent faults and session decisions keep their priority below the gateway', () => {
  const data = { jobs:[...state.jobs, {id:'b',name:'Other'}], activity:{ time:now, staff:[{id:'x',waiting:true}] } }
  const runs = [fail, pass, {...latest,result:'skipped'}]
  assert.equal(read(runs, data).brief.priority, 'decision')
  runs.push({...latest,id:'4',job:'b'})
  assert.equal(read(runs, data).brief.priority, 'failed run')
  assert.equal(read(runs, {...data,ok:false}).brief.priority,'gateway')
})

test('normalised CLI evidence reaches the real brief without last-write-wins', async t => {
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const port = String(probe.address().port)
  await new Promise(resolve => probe.close(resolve))
  const child = spawn(process.execPath, ['test/fixture-hq.mjs'], {
    env: { PORT: port, FIXTURE: 'conflicting-runs', SystemRoot: process.env.SystemRoot },
  })
  t.after(async () => {
    if (child.exitCode !== null) return
    const stopped = once(child, 'exit')
    child.kill()
    await stopped
  })
  await once(child.stdout, 'data')
  const brief = await check(options([], port), 5000)
  assert.equal(brief.fresh, true)
  assert.equal(brief.failedLastRuns24h, null)
  assert.equal(brief.priority, 'decision')
  assert.equal(brief.waitingSessions, 1)
})

test('invalid optional feeds cannot throw or override independent schedule evidence', () => {
  const broken = { source:'temporary', name:'Fixture', observed: now, events:[null] }
  const result = read([fail], {feeds:[broken],activity:{time:now,staff:[null]}})
  assert.equal(result.brief.priority, 'failed run')
  assert.equal(result.brief.waitingSessions, null)
  assert.equal(result.light, 'error')
  assert.equal(result.pinned, true)
})

test('a current failure stays visible beyond a missing older identity, never from an unlinked run', () => {
  const result = read([{ ...fail, id: undefined }, latest])
  assert.ok(result.pinned)
  assert.equal(result.brief.failedLastRuns24h, 1)
  assert.deepEqual(result.stops, ['Latest run failed'])
  const old = read([fail], { jobs:[] }, {sources:['planner']})
  assert.deepEqual(old.stops, [])
  assert.equal(old.light, 'unavailable')
})
