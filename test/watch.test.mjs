import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { spawn } from 'node:child_process'
import { compareReadings } from '../hq/atelier/compare.js'
import { collect, handover } from '../hq/atelier/events.js'

const t = Date.UTC(2026, 11, 16, 9)
const job = id => ({ id, name: 'PRIVATE name' })
const run = (job, id, end, result, delivery) => ({ job, id, end, result, delivery })
const fail = run('a', 'PRIVATE-run', t - 100, 'error', 'delivered')
const pass = run('a', 'PRIVATE-pass', t + 100, 'ok', 'not-delivered')
const session = (id, waiting) => ({ id, waiting })
function read(at, runs, extra = {}) {
  return { at, state: { ok: true, time: at, jobs: [job('a')], runs, activity: { time: at, staff: [] }, ...extra } }
}
const baseline = read(t, [fail])
const later = (runs, extra) => read(t + 1000, runs, extra)
const comparison = (runs, extra) => compareReadings(baseline, later(runs, extra))

test('count by schedule and waiting identity, never name or net change; use the current handover', () => {
  const jobs = ['a', 'b', 'c'].map(job)
  const b = run('b', 'b1', t - 200, 'error')
  const c = run('c', 'c1', t - 150, 'ok')
  const first = read(t, [b, c, fail], {
    jobs, activity: { time: t, staff: [session('x', true), session('y', false), session('z', true)] },
  })
  const second = later([pass, fail, b, c, run('c', 'c2', t + 300, 'error')], {
    jobs: [...jobs].reverse(), activity: { time: t + 500, staff: [session('z', true), session('y', true)] },
  })
  for (const ok of [true, false]) {
    second.state.ok = ok
    const result = compareReadings(first, second)
    assert.deepEqual(result.current, handover(collect(second.state, second.at)).summary)
    assert.equal(result.current.priority, ok ? 'failed run' : 'gateway')
    assert.equal(result.comparison, 'compared')
    assert.deepEqual(result.changes, {
      newFailures: 1, continuingFailures: 1, recovered: 1, unresolved: 0,
      delivery: { delivered: 0, notDelivered: 1, notRequested: 0, unknown: 0 },
    })
    assert.equal(result.newWaiting, 1)
    assert.doesNotMatch(JSON.stringify(result), /PRIVATE|\d{13}/)
  }
})

test('later sample can confirm unchanged failure; another failure still counts once', () => {
  for (const runs of [[fail], [fail, fail], [fail, { ...pass, result: 'error' }]]) {
    const result = comparison(runs)
    assert.equal(result.changes.continuingFailures, 1)
    assert.equal(result.changes.newFailures, 0)
    assert.equal(result.changes.recovered, 0)
  }
  assert.equal(comparison([pass, fail], { jobs: [{ ...job('a'), name: 'Changed' }] }).changes.recovered, 1)
  for (const [delivery, bucket] of [['delivered', 'delivered'], ['not-requested', 'notRequested'], [undefined, 'unknown']]) {
    const result = comparison([fail, { ...pass, delivery }])
    assert.equal(result.changes.recovered, 1)
    assert.equal(result.changes.delivery[bucket], 1)
  }
})

test('fresh unchanged work is distinguishable from a cached reading', () => {
  const success = { ...fail, result: 'ok' }
  const pair = [read(t, [success]), later([success])]
  const original = structuredClone(pair)
  const result = compareReadings(...pair)
  assert.equal(result.comparison, 'compared')
  assert.equal(result.newWaiting, 0)
  assert.deepEqual(result.changes, { newFailures: 0, continuingFailures: 0, recovered: 0, unresolved: 0 })
  assert.deepEqual(pair, original)
})

test('one lost schedule cannot cancel another recovery, nor imply that both recovered', () => {
  const first = read(t, [fail, run('b', 'b1', t - 100, 'error')], { jobs: [job('a'), job('b')] })
  const result = compareReadings(first, later([pass, fail]))
  assert.equal(result.comparison, 'partial')
  assert.equal(result.changes.unresolved, 1)
  assert.equal(result.changes.recovered, 1)
})

