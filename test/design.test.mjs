import test from 'node:test'
import assert from 'node:assert/strict'
import { blueprint, compose, draftRooms, matched, designCounts } from '../hq/atelier/blueprint.js'
import { room, restore } from '../hq/atelier/catalogue.js'
import { sample, londonStarter } from '../hq/atelier/sample.js'
import { collect, view } from '../hq/atelier/events.js'
import { destinations, training } from '../hq/atelier/shift.js'

const now = Date.now()
const ledger = (jobs, other = {}) => collect({ time: now, jobs, ...other }, now)
const named = (...names) => names.map((name, i) => ({ id: 'work' + i, name }))

test('showroom proposes the full journey without changing London or inventing private assignments', () => {
  const s = sample(now)
  const l = collect(s, now)
  const plan = blueprint(l, [], true)
  assert.deepEqual(designCounts(plan), {
    candidateRooms: 12,
    matchedSchedules: 11,
    firstReason: 'failed schedule',
  })
  const rooms = compose(draftRooms(plan, true), [])
  assert.deepEqual(rooms[0].sources, ['job:sample6'])
  assert.equal(view(rooms[0].sources, l).state, 'error')
  assert.deepEqual(rooms.find((r) => r.type === 'control').sources, [])
  for (const r of training().runs) assert.ok(destinations(r, rooms).length)
  assert.deepEqual(blueprint(ledger([{ id: 'sample6', name: 'Unknown' }])).groups, [])
})

test('failed work leads and cannot be masked by an active sibling; history does not override recovery', () => {
  const jobs = named(
    'Inbox digest',
    'Inbox digest',
    'Github nightly build',
    'Build checks',
    'Invoice',
  )
  jobs[3].active = now - 2000
  const runs = [{ id: 'one', job: 'work2', end: now - 100, result: 'error' }]
  const l = ledger(jobs, { runs })
  const draft = draftRooms(blueprint(l), false)
  assert.deepEqual(
    draft.map((g) => g.type),
    ['engineering', 'engineering', 'post', 'treasury'],
  )
  assert.equal(draft[1].room.name, 'Engineering 2')
  for (const g of draft) for (const i of g.items) i.link = true
  draft[2].items[1].link = false
  const rooms = compose(draft, [])
  assert.equal(view(rooms[0].sources, l).state, 'error')
  assert.equal(view(rooms[1].sources, l).state, 'running')
  assert.deepEqual(rooms[2].sources, ['job:work0'])
  runs.push({ id: 'two', job: 'work2', end: now, result: 'ok' })
  assert.equal(blueprint(ledger(jobs, { runs })).groups.length, 3)
})

test('mixed household, creator and business work; no guessing ambiguous, malformed or hostile inputs', () => {
  const jobs = named(
    'Podcast',
    'weekly recipes',
    'Xero invoices',
    'research_digest',
    'GitHub inbox',
    'Misc',
    'Inbox<img src=x onerror=alert(1)>',
    'Inbox\u202Ealert',
    'Inbox' + 'a'.repeat(300),
    null,
    {},
    'Daily build',
  )
  jobs.at(-1).id = 'bad/id'
  jobs.push({ id: 'dup', name: 'Weather' }, { id: 'dup', name: 'GitLab' })
  const plan = blueprint(ledger(jobs))
  assert.deepEqual(plan.groups.map((g) => g.type).sort(), [
    'kitchen',
    'recording',
    'research',
    'treasury',
  ])
  assert.equal(plan.uncertain, 10)
  assert.doesNotMatch(JSON.stringify(designCounts(plan)), /Xero|research|work|Podcast|Inbox/)
  assert.doesNotMatch(JSON.stringify(plan), /onerror|alert|bad\/id|dup/)
})

