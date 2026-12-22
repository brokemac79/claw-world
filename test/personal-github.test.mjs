import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate as tick } from 'node:timers/promises'
import { githubActivity, githubReader, mergeCounts } from '../hq/github-cache.mjs'
import { githubFeeds, personalPlan } from '../hq/personal.js'
import { collect, view } from '../hq/atelier/events.js'

const start = Date.UTC(2026, 11, 18, 10)
const minute = 60000
const first = { observed: start, merged7d: 4, reviewRequests: 2 }
function listener(initial, run) {
  const limit = { until: 0 }
  let current = initial
  return githubReader(initial, async now => {
    const next = await githubActivity(run, now, limit)
    if (next) current = mergeCounts(current, next, now)
    return current
  }, 5 * minute)
}
const isReview = args => args[5].includes('review-requested')
const total = n => ({ stdout: JSON.stringify([n, false]) })
const mergedKey = 'feed:claw-world-github', reviewsKey = 'feed:claw-world-reviews'

function inspect(github, now, mode = 'github') {
  const other = { version: 1, source: 'local', name: 'GitHub mirror', observed: start,
    events: [{ id: 'red', state: 'error', at: start, label: 'Old alert' }] }
  const state = { time: now, serverTime: now, ok: true, jobs: [{ id: 'j', name: 'Build' }],
    runs: [{ id: 'r', job: 'j', result: 'ok', end: now - 5000 }],
    personal: { mode, github: mode === 'github' ? github : null }, feeds: [...githubFeeds(github), other] }
  const ledger = collect(state, now)
  return { ledger, summary: personalPlan(state, ledger).summary.github }
}

test('bounded GETs check the budget in sequence and a timed-out merge query cannot hide zero review requests', async () => {
  const pending = Promise.withResolvers()
  const calls = []
  const reading = githubActivity(async (file, args, opts) => {
    calls.push({ file, args, opts })
    if (!isReview(args)) return pending.promise
    return total(0)
  }, start)
  await tick()
  const concurrent = calls.length
  pending.reject(Error('timeout'))
  const result = await reading
  assert.equal(concurrent, 1)
  assert.equal(calls.length, 2)
  for (const { file, args, opts } of calls) {
    assert.equal(file, 'gh')
    assert.equal(opts.timeout, 10000)
    assert.equal(opts.env.GH_PROMPT_DISABLED, '1')
    assert.equal(args[4], 'GET')
  }
  assert.equal(result.merged7d, null)
  assert.equal(result.reviewRequests, 0)
  assert.deepEqual(inspect(result, start).summary, { status: 'available', merged7d: null, reviewRequests: 0 })
  assert.deepEqual(githubFeeds(result).map(f => f.source), ['claw-world-reviews'])
})

test('only verified personal totals get ten minutes, without changing alerts or job outcomes', () => {
  for (const age of [74999, 75000, 90000, 10 * minute - 1, 10 * minute]) {
    const { ledger, summary } = inspect(first, start + age)
    for (const key of [mergedKey, reviewsKey])
      assert.equal(ledger.sources.get(key).available, age < 10 * minute)
    assert.equal(summary.status, age < 10 * minute ? 'available' : 'stale')
    assert.equal(ledger.sources.get('feed:local').available, age < 75000)
    assert.equal(ledger.events.some(e => e.keys.includes('feed:local')), age < 75000)
    assert.equal(view(['job:j', mergedKey, reviewsKey], ledger).state, 'completed')
    assert.equal(view([mergedKey, reviewsKey], ledger).state, age < 10 * minute ? 'idle' : 'unavailable')
  }
  const local = inspect(first, start + 90000, 'local')
  assert.equal(local.ledger.sources.get(mergedKey).available, false)
  assert.equal(local.summary.status, 'disabled')
  const feeds = githubFeeds(first)
  for (const personal of [undefined, { mode: 'github', github: null }]) {
    assert.equal(collect({ feeds, personal }, start + 90000).sources.get(reviewsKey).available, false)
  }
})

test('one nonblocking cache per listener: no duplicate in flight, retries spaced even after timeout', async () => {
  const hold = Promise.withResolvers()
  let calls = 0
  const read = listener(first, async (_, args) => {
    calls++
    if (calls <= 2) return hold.promise
    if (calls <= 4) throw Error('timeout')
    return total(isReview(args) ? 6 : 0)
  })
  const at = age => read(start + age)
  assert.equal(at(5 * minute - 1), first)
  assert.equal(calls, 0)
  for (let i = 0; i < 40; i++) assert.equal(at(5 * minute), first)
  assert.equal(calls, 1)
  assert.equal(at(10 * minute), first)
  assert.equal(calls, 1)
  hold.reject(Error('slow'))
  await tick()
  assert.equal(at(10 * minute), first)
  await tick()
  assert.equal(calls, 4)
  assert.equal(at(15 * minute - 1), first)
  assert.equal(calls, 4)
  assert.equal(inspect(at(15 * minute), start + 15 * minute).summary.status, 'stale')
  await tick()
  assert.equal(calls, 6)
  assert.deepEqual(inspect(at(15 * minute), start + 15 * minute).summary,
    { status: 'available', merged7d: 0, reviewRequests: 6 })
})

test('successful reviews cannot re-date old merges, and a lost login stops further requests', async () => {
  let calls = 0
  const read = listener(first, async (_, args) => {
    calls++
    if (calls > 4) throw Object.assign(Error('lost login'), { code: 4 })
    if (isReview(args)) return total(0)
    throw Error('timeout')
  })
  for (const minutes of [5, 10]) {
    read(start + minutes * minute)
    await tick()
  }
  const now = start + 10 * minute
  const { ledger, summary } = inspect(read(now), now)
  assert.deepEqual(summary, { status: 'available', merged7d: null, reviewRequests: 0, stale: 'merged7d' })
  assert.equal(ledger.sources.get(mergedKey).at, start)
  assert.equal(ledger.sources.get(mergedKey).available, false)
  assert.equal(ledger.sources.get(reviewsKey).at, now)
  read(now + 5 * minute)
  await tick()
  read(now + 60 * minute)
  assert.equal(calls, 5)
})
