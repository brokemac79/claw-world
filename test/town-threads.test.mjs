import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { createDesk } from '../hq/town/threads.mjs'
import { issue, consume } from '../hq/town/thread-ticket.mjs'

function init(t, changes = {}) {
  const entry = {
    key: 'agent:main:dashboard:fixture',
    sessionId: 'private-id',
    kind: 'direct',
    agentId: 'main',
    createdVia: 'operator',
    sharingRole: 'owner',
    label: 'Build a website',
    status: 'done',
    updatedAt: 100,
    ...changes,
  }
  const calls = [],
    data = { sessions: [entry] },
    chat = {
      sessionId: entry.sessionId,
      messages: [
        { role: 'assistant', content: 'Ready' },
        { role: 'system', content: 'do not forward' },
      ],
    }
  const gateway = {
    stop() {},
    async call(method, params) {
      calls.push({ method, params })
      if (method === 'agents.list') return { agents: [{ id: 'main' }, { id: 'second' }] }
      if (method === 'sessions.list') return data
      if (method === 'chat.history') return chat
      if (method === 'chat.send') return { status: 'started', runId: params.idempotencyKey }
      throw Error('unsupported')
    },
  }
  const desk = createDesk({ target: { label: 'Home' }, gateway, verify: (_, code) => code === 'local-test' })
  t.after(() => desk.close())
  const pair = async () => (await desk.handle({ action: 'pair', code: 'local-test' })).token
  const as =
    (key) =>
    (action, o = {}) =>
      desk.handle({ action, ...o }, key)
  return { desk, pair, as, calls, entry, data, chat, gateway }
}
const prepare = (ask, r, fields = {}) =>
  ask('prepare', { id: r.id, agent: r.agent, room: r.room, text: 'What happened?', ...fields })

