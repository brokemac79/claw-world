// Personal setup only. Browser input never chooses a command, account or query.
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { matches } from './atelier/connect.js'

export function personalMode(args = process.argv.slice(2)) {
  if (args.length === 1 && args[0] === '--personal') return 'github'
  if (args.length === 2 && args[0] === '--personal' && args[1] === '--no-github') return 'local'
  return null
}

export async function githubActivity(run = promisify(execFile), now = Date.now()) {
  // Search as the already authenticated viewer. No account lookup, repo argument,
  // token handling, prompt, mutation, response body or child diagnostic in the handover.
  const env = { ...process.env, GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1',
    GH_NO_EXTENSION_UPDATE_NOTIFIER: '1', GH_HOST: 'github.com' }
  delete env.GH_DEBUG
  const count = async query => {
    const path = 'search/issues?per_page=1&q=' + encodeURIComponent('is:pr ' + query)
    const { stdout } = await run('gh', ['api', '--hostname', 'github.com', '--method', 'GET',
      path, '--jq', '[.total_count, .incomplete_results]'],
      { env, timeout: 10000, maxBuffer: 4096, windowsHide: true })
    const value = JSON.parse(stdout)
    if (!Array.isArray(value) || value.length !== 2 || value[1] !== false ||
        !Number.isSafeInteger(value[0]) || value[0] < 0) throw Error()
    return value[0]
  }
  const since = new Date(now - 7 * 86400000).toISOString().slice(0, 19) + 'Z'
  const [merged7d, reviewRequests] = await Promise.all([
    count('author:@me is:merged merged:>=' + since).catch(() => null),
    count('is:open review-requested:@me').catch(() => null),
  ])
  return merged7d === null && reviewRequests === null ? null : { observed: now, merged7d, reviewRequests }
}

// One private listener, one shared cache. Only /state reads can start a refresh.
// Return immediately; the next ordinary reading picks up any new totals.
export function githubReader(initial, run = promisify(execFile)) {
  let current = initial, lastAttempt = initial?.observed, busy = false, disabled = false
  async function query(...args) {
    try { return await run(...args) }
    catch (error) {
      // gh exit 4 requires authentication. Do not keep probing a lost installation
      // or login. A timeout or rate limit, on the other hand, can clear on its own.
      if (error?.code === 'ENOENT' || error?.code === 4 || /HTTP 401\b/.test(error?.stderr))
        disabled = true
      throw error
    }
  }
  return (now = Date.now()) => {
    if (!current || disabled || busy || now - lastAttempt < 5 * 60000) return current
    lastAttempt = now
    busy = true
    void githubActivity(query, now).then(next => {
      if (!next) return
      // A partial refresh must neither erase nor re-date the other observation.
      for (const [key, at] of [['merged7d', 'mergedAt'], ['reviewRequests', 'reviewsAt']]) {
        if (next[key] === null && current[key] != null) {
          next[key] = current[key]
          next[at] = current[at] ?? current.observed
        }
      }
      current = next
    }).finally(() => { busy = false })
    return current
  }
}

function complete(page, rows) {
  return Array.isArray(rows) && rows.length <= 4096 && !page.hasMore && !page.partial &&
    !page.truncated && !page.nextOffset && !page.offset && page.complete !== false &&
    (page.total === undefined || page.total === rows.length)
}

export async function inventory(cli, mode) {
  const [a, s, github] = await Promise.all([
    cli('agents', 'list').catch(() => null),
    cli('skills', 'list').catch(() => null),
    mode === 'github' ? githubActivity() : null,
  ])
  const rows = Array.isArray(a) ? a : a?.agents
  const agents = complete(a, rows) && rows.every(r => typeof r?.id === 'string' && r.id.trim()) &&
    new Set(rows.map(r => r.id)).size === rows.length ? rows.length : null
  const skills = complete(s, s?.skills) && s.skills.every(x => typeof x?.name === 'string' &&
    typeof x.eligible === 'boolean') ? s.skills.filter(x => x.eligible && !x.disabled) : null
  const hints = new Set()
  for (const skill of skills || []) {
    const types = matches(skill.name)
    if (types.length === 1) hints.add(types[0])
  }
  return { agents, eligibleSkills: skills?.length ?? null, hints: [...hints], mode, github }
}

export function channelCount(health) {
  const channels = health?.channels
  if (!channels || typeof channels !== 'object' || Array.isArray(channels)) return null
  const rows = Object.values(channels)
  return rows.every(c => typeof c?.configured === 'boolean')
    ? rows.filter(c => c.configured).length : null
}