test('same schedule snapshot, reversed time, stale either side and malformed evidence are not comparisons', () => {
  for (const extra of [
    { time: t, serverTime: t + 1000 }, { time: t - 10 }, { time: t - 80000 }, { time: t + 7000 },
    { offline: true }, { ok: null }, { jobs: [null] }, { runs: null },
  ]) assert.equal(comparison([fail, pass], extra).changes, null)
  const stale = read(t, [fail], { time: t - 80000 })
  assert.equal(compareReadings(stale, later([fail, pass])).changes, null)
  assert.equal(comparison([], { offline: true, gatewayDownAt: t + 500 }).current.priority, 'gateway')
  assert.equal(compareReadings(baseline, baseline).newWaiting, null)
})

test('disappearance, expiry, window loss, recycled evidence, ambiguity and backfill never prove a fix', () => {
  const old = { ...fail, end: t - 86400000 + 500 }
  const earlier = run('a', 'previous', t - 500, 'ok')
  const pairs = [
    [baseline, later([fail, pass], { jobs: [] })],
    [baseline, later([fail, pass], { jobs: [job('a'), job('a')] })],
    [read(t, [old]), later([old])],
    [read(t, [earlier, fail]), later([earlier])],
    [baseline, later([])], [baseline, later([pass])],
    [baseline, later([{ ...pass, id: fail.id }])],
    [baseline, later([fail, { ...pass, end: t - 1 }])],
    [baseline, later([fail, { ...pass, end: t + 1500 }])],
    [baseline, later([fail, pass, pass])],
    [baseline, later([fail, pass, { ...pass, id: 'tie', result: 'error' }])],
    [baseline, later([fail, pass, { ...pass, delivery: 'delivered' }])],
    [baseline, later([fail, pass, { ...pass, id: 'skip', end: t + 200, result: 'skipped' }])],
    [read(t, [fail, { ...earlier, id: pass.id }]), later([fail, pass])],
    [read(t, [fail, { ...fail, result: 'ok' }]), later([fail, pass])],
  ]
  for (const [first, second] of pairs) {
    const result = compareReadings(first, second)
    assert.equal(result.comparison, 'partial')
    assert.equal(result.changes.unresolved, 1)
    assert.equal(result.changes.recovered, 0)
  }
})

test('decisions need their own fresh, advancing, identifiable observations', () => {
  for (const activity of [null, { time: t, staff: [session('x', true)] }, { time: t - 40000, staff: [] },
    { time: t + 500, staff: [session('x', false), session('x', true)] },
    { time: t + 500, staff: [{ waiting: true }] }, { time: t + 500, staff: [{ id: 'x' }] }]) {
    const result = comparison([fail, pass], { activity })
    assert.equal(result.newWaiting, null)
    assert.equal(result.changes.recovered, 1)
  }
  const decision = comparison([fail], { time: t, activity: { time: t + 500, staff: [session('new', true)] } })
  assert.equal(decision.changes, null)
  assert.equal(decision.newWaiting, 1)
})

