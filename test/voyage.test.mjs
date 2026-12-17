import assert from 'node:assert/strict'
import test from 'node:test'
import { places } from '../world/client/atlas.js'
import { reading, zones, nextMorning, handoverText } from '../hq/voyage/time.js'

const cities = places.flatMap(p => p.towns)
test('atlas offers a strictly future 09:00 for each destination', () => {
  assert.equal(zones.length, 54)
  assert.equal(cities.length, zones.length)
  const now = Date.parse('2026-12-31T23:59:48Z')
  for (const city of cities) {
    const zone = zones[city.key]
    const next = nextMorning(zone, now)
    assert.ok(next > now && next < now + 26 * 3600_000)
    assert.equal(reading(zone, next).clock, '09:00')
    const request = handoverText(city, next)
    assert.ok(request.includes(city.name) && request.includes(zone))
    assert.match(request, /brief -- --demo/)
    assert.match(request, /Do not schedule/)
    assert.doesNotMatch(request, /https?:|localhost|127\.0|sample\d/)
  }
})

test('destination clocks honour offset changes, half hours and dates across midnight', () => {
  for (const [name, start, expected] of [
    ['London', '2026-03-28T09:00Z', '2026-03-29T08:00Z'],
    ['London', '2026-10-24T08:00Z', '2026-10-25T09:00Z'],
    ['New York', '2026-03-07T14:00Z', '2026-03-08T13:00Z'],
    ['Bengaluru', '2026-12-16T23:00Z', '2026-12-17T03:30Z'],
    ['Auckland', '2026-12-31T18:00Z', '2026-12-31T20:00Z'],
    ['Tokyo', '2026-12-31T23:59Z', '2027-01-01T00:00Z'],
  ]) {
    const city = cities.find(p => p.name === name)
    const instant = nextMorning(zones[city.key], Date.parse(start))
    assert.equal(instant, Date.parse(expected), name)
    if (name === 'Auckland') {
      const message = handoverText(city, instant)
      assert.match(message, /1 Jan 2027/)
      assert.match(message, /31 Dec 2026/)
    }
  }
})
