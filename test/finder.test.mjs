import { test } from 'node:test'
import assert from 'node:assert/strict'
import { room } from '../hq/atelier/catalogue.js'
import { directory, matches } from '../hq/atelier/finder.js'
import { collect, view, attentionRoom, handover } from '../hq/atelier/events.js'
import { londonStarter, showroomSnapshot, showroomAt } from '../hq/atelier/sample.js'

function index(rooms, ledger) {
  const priority = { room: attentionRoom(rooms, handover(ledger).first) }
  const vacant = [...ledger.sources.values()].filter(s => s.key.startsWith('job:') &&
    !rooms.some(r => !r.hidden && r.sources.includes(s.key)))
  let inspected
  const entries = directory({
    rooms, ledger, priority, vacant, actions: [], definitions: [], data: r => view(r.sources, ledger),
    stateName: s => s, evidence(key) { inspected = key },
  })
  return { entries, inspected: () => inspected }
}

test('one failed run lights four windows but leads the finder just once', () => {
  const { entries, inspected } = index(londonStarter(), collect(showroomSnapshot(), showroomAt))
  const failures = entries.filter(r => r.tag === 'Failed')
  assert.equal(failures.length, 1)
  assert.equal(entries[0], failures[0])
  assert.equal(entries[0].name, 'Release build')
  assert.match(entries[0].detail, /Engineering/)
  assert.equal(entries[1].state, 'pending')
  entries[0].go()
  assert.equal(inspected(), 'job:sample6')
  const hits = matches(entries, 'release', 'Rooms')
  assert.equal(hits[0].entry.room.type, 'engineering')
  assert.equal(hits[0].reason, 'Release build')
  assert.equal(matches(entries, 'job:sample6').length, 0)
})

test('a 100-room layout keeps object identity, wing and duplicate position, even without data', () => {
  const rooms = Array.from({ length: 100 }, () => room('library'))
  rooms[46].name = 'Bibliothèque'
  rooms[62].hidden = true
  rooms[62].name = 'Invisible'
  rooms[11].name = 'Bibliotheque satellite'
  const { entries } = index(rooms, collect())
  assert.equal(entries.length, 99)
  assert.equal(matches(entries, 'Invisible').length, 0)
  assert.equal(matches(entries, 'bibliotheque')[0].entry.room, rooms[46])
  assert.equal(matches(entries, 'Wing 13')[0].entry.room, rooms[97])
  assert.match(entries[1].detail, /Headquarters · Wing 1 · Room 2/)
  assert.equal(entries.at(-1).room, rooms.at(-1))
})

test('distinct evidence for identical names, one hidden mapping and two failures in a shared room', () => {
  const now = Date.now()
  const rooms = [room('scheduler'), room('engineering')]
  rooms[1].hidden = true
  rooms[1].sources = ['job:p']
  const jobs = ['q', 'p'].map(id => ({ id, name: 'Daily digest' }))
  const runs = jobs.map(({ id }, i) => ({ job: id, id, name: 'Daily digest', result: 'error', end: now - i }))
  const read = at => index(rooms, collect({ jobs, runs, time: now, ok: true }, at))
  const { entries, inspected } = read(now)
  assert.deepEqual(entries.slice(0, 2).map(r => r.name), ['Daily digest · 1 of 2', 'Daily digest · 2 of 2'])
  for (const [i, row] of entries.slice(0, 2).entries()) {
    row.go()
    assert.equal(inspected(), 'job:' + jobs[i].id)
    assert.match(row.detail, /^Scheduler/)
  }
  assert.match(matches(entries, 'hidden')[0].entry.detail, /Hidden room only/)
  assert.equal(read(now + 76000).entries.some(r => r.tag === 'Failed'), false)
  runs.push({ job: 'p', id: 'later', name: 'Daily digest', result: 'ok', end: now })
  assert.deepEqual(read(now).entries.filter(r => r.tag === 'Failed').map(r => r.name), ['Daily digest · 1 of 2'])
})
