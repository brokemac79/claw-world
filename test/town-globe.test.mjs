import assert from 'node:assert/strict'
import test from 'node:test'
import { approach, cityLight } from '../hq/town/globe.mjs'

test('A city on the far side turns into view before the globe fades away', () => {
  const from = [-205, 24], to = [18.4, -33.9]
  const start = approach(from, to, 0)
  assert.equal(start.lon, 155)
  assert.equal(start.zoom, 0)
  assert.equal(start.labels, 1)
  assert.equal(start.blend, 0)
  let last = start
  for (let i = 1; i <= 100; i++) {
    const camera = approach(from, to, i / 100)
    assert.ok(camera.lon <= last.lon && camera.lat <= last.lat)
    assert.ok(camera.zoom >= last.zoom && camera.blend >= last.blend)
    assert.ok(camera.arrival >= last.arrival && camera.labels <= last.labels)
    if (camera.blend > 0.1) assert.ok(Math.abs(camera.lon - to[0]) < 0.01)
    last = camera
  }
  assert.equal(last.zoom, 1)
  assert.equal(last.labels, 0)
  assert.equal(last.blend, 1)
  assert.equal(last.arrival, 1)
  assert.ok(Math.abs(last.lat - to[1]) < 1e-8)
})

test('Globe turns take the short arc across the date line, even after repeated drags', () => {
  for (const turns of [-10, 0, 10]) {
    const camera = approach([179 + turns * 360, 0], [-177, 10], 0.31)
    assert.equal(camera.lon, -179)
    assert.equal(camera.lat, 5)
  }
})

test('Solar lighting follows the instant and latitude, while clocks follow the city time zone', () => {
  const evening = Date.UTC(2026, 11, 22, 19, 50)
  assert.deepEqual(cityLight([-74, 40.7], 'America/New_York', evening), { day: true, clock: '14:50' })
  assert.deepEqual(cityLight([-0.13, 51.5], 'Europe/London', evening), { day: false, clock: '19:50' })
  assert.deepEqual(cityLight([18.4, -33.9], 'Africa/Johannesburg', evening), { day: false, clock: '21:50' })
  assert.deepEqual(cityLight([-9.14, 38.7], 'Europe/Lisbon', evening), { day: false, clock: '19:50' })
  const summer = Date.UTC(2026, 5, 22, 19, 50)
  assert.deepEqual(cityLight([-0.13, 51.5], 'Europe/London', summer), { day: true, clock: '20:50' })
  assert.deepEqual(cityLight([-74, 40.7], 'America/New_York', summer), { day: true, clock: '15:50' })
  assert.deepEqual(cityLight([18.4, -33.9], 'Africa/Johannesburg', summer), { day: false, clock: '21:50' })
})
