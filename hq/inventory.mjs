// Personal setup only. Browser input never chooses a command, account or query.
export { githubActivity } from './github-cache.mjs'
import { matches } from './atelier/connect.js'

export function personalMode(args = process.argv.slice(2)) {
  if (args.length === 1 && args[0] === '--personal') return 'github'
  if (args.length === 2 && args[0] === '--personal' && args[1] === '--no-github') return 'local'
  return null
}

function complete(page, rows) {
  return Array.isArray(rows) && rows.length <= 4096 && !page.hasMore && !page.partial &&
    !page.truncated && !page.nextOffset && !page.offset && page.complete !== false &&
    (page.total === undefined || page.total === rows.length)
}

export async function inventory(cli, mode, githubSource) {
  const [a, s, github] = await Promise.all([
    cli('agents', 'list').catch(() => null),
    cli('skills', 'list').catch(() => null),
    mode === 'github' ? githubSource.counts() : null,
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