test('pairing code is bound to one HQ process, expires and cannot be reused', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'claw-proof-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const boot = 'a'.repeat(32)
  const first = issue(boot, root, 500)
  assert.equal(consume('b'.repeat(32), first, root, 600), false)
  assert.equal(consume(boot, first, root, 300500), false)
  const second = issue(boot, root, 1000)
  assert.equal(consume(boot, first, root, 1500), false)
  assert.equal(consume(boot, second, root, 1500), true)
  assert.equal(consume(boot, second, root, 1500), false)
  assert.throws(() => issue('../other', root))
})
test('locked HQ does no chat work, rotates tokens and hides raw handles', async (t) => {
  const { as, pair, calls, entry, chat } = init(t)
  await assert.rejects(as('')('list'), /Pair/)
  await assert.rejects(as('')('pair', { code: 'bad' }), /invalid/)
  const ask = as(await pair())
  assert.equal(calls.length, 0)
  const list = await ask('list')
  assert.doesNotMatch(JSON.stringify(list), /private-id|agent:main:/)
  const r = list.rows[0]
  assert.ok(r.reply)
  assert.equal(r.room, 'engineering')
  assert.equal((await ask('list')).rows[0].id, r.id)
  await assert.rejects(ask('history', { id: entry.key }))
  assert.deepEqual(await ask('history', { id: r.id }), {
    messages: [{ role: 'assistant', text: 'Ready', at: 0 }],
  })
  chat.sessionId = 'rotated'
  await assert.rejects(ask('history', { id: r.id }), /changed/)
  const second = as(await pair())
  await assert.rejects(ask('list'), /Pair/)
  await assert.rejects(second('history', { id: r.id }))
  await second('lock')
  await assert.rejects(second('list'))
})
test('view only for active, waiting, external, archived or delegated threads', async (t) => {
  for (const change of [
    { key: 'agent:main:cron:clock' },
    { key: 'agent:main:subagent:helper' },
    { status: 'running' },
    { status: 'queued' },
    { status: undefined },
    { kind: 'group' },
    { lastChannel: 'telegram' },
    { deliveryContext: { to: 'external' } },
    { isBackground: true },
    { sharingRole: 'viewer' },
    { sendDisabledReason: 'disabled' },
    { createdVia: 'external' },
    { archived: true },
    { hasActiveRun: true },
    { permissionModePending: true },
  ]) {
    const { as, pair } = init(t, change)
    const ask = as(await pair()),
      r = (await ask('list')).rows[0]
    assert.equal(r.reply, false, JSON.stringify(change))
    await assert.rejects(prepare(ask, r))
  }
  const { as, pair } = init(t, { workspaceReadDisabledReason: 'blocked' })
  assert.deepEqual((await as(await pair())('list')).rows, [])
})
test('preview binds profile, room, agent and message, submits once to exact session', async (t) => {
  const { as, pair, calls, entry } = init(t)
  const ask = as(await pair()),
    r = (await ask('list')).rows[0]
  for (const fields of [
    { text: '/new' },
    { text: '  STOP' },
    { text: 'x'.repeat(3001) },
    { agent: 'second' },
    { room: 'home' },
    { sessionKey: 'other' },
  ])
    await assert.rejects(prepare(ask, r, fields))
  const p = await prepare(ask, r)
  assert.equal(p.profile, 'Home')
  assert.equal(calls.filter((c) => c.method === 'chat.send').length, 0)
  await assert.rejects(ask('submit', { ticket: p.ticket, text: 'different' }))
  const first = ask('submit', { ticket: p.ticket })
  await assert.rejects(ask('submit', { ticket: p.ticket }))
  assert.deepEqual(await first, { id: r.id })
  await assert.rejects(ask('submit', { ticket: p.ticket }))
  const sends = calls.filter((c) => c.method === 'chat.send')
  assert.equal(sends.length, 1)
  const { idempotencyKey, ...params } = sends[0].params
  assert.ok(idempotencyKey)
  assert.deepEqual(params, {
    sessionKey: entry.key,
    sessionId: entry.sessionId,
    message: p.text,
    deliver: false,
  })
})
test('refresh and check changes at submit even if a preview was previously valid', async (t) => {
  for (const change of [
    { sessionId: 'replaced' },
    { status: 'running' },
    { updatedAt: 199 },
    { sharingRole: 'viewer' },
    { label: 'different' },
    { lastChannel: 'telegram' },
  ]) {
    const { as, pair, calls, entry } = init(t)
    const ask = as(await pair()),
      r = (await ask('list')).rows[0]
    const { ticket } = await prepare(ask, r)
    Object.assign(entry, change)
    await assert.rejects(ask('submit', { ticket }))
    assert.equal(
      calls.some((c) => c.method === 'chat.send'),
      false,
    )
  }
})
test('new chat is isolated by agent and room, follows gateway lifecycle', async (t) => {
  const { as, pair, calls, entry, data } = init(t)
  const ask = as(await pair())
  await ask('list')
  const target = { id: '', agent: 'second', room: 'library' }
  await assert.rejects(prepare(ask, { ...target, agent: 'unlisted' }))
  await assert.rejects(prepare(ask, { ...target, room: 'arbitrary' }))
  const { ticket } = await prepare(ask, target)
  const { id } = await ask('submit', { ticket })
  const req = calls.at(-1).params
  assert.match(req.sessionKey, /^agent:second:clawworld:library:[a-f0-9-]{36}$/)
  assert.ok(!('sessionId' in req))
  const current = async () => (await ask('list')).rows.find((r) => r.id === id)
  assert.equal((await current()).starting, true)
  const fresh = {
    ...entry,
    key: req.sessionKey,
    agentId: 'second',
    sessionId: 's2',
    label: '',
    status: 'running',
  }
  data.sessions.push(fresh)
  assert.equal((await current()).status, 'active')
  fresh.status = 'done'
  const done = await current()
  assert.equal(done.status, 'finished')
  assert.equal(done.reply, true)
  assert.equal(done.title, 'What happened?')
})
test('a lock during the final check cancels submission', async (t) => {
  const { as, pair, calls, gateway } = init(t)
  const ask = as(await pair()),
    r = (await ask('list')).rows[0]
  const { ticket } = await prepare(ask, r)
  const original = gateway.call
  gateway.call = async (...args) => {
    await ask('lock')
    return original(...args)
  }
  await assert.rejects(ask('submit', { ticket }))
  assert.equal(
    calls.some((c) => c.method === 'chat.send'),
    false,
  )
})
function post(address, body, token = '', path = '/review', headers = {}) {
  return fetch(address + path, {
    method: 'POST',
    redirect: 'error',
    headers: {
      'Content-Type': 'application/json',
      'X-Claw-Request': '1',
      'X-Claw-Session': token,
      origin: address,
      ...headers,
    },
    body: JSON.stringify(body),
  })
}
test('HTTP rejects cross-site reads, form submits, absent pairing and oversized bodies', async (t) => {
  const { desk, pair, calls } = init(t)
  let handler
  const http = createServer((req, res) => handler(req, res))
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  t.after(() => {
    http.close()
    http.closeAllConnections()
  })
  const address = 'http://127.0.0.1:' + http.address().port
  handler = desk.route(address)
  const key = await pair()
  for (const h of [
    { origin: 'https://example.invalid' },
    { 'X-Claw-Request': '0' },
    { 'Content-Type': 'text/plain' },
    { 'sec-fetch-site': 'cross-site' },
  ])
    assert.equal((await post(address, { action: 'list' }, key, '/threads', h)).status, 403)
  assert.equal((await post(address, { action: 'list' }, '', '/threads')).status, 401)
  assert.equal(
    (await post(address, { action: 'list', long: 'x'.repeat(20100) }, key, '/threads')).status,
    400,
  )
  assert.equal((await fetch(address + '/threads')).status, 403)
  assert.equal(calls.length, 0)
  const res = await post(address, { action: 'list' }, key, '/threads')
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.equal(res.headers.get('access-control-allow-origin'), null)
})
test('guest can discuss only the approved excerpt, no owner actions, limit five and revoke', async (t) => {
  const { as, pair, calls } = init(t)
  const ask = as(await pair())
  const { address, code } = await ask('review', { text: 'Selected words' })
  await assert.rejects(ask('review', { text: 'Replacement' }))
  assert.equal((await post(address, { action: 'join', code: 'bad' })).status, 403)
  const guest = await (await post(address, { action: 'join', code })).json()
  const { token } = guest
  assert.equal(guest.text, 'Selected words')
  assert.deepEqual(Object.keys(guest).sort(), ['guests', 'name', 'notes', 'text', 'token', 'until'])
  for (const action of ['list', 'history', 'submit', 'lock', 'endReview'])
    assert.ok(!(await post(address, { action }, token)).ok)
  assert.equal((await post(address, { action: 'list' }, token, '/threads')).status, 404)
  await assert.rejects(as(token)('list'))
  assert.ok((await post(address, { action: 'comment', text: 'A suggestion' }, token)).ok)
  assert.equal((await ask('reviewState')).review.notes[0].text, 'A suggestion')
  await ask('comment', { text: 'Thanks' })
  assert.equal((await (await post(address, { action: 'view' }, token)).json()).notes.at(-1).by, 'Owner')
  for (let k = 0; k < 4; k++) assert.ok((await post(address, { action: 'join', code })).ok)
  assert.equal((await post(address, { action: 'join', code })).status, 403)
  await ask('endReview')
  assert.equal((await ask('reviewState')).review, null)
  await assert.rejects(post(address, { action: 'view' }, token))
  assert.equal(calls.length, 0)
})
