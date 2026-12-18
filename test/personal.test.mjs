import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { githubActivity, inventory, channelCount } from '../hq/inventory.mjs'
import { githubFeeds, personalPlan } from '../hq/personal.js'
import { restore } from '../hq/atelier/catalogue.js'
import { collect, view, handover, attentionRoom } from '../hq/atelier/events.js'

const host = '127.0.0.1'
async function fixture(t, mode, flags = ['--personal']) {
  const dir = await mkdtemp(join(tmpdir(), 'personal hq '))
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }))
  const probe = createServer().listen(0, host)
  await once(probe, 'listening')
  const PORT = String(probe.address().port)
  await new Promise(resolve => probe.close(resolve))
  const env = { PORT, HOME: dir, PATH: dir, FIXTURE: mode, TRACE: join(dir, 'trace'),
    HQ_OPENCLAW_ENTRY: join(dir, 'test cli.mjs') }
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot
  await writeFile(env.HQ_OPENCLAW_ENTRY, 'process.exit(1)')
  const start = args => spawn(process.execPath, ['--import', new URL('./personal-fixture.mjs', import.meta.url).href,
    'scripts/setup.mjs', ...args], { env, windowsHide: true, timeout: 30000 })
  const child = start(flags)
  const stopped = once(child, 'close')
  t.after(async () => { child.kill(); await stopped })
  let output = ''
  for await (const chunk of child.stdout) {
    output += chunk
    if (output.includes('HQ ready ') && output.endsWith('\n')) break
  }
  assert.match(output, /HQ ready /)
  assert.doesNotMatch(output, /PRIVATE_FIXTURE|digest|trello|job:|feed:|not-delivered|test cli/)
  const result = JSON.parse(output.split('HQ ready ')[1])
  const origin = 'http://' + host + ':' + PORT
  const get = (path, headers) => fetch(origin + path, { headers })
  const state = await (await get('/state')).json()
  const again = async (args = flags) => {
    const proc = args ? start(args) : spawn(process.execPath, ['scripts/brief.mjs'], { env, windowsHide: true, timeout: 8000 })
    const done = once(proc, 'close')
    let out = ''
    for await (const chunk of proc.stdout) out += chunk
    const [code] = await done
    return { code, out }
  }
  return { result, state, origin, get, again, calls: () => readFile(env.TRACE, 'utf8') }
}

