import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

const root = new URL('../', import.meta.url)
const skill = readFileSync(new URL('skills/claw-world/SKILL.md', root), 'utf8').replaceAll('\r', '')

// Check the instructions' command contract, not model selection or natural-language understanding.
test('morning skill uses only the existing brief and night in the requested mode', async t => {
  const header = skill.match(/^---\nname: claw-world\ndescription: ".+"\nmetadata: (.+)\n---\n/)
  assert.ok(header)
  assert.deepEqual(JSON.parse(header[1]), { openclaw: { requires: { bins: ['node'] } } })
  const commands = [...skill.matchAll(/`node ([^`]+)`/g)].map(m => m[1])
  assert.deepEqual(commands, ['scripts/brief.mjs', 'scripts/brief.mjs --demo',
    'scripts/night.mjs', 'scripts/night.mjs --demo'])

  let demo = true
  const paths = []
  const server = createServer((req, res) => {
    assert.equal(req.method, 'GET')
    paths.push(req.url)
    const time = Date.now()
    const json = body => res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(body))
    if (req.url === '/atelier') return res.end((demo ? '<html data-demo>' : '<html>') + '<div id="panorama">')
    if (req.url === '/state') return json({ ok: true, time, jobs: [{ id: 'SECRET' }],
      runs: [{ id: 'SECRET', job: 'SECRET', end: time - 1000, result: 'error' }], activity: { time, staff: [] } })
    if (req.url === '/ledger/history') return json({ at: time, complete: false, runs: [] })
    res.writeHead(200, { 'Content-Type': 'text/javascript' }).end()
  }).listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => new Promise(resolve => server.close(resolve)))
  const env = { PORT: String(server.address().port), TZ: 'UTC' }
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot
  async function read(command) {
    const { stdout } = await promisify(execFile)(process.execPath, command.split(' '),
      { env, cwd: root, timeout: 10000, windowsHide: true })
    assert.doesNotMatch(stdout, /SECRET/)
    return JSON.parse(stdout)
  }
  const [brief, sample, night, training] = commands
  const showroom = await read(sample)
  assert.equal(showroom.mode, 'simulated')
  assert.equal(showroom.recent, 'http://127.0.0.1:' + env.PORT + '/atelier#recent')
  assert.equal(showroom.simulatedAt, '2026-12-13T08:12:00.000Z')
  assert.equal((await read(training)).counts.failed, 1)
  await assert.rejects(read(brief), { code: 1 })
  await assert.rejects(read(night), { code: 1 })
  assert.ok(!paths.includes('/state') && !paths.includes('/ledger/history'))
  demo = false
  paths.length = 0
  await assert.rejects(read(sample), { code: 1 })
  await assert.rejects(read(training), { code: 1 })
  assert.deepEqual(paths, ['/atelier', '/atelier'])
  const now = await read(brief)
  assert.equal(now.mode, 'private')
  assert.equal(now.priority, 'failed run')
  assert.equal(now.recent, 'http://127.0.0.1:' + env.PORT + '/atelier#recent')
  assert.equal(now.review, 'http://127.0.0.1:' + env.PORT + '/atelier#attention')
  assert.ok(!paths.includes('/ledger/history'))
  const report = await read(night)
  assert.equal(report.coverage, 'partial')
  assert.equal(report.counts.total, 0)
  assert.equal(report.currentPriority, 'failed run')
})
