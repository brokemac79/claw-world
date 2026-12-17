import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { collect, handover, view } from '../hq/atelier/events.js'
import { histories, incidentPrompt } from '../hq/atelier/incidents.js'
import { itinerary } from '../hq/atelier/rounds.js'
import { compareReadings, followFailure } from '../hq/atelier/compare.js'

// Exercise setup's actual CLI boundary, not a fabricated /state server. No inherited
// profile, CLI, machine counters or npm installer. Keep the fake CLI inside the fixture.
async function fixture(t, list, runs) {
  const dir = await mkdtemp(join(tmpdir(), 'partial hq '))
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }))
  const entry = join(dir, 'openclaw.mjs'), sensors = join(dir, 'sensors.mjs')
  const trace = join(dir, 'calls')
  await writeFile(entry, `
    import { appendFileSync } from 'node:fs'
    const command = process.argv.slice(2, -1).join(' ')
    const input = ${JSON.stringify({ list, runs })}
    const result = command === 'health' ? {ok:true}
      : command === 'cron list' ? input.list
      : command === 'cron runs --all --limit 100' ? input.runs
      : command.startsWith('gateway call sessions.list ') ? {sessions:[]} : null
    if (process.argv.at(-1) !== '--json' || !result) process.exit(1)
    if (command.startsWith('cron ')) appendFileSync(process.env.TRACE, command + '\\n')
    console.log(JSON.stringify(result))
  `)
  await writeFile(sensors, `
    import os from 'node:os'
    import fs from 'node:fs/promises'
    import { syncBuiltinESMExports } from 'node:module'
    os.cpus=()=>[{}]; os.loadavg=()=>[0]; os.freemem=os.totalmem=os.uptime=()=>1
    fs.statfs=async()=>({blocks:1,bfree:1,bavail:1,bsize:1})
    const read=fs.readFile
    fs.readFile=(p,...args)=>String(p).startsWith('/sys/') ? Promise.reject(Error()) : read(p,...args)
    syncBuiltinESMExports()
  `)
  const probe = createServer().listen(0, '127.0.0.1')
  await once(probe, 'listening')
  const PORT = String(probe.address().port)
  await new Promise(resolve => probe.close(resolve))
  const env = { PORT, PATH: '', HOME: dir, TRACE: trace, HQ_OPENCLAW_ENTRY: entry }
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot
  const child = spawn(process.execPath, ['--import', pathToFileURL(sensors).href, 'scripts/setup.mjs'],
    { env, windowsHide: true, timeout: 20000 })
  const stopped = once(child, 'close')
  t.after(async () => { child.kill(); await stopped })
  let output = ''
  for await (const chunk of child.stdout) {
    output += chunk
    if (output.includes('HQ ready ') && output.endsWith('\n')) break
  }
  assert.match(output, /HQ ready /)
  const state = await (await fetch('http://127.0.0.1:' + PORT + '/state')).json()
  const brief = spawn(process.execPath, ['scripts/brief.mjs'], { env, windowsHide: true, timeout: 5000 })
  const done = once(brief, 'close')
  let text = ''
  for await (const chunk of brief.stdout) text += chunk
  assert.equal((await done)[0], 0)
  assert.doesNotMatch(output + text, /PRIVATE/)
  const report = JSON.parse(text)
  assert.deepEqual(JSON.parse(output.split('HQ ready ')[1]), report)
  // The first /state may restart sampling if startup finished before verification.
  const calls = (await readFile(trace, 'utf8')).trim().split('\n')
  for (const command of ['cron list', 'cron runs --all --limit 100'])
    assert.ok([1, 2].includes(calls.filter(c => c === command).length))
  return { state, report }
}

const jobs = [{ id: 'a', name: 'PRIVATE' }, { id: 'b', name: 'PRIVATE' }]
const failure = { jobId: 'b', runId: 'bad', ts: Date.now() - 10000, status: 'error' }
const empty = { entries: [], total: 0, hasMore: false }

test('partial list: an omitted schedule is neither a known zero nor a proven current alert', async t => {
  const { report, state } = await fixture(t, { jobs: jobs.slice(0, 1), total: 2, hasMore: true }, { entries: [failure] })
  assert.equal(report.failedLastRuns24h, null)
  assert.equal(report.schedules, null)
  assert.equal(report.priority, null)
  assert.equal(state.jobsPartial, true)
  assert.equal(report.designEstimate, null)
  assert.equal(report.partial, true)
  assert.equal(report.waitingSessions, 0)
  assert.equal(report.gateway, 'responding')
  assert.equal(state.runs.length, 1)
})