test('personal setup, brief and rerun: private first-open rooms, reasons, attention and GitHub totals', async t => {
  const { result, state, origin, get, again, calls } = await fixture(t)
  assert.equal(result.building, origin + '/atelier#shift')
  assert.equal(result.review, origin + '/atelier#attention')
  assert.equal(result.priority, 'failed run')
  assert.equal(result.waitingSessions, 1)
  assert.equal(result.failedLastRuns24h, 1)
  const p = result.personal
  assert.deepEqual([p.agents, p.eligibleSkills, p.channels, p.mappedSchedules, p.unassignedSchedules], [2,1,1,4,0])
  assert.deepEqual(p.github, { status: 'available', merged7d: 4, reviewRequests: 2 })
  assert.doesNotMatch(JSON.stringify(state.personal), /PRIVATE_FIXTURE|trello|digest/)
  const { layout, summary } = personalPlan(state)
  assert.deepEqual(summary, p)
  const { rooms } = restore(layout)
  assert.doesNotMatch(JSON.stringify(layout), /PRIVATE_FIXTURE|digest|trello/)
  const room = type => rooms.find(r => r.type === type)
  assert.equal(room('post').sources.length, 2)
  assert.notEqual(...room('post').sources)
  assert.equal(room('automation').sources.length, 1)
  assert.deepEqual(room('project').sources, [])
  assert.equal(room('weather'), undefined)
  assert.deepEqual(room('agents').sources, ['sessions'])
  assert.deepEqual(room('control').sources, ['decisions'])
  assert.deepEqual(room('comms').sources, ['receipts'])
  const ledger = collect(state)
  assert.equal(attentionRoom(rooms, handover(ledger).first), room('engineering'))
  const reading = view(room('engineering').sources, ledger)
  assert.equal(reading.state, 'error')
  assert.equal(ledger.sources.get('feed:claw-world-github').label, 'GitHub · PRs merged in 7 days: 4')
  assert.equal(ledger.sources.get('feed:claw-world-reviews').label, 'GitHub · Open review requests: 2')
  const healthy = collect({ ...state, runs: state.runs.map(r => ({ ...r, result: 'ok' })) })
  assert.equal(view(room('engineering').sources, healthy).state, 'completed')
  assert.equal(view(room('engineering').sources, healthy).events.length, 1)
  assert.equal((await get('/state', { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await get('/inventory.mjs')).status, 403)
  const brief = await again(null)
  assert.equal(brief.code, 0)
  assert.deepEqual(JSON.parse(brief.out), result)
  const reused = await again()
  assert.equal(reused.code, 0)
  assert.deepEqual(JSON.parse(reused.out.split('HQ already running ')[1]), result)
  assert.equal((await again(['--personal', '--no-github'])).code, 1)
  const trace = await calls()
  for (const cmd of ['agents list', 'skills list', 'gh'])
    assert.equal(trace.split('\n').filter(x => x === cmd).length, cmd === 'gh' ? 2 : 1)
})

test('unavailable optional inventory and GitHub never require sign-in or block known schedules', async t => {
  const { result, state } = await fixture(t, 'missing')
  assert.deepEqual(result.personal.github, { status: 'unavailable' })
  assert.equal(result.personal.agents, null)
  assert.equal(result.personal.eligibleSkills, null)
  assert.equal(result.personal.mappedSchedules, 4)
  assert.equal(state.feeds, undefined)
})

test('local-only, partial and ordinary modes cannot silently contact GitHub or seed incomplete schedules', async t => {
  const { result, calls, state } = await fixture(t, 'partial', ['--personal', '--no-github'])
  assert.equal(result.schedules, null)
  assert.equal(result.personal.github.status, 'disabled')
  assert.equal(result.personal.mappedSchedules, null)
  assert.equal(personalPlan(state).layout, undefined)
  assert.doesNotMatch(await calls(), /gh/)
  const normal = await fixture(t, '', [])
  assert.equal(normal.result.personal, undefined)
  assert.equal((await normal.get('/personal-entry.js')).status, 403)
  assert.equal((await normal.again(['--personal'])).code, 1)
  assert.equal((await normal.again(['--personal', '--demo'])).code, 1)
  assert.doesNotMatch(await normal.calls(), /gh|agents list|skills list/)
})

test('no false zero for incomplete, malformed or denied GitHub searches or inventories', async () => {
  for (const stdout of ['token', '[-1,false]', '[0,true]', '["4",false]', '[4,null]', 'null']) {
    assert.equal(await githubActivity(async () => ({ stdout })), null)
  }
  const partial = await githubActivity(async (_, args) => {
    if (args[5].includes('review-requested')) throw Error('denied')
    return { stdout: '[0,false]' }
  })
  assert.equal(partial.merged7d, 0)
  assert.equal(partial.reviewRequests, null)
  assert.equal(githubFeeds(partial).length, 1)
  const empty = await inventory(async () => ({ agents: [], skills: [] }), 'local')
  assert.equal(empty.agents, 0)
  assert.equal(empty.eligibleSkills, 0)
  const missing = await inventory(async () => ({ agents: [null], skills: [], hasMore: true }), 'local')
  assert.equal(missing.agents, null)
  assert.equal(missing.eligibleSkills, null)
  assert.equal(channelCount({ channels: { test: {} } }), null)
})

test('local feed matches, stale data, duplicate IDs, empty plans and large inventories stay bounded', () => {
  const now = Date.now()
  const github = { observed: now - 90000, merged7d: 5, reviewRequests: 0 }
  const feed = { version: 1, source: 'example', name: 'Forecast weather', observed: now, events: [] }
  const s = { time: now, ok: true, personal: { mode: 'github', github }, jobs: [], runs: [],
    feeds: [...githubFeeds(github), feed] }
  const empty = personalPlan(s)
  assert.equal(empty.summary.github.status, 'stale')
  assert.equal(empty.summary.mappedSchedules, 0)
  assert.equal(empty.summary.linkedFeeds, 1)
  assert.deepEqual(empty.layout.rooms.find(r => r.type === 'weather').sources, ['feed:example'])
  s.jobs = [{ id: 'duplicate', name: 'inbox' }, { id: 'duplicate', name: 'build' }]
  assert.equal(personalPlan(s).summary.unassignedSchedules, 2)
  s.jobs = Array.from({ length: 113 }, (_, i) => ({ id: String(i), name: '<script>github</script>' }))
  const big = personalPlan(s)
  assert.equal(big.summary.mappedSchedules, 100)
  assert.equal(big.summary.unassignedSchedules, 13)
  restore(big.layout)
  s.time -= 90000
  assert.equal(personalPlan(s).layout, undefined)
})
