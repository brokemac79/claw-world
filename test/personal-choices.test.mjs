import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { personalPlan } from '../hq/personal.js'
import { restore } from '../hq/atelier/catalogue.js'

const busy = JSON.parse(readFileSync(new URL('./personal-busy.json', import.meta.url)))
const other = [
  ['CI/CD pipeline', 'engineering'], ['Continuous integration', 'engineering'],
  ['Container registry', 'engineering'], ['Dependency updates', 'engineering'],
  ['DMARC reports', 'post'], ['SMTP bounce rate', 'post'],
  ['Domain renewal', 'infrastructure'], ['Packet loss', 'infrastructure'],
  ['Rain forecast', 'weather'], ['Wind gusts', 'weather'],
  ['Bus departures', 'travel'], ['Train cancellations', 'travel'],
  ['Credit card statements', 'treasury'], ['Direct debits', 'treasury'],
  ['Parcel tracking', 'shopping'], ['Order shipment tracking', 'shopping'],
  ['Audio mastering queue', 'recording'], ['Audio transcription', 'recording'],
  ['Spaced-repetition queue', 'classroom'], ['Spelling practice', 'classroom'],
  ['CI pipeline & inbox', 'ambiguous'], ['Email dependency updates', 'ambiguous'], ['Bank statement & rail delays', 'ambiguous'],
  ['Domain renewal invoice', 'ambiguous'], ['Weather / bus departures', 'ambiguous'],
  ['DMARC + packet loss', 'ambiguous'], ['Audio mastering for video', 'ambiguous'],
  ['Conference call transcription', 'board'], ['Sprint forecast', 'project'],
  ['Pipeline review', 'general'], ['CI', 'general'], ['Delivery tracking', 'general'],
  ['Training', 'general'], ['Daily catch-up', 'general'], ['General monitoring', 'general'],
  ['Report', 'general'], ['Check', 'general'], ['Sync', 'general'], ['New orders', 'general'],
  ['Renewals', 'general'], ['Dependencies', 'general'], ['Mentions', 'general'],
  ['<img src="x"> DMARC', 'general'], ['Rain\u202eforecast', 'general'],
  ['Parcel tracking' + 'x'.repeat(200), 'general'], ['Packet lossless', 'general'],
]
function check(cases) {
  const state = { time: Date.now(), ok: true, personal: { mode: 'local' }, runs: [],
    jobs: cases.map(([name], i) => ({ id: 'private' + i, name, agent: 'calendar', payload: 'GitHub' })) }
  const { summary, suggestions, layout } = personalPlan(state)
  const map = new Map(restore(layout).rooms.flatMap(r => r.sources.map(k => [k, r.type])))
  const predicted = cases.map((_, i) => {
    const key = 'job:private' + i
    return map.get(key) === 'automation' ? suggestions.get(key).ambiguous ? 'ambiguous' : 'general' : map.get(key)
  })
  assert.doesNotMatch(JSON.stringify(summary), /private\d|Juniper|Evening digest|DMARC|rail cancellations/i)
  assert.equal(summary.mappedSchedules, cases.length)
  assert.equal(summary.rooms.reduce((n, r) => n + r.schedules, 0), cases.length)
  assert.equal(summary.rooms.find(r => r.name === 'Automation').schedules, summary.fallbackSchedules)
  assert.equal(summary.rooms.find(r => r.name === 'Gateway').schedules, 0)
  assert.equal(summary.specificSchedules + summary.fallbackSchedules, cases.length)
  assert.deepEqual(predicted, cases.map(([, type]) => type))
  return summary
}
test('busy first open: distinct links; uncertainty is not a match', () => {
  const s = check(busy)
  assert.deepEqual([s.specificSchedules, s.fallbackSchedules, s.ambiguousSchedules], [17, 12, 3])
})
test('varied titles: specific destinations, collisions, near misses and inert input', () => check(other))
