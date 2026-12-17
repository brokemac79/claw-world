import assert from 'node:assert/strict'
import test from 'node:test'
import { collect } from '../hq/atelier/events.js'
import { itinerary } from '../hq/atelier/rounds.js'
import { sample, londonStarter } from '../hq/atelier/sample.js'

const now = Date.UTC(2026, 11, 17, 8, 30)
const walk = (snapshot, rooms = londonStarter()) => itinerary(rooms, collect(snapshot, now), now)

test('a morning walk uses explicit links and ends with the highest-priority current evidence', () => {
  const s = sample(now)
  const stops = walk(s)
  assert.deepEqual(stops.map(x => x.room?.type), [undefined, 'studio', 'agents', 'engineering'])
  assert.match(stops[0].text, /11 schedules.*1 failure to review.*1 decision waiting/)
  assert.match(stops[1].text, /Film edit finished. Delivery was reported/)
  assert.match(stops.at(-1).text, /Release build failed. The result was not delivered/)
  s.ok = false
  assert.equal(walk(s).at(-1).room.type, 'gateway')
  assert.equal(walk(s).at(-2).room.type, 'engineering')
})

test('a recovery replaces the incident, never inferring delivery from completion', () => {
  const s = sample(now)
  s.runs.push({ id: 'later', job: 'sample6', end: now, result: 'ok', delivery: 'not-delivered' })
  const recovered = walk(s)
  assert.equal(recovered[1].room.type, 'engineering')
  assert.match(recovered[1].text, /Release build passed after a failed run. The result was not delivered/)
  assert.equal(recovered.at(-1).room.type, 'agents')
  assert.ok(!recovered.some(x => x.tone === 'fault'))
  s.runs.at(-1).result = 'error'
  s.runs.at(-1).delivery = 'delivered'
  const failed = walk(s)
  assert.match(failed.at(-1).text, /Release build failed. Delivery was reported/)
  assert.ok(!failed.some(x => x.tone === 'good' && x.room.type === 'engineering'))
})

test('missing, partial and old data never become a clean bill of health', () => {
  const state = sample(now)
  state.time -= 76000
  const partial = walk(state)
  assert.match(partial[0].text, /No fresh schedule reading.*1 decision waiting/)
  assert.equal(partial.at(-1).room.type, 'agents')
  state.activity = null
  const missing = walk(state)
  assert.equal(missing.length, 1)
  assert.match(missing[0].text, /Session status unknown/)
  assert.doesNotMatch(missing[0].text, /0 failure|0 decision|Release build/)
  state.gatewayDownAt = now
  assert.equal(walk(state).at(-1).room.type, 'gateway')
})

test('hidden or unrelated rooms cannot supply a destination or reveal an unlinked name', () => {
  const rooms = londonStarter()
  const privateJob = sample(now)
  privateJob.jobs[6].name = 'Invisible'
  const hidden = rooms.find(r => r.type === 'engineering')
  hidden.hidden = true
  assert.equal(walk(privateJob, rooms).at(-1).room.type, 'maintenance')
  const unrelated = rooms.find(r => r.type === 'agents')
  unrelated.name = 'Engineering'
  const limited = walk(privateJob, [unrelated, hidden])
  assert.equal(limited.at(-1).title, 'No linked room')
  assert.doesNotMatch(JSON.stringify(limited), /Invisible|sample6/)
  const empty = walk({ time: now, ok: true, jobs: [], runs: [] }, [])
  assert.equal(empty.length, 1)
  assert.match(empty[0].text, /No recent linked highlights/)
})

test('many failures give two examples, in priority order, and retain the full count', () => {
  const state = sample(now)
  state.runs.forEach(r => { r.result = 'error' })
  const stops = walk(state)
  assert.match(stops[0].text, /8 failures to review/)
  assert.equal(stops.filter(s => s.tone === 'fault').length, 2)
  assert.match(stops.at(-1).text, /Family diary failed/)
})

test('explicit agent and receipt feeds remain available in a custom layout with no shared rooms', () => {
  const state = sample(now)
  const crew = { sources: ['agent:pip'], name: 'Review' }
  const receipt = { sources: ['receipts'], name: 'Mail' }
  const stops = walk(state, [crew, receipt])
  assert.equal(stops.at(-2).room, crew)
  assert.equal(stops.at(-1).room, receipt)
  state.runs.find(r => r.job === 'sample6').delivery = 'not-requested'
  assert.equal(walk(state, [crew, receipt]).at(-1).title, 'No linked room')
})
