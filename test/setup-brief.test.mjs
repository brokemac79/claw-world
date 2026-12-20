import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const host = '127.0.0.1'
const marker = 'NEVER_PRINT_THIS'
async function listen(t, handler) {
  const server = createServer(handler).listen(0, host)
  await once(server, 'listening')
  t.after(() => server.close())
  return String(server.address().port)
}

function privateHQ(t, state) {
  return listen(t, (req, res) => {
    if (req.url === '/atelier') return res.end('<html><section id="panorama">')
    if (req.url === '/state') return state(res)
    res.writeHead(200, { 'Content-Type': 'text/javascript' }).end('')
  })
}

// No inherited CLI, profiles, npm settings or server options.
async function run(script, port, args = [], settings = {}) {
  const env = { PORT: port, PATH: '', ...settings }
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot
  const child = spawn(process.execPath, ['scripts/' + script + '.mjs', ...args],
    { env, windowsHide: true, timeout: 6000 })
  let out = '', err = ''
  child.stdout.on('data', data => { out += data })
  child.stderr.on('data', data => { err += data })
  const [code, signal] = await once(child, 'close')
  assert.doesNotMatch(out + err, /NEVER_PRINT_THIS|Release build|sample6|SyntaxError|node:internal/)
  assert.equal(signal, null, 'Command should finish without a timeout')
  return { code, out, err }
}

test('private verification can start while setup is still installing packages', async t => {
  const server = createServer((req, res) => {
    if (req.url === '/atelier') return res.end('<html><section id="panorama">')
    if (req.url === '/state') {
      const time = Date.now()
      return res.end(JSON.stringify({ time, ok: true, jobs: [], runs: [], activity: { time, staff: [] } }))
    }
    res.writeHead(200, { 'Content-Type': 'text/javascript' }).end('')
  })
  const probe = createServer().listen(0, host)
  await once(probe, 'listening')
  const port = probe.address().port
  await new Promise(resolve => probe.close(resolve))
  const result = run('brief', String(port))
  await new Promise(resolve => setTimeout(resolve, 1100))
  server.listen(port, host)
  await once(server, 'listening')
  t.after(() => server.close())
  const { code, out } = await result
  assert.equal(code, 0)
  const report = JSON.parse(out)
  assert.equal(report.mode, 'private')
  assert.equal(report.fresh, true)
})

test('missing CLI or invalid explicit entry does not start a dead private listener', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'missing cli '))
  t.after(() => rm(dir, { recursive: true, force: true }))
  // Release only our own test port.
  const probe = createServer().listen(0, host)
  await once(probe, 'listening')
  const free = String(probe.address().port)
  await new Promise(resolve => probe.close(resolve))
  for (const opts of [{}, { HQ_OPENCLAW_ENTRY: join(dir, marker + '.mjs') }]) {
    const result = await run('setup', free, [], { PATH: dir, ...opts })
    assert.equal(result.code, 2)
    assert.doesNotMatch(result.out, /Local HQ|HQ ready|Installing/)
    assert.match(result.err, /HQ_OPENCLAW_ENTRY/)
    assert.match(result.err, /npm run setup -- --demo/)
  }
})

test('unrelated HTML fallback is not a verified showroom, even on successful HTTP responses', async t => {
  const port = await listen(t, (_, res) => res.end('<html data-demo><div id="panorama">' + marker))
  for (const script of ['setup', 'brief']) {
    const result = await run(script, port, ['--demo'])
    assert.equal(result.code, 1)
    assert.equal(result.out, '')
    assert.match(result.err, /PORT/)
  }
  assert.match(await (await fetch('http://' + host + ':' + port)).text(), /panorama/)
})

test('npm flags swallowed before the separator cannot silently select private HQ or another port', async t => {
  let hits = 0
  const port = await listen(t, (_, res) => { hits++; res.end(marker) })
  for (const script of ['setup', 'brief']) {
    const mode = await run(script, port, [], { npm_config_demo: 'true' })
    assert.equal(mode.code, 1)
    assert.match(mode.err, /-- --demo/)
    const wrong = await run(script, port, [], { npm_config_port: '12345' })
    assert.equal(wrong.code, 1)
    assert.match(wrong.err, /PORT/)
  }
  assert.equal(hits, 0)
})

test('stale private HQ: keep independent evidence, unknown counts and an actionable retry on re-run', async t => {
  const port = await privateHQ(t, res => {
    const now = Date.now()
    res.end(JSON.stringify({
      time: now - 90000, offline: true, ok: true, jobs: [{ id: marker, name: marker }],
      runs: [{ id: marker, job: marker, result: 'error', end: now - 95000 }],
      activity: { time: now, staff: [{ id: marker, waiting: true }] },
    }))
  })
  for (const script of ['brief', 'setup']) {
    const result = await run(script, port)
    assert.equal(result.code, 2)
    const reading = JSON.parse(result.out.replace(/^HQ already running /, ''))
    assert.equal(reading.mode, 'private')
    assert.equal(reading.fresh, false)
    assert.equal(reading.gateway, 'unknown')
    assert.equal(reading.schedules, null)
    assert.equal(reading.failedLastRuns24h, null)
    assert.equal(reading.waitingSessions, 1)
    assert.equal(reading.priority, 'decision')
    assert.match(reading.nextStep, /npm run --silent brief/)
    assert.ok(reading.nextStep.includes(port))
  }
})

test('fresh but inconclusive: one succinct result, no false zero, no alert or raw evidence', async t => {
  const port = await privateHQ(t, res => {
    const now = Date.now()
    res.end(JSON.stringify({
      time: now, ok: true, jobs: [{ id: marker, name: marker }],
      runs: [{ id: marker, job: marker, result: 'skipped', end: now }], activity: null,
    }))
  })
  const result = await run('brief', port)
  assert.equal(result.code, 0)
  assert.equal(result.err, '')
  const reading = JSON.parse(result.out)
  assert.equal(reading.fresh, true)
  assert.equal(reading.schedules, 1)
  assert.equal(reading.failedLastRuns24h, null)
  assert.equal(reading.waitingSessions, null)
  assert.equal(reading.priority, null)
  assert.equal(reading.review, undefined)
  assert.equal(reading.building, 'http://' + host + ':' + port + '/atelier#shift')
  assert.equal(reading.nextStep, undefined)
  assert.equal((await run('brief', port, ['--demo'])).code, 1)
})

test('bad state cannot leak into diagnostics; a subsequent complete empty reading reports real zeros', async t => {
  let body = marker
  const port = await privateHQ(t, res => res.end(body))
  for (const malformed of [marker, JSON.stringify({ ok: true, jobs: [], runs: marker })]) {
    body = malformed
    const result = await run('brief', port)
    assert.equal(result.code, 1)
    assert.equal(result.out, '')
    assert.match(result.err, /PORT=.*npm run setup/)
  }
  const time = Date.now()
  body = JSON.stringify({ time, ok: true, jobs: [], runs: [], activity: { time, staff: [] } })
  const result = await run('brief', port)
  assert.equal(result.code, 0)
  const reading = JSON.parse(result.out)
  assert.equal(reading.schedules, 0)
  assert.equal(reading.failedLastRuns24h, 0)
  assert.equal(reading.waitingSessions, 0)
})
