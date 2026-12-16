import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { spawn } from 'node:child_process'
import { catalogue, templates, extension, restore, layout } from '../hq/atelier/catalogue.js'
import { collect, view, adapters } from '../hq/atelier/events.js'
import { recommend, arrange, discover } from '../hq/designer.mjs'
import { sample } from '../hq/atelier/sample.js'
const now = Date.now()
const raw = JSON.parse(await readFile('examples/greenhouse.json', 'utf8'))
const feed = {
  version: 1,
  name: 'Climate',
  source: 'seedlings',
  observed: now,
  events: [{ id: 'a', state: 'running', label: 'Check', at: now }],
}

test('39 designs, valid starter layouts and independent room identities', () => {
  assert.equal(catalogue.length, 39)
  assert.equal(new Set(catalogue.map((x) => x.id)).size, 39)
  for (const ids of Object.values(templates)) assert.equal(layout(ids).length, ids.length)
  const rooms = layout(['post', 'post', 'local-greenhouse'], [extension(raw)])
  rooms[0].sources.push('job:a')
  rooms[0].name = 'Example'
  rooms[0].floor = 3
  assert.deepEqual(rooms[1].sources, [])
  const data = { version: 1, rooms, extras: [raw] }
  assert.deepEqual(restore(data).rooms, rooms)
  assert.throws(() => restore({ ...data, rooms: [rooms[0], rooms[0]] }))
  assert.throws(() => restore({ ...data, version: 4 }))
})
test('only reviewed data shapes; no code, URLs as sources or unknown fields', () => {
  assert.equal(extension(raw).source, 'feed:seedlings')
  for (const prop of [
    { script: 'x' },
    { design: 'unknown' },
    { source: 'https://example.com' },
    { version: 2 },
    { name: '<script>' },
    { theme: 'bad' },
  ])
    assert.throws(() => extension({ ...raw, ...prop }))
  for (const input of [
    [feed, feed],
    [{ ...feed, secret: 'x' }],
    [{ ...feed, observed: now + 30000 }],
    [{ ...feed, events: [...feed.events, ...feed.events] }],
    [{ ...feed, events: [{ ...feed.events[0], state: 'approval-ish' }] }],
  ])
    assert.throws(() => adapters(input, now))
})
test('scheduled work uses IDs, not names; multiple bindings never add up twice', () => {
  const s = sample(now)
  s.jobs[0].name = 'OpenClaw morning briefing'
  const l = collect(s, now)
  assert.equal(view(['job:sample0', 'planner'], l).active, 3)
  assert.equal(view(['job:sample0', 'agent:ash'], l).active, 1)
  assert.equal(view(['job:sample3'], l).state, 'completed')
  assert.equal(view(['job:sample3'], l).next.at, s.jobs[3].next)
  assert.equal(view(['job:sample6'], l).state, 'error')
  assert.equal(view(['faults'], l).events.length, 1)
  assert.equal(view([], l).state, 'disconnected')
  assert.equal(view(['feed:new'], l).state, 'unavailable')
  assert.equal(view(['job:sample0'], collect(s, now + 76000)).state, 'unavailable')
})
test('pending means an explicit flag; not queue depth, failure or delivery', () => {
  const s = sample(now)
  assert.equal(view(['decisions'], collect(s, now)).state, 'pending')
  s.activity.staff[0].waiting = false
  s.activity.queued = 100
  assert.equal(view(['decisions'], collect(s, now)).state, 'idle')
  assert.equal(view(['sessions'], collect(s, now + 31000)).state, 'unavailable')
  assert.equal(view(['receipts'], collect(s, now)).active, 0)
})
test('producer observations expire independently, even for running and pending', () => {
  const s = { feeds: adapters([feed], now) }
  assert.equal(view(['feed:seedlings'], collect(s, now)).state, 'running')
  assert.equal(view(['feed:seedlings'], collect(s, now + 76000)).state, 'unavailable')
})
test('optional AI gets only coarse counts and types, never raw job or skill names', async () => {
  const report = recommend([{ name: 'Calendar PRIVATE' }], ['PRIVATE'], ['gmail-PRIVATE'])
  assert.ok(report.picks.includes('post'))
  const request = async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/generate')
    assert.equal(options.redirect, 'error')
    assert.ok(!options.body.includes('PRIVATE'))
    return { ok: true, json: async () => ({ response: '"B"' }) }
  }
  assert.deepEqual((await arrange(report, 'local', request)).picks.slice(0, 2), ['reception', 'post'])
  await assert.rejects(arrange(report, 'model-cloud', request))
  await assert.rejects(
    arrange(report, 'local', async () => ({ ok: true, json: async () => ({ response: '123' }) })),
  )
  const fallback = await discover(
    async () => {
      throw Error()
    },
    true,
    '',
    null,
  )
  assert.match(fallback.method, /rules/)
  assert.ok(fallback.partial)
  assert.deepEqual(fallback.picks, ['operations', 'library'])
})
async function serve(t, file, env = {}) {
  const socket = createServer().listen(0, '127.0.0.1')
  await once(socket, 'listening')
  const port = socket.address().port
  socket.close()
  await once(socket, 'close')
  const proc = spawn(process.execPath, [file], { env: { PORT: String(port), ...env } })
  t.after(() => proc.kill())
  await once(proc.stdout, 'data')
  return 'http://127.0.0.1:' + port
}
test('showroom cannot read private state or request discovery', async (t) => {
  const base = await serve(t, 'hq/preview.mjs')
  assert.match(await (await fetch(base)).text(), /<html data-demo/)
  for (const p of [
    '/state',
    '/ledger/usage',
    '/designer.mjs',
    '/design',
    '/discover',
    '/server.mjs',
    '/api/me',
  ])
    assert.equal((await fetch(base + p)).status, 404)
})
test('private HQ: real HTTP, synthetic CLI, local opt-in, adapter and redaction', async (t) => {
  const dir = await mkdtemp(tmpdir() + '/claw-at-')
  t.after(() => rm(dir, { recursive: true, force: true }))
  await writeFile(dir + '/feeds.json', JSON.stringify([feed]))
  const base = await serve(t, 'test/fixture-hq.mjs', {
    FIXTURE: 'redaction',
    HQ_FEEDS: dir + '/feeds.json',
  })
  for (const p of ['/design', '/discover']) {
    for (const headers of [
      {},
      { Origin: base },
      { Origin: 'https://example.org', 'X-HQ-Consent': 'once' },
    ])
      assert.equal((await fetch(base + p, { method: 'POST', headers })).status, 403)
    const r = await fetch(base + p, {
      method: 'POST',
      headers: { Origin: base, 'X-HQ-Consent': 'once' },
    })
    const json = await r.json()
    assert.ok(json.picks.includes('post'))
    assert.ok(!JSON.stringify(json).includes('PRIVATE'))
  }
  const data = await (await fetch(base + '/state')).json()
  assert.equal(data.jobs[0].name, 'Post')
  assert.equal(data.feeds[0].name, 'Climate')
  assert.ok(!JSON.stringify(data).includes('PRIVATE'))
  assert.equal(
    (await fetch(base + '/state', { headers: { Origin: 'https://example.com' } })).status,
    403,
  )
})

