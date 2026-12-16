import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { handover, collect, attentionRoom } from '../hq/atelier/events.js'
import { sample, londonStarter } from '../hq/atelier/sample.js'
import { check, options } from '../scripts/hq-check.mjs'

test('handover follows explicit bindings without copying owner data or changing layouts', () => {
  const { summary, first } = handover(collect(sample()))
  assert.equal(summary.failedLastRuns24h, 1)
  assert.equal(summary.waitingSessions, 1)
  assert.doesNotMatch(JSON.stringify(summary), /Release build|sample6|pip/)
  const rooms = londonStarter()
  assert.equal(attentionRoom(rooms, first).type, 'engineering')
  const privateRooms = londonStarter(false)
  assert.equal(privateRooms.length, 17)
  assert.doesNotMatch(JSON.stringify(privateRooms), /sample\d/)
  assert.equal(attentionRoom(privateRooms, first).type, 'maintenance')
  rooms.find(r => r.type === 'engineering').hidden = true
  assert.equal(attentionRoom(rooms, first).type, 'maintenance')
  assert.equal(attentionRoom([], first), undefined)
})

test('a later successful run clears the alert, stale data stays unknown and gateway comes first', () => {
  const now = Date.now(), s = sample(now)
  const read = () => handover(collect(s, now)).summary
  s.ok = false
  assert.equal(read().priority, 'gateway')
  s.ok = true
  s.runs.push({ id: 'recovered', job: 'sample6', result: 'ok', end: now, delivery: 'not-delivered' })
  assert.equal(read().failedLastRuns24h, 0)
  assert.equal(read().priority, 'decision')
  s.activity = null
  assert.equal(read().waitingSessions, null)
  assert.equal(read().priority, null)
  s.time -= 80000
  assert.equal(read().failedLastRuns24h, null)
  assert.equal(read().gateway, 'unknown')
  assert.equal(read().fresh, false)
  assert.throws(() => options(['--public']))
  assert.throws(() => options([], '0'))
})

test('private setup uses an explicit CLI path with spaces, verifies mode and reuses the server', {timeout: 30000}, async t => {
  const portProbe = createServer().listen(0, '127.0.0.1')
  await once(portProbe, 'listening')
  const port = String(portProbe.address().port)
  await new Promise(resolve => portProbe.close(resolve))
  const dir = await mkdtemp(join(tmpdir(), 'hq cli '))
  const entry = join(dir, 'openclaw.mjs')
  await writeFile(entry, `
    if (process.argv.at(-1) !== '--json') process.exit(1)
    const cmd = process.argv.slice(2, -1).slice(0, 2).join(' ')
    const result = {health:{ok:true}, 'cron list':{jobs:[{id:'secret',name:'secret'}]},
      'cron runs':{entries:[]}, 'gateway call':{sessions:[]}}[cmd]
    if (!result) process.exit(2)
    console.log(JSON.stringify(result))
  `)
  const env = { PORT: port, HQ_OPENCLAW_ENTRY: entry, SystemRoot: process.env.SystemRoot }
  const run = () => spawn(process.execPath, ['scripts/setup.mjs'], { env, windowsHide: true })
  const child = run()
  t.after(async () => {
    if (child.exitCode === null) {
      const closed = once(child, 'close')
      child.kill()
      await closed
    }
    await rm(dir, {recursive:true, force:true, maxRetries:3})
  })
  await once(child.stdout, 'data')
  const summary = await check(options([], port), 8000)
  assert.equal(summary.fresh, true)
  assert.equal(summary.schedules, 1)
  assert.doesNotMatch(JSON.stringify(summary), /secret/)
  await assert.rejects(check(options(['--demo'], port)), /Unexpected server/)
  const again = run()
  const done = once(again, 'exit')
  assert.match(String((await once(again.stdout, 'data'))[0]), /already running/)
  assert.equal((await done)[0], 0)
})
