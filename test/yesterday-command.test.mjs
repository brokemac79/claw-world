import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { instance } from '../hq/instance.mjs'
import { dayBook, dayHandover } from '../hq/atelier/yesterday.js'

const html = readFileSync(new URL('../hq/atelier/index.html', import.meta.url), 'utf8')
const marker = 'PRIVATE'
const midnight = Date.UTC(2027, 0, 12)
const now = midnight + 3600000
const jobs = ['A', 'B', 'C', 'D'].map(id => ({ id: marker + id, name: marker }))
const run = (id, job, end, result, delivery = 'unknown') => ({
  id: marker + id, job: marker + job, name: marker, agent: marker, end, result, delivery, error: marker,
})
const failure = run(1, 'A', midnight - 1, 'error', 'not-delivered')
const success = run(2, 'A', midnight, 'ok', 'not-delivered')
const snapshot = (runs, extra) => ({ time: now, serverTime: now, ok: true, jobs, runs, host: marker, ...extra })

async function fixture(t) {
  const f = { html, state: snapshot([]), paths: [] }
  const server = createServer((req, res) => {
    assert.equal(req.method, 'GET')
    assert.equal(req.headers.host, '127.0.0.1:' + f.port)
    f.paths.push(req.url)
    if (req.url === f.redirect) return res.writeHead(302, { Location: '/' + marker }).end()
    if (req.url === '/atelier') return res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }).end(f.html)
    if (req.url !== '/state') return res.writeHead(404).end(marker)
    res.writeHead(200, { 'Content-Type': f.type || 'application/json' })
    if (f.slow) return res.write('{')
    res.end(f.raw ?? JSON.stringify(f.state))
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  f.port = String(server.address().port)
  t.after(() => { server.closeAllConnections(); server.close() })
  return f
}

async function call(f, { args = [], env = {}, clock = now, code = 0, reads = 2 } = {}) {
  f.paths.length = 0
  const settings = { PATH: '', PORT: f.port, TZ: 'UTC', ...env }
  if (process.env.SystemRoot) settings.SystemRoot = process.env.SystemRoot
  const child = spawn(process.execPath, [
    '--import', 'data:text/javascript,' + encodeURIComponent('Date.now = () => ' + clock),
    'scripts/yesterday.mjs', ...args,
  ], { env: settings, timeout: 10000, windowsHide: true })
  let out = '', err = ''
  child.stdout.on('data', b => { out += b })
  child.stderr.on('data', b => { err += b })
  const [exit, signal] = await once(child, 'close')
  assert.equal(signal, null)
  assert.equal(exit, code)
  assert.equal(err, '')
  assert.deepEqual(f.paths, ['/atelier', '/state'].slice(0, reads))
  assert.doesNotMatch(out, /PRIVATE|[a-f0-9]{24}|127\.0|localhost|https?:|\/state|\d{13}|\d\d:\d\d|Error|node:/)
  if (args.at(-1) === '--brief') return out
  const data = JSON.parse(out)
  assert.equal(out, JSON.stringify(data) + '\n')
  if (code) assert.deepEqual(data, { status: 'unknown', counts: null, handover: dayHandover(null) })
  else assert.equal(data.status, 'fresh')
  return data
}

test('same UI handover, repeated failures, namesakes, skip, unknown status and separate delivery', async t => {
  const f = await fixture(t)
  f.state = snapshot([success, failure, failure, run(3, 'A', midnight - 2, 'error'),
    run(4, 'B', midnight - 3, 'error', 'delivered'), run(5, 'C', midnight - 4, 'error'),
    run(6, 'C', now - 1, 'skipped'), run(7, 'B', midnight - 5, 'skipped', 'not-requested')])
  const data = await call(f)
  assert.deepEqual(data.counts, {
    finishes: 5, schedules: 3, failed: 4, skipped: 1, failedSchedules: 3, latestFailed: 1,
    recovered: 1, unknown: 1, notDelivered: 1, deliveryUnknown: 2,
  })
  assert.equal(data.unseen, 1)
  assert.equal(data.coverage, 'snapshot')
  assert.match(data.handover, /Recoveries: 1 not delivered/)
  assert.match(data.handover, /does not confirm receipt/)
  assert.match(data.handover, /1 listed with no visible finish/)
  assert.equal(data.capped, false)
  assert.equal(await call(f, { args: ['--brief'] }), data.handover.replaceAll('\n', ' ') + '\n')
  assert.equal(await call(f, { args: ['--zone', 'bad', '--brief'], code: 1, reads: 0 }), dayHandover(null) + '\n')
  // Use the same local calendar for the independent UI call.
  const localMidnight = new Date(2027, 0, 12).getTime()
  const delta = localMidnight - midnight
  const state = { ...f.state, time: now + delta, runs: f.state.runs.map(r => ({ ...r, end: r.end + delta })) }
  assert.ok(data.handover.startsWith(dayHandover(dayBook(state, state.time, []))))
})