test('no empty or stale proposals; a session-only desk requires separate feed consent', () => {
  for (const s of [{ offline: true }, { time: now - 75000 }]) {
    const p = blueprint(ledger(named('Inbox'), s))
    assert.equal(designCounts(p), null)
    assert.deepEqual(p.groups, [])
  }
  assert.deepEqual(blueprint(ledger([])).groups, [])
  const activity = { time: now, staff: [{ id: 'x', agent: 'private', since: now - 50 }] }
  const plan = blueprint(ledger([], { activity }))
  assert.equal(plan.groups[0].type, 'operations')
  assert.doesNotMatch(JSON.stringify(plan), /private/)
  const draft = draftRooms(plan, false)
  assert.deepEqual(compose(draft, [])[0].sources, [])
  draft[0].items[0].link = true
  assert.deepEqual(compose(draft, [])[0].sources, ['sessions'])
  activity.time -= 31000
  assert.deepEqual(blueprint(ledger([], { activity })).groups, [])
})

test('saved, renamed, hidden and imported rooms stay byte-identical; no preset private feeds', () => {
  const extras = [
    {
      version: 1,
      id: 'local-pot',
      name: 'Pot',
      about: 'Seeds',
      design: 'garden',
      theme: 'Lagoon',
      furniture: 'Original',
      source: 'pot',
    },
  ]
  const raw = { version: 1, extras, rooms: [] }
  const { definitions } = restore(raw)
  const prior = [
    room('local-pot', 0, definitions),
    room('weather'),
    room('library'),
    room('project'),
  ]
  Object.assign(prior[2], { hidden: true, sources: ['job:sample5'], name: 'My archive' })
  const before = JSON.stringify(prior)
  const plan = blueprint(collect(sample(now), now), prior)
  assert.equal(plan.kept, 1)
  assert.ok(!plan.groups.some((g) => g.type === 'library'))
  const draft = draftRooms(plan, false)
  draft[0].include = false
  const rooms = compose(draft, prior)
  assert.equal(JSON.stringify(rooms.slice(0, 4)), before)
  assert.equal(rooms[4].floor, 1)
  assert.ok(rooms.slice(4).every((r) => r.sources.length === 0))
  restore({ ...raw, rooms })
  assert.equal(JSON.stringify(prior), before)
})

test('bounded review never exceeds v1 room capacity or pretends to cover the rest', () => {
  const l = collect(sample(now), now)
  const prior = Array.from({ length: 99 }, (_, i) => room('garden', Math.floor(i / 4)))
  const p = blueprint(l, prior, true)
  assert.equal(p.groups.length, 1)
  assert.equal(p.deferred, 10)
  const rooms = compose(draftRooms(p, true), prior)
  restore({ version: 1, rooms, extras: [] })
  assert.equal(rooms.at(-1).floor, 24)
  assert.equal(blueprint(l, rooms, true).groups.length, 0)
  const large = blueprint(ledger(named(...Array(180).fill('Inbox'))))
  assert.equal(matched(large), 100)
  assert.equal(large.deferred + matched(large), 180)
})

test('London preserves its footprint, not its original links, and fits two build rooms', () => {
  const jobs = named('GitHub nightly build', 'Build checks', 'Inbox digest', 'Invoice')
  const runs = [{ id: 'one', job: 'work0', end: now - 100, result: 'error' }]
  const draft = draftRooms(blueprint(ledger(jobs, { runs })), false)
  const sky = londonStarter(false)
  const before = JSON.stringify(sky)
  assert.ok(sky.some(r => r.sources.length))
  assert.deepEqual(compose(draft, [], sky).flatMap(r => r.sources), [])
  draft[0].items[0].link = true
  draft[1].items[0].link = true
  draft[2].include = false
  draft[2].items[0].link = true
  const rooms = compose(draft, [], sky)
  assert.equal(rooms.length, 17)
  assert.deepEqual([-1, 0, 1, 2].map(f => rooms.filter(r => r.floor === f).length), [4, 8, 3, 2])
  assert.equal(rooms[6].key, draft[0].room.key)
  assert.equal(rooms.filter(r => r.type === 'engineering').length, 2)
  assert.deepEqual(rooms.flatMap(r => r.sources).sort(), ['job:work0', 'job:work1'])
  assert.ok(!rooms.some(r => r.key === draft[2].room.key))
  assert.equal(JSON.stringify(sky), before)
  restore({ version: 1, rooms, extras: [] })
  const saved = [room('garden')]
  assert.deepEqual(compose(draft, saved, sky), compose(draft, saved))
})
