import test from 'node:test'
import assert from 'node:assert/strict'
import { threadRows, transcript } from '../hq/town/thread-data.mjs'

const time = 1797912345678
const key = 'agent:fox:telegram:group:-100123:topic:77'
const row = { key, sessionId: 'test-1', updatedAt: time, agentId: 'fox' }
const user = (content, extra = {}) => ({ role: 'user', content, timestamp: time, ...extra })
const reply = (content, extra = {}) => ({ ...user(content), role: 'assistant', ...extra })
const text = (text, extra = {}) => ({ type: 'text', text, ...extra })

test('sessions.list: explicit projection only, no previews, private metadata or key-derived titles', () => {
  const sessions = [
    { ...row, label: '  New\nplan ', displayName: 'PRIVATE', derivedTitle: 'PRIVATE',
      lastMessagePreview: 'PRIVATE', origin: { label: 'PRIVATE' }, status: 'running' },
    { key: 'agent:bee:dashboard:second', displayName: 'Next', updatedAt: null },
    { key: 'main', lastAssistantMessage: 'PRIVATE', lastActivityAt: time, agentStatus: { note: 'PRIVATE' } },
  ]
  const result = { sessions, ts: time, count: 3, path: 'PRIVATE' }
  const before = structuredClone(result)
  assert.deepEqual(threadRows(result), [
    { ...rowFields(), title: 'New plan', status: 'active' },
    { key: sessions[1].key, sessionId: null, title: 'Next', agent: 'bee', updatedAt: 0, status: 'unknown' },
    { key: 'main', sessionId: null, title: 'Untitled thread', agent: 'unknown', updatedAt: 0, status: 'unknown' },
  ])
  assert.deepEqual(result, before)
  function rowFields() {
    return { key, sessionId: row.sessionId, agent: 'fox', updatedAt: time }
  }
})

test('current run signals only: waiting is not necessarily waiting for the owner', () => {
  for (const [expected, cases] of Object.entries({
    active: [{ status: 'running' }, { hasActiveRun: true }],
    waiting: [{ status: 'queued' }, { status: 'running', permissionModePending: true },
      { hasActiveRun: true, waitingForBackgroundProcess: true }, { yieldWaitReasons: ['children', 'message'] }],
    finished: [{ status: 'done', hasActiveRun: false }],
    idle: [{ hasActiveRun: false }, { status: 'idle' }],
    failed: ['failed', 'interrupted', 'killed', 'timeout'].map(status => ({ status })),
    unknown: [{}, { endedAt: time }, { status: 'done', hasActiveRun: true },
      { status: 'running', hasActiveRun: false }, { status: 'done', yieldWaitReasons: ['children'] },
      { status: 'running', permissionModePending: 'false' }, { status: 'other', hasActiveRun: false },
      { status: 'done', yieldWaitReasons: ['alien'] }, { status: 'constructor' }],
  })) {
    for (const fields of cases) {
      assert.equal(threadRows({ sessions: [{ ...row, ...fields }] })[0].status, expected, JSON.stringify(fields))
    }
  }
})

test('routing identifiers are never trimmed, truncated, guessed or silently de-duplicated', () => {
  const invalid = [
    ...[null, false, {}, ' x', 'x ', 'a\nb', 'a\0b', 'a/b', '../bad', 'a?b', '<bad>', 'agent:x',
      'agent::main', 'a::b', 'x'.repeat(513)].map(key => ({ key })),
    ...['', 'x/y', '..', 'x\t', 'x'.repeat(129), 12, null].map(sessionId => ({ ...row, sessionId })),
    { ...row, agentId: 'bee' }, { ...row, agentId: [] }, { ...row, incognito: true },
    { key: 'agent:fox:dashboard:incognito-777' }, { key: 'main', hidden: true },
  ]
  for (const item of invalid) assert.deepEqual(threadRows({ sessions: [item] }), [])
  const valid = { key: 'x'.repeat(512), sessionId: 'a'.repeat(128), autoLabel: 'Another' }
  const rows = threadRows({ sessions: [null, [], row, valid, { key: key.toUpperCase(), sessionId: 'other' }] })
  assert.equal(rows.length, 1)
  assert.equal(rows[0].key, valid.key)
  assert.equal(rows[0].sessionId, valid.sessionId)
  assert.equal(rows[0].title, 'Another')
})