test('no history is not inactivity; unknown coverage, ties and partial evidence cannot settle a recovery', async t => {
  const f = await fixture(t)
  const empty = await call(f)
  assert.equal(empty.counts.finishes, 0)
  assert.equal(empty.unseen, 4)
  assert.match(empty.handover, /not proof of inactivity/)
  for (const extra of [{ jobsPartial: true }, { runsPartial: true }, { jobs: [] },
    { runs: [failure, success, run(9, 'A', midnight, 'error')] }]) {
    f.state = snapshot([failure, success], extra)
    const data = await call(f)
    assert.equal(data.counts.unknown, 1)
    assert.equal(data.counts.recovered, 0)
    if (extra.jobsPartial) {
      assert.equal(data.unseen, null)
      assert.match(data.handover, /coverage unknown/)
    }
  }
  f.state = snapshot(Array.from({ length: 100 }, (_, i) => run(i, 'A', midnight - i - 1, 'ok')))
  const cap = await call(f)
  assert.equal(cap.coverage, 'partial')
  assert.ok(cap.capped)
  assert.equal(cap.counts.finishes, cap.limit)
  assert.match(cap.handover, /Latest 100/)
})

test('machine zone by default; explicit UK calendar covers both short and long days, excluding today', async t => {
  const f = await fixture(t)
  for (const [start, hours] of [['2026-03-29T00:00Z', 23], ['2026-10-24T23:00Z', 25]]) {
    const from = Date.parse(start), until = from + hours * 3600000, clock = until + 12 * 3600000
    f.state = snapshot([from - 1, from, until - 1, until].map((end, i) =>
      run(i, 'A', end, ['error', 'ok', 'skipped', 'error'][i])), { time: clock, serverTime: clock })
    const local = await call(f, { clock, env: { TZ: 'Europe/London' } })
    const london = await call(f, { clock, args: ['--zone', 'Europe/London'] })
    assert.deepEqual(local, london)
    assert.equal(london.counts.finishes, 2)
    assert.equal(london.counts.failed, 0)
    assert.equal(london.counts.skipped, 1)
    // UTC includes the next local midnight in spring, and omits the first
    // hour of the London day in autumn.
    const utc = await call(f, { clock })
    assert.equal(utc.counts.finishes, hours === 23 ? 3 : 1)
    assert.equal(utc.counts.failed, hours === 23 ? 1 : 0)
    assert.equal(utc.counts.skipped, 1)
  }
})

test('one HQ only: reject the wrong shell before /state and a substituted snapshot after it', async t => {
  const a = await fixture(t), b = await fixture(t)
  const env = { HQ_OPENCLAW_PROFILE: marker, HQ_INSTANCE: marker + 'alias' }
  const { key } = instance(env)
  b.html = html.replace('<html ', '<html data-hq="' + key + '" data-label="' + marker + '" ')
  b.state = snapshot([failure], { instanceKey: key })
  assert.equal((await call(b, { env })).counts.failed, 1)
  await call(a, { env, code: 1, reads: 1 })
  await call(b, { code: 1, reads: 1 })
  b.state.instanceKey = 'different'
  await call(b, { env, code: 1 })
  for (const attr of ['data-demo', 'data-rescue="1"', 'data-hq="wrong"']) {
    a.html = html.replace('<html ', '<html ' + attr + ' ')
    await call(a, { code: 1, reads: 1 })
  }
})

test('bad configuration or arguments never reach an HQ', async t => {
  const f = await fixture(t)
  for (const args of [['--demo'], ['--profiles', marker], ['--zone'], ['--zone', marker],
    ['--zone', '+01:00'], ['--zone', 'Europe/Nowhere'], ['--zone', 'UTC', '--zone', 'UTC']])
    await call(f, { args, code: 1, reads: 0 })
  for (const env of [{ npm_config_demo: 'true' }, { npm_config_zone: 'UTC' }, { npm_config_port: '1' },
    { HQ_OPENCLAW_PROFILE: marker, OPENCLAW_PROFILE: 'other' }, { PORT: '1023' }, { PORT: f.port + '.0' }])
    await call(f, { env, code: 1, reads: 0 })
})

test('offline, stale, replayed server clock, future and yesterday readings return no counts', async t => {
  const f = await fixture(t)
  for (const extra of [{ offline: true }, { time: now - 75000 }, { time: now + 5001 },
    { serverTime: now - 90000 }, { serverTime: now - 90000, time: now - 90000 }, { ok: null }]) {
    f.state = snapshot([failure], extra)
    await call(f, { code: 2 })
  }
  f.state = snapshot([], { time: midnight - 1, serverTime: midnight })
  await call(f, { clock: midnight, code: 2 })
})

test('redirects, malformed replies, wrong type, excessive body and a stalled read fail closed', async t => {
  const f = await fixture(t)
  f.redirect = '/atelier'
  await call(f, { code: 1, reads: 1 })
  f.redirect = '/state'
  await call(f, { code: 1 })
  f.redirect = null
  f.raw = marker
  await call(f, { code: 1 })
  f.raw = ' '.repeat(8 * 1024 * 1024) + JSON.stringify(f.state)
  await call(f, { code: 1 })
  f.raw = null
  f.type = 'text/html'
  await call(f, { code: 1 })
  f.type = null
  f.slow = true
  await call(f, { code: 1 })
})