async function fixture(context, respond) {
  const requests = []
  const server = createServer((req, res) => {
    requests.push([req.method, req.url])
    respond(req.url, res)
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  context.after(() => server.close())
  const port = String(server.address().port)
  async function watch(args = ['--seconds', '1'], extra = {}) {
    const env = { PATH: '', PORT: port, ...extra }
    if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot
    const child = spawn(process.execPath, ['scripts/watch.mjs', ...args], { env, windowsHide: true, timeout: 9000 })
    let out = '', err = ''
    child.stdout.on('data', chunk => { out += chunk })
    child.stderr.on('data', chunk => { err += chunk })
    const [code, signal] = await once(child, 'close')
    assert.equal(signal, null)
    assert.doesNotMatch(out + err, /PRIVATE|at Object|node:|\/state|\d{13}|SyntaxError/)
    if (code === 1) {
      assert.equal(out, '')
      assert.match(err, /PORT/)
    } else {
      assert.equal(err, '')
      assert.equal(out.trim().split('\n').length, 1)
    }
    return { code, result: out && JSON.parse(out) }
  }
  return { watch, requests, url: 'http://127.0.0.1:' + port + '/atelier' }
}

const html = '<html><section id="panorama">'
test('command: exactly two timed readings, no net-count shortcut, safe links and fields', async context => {
  const samples = []
  const { requests, watch, url } = await fixture(context, (path, res) => {
    if (path === '/atelier') return res.end(html)
    const now = Date.now()
    samples.push(now)
    const runs = [{ ...fail, end: samples[0] - 200 }]
    if (samples.length === 2) runs.push({ ...pass, end: now - 10 })
    res.end(JSON.stringify(read(now, runs, {
      host: 'PRIVATE', token: 'PRIVATE', activity: { time: now, staff: [session('PRIVATE', samples.length === 2)] },
    }).state))
  })
  const { code, result } = await watch()
  assert.equal(code, 0)
  assert.deepEqual(requests, Array(2).fill([['GET', '/atelier'], ['GET', '/state']]).flat())
  assert.ok(samples[1] - samples[0] >= 950)
  assert.equal(result.mode, 'private')
  assert.equal(result.building, url + '#shift')
  assert.equal(result.review, url + '#attention')
  assert.equal(result.current.priority, 'decision')
  assert.equal(result.changes.recovered, 1)
  assert.equal(result.changes.delivery.notDelivered, 1)
  assert.equal(result.newWaiting, 1)
})

test('command: cached and stale snapshots never produce an all-clear', async context => {
  const now = Date.now()
  let stale = false
  const { watch } = await fixture(context, (path, res) => {
    if (path === '/atelier') return res.end(html)
    res.end(JSON.stringify(read(stale ? now - 90000 : now, [], { serverTime: Date.now() }).state))
  })
  for (const status of ['not advanced', 'unavailable']) {
    const { code, result } = await watch()
    assert.equal(code, 2)
    assert.equal(result.comparison, status)
    assert.equal(result.changes, null)
    assert.equal(result.newWaiting, null)
    assert.equal(result.review, undefined)
    stale = true
  }
})

test('command refuses invalid bounds, wrong modes, redirects and malformed state without disclosure', async context => {
  let page = html
  const { requests, watch } = await fixture(context, (path, res) => {
    if (!page) return res.writeHead(302, { Location: '/PRIVATE' }).end()
    res.end(path === '/atelier' ? page : 'PRIVATE')
  })
  for (const value of ['0', '61', '1.5', '1e1', '-1', 'PRIVATE'])
    assert.equal((await watch(['--seconds', value])).code, 1)
  assert.equal((await watch(['--demo'])).code, 1)
  assert.equal((await watch([], { npm_config_demo: 'true' })).code, 1)
  assert.equal((await watch([], { PORT: 'PRIVATE' })).code, 1)
  assert.equal(requests.length, 0)
  for (page of ['', '<html data-demo>' + html, '<html data-rescue="PRIVATE">' + html, 'PRIVATE'])
    assert.equal((await watch()).code, 1)
  assert.deepEqual(requests, Array(4).fill(['GET', '/atelier']))
  page = html
  assert.equal((await watch()).code, 1)
})

test('command: a partial advancing reading keeps observed alerts but cannot prove changes', async context => {
  let first
  const { watch, url } = await fixture(context, (path, res) => {
    if (path === '/atelier') return res.end(html)
    const now = Date.now()
    const runs = [{ ...fail, end: first ? now - 10 : now - 100 }]
    res.end(JSON.stringify(read(now, runs, { runsPartial: !!first }).state))
    first = now
  })
  const { code, result } = await watch()
  assert.equal(code, 2)
  assert.equal(result.comparison, 'partial')
  assert.equal(result.changes, null)
  assert.equal(result.current.partial, true)
  assert.equal(result.current.failedLastRuns24h, 1)
  assert.equal(result.review, url + '#attention')
})