test('partial runs: an empty short page with more results cannot establish zero failures', async t => {
  const { report, state } = await fixture(t, { jobs }, { entries: [], total: 1, hasMore: true })
  assert.equal(report.failedLastRuns24h, null)
  assert.equal(report.schedules, 2)
  assert.equal(report.partial, true)
  assert.equal(state.runsPartial, true)
  assert.equal(report.fresh, true)
})

test('partial totals and short pages retain an observed incident and its link', async t => {
  const { report, state } = await fixture(t, { jobs, total: 3 }, { entries: [failure], hasMore: true })
  assert.equal(state.jobsPartial, true)
  assert.equal(state.runsPartial, true)
  assert.equal(report.failedLastRuns24h, 1)
  assert.equal(report.priority, 'failed run')
  assert.match(report.review, /#attention$/)
  assert.equal(report.partial, true)
})

test('a noninitial list and a contradictory run total cannot certify empty results', async t => {
  const { state, report } = await fixture(t, { jobs: [], offset: 1, hasMore: false },
    { entries: [], total: 1, hasMore: false })
  assert.equal(state.jobsPartial, true)
  assert.equal(state.runsPartial, true)
  assert.equal(report.schedules, null)
  assert.equal(report.failedLastRuns24h, null)
})

test('complete empty and legacy unpaginated results still give real counts', async t => {
  const { report } = await fixture(t, { jobs: [], total: 0, hasMore: false }, empty)
  assert.equal(report.schedules, 0)
  assert.equal(report.failedLastRuns24h, 0)
  assert.ok(!report.partial)
  const legacy = await fixture(t, { jobs }, { entries: [] })
  assert.equal(legacy.report.schedules, 2)
  assert.equal(legacy.report.failedLastRuns24h, 0)
  assert.ok(!legacy.report.partial)
})

test('a full requested first page is usable even when older history exists', async t => {
  const entries = Array.from({length: 100}, (_, i) => ({
    ...failure, runId: 'run' + i, ts: failure.ts - i * 1000, status: 'ok',
  }))
  const { report } = await fixture(t, { jobs, total: 2, nextOffset: null },
    { entries, total: 310, offset: 0, limit: 100, nextOffset: 100, hasMore: true })
  assert.equal(report.failedLastRuns24h, 0)
  assert.equal(report.schedules, 2)
  assert.ok(!report.partial)
})

test('partial readings cannot certify recovery in watch, Follow, Activity or Morning rounds', () => {
  const t = Date.now()
  const bad = { id: 'one', job: 'b', end: t - 1000, result: 'error' }
  const good = { id: 'two', job: 'b', end: t + 500, result: 'ok' }
  const read = (time, runs, extra) => ({ at: time, state: { time, ok: true, jobs, runs,
    activity: { time, staff: [] }, ...extra } })
  const first = read(t, [bad])
  const follow = followFailure(first, handover(collect(first.state, t)).first)
  const room = { sources: ['job:b'] }
  for (const extra of [{ jobsPartial: true }, { runsPartial: true }]) {
    const next = read(t + 1000, [bad, good], extra)
    const ledger = collect(next.state, next.at)
    const light = view(room.sources, ledger)
    const [item] = histories(light, ledger, next.state, next.at)
    assert.equal(light.state, 'unavailable')
    assert.equal(item.unknown, true)
    assert.doesNotMatch(incidentPrompt(item, false), /recovered/i)
    const stops = itinerary([room], ledger, next.at)
    assert.match(stops[0].text, /partial/i)
    assert.doesNotMatch(JSON.stringify(stops), /null schedule|0 failures|Back on track|No recent linked/)
    assert.equal(follow(next).status, 'unknown')
    const gap = read(t, [bad], extra)
    const observed = collect(gap.state, t)
    assert.equal(view(room.sources, observed).state, 'error')
    assert.equal(handover(observed).summary.priority, 'failed run')
    assert.equal(followFailure(gap, handover(observed).first), null)
    for (const pair of [[first, next], [gap, read(next.at, next.state.runs)],
      [read(t, [], {jobs: []}), read(next.at, [], {jobs: [], ...extra})]]) {
      const result = compareReadings(...pair)
      assert.equal(result.comparison, 'partial')
      assert.equal(result.changes, null)
    }
  }
})
