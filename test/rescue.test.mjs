import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createInterface } from 'node:readline'
import { spawn, spawnSync } from 'node:child_process'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { readFileSync, writeFileSync, unlinkSync, linkSync } from 'node:fs'
import { create, inspect, change, status } from '../hq/rescue/project.mjs'
import { verify } from '../hq/rescue/check.mjs'
import { snapshot } from '../hq/rescue/snapshot.js'
import { check, options } from '../scripts/hq-check.mjs'

const complete = 'title,changes,rollback'
function fixture(t) {
  const { case: id } = create()
  t.after(() => change('remove', id, String(inspect(id).revision)))
  return id
}

test('agent repairs data, never an outcome field; separate byte oracle, receipt and immutable history', (t) => {
  const id = fixture(t)
  const original = inspect(id)
  assert.equal(original.proof.build, 'failed')
  assert.equal(original.proof.inboxSHA256, null)
  assert.equal(verify(Buffer.from('wrong'), Buffer.from('wrong')).tokyo, 'not-delivered')
  assert.throws(() => change('check', id, '0'))
  assert.throws(() => change('edit', id, '0', 'title,changes', 'TYO'))
  const draft = change('edit', id, '0', 'title,rollback', 'TYO')
  assert.equal(draft.pending, true)
  assert.deepEqual(draft.proof, original.proof)
  assert.throws(() => change('edit', id, '1', complete, 'TYO'))
  assert.throws(() => change('check', id, '0'))
  assert.equal(change('check', id, '1').proof.build, 'failed')
  assert.throws(() => change('check', id, '1'))
  change('edit', id, '2', complete, 'LON')
  const partial = change('check', id, '3')
  assert.equal(partial.proof.build, 'passed')
  assert.equal(partial.proof.tokyo, 'not-delivered')
  assert.equal(snapshot(status(id), original.project).summary.priority, 'delivery missing')
  change('edit', id, '4', complete, 'TYO')
  const done = change('check', id, '5')
  assert.equal(done.proof.expectedSHA256, done.proof.bundleSHA256)
  assert.equal(done.proof.expectedSHA256, done.proof.inboxSHA256)
  assert.equal(done.closed, true)
  assert.throws(() => change('edit', id, '6', 'title', 'LON'))
  assert.throws(() => change('check', id, '6'))
  const record = status(id)
  const { ledger, summary } = snapshot(record, done.project)
  assert.equal(summary.priority, null)
  assert.equal(summary.failedLastRuns24h, 0)
  assert.equal(record.results.length, 4)
  assert.equal(record.receiptSHA256, done.proof.inboxSHA256)
  assert.throws(() => snapshot({ ...record, receiptSHA256: null }, done.project))
  const failed = ledger.events.find((e) => e.at === Date.UTC(2026, 11, 13, 7, 49))
  assert.equal(failed.state, 'error')
  assert.equal(failed.delivery, 'not-delivered')
  assert.ok(failed.keys.includes('job:sample6'))
  assert.throws(() => snapshot(record, 'different'))
  assert.throws(() => snapshot({ ...record, closed: false }, done.project))
  assert.deepEqual(inspect(id), done)
})

test('no arbitrary paths, desk, extra arguments, forged evidence, copied links or fallback data', (t) => {
  const id = fixture(t),
    other = fixture(t)
  const dir = join(tmpdir(), 'claw-rehearsal-' + id)
  for (const key of ['../' + id, '', 'A'.repeat(32), id + '/x']) assert.throws(() => status(key))
  for (const parts of [
    ['title', '../../x'],
    ['changes', 'TYO', 'run'],
    ['constructor', 'LON'],
    ['<img>', 'TYO'],
    ['title,title', 'TYO'],
    ['title;echo', 'TYO'],
  ])
    assert.throws(() => change('edit', id, '0', ...parts))
  change('edit', id, '0', complete, 'TYO')
  change('check', id, '1')
  assert.equal(inspect(other).revision, 0)
  const receipt = join(dir, 'tokyo-1.txt'),
    original = readFileSync(receipt)
  try {
    writeFileSync(receipt, 'success')
    assert.throws(() => status(id))
    unlinkSync(receipt)
    assert.throws(() => status(id))
    linkSync(join(dir, 'build-1.txt'), receipt)
    assert.throws(() => status(id))
  } finally {
    try {
      unlinkSync(receipt)
    } catch {}
    writeFileSync(receipt, original, { flag: 'wx', mode: 0o600 })
  }
})

