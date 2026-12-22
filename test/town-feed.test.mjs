import { test } from 'node:test'
import assert from 'node:assert/strict'
import { privateFeed } from '../hq/town/feed.mjs'
import { privateView } from '../hq/town/activity.mjs'
import { setImmediate } from 'node:timers/promises'

test('Leaving HQ immediately clears a permission. No delayed response can restore it.', async () => {
  const requests = [],
    seen = []
  const request = (url, options) => {
    assert.equal(url, '/state')
    const { promise, resolve } = Promise.withResolvers()
    requests.push({ signal: options.signal, answer: (x) => resolve({ ok: true, json: async () => x }) })
    return promise
  }
  const toggle = privateFeed({
    profile: 'a',
    request,
    receive: (data, reset) => seen.push([data?.status ?? '-', !!reset]),
  })
  try {
    toggle(true)
    toggle(true)
    assert.equal(requests.length, 1)
    requests[0].answer({ instanceKey: 'a', status: 'permission' })
    await setImmediate()
    assert.deepEqual(seen.pop(), ['permission', false])
    toggle(false)
    assert.ok(requests[0].signal.aborted)
    assert.deepEqual(seen.pop(), ['-', true])
    toggle(true)
    toggle(false)
    toggle(true)
    requests[1].answer({ instanceKey: 'a', status: 'stale' })
    requests[2].answer({ instanceKey: 'b', status: 'other' })
    await setImmediate()
    assert.deepEqual(seen, [
      ['-', true],
      ['-', false],
    ])
    toggle(false)
    toggle(true)
    requests[3].answer({ instanceKey: 'a', status: 'new' })
    await setImmediate()
    assert.deepEqual(seen.at(-1), ['new', false])
  } finally {
    toggle(false)
  }
})
test('99 and 100 recent runs keep the latest missed delivery visible without certifying full history', () => {
  const now = Date.now()
  const entries = Array.from({ length: 100 }, (_, i) => ({
    id: 'r' + i,
    job: 'test',
    result: 'ok',
    end: now - 5000 - i * 60000,
    delivery: i ? 'delivered' : 'not-delivered',
  }))
  const view = (runs, extra = {}) =>
    privateView({
      time: now,
      ok: true,
      jobs: [{ id: 'test', name: 'GitHub build' }],
      activity: { time: now, staff: [], queued: 0, helpers: 0, sessions: 0 },
      runs,
      ...extra,
    })
  for (const size of [99, 100]) {
    const r = view(entries.slice(0, size))
    assert.equal(r.alert?.id, 'mailroom')
    assert.equal(r.partial, size === 100)
    assert.equal(r.rooms.mailroom.mode, 'not-delivered')
    assert.equal(r.rooms.engineering.mode, 'not-delivered')
    assert.match(r.recent[0].task, /Not delivered/)
  }
  assert.match(view(entries).rooms.mailroom.note, /100/)
  assert.match(view(entries).rooms.comms.state, /At least/)
  assert.equal(view(entries, { runsPartial: true }).alert, null)
  assert.equal(view(entries, { jobsPartial: true }).rooms.mailroom.mode, 'stale')
  assert.equal(view([{ ...entries[0], delivery: 'delivered' }, ...entries.slice(1)]).alert, null)
  assert.equal(view([{ ...entries[0], delivery: 'unknown' }, ...entries.slice(1)]).alert, null)
  assert.equal(view([{ ...entries[1], delivery: 'delivered', end: entries[0].end }, ...entries]).alert, null)
  assert.equal(view([{ ...entries[0], result: 'error' }]).alert.label, 'Review failure')
})

test('private poll tracks the HQ clock across devices but keeps stale observations stale', async () => {
  for (const skew of [-79000, 90000]) {
    for (const scenario of ['fresh', 'old sample', 'old response', 'no echo', 'other profile']) {
      const serverTime = Date.now() + skew
      const { promise, resolve } = Promise.withResolvers()
      const toggle = privateFeed({
        profile: 'work',
        request: async (url, options) => {
          const poll = options.headers['x-town-reading']
          assert.match(poll, /^[0-9a-f-]{36}$/)
          const echo = scenario === 'old response' ? 'wrong' : scenario === 'no echo' ? null : poll
          return {
            ok: true,
            headers: { get: () => echo },
            json: async () => ({
              instanceKey: scenario === 'other profile' ? 'elsewhere' : 'work',
              serverTime,
              time: serverTime - (scenario === 'old sample' ? 80000 : 3000),
              ok: true,
              jobs: [],
              runs: [],
              activity: { time: serverTime - 1000, staff: [], sessions: 0, helpers: 0, queued: 0 },
            }),
          }
        },
        receive: (data, reset, readingTime) => {
          if (!reset) resolve(privateView(data, readingTime))
        },
      })
      try {
        toggle(true)
        const view = await promise
        assert.equal(view.fresh, scenario === 'fresh', scenario + ' at ' + skew)
        if (scenario === 'fresh') assert.equal(view.rooms.gateway.state, 'Online')
      } finally {
        toggle(false)
      }
    }
  }
})
