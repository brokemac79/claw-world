import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { sharedGithub, releaseInfo } from '../hq/github-cache.mjs'
import { githubView, githubPanel } from '../hq/town/github.mjs'
import { releaseNotice } from '../world/client/release.js'
import { cooldown } from '../world/github-budget.mjs'
import { refresh } from '../world/server/feed.mjs'
import { collect } from '../connector/beacon.mjs'
import { setup } from './world-fixture.mjs'
const now = Date.UTC(2026, 11, 17, 12),
  minute = 60000
const release = { tag: 'v2026.12.17', at: now - minute }
const record = [release.tag, new Date(release.at).toISOString(), false, false]
const response = (body, headers = '') => ({
  stdout: 'HTTP/2.0 200 OK\r\n' + headers + '\r\n\r\n' + JSON.stringify(body) + '\n',
})
async function temp(t) {
  const root = await mkdtemp(join(tmpdir(), 'shared-github-'))
  t.after(() => rm(root, { recursive: true, force: true, maxRetries: 3 }))
  return root
}
function client(root, login, call) {
  return sharedGithub({
    root,
    run: async (file, args, options) => {
      assert.equal(file, 'gh')
      assert.equal(options.env.GH_PROMPT_DISABLED, '1')
      if (args[0] === 'config' || args[5] === 'user') return { stdout: login }
      assert.equal(args[4], 'GET')
      assert.equal(args.at(-1), '--include')
      return call(args[5])
    },
  })
}
test('two private installations share a cold refresh without persisting identity or private response text', async (t) => {
  const root = await temp(t)
  let searches = 0,
    checks = 0
  const run = (path) => {
    if (path === 'repos/openclaw/openclaw/releases/latest') {
      checks++
      return response(record)
    }
    searches++
    return response([path.includes('review-requested') ? 0 : 23, false], 'X-Private: private-header')
  }
  const home = client(root, 'shared-user', run),
    work = client(root, 'SHARED-user', run)
  const [a, b] = await Promise.all([home.counts(now), work.counts(now + 1)])
  assert.deepEqual(a, b)
  assert.equal(a.reviewRequests, 0)
  assert.equal(a.merged7d, 23)
  assert.equal(searches, 2)
  assert.deepEqual(await Promise.all([home.release(now), work.release(now)]), [release, release])
  const other = client(root, 'someone-else', (path) =>
    path.includes('releases/') ? run(path) : response([12, false]),
  )
  assert.equal((await other.counts(now)).merged7d, 12)
  assert.deepEqual(await other.release(now + 59 * minute), release)
  assert.equal(checks, 1)
  await work.release(now + 60 * minute)
  assert.equal(checks, 2)
  const names = await readdir(root)
  assert.equal(names.length, 3)
  for (const file of names) {
    assert.match(file, /^[a-f0-9]{64}\.json$/)
    assert.doesNotMatch(
      await readFile(join(root, file), 'utf8'),
      /shared-user|someone-else|private-header|search\/issues/i,
    )
  }
})

test('a CLI account switch during a refresh cannot write the wrong totals to disk', async (t) => {
  if (process.env.GH_TOKEN || process.env.GITHUB_TOKEN)
    return t.skip('Environment credential pins the account')
  const root = await temp(t)
  let name = 'reader'
  const switched = sharedGithub({
    root,
    run: async (_, args) => {
      if (args[0] === 'config') return { stdout: name }
      name = 'replacement'
      return response([111, false])
    },
  })
  assert.equal(await switched.counts(now), null)
  assert.equal(await switched.counts(now + 10 * minute), null)
  const original = client(root, 'reader', () => response([4, false]))
  assert.equal(await original.counts(now + 1), null)
  assert.equal((await original.counts(now + 6 * minute)).merged7d, 4)
})

test('reserve capacity, preserve unknowns and respect a delayed reset across listeners', async (t) => {
  const root = await temp(t)
  let calls = 0
  const reset = now + 12 * minute
  const run = () => {
    calls++
    return calls === 1
      ? response([9, false], 'X-RateLimit-Remaining: 2\nX-RateLimit-Reset: ' + reset / 1000)
      : response([0, false])
  }
  const first = client(root, 'reader', run),
    second = client(root, 'reader', run)
  const initial = await first.counts(now)
  assert.equal(initial.merged7d, 9)
  assert.equal(initial.reviewRequests, null)
  const old = await second.counts(now + 11 * minute)
  assert.equal(old.observed, now)
  assert.equal(githubView({ mode: 'github', github: old }, now + 11 * minute).merged, null)
  assert.equal(calls, 1)
  assert.equal((await second.counts(reset + 1001)).reviewRequests, 0)
  assert.equal(calls, 3)
})

