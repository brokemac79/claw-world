import test from 'node:test'
import assert from 'node:assert/strict'
import { cardDetails, controlOrigin } from '../hq/town/thread-card.mjs'
import { filteredRows, orderedRows, rowTime, sortMode } from '../hq/town/thread-sort.mjs'
import { townPage } from '../hq/town/build.mjs'
import { threadRows } from '../hq/town/thread-data.mjs'

const rows = [
  {
    id: 'a',
    title: 'Issue 12',
    updatedAt: 8,
    activityAt: 4,
    createdAt: 1,
    agent: 'helper',
    room: 'b',
    status: 'active',
    kind: 'helper',
    pinned: true,
  },
  {
    id: 'b',
    title: 'Issue 2',
    updatedAt: 7,
    activityAt: 6,
    createdAt: 3,
    agent: 'main',
    room: 'a',
    owner: 'Pat',
    status: 'finished',
    kind: 'chat',
    reply: true,
  },
  {
    id: 'c',
    title: 'Check',
    updatedAt: 5,
    activityAt: 5,
    createdAt: 0,
    agent: 'desk',
    room: 'c',
    owner: 'Alex',
    status: 'waiting',
    kind: 'automation',
    unread: true,
  },
]
const ids = (rr) => rr.map((x) => x.id).join('')
const rooms = (key) => ({ a: 'Studio', b: 'Agents', c: 'Library' })[key]
test('sorts independently of gateway order and pins, with missing dates and owners last', () => {
  const sort = (k) => ids(orderedRows(rows, k, rooms))
  for (const [kind, expected] of Object.entries({
    activity: 'bca',
    updated: 'abc',
    created: 'bac',
    oldest: 'abc',
    agent: 'cab',
    owner: 'cba',
    title: 'cba',
    room: 'acb',
    working: 'acb',
  })) {
    assert.equal(sort(kind), expected, kind)
    assert.equal(ids(orderedRows(rows.toReversed(), kind, rooms)), expected, kind)
  }
  assert.equal(ids(rows), 'abc')
  assert.equal(rowTime(rows[0], 'oldest'), 1)
  assert.equal(rowTime(rows[0], 'activity'), 4)
  assert.equal(sortMode('__proto__'), 'activity')
  assert.equal(ids(orderedRows([{ ...rows[0], id: 'z' }, rows[0]], 'activity')), 'az')
})
test('combines work state, displayed room, owner, type, agent, flags and search', () => {
  const filter = (opts) => ids(filteredRows(rows, opts, rooms))
  assert.equal(filter({ filter: 'active' }), 'ac')
  assert.equal(filter({ query: ' PaT ', kind: 'chat', byAgent: 'main', byRoom: 'a', flag: 'reply' }), 'b')
  assert.equal(filter({ query: 'library', flag: 'unread', kind: 'automation' }), 'c')
  assert.equal(filter({ flag: 'pinned', filter: 'finished' }), '')
  assert.equal(filter({ flag: 'constructor' }), '')
  assert.equal(filter({ kind: 'helper' }), 'a')
})
const uuid = '12345678-abcd-4123-abcd-123456789abc'
const ref = uuid.replaceAll('-', '')
const base = {
  key: 'agent:work:dashboard:' + uuid,
  sessionId: 'private-id',
  updatedAt: 9,
  createdAt: 2,
  kind: 'direct',
}
const detail = (fields = {}, other = [], hasMore = false) => {
  const raw = { ...base, ...fields }
  return cardDetails({ sessions: [raw, ...other], hasMore })(threadRows({ sessions: [raw] })[0], raw)
}
test('mirrors activity clocks and accepts only explicit status signals', () => {
  const d = detail({
    lastActivityAt: 4,
    lastInteractionAt: 6,
    pinned: true,
    archived: 'true',
    snoozedUntil: Date.now() + 10000,
    unread: true,
    owner: { actor: { label: 'Jo', id: 'private' } },
  })
  assert.equal(d.activityAt, 6)
  assert.equal(d.createdAt, 2)
  assert.ok(d.pinned && d.snoozed && d.unread && !d.archived)
  assert.equal(d.owner, 'Jo')
  assert.equal(detail({ lastActivityAt: NaN, lastInteractionAt: -10 }).activityAt, 9)
  assert.equal(detail({ updatedAt: null }).activityAt, 2)
  for (const label of ['private', 'private-id', 'me@mail.example', 'token=hidden', '<span>'])
    assert.equal(detail({ owner: { actor: { label, id: 'private' } } }).owner, '')
})
test('native links contain only a validated agent and an unambiguous compact reference', () => {
  const path = '/chat/work/' + ref
  assert.equal(detail().control, path)
  assert.equal(detail({ key: 'agent:work:main' }).control, '/chat/work')
  assert.equal(detail({ key: 'agent:work:clawworld:library:' + uuid }).control, path)
  assert.equal(detail({ key: 'agent:work:cron:' + uuid }).kind, 'automation')
  assert.equal(detail({ spawnedBy: 'another' }).kind, 'helper')
  assert.equal(detail({ key: 'agent:work:provider:person:' + uuid, lastChannel: 'private' }).kind, 'channel')
  assert.equal(detail({}, [null, { key: 123 }]).control, path)
  assert.equal(detail({}, [], true).control, '')
  assert.equal(detail({}, [{ key: 'agent:work:alias-' + uuid }]).control, '')
  assert.equal(detail({}, [{ key: 'agent:work:' + ref }]).control, '')
  assert.equal(detail({ key: 'agent:work:dashboard:ambiguous' }).control, '')
  assert.equal(detail({ key: 'agent:work:provider:person:' + uuid }).control, '')
  assert.equal(detail({ origin: { to: 'external' } }).control, '')
  assert.doesNotMatch(JSON.stringify(detail()), /private-id|agent:work:/)
})
test('only an explicit trusted origin can enable native links', () => {
  for (const origin of [
    '',
    'http://public.example',
    'https://a:b@site.test',
    'https://site.test/path',
    'https://site.test/?token=x',
    'https://site.test/#x',
    'javascript:void(0)',
    '//site.test',
    'file:///',
  ])
    assert.equal(controlOrigin(origin), '')
  assert.equal(controlOrigin('https://SITE.test:8000/'), 'https://site.test:8000')
  assert.equal(controlOrigin('http://127.0.0.1:18789'), 'http://127.0.0.1:18789')
})
test('offline builds never carry the configured private control origin', async (t) => {
  const prev = process.env.HQ_CONTROL_UI_ORIGIN
  t.after(() => {
    if (prev === undefined) delete process.env.HQ_CONTROL_UI_ORIGIN
    else process.env.HQ_CONTROL_UI_ORIGIN = prev
  })
  const origin = 'https://hq-only.example.test'
  process.env.HQ_CONTROL_UI_ORIGIN = origin
  assert.ok(!(await townPage()).includes(origin))
  assert.ok((await townPage({ live: true })).includes(origin))
})
