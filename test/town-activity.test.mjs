import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { spawn } from 'node:child_process'
import { privateView } from '../hq/town/activity.mjs'

const ids = 'engineering agents mailroom library scheduler home servers gateway research comms studio satellite weather infrastructure power storage maintenance'.split(' ')
const modes = ['idle', 'running', 'delivered', 'not-delivered', 'error', 'stale']
const now = Date.now()
const staff = (id, helper = false, waiting = false) => ({
  id, helper, waiting, role: 'PRIVATE', agent: 'PRIVATE', model: '<PRIVATE>', since: now - 10000,
})
const activity = { time: now, sessions: 0, helpers: 0, queued: 0, staff: [] }
const chat = { ...activity, sessions: 1, staff: [staff('PRIVATE-chat', false, true)] }
const base = { serverTime: now, time: now - 100, ok: true, offline: false, activity,
  jobs: [], runs: [], jobsPartial: false, runsPartial: false, signals: {} }
const job = { id: 'PRIVATE-build', name: 'GitHub build PRIVATE', agent: 'PRIVATE' }
const failed = { job: job.id, id: 'PRIVATE-run', name: '<PRIVATE>', end: now - 120000, result: 'error', delivery: 'delivered' }
const done = { ...failed, id: 'PRIVATE-new', end: now - 60000, result: 'ok', delivery: 'not-delivered' }
const mixed = { ...base, jobs: [job], runs: [failed], activity: chat }

function read(input) {
  const v = privateView(input)
  assert.deepEqual(Object.keys(v).sort(), ['alert', 'focus', 'fresh', 'partial', 'recent', 'rooms', 'summary'])
  assert.equal(typeof v.fresh, 'boolean')
  assert.equal(typeof v.partial, 'boolean')
  assert.ok(ids.includes(v.focus))
  assert.ok(typeof v.summary === 'string' && v.summary.length > 0 && v.summary.length <= 35)
  if (v.alert !== null) {
    assert.deepEqual(Object.keys(v.alert).sort(), ['id', 'label'])
    assert.equal(v.focus, v.alert.id)
    assert.ok(v.alert.label.length > 0 && v.alert.label.length <= 24)
  }
  assert.deepEqual(Object.keys(v.rooms).sort(), [...ids].sort())
  for (const r of Object.values(v.rooms)) {
    assert.deepEqual(Object.keys(r).sort(), ['active', 'mode', 'note', 'state', 'task', 'when'])
    assert.ok(modes.includes(r.mode) && Number.isSafeInteger(r.active) && r.active >= 0)
    for (const k of ['state', 'task', 'note', 'when']) assert.ok(typeof r[k] === 'string' && r[k].length)
  }
  assert.ok(Array.isArray(v.recent) && v.recent.length <= 6)
  for (const item of v.recent) {
    assert.deepEqual(Object.keys(item).sort(), ['id', 'task', 'when'])
    assert.ok(ids.includes(item.id) && typeof item.task === 'string' && typeof item.when === 'string')
  }
  assert.doesNotMatch(JSON.stringify(v), /PRIVATE|[<>]|https?:|GitHub|digest|telegram|\.mjs/i)
  return v
}

test('no data, stale or offline cannot claim an outage, work, success or old alerts', () => {
  for (const s of [null, {}, { ...mixed, offline: true }, { ...mixed, stale: true }, { ...mixed, time: now - 75000 },
    { ...mixed, serverTime: now - 80000 }, { ...mixed, time: now + 60000 }, { ...mixed, ok: 'true', activity: null }]) {
    const v = read(s)
    assert.ok(!v.fresh && v.partial)
    assert.equal(v.alert, null)
    assert.deepEqual(v.recent, [])
    assert.ok(Object.values(v.rooms).every(r => r.mode === 'stale' && r.active === 0))
  }
  assert.equal(read({ offline: true, gatewayDownAt: now }).alert.id, 'gateway')
  assert.equal(read({ offline: true, gatewayDownAt: now - 75000 }).alert, null)
})