test('secondary limit and failed login do not generate another search', async (t) => {
  const root = await temp(t)
  let calls = 0
  const limited = client(root, 'test', () => {
    calls++
    throw Object.assign(Error('slow down'), {
      stdout: 'HTTP/2.0 429 Too Many Requests\nRetry-After: 900\n\n',
    })
  })
  assert.equal(await limited.counts(now), null)
  assert.equal(await limited.counts(now + 14 * minute), null)
  assert.equal(calls, 1)
  const loggedOut = client(root, 'account-two', () => {
    calls++
    throw Object.assign(Error(), { code: 4 })
  })
  assert.equal(await loggedOut.counts(now), null)
  assert.equal(await loggedOut.counts(now + 20 * minute), null)
  assert.equal(await loggedOut.release(now), null)
  assert.equal(calls, 2)
  assert.equal(
    cooldown(new Headers({ 'Retry-After': new Date(now + 900000).toUTCString() }), 403, now),
    now + 900000,
  )
})

test('only stable OpenClaw releases in the first day can play once, including across reloads', () => {
  assert.deepEqual(releaseInfo(record, now), release)
  for (const invalid of [
    [record[0], record[1], true, false],
    [record[0], record[1], false, true],
    ['v2026.12.17-beta.2', record[1], false, false],
    [record[0], new Date(now + 1).toISOString(), false, false],
    ['<img>', record[1], false, false],
    ['v1', 'yesterday'],
  ])
    assert.equal(releaseInfo(invalid, now), null)
  let stored
  const store = () => ({
    getItem: () => stored,
    setItem: (k, v) => {
      stored = v
    },
  })
  const notify = releaseNotice()
  assert.equal(notify({ merged7d: 8000 }, now, store), false)
  assert.equal(notify({ ...release, at: now - 86400000 }, now, store), false)
  assert.equal(notify(release, now, store), true)
  assert.equal(notify(release, now, store), false)
  assert.equal(releaseNotice()(release, now, store), false)
  assert.equal(releaseNotice()({ tag: 'v2026.12.16', at: now - 2 * minute }, now, store), false)
  assert.equal(releaseNotice()({ tag: 'v2026.12.17-1', at: now }, now, store), true)
  const noStorage = () => {
      throw Error('disabled')
    },
    local = releaseNotice()
  assert.equal(local(release, now, noStorage), true)
  assert.equal(local(release, now, noStorage), false)
})

test('only the two recent private metrics and a validated tag reach the panel', () => {
  const personal = {
    mode: 'github',
    github: { observed: now, merged7d: 8, mergedAt: now - 600000, reviewRequests: 0, private: 'SECRET' },
    release,
  }
  const view = githubView(personal, now)
  assert.deepEqual(view, { merged: null, reviews: 0, release })
  const html = githubPanel(view)
  assert.doesNotMatch(html, /SECRET/)
  assert.match(html, /github.com\/pulls\/review-requested/)
  assert.match(html, /github.com\/issues\/assigned/)
  assert.match(html, /github.com\/openclaw\/openclaw\/releases\/tag\/v2026.12.17/)
  assert.equal(githubPanel(githubView({ ...personal, mode: 'local' }, now)), '')
  assert.equal(githubView({ ...personal, release: { tag: '" onclick="', at: now } }, now).release, null)
})

test('public connector defers remaining searches without dropping a valid count', async () => {
  const pair = { account: 'demo', allow: ['issues', 'merges'] }
  let calls = 0
  const search = async () => {
    calls++
    return Response.json(
      { total_count: 4, incomplete_results: false },
      { headers: { 'x-ratelimit-remaining': '1', 'retry-after': '600' } },
    )
  }
  assert.deepEqual(await collect(pair, pair.allow, { search, at: now }), { issues: 4 })
  assert.deepEqual(await collect(pair, pair.allow, { search, at: now + minute }), {})
  assert.equal(calls, 1)
  await collect(pair, pair.allow, { search, at: now + 11 * minute })
  assert.equal(calls, 2)
})

test('the shared public feed checks the release first and honours backoff on both success and failure', async () => {
  for (const status of [200, 429]) {
    const { db, api, tick } = setup()
    await api('me')
    const seen = [],
      at = tick(0)
    const run = async (url) => {
      seen.push(url)
      return Response.json(
        { tag_name: record[0], published_at: record[1], draft: false, prerelease: false },
        { status, headers: { 'retry-after': '1800' } },
      )
    }
    await refresh(db, at, run)
    await refresh(db, at + 20 * minute, run)
    assert.deepEqual(seen, ['https://api.github.com/repos/openclaw/openclaw/releases/latest'])
    await refresh(db, at + 31 * minute, run)
    assert.equal(seen.length, 2)
  }
})
