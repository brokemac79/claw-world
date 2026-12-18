// Shared by the verified agent handover and the private first-open hook.
// Never echo snapshot text or source IDs in the agent summary.
import { blueprint } from './atelier/blueprint.js'
import { catalogue, room } from './atelier/catalogue.js'
import { matches } from './atelier/connect.js'
import { collect } from './atelier/events.js'

const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null

// Counts are source readings, not synthetic runs. An idle event with a newer
// timestamp would mask a successful build in the same Engineering room.
const githubSource = 'claw-world-github'
const reviewSource = 'claw-world-reviews'
export function githubFeeds(data) {
  if (!data || !Number.isSafeInteger(data.observed)) return []
  const reading = (source, label, observed = data.observed) => ({
    version: 1, source, name: 'GitHub · ' + label, observed, events: [],
  })
  const list = []
  if (count(data.merged7d) !== null)
    list.push(reading(githubSource, 'PRs merged in 7 days: ' + data.merged7d, data.mergedAt))
  if (count(data.reviewRequests) !== null)
    list.push(reading(reviewSource, 'Open review requests: ' + data.reviewRequests, data.reviewsAt))
  return list.every(f => f.name.length <= 42) ? list : []
}

export function personalPlan(state, ledger = collect(state, state.serverTime || Date.now())) {
  const info = state.personal
  const agents = count(info.agents)
  const eligibleSkills = count(info.eligibleSkills)
  const channels = ledger.ok ? count(info.channels) : null
  const gh = info.github
  const github = { status: info.mode === 'local' ? 'disabled' : 'unavailable' }
  const keys = info.mode === 'github' ? githubFeeds(gh).map(f => 'feed:' + f.source) : []
  if (keys.length && keys.every(k => ledger.sources.has(k))) {
    const fresh = source => ledger.sources.get('feed:' + source)?.available
    github.status = keys.some(k => ledger.sources.get(k).available) ? 'available' : 'stale'
    github.merged7d = fresh(githubSource) ? count(gh.merged7d) : null
    github.reviewRequests = fresh(reviewSource) ? count(gh.reviewRequests) : null
    if (github.status === 'available' && keys.length === 2 && (github.merged7d === null || github.reviewRequests === null))
      github.stale = github.merged7d === null ? 'merged7d' : 'reviewRequests'
  }
  const summary = { agents, eligibleSkills, channels, github, rooms: [], mappedSchedules: null,
    unassignedSchedules: null, linkedFeeds: 0, layout: 'unavailable' }
  const plan = blueprint(ledger)
  if (!plan.fresh) return { summary }

  const rooms = new Map(), reasons = new Map()
  function add(type, reason, sources) {
    if (!rooms.has(type)) {
      const r = room(type)
      if (sources) r.sources = []
      rooms.set(type, r)
      reasons.set(type, new Set())
    }
    reasons.get(type).add(reason)
    if (sources) rooms.get(type).sources.push(...sources)
  }
  const linked = new Set()
  for (const group of plan.groups) {
    if (group.pending || group.active) continue
    const keys = group.items.map(i => i.key)
    add(group.type, group.failed ? 'failed schedule' : 'schedule match', keys)
    for (const key of keys) linked.add(key)
  }
  // A neutral workbench still lets the owner inspect ambiguous labels. Never
  // manufacture an assignment from an invalid or repeated ID.
  const seen = new Set(), duplicates = new Set()
  for (const j of ledger.jobs) {
    if (seen.has(j.id)) duplicates.add(j.id)
    seen.add(j.id)
  }
  for (const j of ledger.jobs) {
    if (linked.size >= 100) break
    const key = 'job:' + j.id
    if (!linked.has(key) && !duplicates.has(j.id) && /^[\w.-]{1,96}$/.test(j.id)) {
      add('automation', 'other schedules', [key])
      linked.add(key)
    }
  }
  summary.mappedSchedules = linked.size
  summary.unassignedSchedules = plan.total - linked.size
  if (summary.unassignedSchedules) add('maintenance', 'unassigned work · latest faults')
  if (github.status === 'available' || github.status === 'stale')
    add('engineering', github.status === 'stale' ? 'older GitHub snapshot' : 'GitHub activity', keys)
  for (const source of ledger.sources.values()) {
    if (!source.available || !source.key.startsWith('feed:') || keys.includes(source.key)) continue
    const types = matches(source.label)
    if (types.length === 1) {
      add(types[0], 'local feed match', [source.key])
      summary.linkedFeeds++
    }
  }
  if (agents > 1 || ledger.sources.get('sessions')?.available) {
    add(agents > 1 ? 'agents' : 'operations', agents > 1 ? 'configured agents · session activity' : 'active session feed')
    if (ledger.staff.some(p => p.waiting)) add('control', 'waiting decisions')
  }
  if (channels || ledger.events.some(e => e.keys.includes('receipts')))
    add(channels ? 'comms' : 'mailroom', channels ? 'configured channels · run receipts only' : 'run receipts')
  add('gateway', 'gateway health')
  if (ledger.sources.get('host')?.available) add('servers', 'host memory')

  // A skill is not an authenticated connection. Keep a couple of useful
  // unlinked spaces, never add an entire catalogue from an installed bundle.
  let spare = 2
  for (const d of catalogue) {
    if (!spare || rooms.has(d.id) || d.source || !Array.isArray(info.hints) || !info.hints.includes(d.id)) continue
    add(d.id, 'eligible skill · unlinked', [])
    spare--
  }
  const all = [...rooms.values()]
  all.forEach((r, i) => {
    r.floor = Math.floor(i / 4)
    summary.rooms.push({ name: r.name, reason: [...reasons.get(r.type)].join(' + ') })
  })
  summary.layout = 'first open only'
  return { summary, layout: { version: 1, rooms: all, extras: [] } }
}
