import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import {
  designCode,
  readDesign,
  savedFriends,
  publicPlot,
  signs,
  day,
  readPulse,
  readout,
  atTime,
  peaks,
  sampleDay,
} from '../hq/atelier/living-data.js'
import { livingPage } from '../scripts/living.mjs'
const row = { at: 100, sessions: 1, helpers: 0, waiting: 0, queued: 0 }
test('chat-only HQ and permission moments use the private count contract without scheduled work or GitHub', () => {
  const data = readPulse(sampleDay())
  const at = (m) => atTime(data.samples, data.now - day + m * 60000)
  assert.equal(readout(at(480)), '1 active session')
  assert.equal(readout(at(596)), '1 active session · 5 helpers')
  assert.equal(readout(at(615)), '1 active session · 1 awaiting permission')
  assert.equal(readout(at(692)), 'Resting')
  assert.equal(readout(at(569)), '1 active session · 1 queued')
  assert.equal(readout({ ...row, sessions: 0, helpers: 1 }), '1 helper')
})
test('private readings retain no raw fields, fail closed on inconsistent counts and preserve gaps', () => {
  const samples = [
    { ...row, model: 'secret', id: 'private' },
    { at: 20000, unknown: true, secret: 1 },
    { ...row, at: 80000, sessions: 0 },
  ]
  const safe = readPulse({ now: 81000, samples })
  assert.deepEqual(safe.samples, [row, { at: 20000, unknown: true }, samples[2]])
  assert.equal(atTime(safe.samples, 99), null)
  assert.equal(atTime(safe.samples, 19999).sessions, 1)
  assert.equal(atTime(safe.samples, 20000), null)
  assert.equal(atTime(safe.samples, 79000), null)
  assert.equal(readout(atTime(safe.samples, 80000)), 'Resting')
  assert.equal(readout(atTime(safe.samples, 105000)), 'No reading')
  assert.equal(readout(atTime([], 1)), 'No reading')
  for (const bad of [
    { at: 1.2 },
    { helpers: -1 },
    { sessions: 101 },
    { waiting: 2 },
    { queued: 100 },
    { queued: null },
    { at: 102 },
    { unknown: 'no' },
  ]) {
    assert.throws(() => readPulse({ now: 101, samples: [{ ...row, ...bad }] }))
  }
  for (const value of [
    { now: day + 101, samples: [row] },
    { now: 101, samples: [row, row] },
    { now: 101, samples: Array(8643).fill(row) },
  ])
    assert.throws(() => readPulse(value))
})
test('replay bins retain permissions, queued messages and empty periods', () => {
  const data = [
    row,
    { ...row, at: 2500, waiting: 1 },
    { at: 5000, unknown: true },
    { ...row, at: 9000, queued: 1 },
  ]
  const out = peaks(data, 0, 9000, 3)
  assert.equal(out[0].waiting, 1)
  assert.equal(out[1], null)
  assert.equal(out[2].queued, 1)
})
test('presence-only projection never varies with activity, even during an alert', () => {
  const listing = { alias: 'Pip', style: 1, tint: 2, slot: 0 }
  const fixed = publicPlot(listing)
  assert.deepEqual(fixed, { ...listing, state: 'recent', online: false })
  for (const sample of sampleDay().samples) {
    assert.deepEqual(
      publicPlot({ ...listing, ...sample, online: true, state: 'online', secret: 'hidden' }),
      fixed,
    )
  }
})
test('design codes are limited to the five decorative choices, independent of sessions or account', () => {
  const set = new Set()
  for (const alias of signs)
    for (let style = 0; style < 3; style++)
      for (let tint = 0; tint < 5; tint++)
        for (let hat = 0; hat < 3; hat++)
          for (let cat = 0; cat < 4; cat++) {
            const design = { alias, style, tint, hat, cat }
            const code = designCode({ ...design, ...row, login: 'private', checkIn: 1 })
            assert.deepEqual(readDesign(code.toLowerCase()), design)
            assert(!set.has(code))
            set.add(code)
          }
  const [a, b, c, d, e] = set
  assert.equal(set.size, 2880)
  assert.deepEqual(savedFriends([a, b, c, d, e]), [a, b, c, d])
  assert.deepEqual(savedFriends([a, a.toLowerCase(), null, b]), [a, b])
  for (const code of [
    'CW-PRIVATE-0000',
    'CW-PIP-9999',
    'CW-ANT-0004',
    'CW-ANT-0320-X',
    'https://example.org',
    null,
    23,
    {},
    '<svg/onload>',
    a + '\n' + b,
  ])
    assert.equal(readDesign(code), null)
})
test('the offline city is self contained and only that build can select the sample day', async () => {
  const html = await livingPage()
  assert.match(html, /<html data-sample /)
  assert.match(html, /connect-src 'none'/)
  assert.doesNotMatch(html, /<(?:script|img|link)\b[^>]*(?:src|href)="(?!data:)/)
  assert.match(html, /<script>[^<]{6}/)
  assert.match(html, /font\/woff2;base64,/)
  assert.doesNotMatch(html, /url\(['"]?\//)
  const local = await readFile('hq/atelier/living.html', 'utf8')
  assert.doesNotMatch(local, /data-sample/)
})
test('living launcher rejects any combined mode before installing', () => {
  for (const flag of ['--live', '--audit', '--tour', '--pr=bad']) {
    const p = spawnSync(process.execPath, ['scripts/snow-launch.mjs', '--living', flag], {
      encoding: 'utf8',
      windowsHide: true,
    })
    assert.equal(p.status, 1)
    assert.equal(p.stdout, '')
  }
})

test('only the grouped tour offers a route back to its Start Here page', async () => {
  const street = await livingPage({ tour: true })
  assert.match(street, /<html data-sample data-tour /)
  assert.match(street, /Claw-World-Start-Here\.html/)
  assert.match(street, /script-src 'sha256-/)
  const start = await readFile('docs/tour/start.html', 'utf8')
  assert.match(start, /href="Claw-World-Living-Street\.html"/)
  assert.match(start, /href="Claw-World-Overnight\.html#play"/)
})