import { proposal, approve, matches } from '../hq/atelier/connect.js'
test('setup suggests only unambiguous names, keeps old keys, rejects either duplicate independently', () => {
  const s = sample(now)
  s.jobs = s.jobs.slice(0, 3)
  s.jobs[0].name = s.jobs[1].name = 'Inbox digest'
  s.jobs[2].name = 'GitHub nightly build'
  const plan = proposal(['post', 'engineering'], collect(s, now))
  assert.deepEqual(matches('GitHub inbox'), ['post', 'engineering'])
  assert.deepEqual(matches('admin'), [])
  const linked = plan.choices.filter((c) => c.target)
  assert.equal(linked.length, 3)
  const saved = layout(['post'])
  const before = JSON.stringify(saved)
  linked[1].target = ''
  const result = approve(plan, saved)
  assert.equal(JSON.stringify(saved), before)
  assert.deepEqual(
    result.slice(1).map((r) => r.sources),
    [['job:sample0'], ['job:sample2']],
  )
  assert.equal(proposal(['library'], collect()).draft.length, 0)
})
test('one build alone and mixed duplicate jobs get usable Ground rooms, optional broad feeds stay off', () => {
  const s = sample(now)
  s.jobs = s.jobs.slice(0, 3)
  s.jobs[0].name = 'Nightly build'
  s.jobs[1].name = s.jobs[2].name = 'Inbox digest'
  assert.equal(recommend([s.jobs[0]], [], []).picks[0], 'engineering')
  const plan = proposal(['agents', 'operations', 'automation'], collect(s, now))
  assert.deepEqual(
    approve(plan).map((r) => [r.type, r.floor, r.sources.length]),
    [
      ['engineering', 0, 1],
      ['post', 0, 2],
    ],
  )
  assert.equal(plan.optional.length, 3)
})