test('chat.history: only explicit visible text, in gateway order, never raw metadata', () => {
  const result = { sessionId: 'PRIVATE', inFlightRun: { text: 'PRIVATE' }, messages: [
    user([{ type: 'input_text', text: 'Hello' }, { type: 'image', text: 'PRIVATE', data: 'PRIVATE' }],
      { provenance: { kind: 'external_user' }, text: 'PRIVATE', __openclaw: { id: 'PRIVATE' } }),
    reply([{ type: 'thinking', text: 'PRIVATE' }, { type: 'toolCall', arguments: { text: 'PRIVATE' } },
      text('Good ', { textSignature: 'PRIVATE' }), { type: 'output_text', text: 'morning' },
      { type: 'toolResult', text: 'PRIVATE' }, { type: 'reasoning', text: 'PRIVATE' }], { timestamp: time - 1 }),
    { role: 'assistant', text: 'Visible legacy reply' },
    user('Thanks!', { timestamp: 'bad' }),
  ] }
  const before = structuredClone(result)
  assert.deepEqual(transcript(result), [
    { role: 'user', text: 'Hello', at: time },
    { role: 'assistant', text: 'Good morning', at: time - 1 },
    { role: 'assistant', text: 'Visible legacy reply', at: 0 },
    { role: 'user', text: 'Thanks!', at: 0 },
  ])
  assert.deepEqual(result, before)
})

test('system, hidden, reasoning, tool, silent, internal and malformed envelopes fail closed', () => {
  const messages = [
    ...['tool', 'toolResult', 'system', 'developer', 'custom', 'Assistant', null].map(role => ({ role, content: 'PRIVATE' })),
    ...[{ hidden: true }, { display: false }, { display: 'true' }, { visible: false }, { visibility: 'hidden' },
      { phase: 'analysis' }, { channel: 'analysis' }, { type: 'thinking' }, { internal: true },
      { toolCallId: 'call' }, { tool_name: 'exec' }, { __openclaw: { hidden: true } },
      { metadata: { display: false } }].map(extra => reply('PRIVATE', extra)),
    ...['internal_system', 'inter_session', 'unknown'].map(kind => user('PRIVATE', { provenance: { kind } })),
    user([], { text: 'PRIVATE' }), reply(null, { text: 'PRIVATE' }), reply('NO_REPLY'), reply('HEARTBEAT_OK'),
    user(['PRIVATE', { text: 'PRIVATE' }, { type: 'output_text', text: 'PRIVATE' }]),
    reply([text('PRIVATE', { hidden: true }), text('PRIVATE', { openclawFallback: true }),
      text('PRIVATE', { display: false }), text('PRIVATE', { phase: 'analysis' }), text({ nested: 'PRIVATE' })]),
  ]
  for (const message of messages) assert.deepEqual(transcript({ messages: [message] }), [])
})

test('reject mixed markup and media; strip recognised inbound context without forwarding its contents', () => {
  const fence = '```'
  const context = 'Conversation info: ⟦openclaw:ctx⟧\n' + fence + 'json\n{"id":"PRIVATE"}\n' + fence
  const messages = [
    user(context + '\n\nHi'), user(context.slice(0, -3)), reply('<think>PRIVATE</think>'),
    reply([text('<thi'), text('nk>PRIVATE</think>')]), user('<img src=x onerror="PRIVATE">'),
    user('OpenClaw runtime context:\nPRIVATE'), reply('MEDIA:/PRIVATE.png'), user('[media attached: PRIVATE]'),
    reply('![title](https://example.invalid/PRIVATE)'), reply('data:image/png;base64,PRIVATE'),
    user('[[OPENCLAW_INTERNAL_CONTEXT_BEGIN]]PRIVATE'), reply('<tool_call>PRIVATE</tool_call>'),
    reply('[[reply_to_current]]\nAll clear.'),
  ]
  assert.deepEqual(transcript({ messages }), [
    { role: 'user', text: 'Hi', at: time }, { role: 'assistant', text: 'All clear.', at: time },
  ])
})