test('malformed or future finishes cannot throw, hide uncertainty or become the current failure', () => {
  for (const patch of [{ id: { toString: 1 } }, { end: now + 2000 }, { end: now }, { id: null }]) {
    const v = read({ ...mixed, runs: [{ ...failed, ...patch }] })
    assert.ok(v.partial)
    assert.equal(v.alert.id, 'agents')
    assert.equal(v.rooms.maintenance.mode, 'stale')
    assert.equal(v.recent.length, 1)
  }
  assert.ok(read({ ...base, partial: true }).partial)
  assert.ok(read({ ...base, activity: { ...chat, stale: true } }).partial)
})

test('chat only, helpers, queue and permission without GitHub or schedules', () => {
  const quiet = read(base)
  assert.ok(quiet.fresh && !quiet.partial && !quiet.alert)
  assert.deepEqual(quiet.recent, [])
  const busy = read({ ...base, activity: { ...chat, sessions: 2, helpers: 1, queued: 4,
    staff: [...chat.staff, staff('PRIVATE-b'), staff('PRIVATE-c', true)] } })
  assert.equal(busy.summary, '2 chats · 1 helper')
  assert.equal(busy.alert.id, 'agents')
  assert.match(busy.rooms.agents.task, /1 awaiting permission/)
  assert.equal(busy.rooms.agents.active, 3)
  assert.equal(busy.rooms.satellite.active, 2)
  assert.equal(busy.rooms.infrastructure.state, '4 queued')
  assert.equal(busy.recent[0].id, 'agents')
  const queue = read({ ...base, activity: { ...activity, queued: 100 } })
  assert.equal(queue.alert, null)
  assert.equal(queue.rooms.agents.active, 0)
  assert.match(queue.summary, /100 queued/)
})

test('missing or inconsistent activity is not zero and cannot fabricate permission', () => {
  for (const a of [null, undefined, { ...chat, time: now - 25000 }, { ...chat, sessions: 2 },
    { ...chat, queued: 'PRIVATE' }, { ...chat, staff: [null] }, { ...chat, staff: [staff('a', false, 'false')] },
    { ...chat, sessions: 2, staff: [...chat.staff, ...chat.staff] }]) {
    const v = read({ ...base, activity: a })
    assert.ok(v.fresh && v.partial && !v.alert)
    assert.equal(v.rooms.agents.mode, 'stale')
    assert.match(v.summary, /unknown/i)
    assert.equal(read({ ...mixed, activity: a }).alert.id, 'engineering')
  }
})

test('gateway before failure before permission; execution and delivery are independent', () => {
  const down = read({ ...mixed, ok: false })
  assert.equal(down.alert.id, 'gateway')
  assert.equal(down.rooms.engineering.mode, 'error')
  assert.equal(down.rooms.mailroom.mode, 'delivered')
  const v = read(mixed)
  assert.equal(v.alert.id, 'engineering')
  assert.equal(v.rooms.maintenance.mode, 'error')
  assert.match(v.rooms.agents.task, /permission/)
  const recovered = read({ ...mixed, runs: [done, failed] })
  assert.equal(recovered.alert.id, 'agents')
  assert.equal(recovered.rooms.mailroom.mode, 'not-delivered')
  assert.equal(recovered.rooms.engineering.mode, 'not-delivered')
  assert.match(recovered.rooms.engineering.task, /completed/)
  for (const delivery of ['not-requested', 'PRIVATE', undefined, null]) {
    const r = read({ ...mixed, runs: [{ ...done, delivery }] })
    assert.ok(!['delivered', 'not-delivered'].includes(r.rooms.mailroom.mode))
  }
})

