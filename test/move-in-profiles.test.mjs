import test from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { instance } from '../hq/instance.mjs'
import { account, plan, profileBrief } from '../scripts/move-in-profiles.mjs'

test('reject the whole ambiguous request before setup, including stop', () => {
  const env = { HOME: tmpdir() }
  for (const list of ['', ',', 'work,', 'a,,b', 'x, work', 'x,y/z', 'x,..', '-demo', 'a,$HOME',
    'work,work', 'work,WORK', 'a'.repeat(65), 'a,b,c,d,e,f,g,h,i'])
    assert.throws(() => plan(['--profiles', list], env))
  for (const args of [[], ['--profiles'], ['--profiles', 'a', '--profiles', 'b'],
    ['--stop', '--profiles', 'a', '--no-github'], ['--profiles', 'a', '--demo']])
    assert.throws(() => plan(args, env))
  for (const name of ['OPENCLAW_PROFILE', 'HQ_OPENCLAW_PROFILE', 'OPENCLAW_STATE_DIR',
    'OPENCLAW_HOME', 'HQ_ARCHIVE_DIR', 'OPENCLAW_GATEWAY_URL', 'OPENCLAW_GATEWAY_PORT',
    'OPENCLAW_CONFIG_PATH', 'OPENCLAW_GATEWAY_TOKEN', 'HQ_INSTANCE', 'PORT', 'npm_config_port', 'HQ_FEEDS'])
    assert.ok(plan(['--profiles', 'work,home', '--stop'], { ...env, [name]: 'override' }).error)
  assert.equal(plan(['--no-github', '--profiles', 'a_1,b-2'], env).local, true)
})

test('only the standard OpenClaw profile paths can accompany the request', () => {
  const home = tmpdir()
  const args = ['--profiles', 'home,work']
  const standard = (name, dir) => ({ HOME: home, OPENCLAW_PROFILE: name,
    OPENCLAW_STATE_DIR: join(home, dir), OPENCLAW_CONFIG_PATH: join(home, dir, 'openclaw.json') })
  const env = standard('home', '.openclaw-home')
  for (const normal of [env, standard('default', '.openclaw'), standard(undefined, '.openclaw')]) {
    assert.deepEqual(plan(args, normal).targets.map(t => t.label), ['home', 'work'])
  }
  for (const conflict of [
    { OPENCLAW_PROFILE: 'work' }, { OPENCLAW_PROFILE: '' }, { OPENCLAW_CONFIG_PATH: '' },
    { OPENCLAW_CONFIG_PATH: join(home, '.openclaw-home', 'other.json') },
    { OPENCLAW_STATE_DIR: join(home, '.openclaw-work') }, { OPENCLAW_GATEWAY_PORT: '18789' },
    { OPENCLAW_GATEWAY_TOKEN: 'test' }, { OPENCLAW_GATEWAY_PASSWORD: 'test' },
    { OPENCLAW_GATEWAY_URL: 'test' }, { HQ_OPENCLAW_PROFILE: 'home' }, { OPENCLAW_HOME: home },
    { HQ_INSTANCE: 'office' }, { OPENCLAW_AGENT_DIR: home }, { OPENCLAW_WORKSPACE_DIR: home },
    { OPENCLAW_PROFILE: '../other' },
  ]) assert.ok(plan(args, { ...env, ...conflict }).error)
})

test('the running agent keeps its own profile while each child uses its assigned CLI', async t => {
  const { dir, add, call } = await fixture(t)
  const a = 'agent' + process.pid, b = 'other' + process.pid
  const state = await add(a)
  await add(b)
  const agent = { OPENCLAW_PROFILE: a, OPENCLAW_STATE_DIR: state,
    OPENCLAW_CONFIG_PATH: join(state, 'openclaw.json') }
  const names = a + ',' + b
  const result = await call(names, ['--no-github'], 0, agent)
  assert.ok(result.hqs.every(h => h.fresh && h.started))
  const other = await call(b, ['--no-github'], 0, agent)
  assert.equal(other.hqs[0].building, result.hqs[1].building)
  assert.equal(other.hqs[0].started, false)
  const stopped = await call(names, ['--stop'], 0, agent)
  assert.ok(stopped.hqs.every(h => h.status === 'stop-requested'))
  assert.equal(agent.OPENCLAW_STATE_DIR, join(dir, '.openclaw-' + a))
})

