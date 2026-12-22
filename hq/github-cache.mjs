// Private metrics, never account names, raw responses, prompts or credentials.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile, rename, unlink, stat } from 'node:fs/promises'
import { setTimeout as delay } from 'node:timers/promises'
import { cooldown } from '../world/github-budget.mjs'
import { stableRelease } from '../world/client/release.js'

const minute = 60000
const get = promisify(execFile)
const command = ['api', '--hostname', 'github.com', '--method', 'GET']
const options = () => {
  const env = {
    ...process.env,
    GH_PROMPT_DISABLED: '1',
    GH_NO_UPDATE_NOTIFIER: '1',
    GH_NO_EXTENSION_UPDATE_NOTIFIER: '1',
    GH_HOST: 'github.com',
  }
  delete env.GH_DEBUG
  return { env, timeout: 10000, maxBuffer: 32768, windowsHide: true }
}
function parse(output = '') {
  const lines = output.trim().split(/\r?\n/)
  const headers = new Headers()
  for (const line of lines) {
    const pair = /^(retry-after|x-ratelimit-remaining|x-ratelimit-reset):\s*(.+)$/i.exec(line)
    if (pair) headers.set(pair[1], pair[2])
  }
  return { headers, status: Number(lines[0]?.match(/^HTTP\/\S+ (\d+)/)?.[1]), body: lines.at(-1) }
}
async function query(run, path, fields, now, limit) {
  let response
  try {
    const result = await run('gh', [...command, path, '--jq', fields, '--include'], options())
    response = parse(result.stdout)
  } catch (error) {
    response = parse(error.stdout)
    const code = response.status || Number(error.stderr?.match(/HTTP (\d{3})\b/)?.[1])
    limit.until = Math.max(limit.until, cooldown(response.headers, code, now))
    if (code === 401 || error.code === 'ENOENT' || error.code === 4) limit.lost = true
    return null
  }
  limit.until = Math.max(limit.until, cooldown(response.headers, response.status, now))
  if (response.status >= 300) return null
  try {
    return JSON.parse(response.body)
  } catch {
    return null
  }
}
export async function githubActivity(run = get, now = Date.now(), limit = { until: 0 }) {
  async function count(q) {
    if (limit.until > now || limit.lost) return null
    const path = 'search/issues?per_page=1&q=' + encodeURIComponent('is:pr ' + q)
    const v = await query(run, path, '[.total_count, .incomplete_results]', now, limit)
    return Array.isArray(v) && v.length === 2 && v[1] === false && Number.isSafeInteger(v[0]) && v[0] >= 0
      ? v[0]
      : null
  }
  const since = new Date(now - 7 * 86400000).toISOString().slice(0, 19) + 'Z'
  // Read remaining budget after the first response before spending another search.
  const merged7d = await count('author:@me is:merged merged:>=' + since)
  const reviewRequests = await count('is:open review-requested:@me')
  return merged7d === null && reviewRequests === null ? null : { observed: now, merged7d, reviewRequests }
}
export function releaseInfo(value, now) {
  if (!Array.isArray(value) || value.length !== 4) return null
  const [tag, published, draft, pre] = value
  if (draft !== false || pre !== false || typeof published !== 'string') return null
  return stableRelease({ tag, at: Date.parse(published) }, now)
}
const validCount = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : null)
export function mergeCounts(before, next, now) {
  const result = { observed: 0 }
  for (const [key, time] of [
    ['merged7d', 'mergedAt'],
    ['reviewRequests', 'reviewsAt'],
  ]) {
    const pick = validCount(next?.[key]) === null ? before : next
    const at = pick?.[time] ?? pick?.observed
    result[key] = Number.isSafeInteger(at) && at > 0 && at <= now + 30000 ? validCount(pick[key]) : null
    if (result[key] !== null) {
      result[time] = at
      result.observed = Math.max(result.observed, at)
    }
  }
  return result.observed ? result : null
}
// One entry per local OS user and GitHub identity. Different profiles can start
// simultaneously. Only the lock holder issues requests, even on a cold start.
async function cached(root, key, now, ttl, update) {
  const path = join(root, createHash('sha256').update(key).digest('hex') + '.json')
  const lock = path + '.lock'
  await mkdir(root, { recursive: true, mode: 0o700 })
  async function read() {
    try {
      if ((await stat(path)).size > 4096) return {}
      const r = JSON.parse(await readFile(path, 'utf8'))
      if (Number.isSafeInteger(r.checked) && r.checked <= now + 30000 && Number.isSafeInteger(r.retry))
        return r
    } catch {}
    return {}
  }
  for (let i = 0; i < 110; i++) {
    let old = await read()
    if (old.retry > now) return old.data
    try {
      await writeFile(lock, '', { flag: 'wx', mode: 0o600 })
    } catch (e) {
      if (e.code !== 'EEXIST') throw e
      try {
        if (Date.now() - (await stat(lock)).mtimeMs > 90000) await unlink(lock)
      } catch {}
      await delay(200)
      continue
    }
    const tmp = path + '.' + randomUUID()
    try {
      old = await read()
      if (old.retry > now) return old.data
      const limit = { until: 0, lost: false }
      const result = await update(limit, old.data)
      const data = limit.lost ? null : result
      const retry = Math.max(now + ttl, limit.until)
      await writeFile(tmp, JSON.stringify({ checked: now, retry, data }), { flag: 'wx', mode: 0o600 })
      await rename(tmp, path)
      return data
    } finally {
      await unlink(tmp).catch(() => {})
      await unlink(lock).catch(() => {})
    }
  }
  return null
}
export function sharedGithub({
  run = get,
  root = join(process.env.LOCALAPPDATA || process.env.HOME || homedir(), '.cache', 'claw-world', 'github-v1'),
} = {}) {
  let login, fixedLogin
  async function account() {
    // Environment credentials can override the locally selected gh account.
    // Ask gh for only the viewer login in that case. Never read the token.
    if (process.env.GH_TOKEN || process.env.GITHUB_TOKEN) {
      fixedLogin ??= (await run('gh', [...command, 'user', '--jq', '.login'], options())).stdout.trim()
      return fixedLogin
    }
    return (await run('gh', ['config', 'get', 'user', '--host', 'github.com'], options())).stdout.trim()
  }
  let disabled = false
  async function counts(now = Date.now()) {
    if (disabled) return null
    try {
      const user = (await account()).toLowerCase()
      if (!/^[a-z0-9][a-z0-9_-]{0,99}$/.test(user)) return null
      if (login && user !== login) return null // never mix two accounts in a running HQ
      login = user
      const result = await cached(root, 'counts:' + user, now, 5 * minute, async (limit, old) => {
        const fresh = await githubActivity(run, now, limit)
        disabled = limit.lost
        // A user may switch gh accounts while the two searches are running.
        // Only the original login may populate this account's cache.
        if (!disabled && (await account()).toLowerCase() !== user) return null
        return mergeCounts(old, fresh, now)
      })
      return mergeCounts(null, result, now)
    } catch {
      return null
    }
  }
  async function release(now = Date.now()) {
    if (disabled || !login) return null
    try {
      const result = await cached(root, 'openclaw-stable', now, 60 * minute, async (limit) => {
        const data = await query(
          run,
          'repos/openclaw/openclaw/releases/latest',
          '[.tag_name,.published_at,.draft,.prerelease]',
          now,
          limit,
        )
        return releaseInfo(data, now) ? data : null
      })
      return releaseInfo(result, now)
    } catch {
      return null
    }
  }
  return { counts, release }
}

// An ordinary state read never waits for GitHub, even during a cold refresh.
export function githubReader(initial, read, interval, last = initial?.observed ?? -Infinity) {
  let current = initial,
    busy = false
  return (now = Date.now()) => {
    if (!busy && now - last >= interval) {
      last = now
      busy = true
      void read(now)
        .then((data) => {
          current = data
        })
        .catch(() => {})
        .finally(() => {
          busy = false
        })
    }
    return current
  }
}
