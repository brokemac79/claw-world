import assert from 'node:assert/strict'
import test from 'node:test'
import { places } from '../world/client/atlas.js'
import { reading, zones } from '../hq/voyage/time.js'
import { handoverWindow, office, planText, slot, upcoming } from '../hq/voyage/planner.js'

const city = name => places.flatMap(p => p.towns).find(t => t.name === name)
const zone = name => zones[city(name).key]

test('first shared half hour respects weekends and independently shifting regional clocks', () => {
  for (const [now, from, to, expected, shared] of [
    ['2026-12-17T13:59Z', 'London', 'New York', '2026-12-17T14:00Z', true],
    ['2026-12-18T16:30Z', 'London', 'New York', '2026-12-21T14:00Z', true],
    ['2026-03-06T22:12Z', 'London', 'New York', '2026-03-09T13:00Z', true],
    ['2026-12-17T08:00Z', 'London', 'Bengaluru', '2026-12-17T09:00Z', true],
    ['2026-12-17T21:00Z', 'London', 'Tokyo', '2026-12-18T00:00Z', false],
    ['2026-12-18T01:22Z', 'London', 'Tokyo', '2026-12-21T00:00Z', false],
    ['2026-12-31T18:00Z', 'New York', 'Auckland', '2026-12-31T20:00Z', true],
    ['2026-12-17T15:01Z', 'Chicago', 'Chicago', '2026-12-17T15:30Z', true],
  ]) {
    const { at, shared: got } = handoverWindow(zone(from), zone(to), Date.parse(now))
    assert.equal(at, Date.parse(expected), from + ' to ' + to)
    assert.equal(got, shared)
    const prompt = planText(city(from), city(to), at)
    for (const name of [from, to]) {
      assert.ok(prompt.includes(zone(name)) && prompt.includes(name))
      assert.ok(prompt.includes(reading(zone(name), at).clock))
    }
    assert.match(prompt, /npm run --silent brief once now/)
    assert.match(prompt, /Do not schedule, send, retry or change/)
    assert.doesNotMatch(prompt, /--demo|http:|https:|127\.0\./)
  }
})

test('every city has a future weekday handover, including when local offices never overlap', () => {
  const now = Date.parse('2026-10-24T23:37:21Z')
  for (const target of new Set(zones)) {
    const { at, shared } = handoverWindow(zones[0], target, now)
    assert.ok(at > now && at <= now + 7 * 48 * slot)
    assert.ok(office(target, at))
    if (shared) assert.ok(office(zones[0], at))
    else assert.equal(reading(target, at).clock, '09:00')
  }
})

test('unknown times stay unknown, future minute groups count only reported starts inside 24 hours', () => {
  const at = Date.parse('2026-12-17T12:00Z')
  assert.equal(upcoming({ at, next: null }), null)
  assert.deepEqual(upcoming({ at, next: [] }), [])
  const end = at + 86400000
  const next = [end + 1, end, at + 2500, 0, NaN, at, undefined, at + 42000, String(end)]
  assert.deepEqual(upcoming({ at, next }), [[at, 2], [end, 1]])
})