test('one account: consensus per metric, not sums or majority votes', () => {
  const a = { status: 'available', merged7d: 0, reviewRequests: 2 }
  const b = { ...a, merged7d: 1, reviewRequests: null }
  assert.deepEqual(account([a, a]), { scope: 'account', merged7d: 0, merged7dStatus: 'available',
    reviewRequests: 2, reviewRequestsStatus: 'available' })
  assert.deepEqual(account([a, b, a]), { scope: 'account', merged7d: null, merged7dStatus: 'conflict',
    reviewRequests: 2, reviewRequestsStatus: 'partial' })
  for (const samples of [[], [null], [{ ...a, status: 'stale' }], [{ ...a, stale: 'merged7d' }],
    [{ ...a, merged7d: '1' }], [{ ...a, merged7d: -1 }]]) {
    assert.equal(account(samples).merged7d, null)
    assert.equal(account(samples).merged7dStatus, 'unavailable')
  }
  assert.deepEqual(account([a], true), { scope: 'account', status: 'disabled' })
})

test('profile chat names only verified building and review links and reports the account once', () => {
  const building = 'http://127.0.0.1:18810/atelier#shift'
  const review = building.replace('#shift', '#attention')
  const hq = { fresh: true, mode: 'private', schedules: 5, building, review, priority: 'failed run',
    rounds: 'PRIVATE', recent: 'PRIVATE', personal: { mappedSchedules: 4, fallbackSchedules: 2, unassignedSchedules: 1 } }
  const github = { merged7d:0, merged7dStatus:'partial', reviewRequests:null, reviewRequestsStatus:'conflict' }
  const report = profileBrief({ hqs:[hq, { error:'profile-unavailable' }, {
    ...hq, priority:null, partial:true, schedules:null, building:building.replace('18810','18811')
  }], github })
  const fallback = profileBrief({ hqs: [{ ...hq, townUnavailable: true, town: 'https://example.invalid/town' }], github })
  assert.match(fallback, /Town unavailable.*npm run --silent town/)
  assert.ok(fallback.includes(building))
  assert.doesNotMatch(fallback, /example\.invalid/)
  assert.match(report, /Slot 1 · 4 of 5 schedules mapped, 2 in a default room, 1 unassigned/)
  assert.ok(report.includes('Building ' + building + '\nReview failed run ' + review))
  assert.match(report, /Slot 2 · Profile unavailable\.\n\nSlot 3 · Schedule coverage unknown · Partial reading/)
  assert.equal(report.match(/#attention/g).length, 1)
  assert.equal(report.match(/Shared GitHub account/g).length, 1)
  assert.match(report, /Merged PRs in 7 days 0 \(partial\) · Open review requests conflicting readings/)
  assert.doesNotMatch(report, /null|PRIVATE/)
  const local = profileBrief({ hqs:[{ ...hq, review:'unverified' }, { ...hq, fresh:false },
    { ...hq, building:'unverified' }], github:{ status:'disabled' } })
  assert.doesNotMatch(local, /attention|unverified|GitHub/)
  assert.equal(local.match(/#shift/g).length, 1)
})

test('profile brief keeps working links on exit 2 and rejects stop or repeated brief flags', async t => {
  const { add, call } = await fixture(t)
  const name = 'brief' + process.pid
  await add(name)
  const list = 'absent,' + name
  const raw = await call(list, ['--no-github'], 2)
  const brief = await call(list, ['--no-github', '--brief'], 2)
  assert.equal(brief.trim(), profileBrief(raw))
  assert.match(brief, /Slot 1 · Profile unavailable\.\n\nSlot 2 · /)
  assert.equal(raw.hqs[1].town, raw.hqs[1].building.replace('/atelier#shift', '/town'))
  assert.ok(brief.includes(raw.hqs[1].town))
  assert.ok(brief.includes(raw.hqs[1].building))
  assert.ok(brief.includes(raw.hqs[1].review))
  assert.doesNotMatch(brief, /rounds|GitHub|#recent/)
  assert.equal(await call(name, ['--stop', '--brief'], 1), '')
  assert.equal(await call(name, ['--brief', '--brief'], 1), '')
  assert.equal((await call(name, ['--no-github'])).hqs[0].started, false)
})

async function fixture(t) {
  const dir = await mkdtemp(join(tmpdir(), 'hq group '))
  const entry = join(dir, 'stub.mjs')
  await writeFile(entry, 'process.exit(1)')
  const env = { HOME: dir, USERPROFILE: dir, PATH: dir, TMPDIR: dir, TEMP: dir, TMP: dir,
    TRACE: join(dir, 'trace'), HQ_OPENCLAW_ENTRY: entry,
    NODE_OPTIONS: '--import=' + new URL('personal-fixture.mjs', import.meta.url).href }
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot
  const call = async (list, flags = [], code = 0, extra = {}) => {
    const args = ['scripts/move-in.mjs', ...(list ? ['--profiles', list] : []), ...flags]
    const r = await promisify(execFile)(process.execPath, args, {
      env: { ...env, ...extra }, windowsHide: true, timeout: 25000,
    }).catch(error => error)
    assert.equal(r.code ?? 0, code, r.stderr)
    assert.doesNotMatch(r.stdout + r.stderr, /PRIVATE_FIXTURE|sessionKey|instanceKey|\.mjs|build |digest|hq group |secret/)
    if (flags.includes('--brief') || !list && flags.includes('--stop')) return r.stdout
    return r.stdout ? JSON.parse(r.stdout) : null
  }
  const names = []
  const add = async name => {
    const folder = join(dir, '.openclaw-' + name)
    await mkdir(folder)
    await writeFile(join(folder, 'openclaw.json'), '{}')
    names.push(name)
    return folder
  }
  t.after(async () => {
    try { if (names.length) await call(names.join(','), ['--stop']) }
    finally { await rm(dir, { recursive: true, force: true, maxRetries: 5 }) }
  })
  return { dir, add, call, environment:env, trace: () => readFile(env.TRACE, 'utf8') }
}

test('Yesterday reads only already managed profiles, respects order and never starts or stops an HQ', async t => {
  const { call, add, dir, environment } = await fixture(t)
  const name = 'day' + process.pid
  const other = 'two' + process.pid
  await add(name)
  await add(other)
  const read = async (list, code = 0, flags = [], env = {}) => {
    const r = await promisify(execFile)(process.execPath, ['scripts/yesterday.mjs', '--profiles', list, ...flags], {
      env: { ...environment, ...env }, windowsHide: true, timeout: 15000,
    }).catch(error => error)
    assert.equal(r.code ?? 0, code)
    assert.equal(r.stderr, '')
    assert.doesNotMatch(r.stdout, /PRIVATE|stub|localhost|127\.0|\.mjs|build |digest|sessionKey|https?:|[a-f0-9]{24}/i)
    assert.ok(!r.stdout.includes(name) && !r.stdout.includes(other))
    return flags.includes('--brief') ? r.stdout : JSON.parse(r.stdout)
  }
  const both = name + ',' + other
  const before = await readdir(dir)
  assert.equal((await read(both, 1)).status, 'unknown')
  assert.deepEqual(await readdir(dir), before)
  const managed = await call(name, ['--no-github'])
  const link = managed.hqs[0].building
  const first = await read(other + ',' + name, 2, ['--zone','Europe/London'])
  assert.equal(first.status, 'partial')
  assert.deepEqual(first.hqs.map(h => [h.slot,h.status]), [[1,'unknown'],[2,'fresh']])
  assert.equal(first.hqs[0].counts, null)
  assert.equal(first.hqs[1].unseen, 4)
  const brief = await read(other + ',' + name, 2, ['--zone', 'Europe/London', '--brief'])
  assert.match(brief, /^Slot 1 · Yesterday unknown\..*\nSlot 2 · No finishes visible yesterday\. 4 listed schedules .*inactivity\.\n$/)
  for (const [list, flags, env] of [
    [both, ['--stop']], [both, ['--no-github']], [both, ['--zone', 'bad']],
    [both, ['--profiles',name]], [name + ',' + name, []], [both, [], { PORT:'18888' }],
  ]) assert.equal((await read(list, 1, flags, env)).counts, null)
  assert.equal((await fetch(link)).status, 200)
  await call(other, ['--no-github'])
  const home = join(dir, '.openclaw-' + name)
  const result = await read(both, 0, [], { OPENCLAW_PROFILE:name, OPENCLAW_STATE_DIR:home,
    OPENCLAW_CONFIG_PATH:join(home,'openclaw.json') })
  assert.equal(result.status, 'complete')
  assert.deepEqual(result.hqs.map(h => [h.slot,h.status,h.unseen]), [[1,'fresh',4],[2,'fresh',4]])
  assert.ok(result.hqs.every(h => h.handover.includes('Missing history')))
  assert.deepEqual((await read(both, 0, ['--brief'])).trim().split('\n').map(s => s.slice(0, 6)), ['Slot 1', 'Slot 2'])
  await call(name, ['--stop'])
  assert.equal((await read(both, 2)).hqs[0].status, 'unknown')
  await assert.rejects(fetch(link))
})

test('missing profiles never launch, partial setup preserves fresh links, no implicit GitHub', async t => {
  const { call, add, dir, trace } = await fixture(t)
  const name = 'fixture' + process.pid
  const folder = await add(name)
  const before = await readdir(dir)
  assert.equal(await call(name + ',../secret', [], 1), null)
  assert.equal(await call(name + ',absent', [], 1, { OPENCLAW_PROFILE: 'secret' }), null)
  assert.equal((await call('absent', [], 1)).hqs[0].error, 'profile-unavailable')
  assert.deepEqual(await readdir(dir), before)
  const r = await call('absent,' + name, ['--no-github'], 2)
  assert.equal(r.status, 'partial')
  assert.equal(r.github.status, 'disabled')
  assert.deepEqual(r.hqs[0], { slot: 1, error: 'profile-unavailable' })
  const hq = r.hqs[1]
  assert.equal(hq.slot, 2)
  assert.equal(hq.fresh, true)
  assert.equal(hq.personal.mappedSchedules, hq.schedules)
  assert.ok(!JSON.stringify(r).includes(name))
  assert.equal((await call(name, [], 1)).hqs[0].error, 'port-in-use')
  assert.equal((await call(name, ['--no-github'])).hqs[0].started, false)
  assert.doesNotMatch(await trace(), /^gh$/m)
  assert.deepEqual(await readdir(folder), ['openclaw.json'])
  await rm(folder, { recursive: true })
  assert.equal((await call(name, ['--stop'])).hqs[0].status, 'stop-requested')
  await assert.rejects(fetch(hq.building))
  assert.equal((await call(name, ['--stop'])).hqs[0].status, 'not-managed')
  assert.deepEqual((await readdir(dir)).sort(), ['stub.mjs', 'trace'])
})

test('real equal-port profiles cannot adopt or stop one another or an unrelated listener', async t => {
  const { call, add } = await fixture(t)
  const ports = new Map()
  let first, second, port
  for (let i = 0; !first; i++) {
    second = 'collision' + process.pid + '_' + i
    port = instance({ HQ_OPENCLAW_PROFILE: second }).port
    first = ports.get(port)
    ports.set(port, second)
  }
  await add(first)
  await add(second)
  const r = await call(first + ',' + second, [], 1)
  assert.deepEqual(r.hqs.map(h => h.error), ['port-collision', 'port-collision'])
  let connections = 0
  const listener = createServer(socket => { connections++; socket.destroy() })
  listener.listen(port, '127.0.0.1')
  await once(listener, 'listening')
  try {
    assert.equal((await call(first, [], 1)).hqs[0].error, 'port-in-use')
    assert.equal((await call(first, ['--stop'])).hqs[0].status, 'not-managed')
    assert.ok(listener.listening)
    assert.equal(connections, 0)
  } finally { await new Promise(resolve => listener.close(resolve)) }
  const { hqs: [hq], github } = await call(first, [], 0, { FIXTURE: 'missing' })
  assert.equal(github.merged7dStatus, 'unavailable')
  assert.equal((await call(second, [], 1)).hqs[0].error, 'port-in-use')
  assert.equal((await call(second, ['--stop'])).hqs[0].status, 'not-managed')
  assert.equal((await fetch(hq.building)).status, 200)
})

test('single HQ and grouped setup cannot stop each other; stale mode is replaced after binding', async t => {
  const { call, add, dir } = await fixture(t)
  const name = 'single' + process.pid
  await add(name)
  const env = { HQ_OPENCLAW_PROFILE: name }
  const single = await call(null, [], 0, env)
  try {
    assert.equal(single.instance, name)
    assert.equal((await call(name, ['--stop'])).hqs[0].status, 'not-managed')
    assert.equal((await call(name, ['--no-github'], 1)).hqs[0].error, 'port-in-use')
    assert.equal((await fetch(single.building)).status, 200)
  } finally { await call(null, ['--stop'], 0, env) }

  const partial = await call(name, [], 0, { FIXTURE: 'partial' })
  const [hq] = partial.hqs
  assert.equal(hq.partial, true)
  assert.equal(hq.schedules, null)
  assert.equal(hq.personal.mappedSchedules, null)
  assert.equal(hq.personal.layout, 'unavailable')
  assert.match(await call(null, ['--stop'], 0, env), /No managed/)
  assert.equal((await fetch(hq.building)).status, 200)
  const path = join(dir, (await readdir(dir)).find(file => file.endsWith('.session')))
  const old = await readFile(path)
  await call(name, ['--stop'])
  // Simulate a marker left behind by a power loss, not a live listener.
  await writeFile(path, old, { flag: 'wx' })
  const fresh = await call(name, ['--no-github'])
  assert.equal(fresh.hqs[0].started, true)
  assert.notDeepEqual(await readFile(path), old)
  assert.equal((await call(name, ['--no-github'])).hqs[0].started, false)
  await call(name, ['--stop'])
  await assert.rejects(fetch(hq.building))
})