test('rescue entry points refuse missing or extra arguments without suggesting private setup', () => {
  for (const action of ['serve', 'brief']) {
    for (const args of [[], ['--demo'], ['a'.repeat(32), '--open-house']]) {
      const result = spawnSync(process.execPath, ['scripts/rescue.mjs', action, ...args], {
        env: { SystemRoot: process.env.SystemRoot, PORT: '29379' },
        encoding: 'utf8',
        timeout: 5000,
      })
      assert.equal(result.status, 1)
      assert.equal(result.stdout, '')
      assert.match(result.stderr, /No verified rehearsal/)
      assert.doesNotMatch(result.stderr, /npm run setup|private|a{32}/)
    }
  }
})

for (const entry of ['setup', 'rescue']) test(`${entry} starts a loopback rehearsal without serving the case, paths, manifest or storage`, {timeout: 30000}, async (t) => {
  const id = fixture(t),
    other = fixture(t)
  for (const args of [
    ['--rescue', id],
    ['--demo', '--rescue', '../x'],
    ['--demo', '--rescue', id, '--open-house'],
  ])
    assert.throws(() => options(args))
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const port = String(probe.address().port)
  await new Promise((resolve) => probe.close(resolve))
  const args = ['--demo', '--rescue', id],
    config = options(args, port)
  const { origin } = config
  const command = entry === 'setup' ? ['scripts/setup.mjs', ...args] : ['scripts/rescue.mjs', 'serve', id]
  const child = spawn(process.execPath, command, {
    windowsHide: true,
    env: {
      PORT: port,
      TMPDIR: tmpdir(),
      TMP: tmpdir(),
      TEMP: tmpdir(),
      SystemRoot: process.env.SystemRoot,
      SHOWROOM_HOST: 'invalid',
    },
  })
  t.after(async () => {
    if (child.exitCode === null) {
      const stop = once(child, 'exit')
      child.kill()
      await stop
    }
  })
  const lines = createInterface({input: child.stdout, crlfDelay: Infinity})
  t.after(() => lines.close())
  const { value: banner } = await lines[Symbol.asyncIterator]().next()
  assert.equal(banner, 'Fictional showroom ' + origin, 'Expected the rehearsal to start')
  const initial = await check(config)
  // A link from the owner's chat is navigation; data is same-origin only.
  const cross = { headers: { 'Sec-Fetch-Site': 'cross-site' } }
  assert.equal((await fetch(origin + '/atelier', cross)).status, 200)
  assert.equal((await fetch(origin + '/rescue', cross)).status, 403)
  assert.equal(initial.mode, 'simulated rehearsal')
  assert.equal(initial.failedLastRuns24h, 1)
  await assert.rejects(check(options(['--demo'], port)))
  await assert.rejects(check(options([], port)))
  await assert.rejects(check({ ...config, rescue: other }))
  for (const path of ['/rescue', '/atelier']) {
    const res = await fetch(origin + path)
    assert.equal(res.status, 200)
    assert.equal(res.headers.get('cache-control'), 'no-store')
    const raw = await res.text()
    for (const term of [id, other, 'release.json', 'manifest', tmpdir()])
      assert.ok(!raw.includes(term))
  }
  for (const path of [
    '/state',
    '/rescue/project.mjs',
    '/rescue/check.mjs',
    '/rescue?edit',
    '/exhibit',
    '/release.json',
    '/ledger/history',
    '/rescue/edit',
    '/discover',
  ])
    assert.equal((await fetch(origin + path)).status, 404, path)
  for (const options of [
    { method: 'POST' },
    { method: 'PUT' },
    { method: 'DELETE' },
    { headers: { Origin: 'https://example.invalid' } },
  ])
    assert.equal((await fetch(origin + '/rescue', options)).status, 403)
  assert.deepEqual(await check(config), initial)
  change('edit', id, '0', complete, 'TYO')
  assert.equal((await check(config)).priority, 'check pending')
  change('check', id, '1')
  const end = await check(config)
  assert.equal(end.review, initial.review)
  assert.equal(end.rehearsal.tokyo, 'received')
  assert.equal(end.priority, null)
})

test('missed polls allow new checks, never a changed past or a substitute receipt', t => {
  const id = fixture(t)
  const initial = status(id)
  const read = (report, previous) => snapshot(report, initial.project, previous)
  change('edit', id, '0', complete, 'LON')
  change('check', id, '1')
  const missing = status(id)
  assert.equal(read(missing, initial).summary.priority, 'delivery missing')
  change('edit', id, '2', complete, 'TYO')
  const pending = status(id)
  assert.throws(() => read(missing, pending))
  change('check', id, '3')
  const closed = status(id)
  const changed = structuredClone(closed)
  changed.results[1].build = 'failed'
  assert.throws(() => read(changed, missing))
  assert.throws(() => read({ ...closed, receiptSHA256: [closed.receiptSHA256] }, pending))
  assert.throws(() => read({ ...closed, receiptSHA256: '0'.repeat(64) }, closed))
  assert.equal(read(closed, missing).summary.rehearsal.closed, true)
  assert.deepEqual(read(structuredClone(closed), closed), read(closed, initial))
})
