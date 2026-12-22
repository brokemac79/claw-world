import test from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { mkdtemp, readdir, writeFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'hq move in '))
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const PORT = String(probe.address().port)
  await new Promise(resolve => probe.close(resolve))
  const entry = join(folder, 'test.mjs')
  await writeFile(entry, 'process.exit(1)')
  const call = async (args, overrides = {}) => {
    const env = {
      PORT, PATH: folder, HOME: folder, TMPDIR: folder, TMP: folder, TEMP: folder, USERPROFILE: folder,
      TRACE: join(folder, 'trace'), HQ_OPENCLAW_ENTRY: entry,
      NODE_OPTIONS: '--import=' + new URL('personal-fixture.mjs', import.meta.url).href,
      ...overrides,
    }
    if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot
    const p = spawn(process.execPath, ['scripts/move-in.mjs', ...args], { env, windowsHide: true, timeout: 25000 })
    let out = '', err = ''
    p.stdout.on('data', b => out += b)
    p.stderr.on('data', b => err += b)
    const [code, signal] = await once(p, 'close')
    assert.equal(signal, null)
    assert.doesNotMatch(out + err, /PRIVATE_FIXTURE|sessionKey|node:internal|\.mjs:/)
    return { code, out, err }
  }
  t.after(async () => {
    await call(['--stop'])
    await rm(folder, { recursive: true, force: true, maxRetries: 5 })
  })
  return { call, PORT, folder }
}

test('one command returns the verified profile, leaves HQ available, and only stops its own session', async t => {
  const { call, PORT, folder } = await fixture(t)
  const first = await call([])
  assert.equal(first.code, 0, first.err)
  const report = JSON.parse(first.out)
  assert.equal(report.started, true)
  assert.equal(report.fresh, true)
  assert.equal(report.building, 'http://127.0.0.1:' + PORT + '/atelier#shift')
  assert.ok(report.review)
  assert.equal(report.town, 'http://127.0.0.1:' + PORT + '/town')
  const home = await fetch(report.town)
  assert.equal(home.status, 200)
  assert.equal(home.headers.get('cache-control'), 'no-store')
  assert.match(home.headers.get('content-security-policy'), /frame-ancestors 'none'/)
  assert.match(await home.text(), /<html lang="en" data-private>/)
  for (const headers of [{ Origin: 'https://example.invalid' }, { 'Sec-Fetch-Site': 'cross-site', 'Sec-Fetch-Dest': 'iframe' }]) {
    assert.ok((await fetch(report.town, { headers })).status >= 400)
  }
  assert.equal(report.personal.mappedSchedules, 4)
  assert.equal(report.personal.github.merged7d, 4)
  assert.equal((await fetch(report.building)).status, 200)
  assert.equal(JSON.parse((await call([])).out).started, false)
  assert.equal((await call(['--no-github'])).code, 1)
  assert.equal((await call(['--demo'])).code, 1)
  assert.match((await call(['--stop'], { HQ_INSTANCE: 'other' })).out, /No managed/)
  assert.equal((await fetch(report.building)).status, 200)
  assert.equal((await call(['--stop'])).code, 0)
  await assert.rejects(fetch(report.building))
  assert.equal((await readdir(folder)).filter(name => name.endsWith('.session')).length, 0)
  assert.match((await call(['--stop'])).out, /No managed/)
})
test('one command respects no GitHub activity and leaves no server after a missing CLI', async t => {
  const { call, PORT } = await fixture(t)
  assert.equal((await call([], { HQ_OPENCLAW_ENTRY: '' })).code, 1)
  await assert.rejects(fetch('http://127.0.0.1:' + PORT + '/atelier'))
  const local = await call(['--no-github'])
  assert.equal(local.code, 0, local.err)
  const result = JSON.parse(local.out)
  assert.equal(result.fresh, true)
  assert.ok(result.personal.github?.merged7d == null)
})