test('redact credentials before shortening titles and visible text, including split blocks', () => {
  const secrets = [
    'Authorization: Bearer PRIVATE', 'password = "PRIVATE phrase"', '{"api_key":"PRIVATE"}',
    'https://example.invalid/?access_token=PRIVATE', 'https://user:PRIVATE@example.invalid',
    'ghp_PRIVATE1234567890', 'github_pat_PRIVATE1234567890', 'sk-proj-PRIVATE1234567890',
    '-----BEGIN PRIVATE KEY-----\nPRIVATE\n-----END PRIVATE KEY-----', 'OPENCLAW_GATEWAY_TOKEN=PRIVATE',
    'Cookie: sid=PRIVATE', 'eyJhbGciOiJub25lIn0.PRIVATE12345678.signature',
  ]
  for (const secret of secrets) {
    const title = threadRows({ sessions: [{ ...row, derivedTitle: secret }] })[0].title
    const messages = transcript({ messages: [reply([text(secret.slice(0, 3)), text(secret.slice(3))])] })
    assert.equal(title, '[redacted]')
    assert.equal(messages[0].text, '[redacted]')
  }
  assert.equal(transcript({ messages: [user('x'.repeat(3990) + ' Bearer PRIVATE1234567890')] })[0].text, '[redacted]')
})

test('latest 100 visible entries, not last 100 raw records; text and clocks stay bounded', () => {
  const messages = Array.from({ length: 110 }, (_, i) => user(String(i)))
  messages.push(...Array.from({ length: 120 }, () => reply('hidden', { display: false })))
  const rows = transcript({ messages })
  assert.deepEqual(rows.map(r => r.text), messages.slice(10, 110).map(m => m.content))
  const long = '🦊'.repeat(3000)
  const [item] = transcript({ messages: [user(long, { timestamp: Infinity })] })
  assert.ok(item.text.length <= 4000 && item.text.isWellFormed() && item.text.endsWith('…'))
  assert.equal(item.at, 0)
  const [thread] = threadRows({ sessions: [{ ...row, updatedAt: -1, label: long }] })
  assert.ok(thread.title.length <= 96 && thread.title.isWellFormed() && thread.title.endsWith('…'))
  assert.equal(thread.updatedAt, 0)
  assert.deepEqual(transcript({ messages: [user('x'.repeat(70000)), reply(Array(300).fill(text('bad')))] }), [])
})

test('only decoded successful gateway pages, not raw arrays, errors, deltas or arbitrary nested objects', () => {
  for (const input of [null, true, 'bad', [row], {}, { sessions: {}, messages: {} },
    { ok: false }, { error: 'bad' }, { stale: true }, { rowsUnchanged: true }, { rowsDelta: {} }]) {
    const page = input && typeof input === 'object' && !Array.isArray(input) && Object.keys(input).length
      ? { sessions: [row], messages: [user('bad')], ...input } : input
    assert.deepEqual(threadRows(page), [])
    assert.deepEqual(transcript(page), [])
  }
})

test('routing values, internal flags and control characters do not bypass display filters', () => {
  const [thread] = threadRows({ sessions: [{ ...row, displayName: key, label: row.sessionId, derivedTitle: 'Studio' }] })
  assert.equal(thread.title, 'Studio')
  assert.deepEqual(transcript({ kind: 'delta', messages: [user('PRIVATE')] }), [])
  const messages = [
    reply('PRIVATE', { thinking: true }), reply('PRIVATE', { reasoning: true }), user('PRIVATE', { isHidden: true }),
    reply([text('PRIVATE', { metadata: { hidden: true } })]), reply('Reasoning:\n_PRIVATE_'),
    user('\u200bSystem: PRIVATE'), user('Here\n  System: PRIVATE'), user('Hi [message_id: PRIVATE]'),
    reply('Bearer: PRIVATE'), reply('Basic colour theory'), reply('  NO_REPLY\u200b'),
  ]
  assert.deepEqual(transcript({ messages }).map(m => m.text), ['[redacted]', 'Basic colour theory'])
})
