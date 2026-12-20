import test from 'node:test'
import assert from 'node:assert/strict'
import { personalPlan } from '../hq/personal.js'
import { restore } from '../hq/atelier/catalogue.js'
import { collect } from '../hq/atelier/events.js'
import { blueprint } from '../hq/atelier/blueprint.js'

const snapshot = names => ({
  time: Date.now(), ok: true, personal: { mode: 'local', hints: ['weather'] },
  jobs: names.map((name, i) => ({ name, id: 'item' + i })), runs: [],
})
const links = layout => restore(layout).rooms.flatMap(r =>
  r.sources.filter(k => k.startsWith('job:')).map(k => [k, r.type]))

test('private first open recognises distinct subjects, not the reporting cadence', () => {
  const cases = [
    ['Tidepool merge requests', 'engineering'], ['IMAP and unread mail', 'post'],
    ['quarterly VAT return', 'treasury'], ['Pollen count', 'weather'],
    ['Ferry tickets', 'travel'], ['Disk usage report', 'storage'],
    ['Database backups', 'archives'], ['RSS headlines', 'news'],
    ['Solar generation', 'power'], ['DNS expiry check', 'infrastructure'],
    ['Portfolio valuation', 'trading'], ['Server uptime', 'servers'],
    ['Customer enquiries', 'support'], ['Pull requests', 'engineering'],
    ['Sprint backlog', 'project'], ['Journal articles', 'research'],
  ]
  const state = snapshot(cases.map(([s]) => s))
  state.host = { ram: 12 }
  const { layout, summary } = personalPlan(state)
  const pairs = links(layout)
  assert.equal(pairs.length, cases.length)
  assert.deepEqual(cases.map((_, i) => new Map(pairs).get('job:item' + i)), cases.map(([, t]) => t))
  assert.equal(summary.specificSchedules, cases.length)
  assert.equal(summary.fallbackSchedules, 0)
  assert.ok(layout.rooms.find(r => r.type === 'servers').sources.includes('host'))
  assert.ok(!layout.rooms.find(r => r.type === 'storage').sources.includes('disk'))
  assert.equal(blueprint(collect(snapshot(['Tidepool merge requests']))).uncertain, 1)
})

test('conflicts and vague labels stay explicit; no routing by hints, old names, agent or opaque text', () => {
  const s = snapshot(['Calendar & payroll', 'Pollen count and merge requests', 'MailBox + Jira',
    'Evening digest', 'PR', 'Ticket follow-up', 'Refresh', 'Forecast', 'Unexpected rainfallish',
    '<b>DNS expiry</b>', 'Server\u202e uptime', 'x'.repeat(210) + ' headlines', null])
  s.jobs[3].agent = 'engineering'
  s.runs.push({ id: 'run', job: 'item3', name: 'Weather', result: 'error', end: s.time - 100 })
  const { summary, layout, suggestions } = personalPlan(s)
  assert.equal(summary.mappedSchedules, s.jobs.length)
  assert.equal(summary.specificSchedules, 0)
  assert.equal(summary.fallbackSchedules, s.jobs.length)
  assert.equal(summary.ambiguousSchedules, 3)
  assert.equal(suggestions.get('job:item0').ambiguous, true)
  assert.equal(suggestions.get('job:item3').ambiguous, false)
  assert.ok(links(layout).every(([, type]) => type === 'automation'))
  assert.doesNotMatch(JSON.stringify(summary), /Evening|item3|payroll|Tidepool|Jira|agent:/i)
})

test('one direct link per distinct source, failure first, repeated IDs never auto-linked', () => {
  const s = snapshot(['Server uptime', 'Ferry tickets', 'Ferry tickets', 'Weather', 'Backups', 'Tides'])
  s.jobs[4].id = s.jobs[3].id
  s.runs = [{ id: 'run', job: 'item2', end: s.time - 1, result: 'error' }]
  const { layout, summary, suggestions } = personalPlan(s)
  const pairs = links(layout)
  assert.equal(layout.rooms[0].type, 'travel')
  assert.equal(pairs.length, new Set(pairs.map(([k]) => k)).size)
  assert.equal(suggestions.has('job:item3'), false)
  assert.equal(pairs.filter(([, t]) => t === 'travel').length, 2)
  assert.equal(summary.unassignedSchedules, 2)
  assert.equal(summary.mappedSchedules, summary.specificSchedules + summary.fallbackSchedules)
  assert.equal(summary.mappedSchedules, pairs.length)
  const partial = personalPlan({ ...s, jobsPartial: true })
  assert.equal(partial.layout, undefined)
  assert.equal(partial.summary.specificSchedules, null)
})

test('a large unknown batch cannot crowd out a clear match or turn an unlinked job into a suggestion', () => {
  const s = snapshot([...Array(107).fill('Routine'), 'Payroll'])
  const { layout, summary, suggestions } = personalPlan(s)
  assert.equal(links(layout).length, 100)
  assert.equal(summary.specificSchedules, 1)
  assert.equal(summary.fallbackSchedules, 99)
  assert.equal(summary.unassignedSchedules, 8)
  assert.equal(suggestions.size, 100)
})