test('partial, tied, invalid or orphaned runs cannot give false success or resurrect a fault', () => {
  for (const flags of [{ jobsPartial: true }, { runsPartial: true }]) {
    const partial = read({ ...mixed, ...flags })
    assert.ok(partial.fresh && partial.partial)
    assert.equal(partial.alert.id, 'engineering')
    assert.match(partial.rooms.maintenance.task, /At least 1/)
    assert.equal(read({ ...mixed, runs: [done], ...flags }).rooms.maintenance.mode, 'stale')
  }
  for (const runs of [[failed, { ...done, end: failed.end }], [failed, { ...done, id: failed.id }],
    [failed, { ...done, result: 'skipped' }], [failed, { ...done, result: 'PRIVATE' }],
    [failed, { ...done, end: null }], [failed, { ...done, delivery: 'delivered' }, done]]) {
    const v = read({ ...mixed, runs })
    assert.ok(v.partial)
    assert.equal(v.alert.id, 'agents')
    assert.equal(v.rooms.maintenance.mode, 'stale')
    assert.notEqual(v.rooms.mailroom.mode, 'delivered')
  }
  assert.equal(read({ ...mixed, jobs: [] }).alert.id, 'agents')
  assert.equal(read({ ...mixed, jobs: [job, job] }).alert.id, 'agents')
  assert.equal(read({ ...mixed, runs: [{ ...failed, end: now - 86400000 }] }).alert.id, 'agents')
  const repeated = read({ ...mixed, runs: [failed, failed] })
  assert.equal(repeated.rooms.maintenance.task, '1 failed schedule')
})

test('group by current schedule identity only; never return names, raw identifiers, labels or activity content', () => {
  const jobs = [job, { ...job, id: 'PRIVATE-b', active: now - 5000 },
    { id: 'PRIVATE-c', name: 'Home energy PRIVATE', active: now - 8500 }]
  const s = { ...mixed, jobs, theme: 'PRIVATE', instanceKey: 'PRIVATE', content: '<PRIVATE>',
    feeds: [{ label: 'PRIVATE', events: [{ label: 'PRIVATE' }] }], personal: { github: 'PRIVATE' },
    host: { ram: 42, load: 'PRIVATE' }, signals: { hardwareAt: now, hardware: { disk: 70, watts: 9 } } }
  const original = structuredClone(s)
  const v = read(s)
  assert.deepEqual(s, original)
  assert.equal(v.rooms.scheduler.active, 2)
  assert.equal(v.rooms.engineering.active, 1)
  assert.equal(v.rooms.home.active, 1)
  assert.equal(v.rooms.servers.state, '42% RAM')
  assert.equal(v.rooms.storage.state, '70% used')
  assert.equal(v.rooms.power.state, '9 W')
  assert.equal(read({ ...s, signals: { ...s.signals, hardwareAt: now - 60000 } }).rooms.power.mode, 'stale')
  for (const name of ['GitHub weather', '<PRIVATE> GitHub', 'PRIVATE', null])
    assert.equal(read({ ...mixed, jobs: [{ ...job, name }] }).alert.id, 'maintenance')
})

test('recent contains six newest observations in order and does not assume full coverage', () => {
  const runs = Array.from({ length: 100 }, (_, i) => ({ ...done, id: 'PRIVATE-' + i, end: now - (i + 1) * 60000 }))
  const v = read({ ...base, jobs: [job], runs: runs.reverse() })
  assert.ok(v.partial)
  assert.equal(v.recent.length, 6)
  assert.deepEqual(v.recent.map(r => r.when), ['1m ago', '2m ago', '3m ago', '4m ago', '5m ago', '6m ago'])
})

test('private loopback /state with the repository synthetic CLI, real job hashes and no real sensors', async t => {
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const PORT = String(probe.address().port)
  await new Promise(resolve => probe.close(resolve))
  const env = { PORT, PATH: '' }
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot
  const child = spawn(process.execPath, ['test/fixture-hq.mjs'], { env, timeout: 12000, windowsHide: true })
  const stopped = once(child, 'close')
  t.after(async () => { child.kill(); await stopped })
  await once(child.stdout, 'data')
  const state = async () => (await fetch('http://127.0.0.1:' + PORT + '/state', { redirect: 'error', signal: AbortSignal.timeout(3000) })).json()
  await state() // kick off the non-blocking activity read
  const s = await state()
  assert.equal(s.jobs.length, 3)
  assert.equal(s.activity.staff.length, 1)
  const v = read(s)
  assert.ok(v.fresh && !v.partial)
  assert.equal(v.alert.id, 'engineering')
  assert.equal(v.rooms.scheduler.active, 1)
  assert.equal(v.rooms.mailroom.mode, 'delivered')
  assert.match(v.rooms.agents.task, /permission/)
  for (const row of [...s.jobs, ...s.runs, ...s.activity.staff]) assert.ok(!JSON.stringify(v).includes(row.id))
})
