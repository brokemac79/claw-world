import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'

const secret = 'PRIVATE-do-not-print'
const at = Date.parse('2026-12-13T09:00:00Z')
const end = Date.parse('2026-12-13T08:00:00Z')
const start = Date.parse('2026-12-12T22:00:00Z')
const run = (id, end, result, delivery) => ({ id: secret + id, job: secret, name: secret, end, result, delivery })

async function fixture(t, h, { demo = false, state = {}, intercept } = {}) {
  const paths = []
  const server = createServer((req, res) => {
    assert.equal(req.method, 'GET')
    paths.push(req.url)
    if (intercept?.(req.url, res)) return
    const json = data => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(data))
    if (req.url === '/atelier') return res.end((demo ? '<html data-demo>' : '<html>') + '<div id="panorama">')
    if (req.url === '/state') return json({
      ok: true, time: h.at, jobs: [], runs: [], activity: { time: h.at, staff: [] }, ...state,
    })
    if (req.url === '/ledger/history') return json(h)
    res.writeHead(200, { 'Content-Type': 'text/javascript' }).end('')
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  return { port: String(server.address().port), paths }
}

// Set the child's clock only, never the machine's time, zone or CLI environment.
async function night(port, { now = at, args = [], zone = 'UTC', settings = {} } = {}) {
  const env = { PATH: '', PORT: port, TZ: zone, ...settings }
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot
  const clock = 'const offset=' + now + '-Date.now(); const real=Date.now; Date.now=()=>real()+offset'
  const child = spawn(process.execPath, [
    '--import', 'data:text/javascript,' + encodeURIComponent(clock), 'scripts/night.mjs', ...args,
  ], { env, timeout: 18000, windowsHide: true })
  let out = '', err = ''
  child.stdout.on('data', chunk => { out += chunk })
  child.stderr.on('data', chunk => { err += chunk })
  const [code, signal] = await once(child, 'close')
  assert.equal(signal, null)
  assert.equal(err, '')
  assert.doesNotMatch(out, /PRIVATE|training-|sample6|Release build|\d{13}|node:|\/state|\/ledger|#attention/)
  const report = JSON.parse(out)
  assert.deepEqual(Object.keys(report), ['mode', 'night', 'rewind', 'currentPriority', 'coverage', 'window', 'counts'])
  assert.equal(report.night, report.mode ? 'http://127.0.0.1:' + port + '/atelier#night' : null)
  assert.equal(report.rewind, report.counts?.total ? 'http://127.0.0.1:' + port + '/atelier#rewind' : null)
  assert.equal(code, report.mode ? report.counts ? 0 : 2 : 1)
  if (!report.counts) assert.equal(report.window, null)
  return report
}

test('recorded finishes, not current failures; delivery is independent of execution', async t => {
  const failure = run(1, start, 'error', 'delivered')
  const { port, paths } = await fixture(t, { at, complete: true, runs: [
    run(0, start - 1, 'error'), failure, failure, run(2, start + 1, 'ok', 'not-delivered'),
    run(3, end - 1, 'skipped', 'not-requested'), run(4, end, secret, secret), run(5, end + 1, 'error'),
  ] }, { state: { ok: false } })
  const r = await night(port)
  assert.equal(r.mode, 'private')
  assert.equal(r.currentPriority, 'gateway')
  assert.equal(r.coverage, 'ledger-reported-complete')
  assert.deepEqual(r.counts, {
    total: 4, succeeded: 1, failed: 1, skipped: 1, unknown: 1,
    delivery: { reported: 1, notDelivered: 1, notRequested: 1, unknown: 1 },
  })
  assert.equal(paths.filter(p => p === '/ledger/history').length, 1)
})

test('simulated night is fixed UTC; no private routes, even with a mode mismatch', async t => {
  const { port, paths } = await fixture(t, null, { demo: true })
  const r = await night(port, { args: ['--demo'], zone: 'Asia/Tokyo' })
  assert.equal(r.mode, 'simulated')
  assert.equal(r.currentPriority, null)
  assert.deepEqual(r.window, {
    timeZone: 'UTC', from: '2026-12-12T22:00+00:00', to: '2026-12-13T08:00+00:00', inProgress: false,
  })
  assert.deepEqual(r.counts, {
    total: 11, succeeded: 10, failed: 1, skipped: 0, unknown: 0,
    delivery: { reported: 9, notDelivered: 1, notRequested: 1, unknown: 0 },
  })
  assert.equal((await night(port)).coverage, 'unverified')
  assert.ok(paths.includes('/atelier/sample.js'))
  assert.ok(!paths.some(p => p === '/state' || p.startsWith('/ledger')))
  const other = await fixture(t, null)
  assert.equal((await night(other.port, { args: ['--demo'] })).mode, null)
  assert.deepEqual(other.paths, ['/atelier'])
})

test('partial and empty are different; during the night stop at the ledger reading', async t => {
  const h = { at: start + 60000, complete: false, runs: [] }
  const { port } = await fixture(t, h)
  const empty = await night(port, { now: h.at })
  assert.equal(empty.coverage, 'partial')
  assert.equal(empty.counts.total, 0)
  assert.equal(empty.window.inProgress, true)
  assert.equal(empty.window.to, '2026-12-12T22:01+00:00')
  delete h.complete
  h.runs.push(run(1, start, 'error'))
  const partial = await night(port, { now: h.at })
  assert.equal(partial.coverage, 'partial')
  assert.equal(partial.counts.failed, 1)
  assert.equal(partial.counts.delivery.unknown, 1)
  assert.equal(partial.currentPriority, null)
})

test('London DST changes: local 22–08 spans nine or eleven hours, inclusive', async t => {
  for (const [from, to] of [
    ['2026-03-28T22:00+00:00', '2026-03-29T08:00+01:00'],
    ['2026-10-24T22:00+01:00', '2026-10-25T08:00+00:00'],
  ]) {
    const now = Date.parse(to)
    const { port } = await fixture(t, { at: now, complete: true, runs: [
      run(1, Date.parse(from) - 1, 'error'), run(2, Date.parse(from), 'ok'), run(3, now, 'ok'),
    ] })
    const r = await night(port, { now, zone: 'Europe/London' })
    assert.deepEqual(r.window, { timeZone: 'Europe/London', from, to, inProgress: false })
    assert.equal(r.counts.total, 2)
  }
})

test('in-progress repeated London hour shows the actual offset, not a guessed duration', async t => {
  for (const [utc, offset] of [['00:30', '+01:00'], ['01:30', '+00:00']]) {
    const now = Date.parse('2026-10-25T' + utc + 'Z')
    const { port } = await fixture(t, { at: now, complete: true, runs: [] })
    const r = await night(port, { now, zone: 'Europe/London' })
    assert.equal(r.window.to, '2026-10-25T01:30' + offset)
    assert.equal(r.window.inProgress, true)
  }
})

test('malformed state or redirect fails verification without a history read', async t => {
  for (const redirect of [true, false]) {
    const { port, paths } = await fixture(t, { at }, {
      state: { jobs: null },
      intercept(path, res) {
        if (!redirect || path !== '/state') return
        res.writeHead(302, { Location: '/unexpected' }).end()
        return true
      },
    })
    assert.equal((await night(port)).coverage, 'unverified')
    assert.ok(!paths.includes('/unexpected') && !paths.includes('/ledger/history'))
  }
})

test('stale state stops before history; old, future or boundary-crossing cache is not a reading', async t => {
  const h = { at, complete: true, runs: [] }
  const state = { offline: true, time: at - 90000 }
  const { port, paths } = await fixture(t, h, { state })
  assert.equal((await night(port)).coverage, 'stale')
  assert.ok(!paths.includes('/ledger/history'))
  state.offline = false
  for (const [now, age] of [[at, 151000], [at, -30000], [start, 1000], [end, 1000]]) {
    state.time = now
    h.at = now - age
    const r = await night(port, { now })
    assert.equal(r.coverage, 'stale')
    assert.equal(r.counts, null)
  }
})

test('invalid history and contradictory duplicates never silently become zero or last-write-wins', async t => {
  const row = run(1, start, 'ok', 'delivered')
  const h = { at, runs: [] }
  const { port } = await fixture(t, h, { state: { time: at } })
  for (const runs of [null, [null], [{ ...row, end: at + 1 }], [{ ...row, id: '' }],
    [row, { ...row, result: 'error' }], [row, { ...row, delivery: 'not-delivered' }]]) {
    h.runs = runs
    assert.equal((await night(port)).coverage, 'unavailable')
  }
})

test('bad arguments, swallowed flags and invalid ports do not reach HQ', async t => {
  const { port, paths } = await fixture(t, null)
  for (const args of [['--demo', '--rescue', 'a'.repeat(32)], ['--port', '18818'], [secret]])
    assert.equal((await night(port, { args })).mode, null)
  for (const settings of [{ npm_config_demo: 'true' }, { PORT: '1023' }, { PORT: '65536' }, { PORT: secret }])
    assert.equal((await night(port, { settings })).mode, null)
  assert.deepEqual(paths, [])
})

test('no redirect, error body, oversized history or malformed JSON can escape', async t => {
  const { port, paths } = await fixture(t, { at }, {
    intercept(path, res) {
      if (path !== '/ledger/history') return
      res.setHeader('Content-Type', 'application/json')
      replies.shift()(res)
      return true
    },
  })
  const replies = [
    res => res.writeHead(302, { Location: '/unexpected' }).end(secret),
    res => res.writeHead(503).end(secret),
    res => res.end(secret),
    res => res.end(' '.repeat(8 * 1024 * 1024) + JSON.stringify({ at, runs: [] })),
  ]
  for (let i = 0; i < 4; i++) assert.equal((await night(port)).coverage, 'unavailable')
  assert.ok(!paths.includes('/unexpected'))
})

test('a stalled history body has an absolute deadline', async t => {
  const { port } = await fixture(t, { at }, {
    intercept(path, res) {
      if (path !== '/ledger/history') return
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.write('{')
      return true
    },
  })
  assert.equal((await night(port)).coverage, 'unavailable')
})
