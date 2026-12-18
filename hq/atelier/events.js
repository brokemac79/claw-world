import { code, exact, validName, feeds } from './catalogue.js'
export const states = ['idle', 'running', 'completed', 'error', 'pending', 'disconnected', 'unavailable']
const timestamp = (n, now) => Number.isSafeInteger(n) && n > 0 && n <= now + 5000
// A producer replaces its snapshot atomically. Old snapshots cannot leave a light on.
export function adapters(input, now = Date.now()) {
  if (!Array.isArray(input) || input.length > 64) throw Error('Expected up to 64 feeds')
  const ids = new Set()
  return input.map((x) => {
    if (
      !exact(x, ['version', 'source', 'name', 'observed', 'events']) ||
      x.version !== 1 ||
      !code(x.source) ||
      ids.has(x.source) ||
      !validName(x.name) ||
      !timestamp(x.observed, now) ||
      !Array.isArray(x.events) ||
      x.events.length > 100
    )
      throw Error('Invalid feed')
    ids.add(x.source)
    const seen = new Set()
    for (const e of x.events) {
      if (
        !exact(e, ['id', 'state', 'at', 'label']) ||
        !code(e.id) ||
        seen.has(e.id) ||
        !states.includes(e.state) ||
        !timestamp(e.at, x.observed) ||
        !validName(e.label)
      )
        throw Error('Invalid event')
      seen.add(e.id)
    }
    return x
  })
}
const identifier = value => typeof value === 'string' && !!value.trim()
const receipt = value => ['delivered', 'not-delivered', 'not-requested'].includes(value) ? value : 'unknown'

// Decide before filtering unrecognised results or collapsing repeated rows.
// The newest finish is authoritative only if identity, result and receipt agree.
// A dispute in the past rules out a recovery story, not a clear later failure.
function evidence(jobs, runs, now) {
  const byJob = new Map(), byId = new Map()
  for (const job of jobs) {
    byJob.set(job.id, { ambiguous: byJob.has(job.id), times: new Map(), dispute: 0, end: 0 })
  }
  function disagree(r) {
    const group = byJob.get(r.job)
    if (group) group.dispute = Math.max(group.dispute, r.end)
  }
  for (const r of runs) {
    const group = byJob.get(r.job)
    if (!timestamp(r.end, now)) {
      if (group) group.unordered = true
      continue
    }
    if (identifier(r.id)) {
      const copy = byId.get(r.id)
      if (copy && (copy.job !== r.job || copy.end !== r.end || copy.agent !== r.agent)) {
        disagree(copy)
        disagree(r)
      }
      byId.set(r.id, r)
    } else disagree(r)
    if (!group) continue
    group.end = Math.max(group.end, r.end)
    const peer = group.times.get(r.end)
    if (peer && (peer.result !== r.result || receipt(peer.delivery) !== receipt(r.delivery))) disagree(r)
    group.times.set(r.end, r)
  }
  for (const group of byJob.values()) {
    const last = group.times.get(group.end)
    group.conflict = group.ambiguous || group.dispute > 0
    group.unknown = group.ambiguous || !!group.unordered ||
      (!!last && (group.dispute === group.end || !['ok', 'error'].includes(last.result)))
  }
  return byJob
}

const unique = (a) => [...new Map(a.map((e) => [e.id, e])).values()]
export function collect(s = {}, now = Date.now()) {
  s ??= {}
  const sources = new Map(),
    events = []
  function add(key, label, available = true, at = now, detail = '') {
    sources.set(key, { key, label, available, at, detail })
  }
  const fresh = (t) => Number.isFinite(t) && now - t < 75000 && t <= now + 5000
  const hasJobs = Array.isArray(s.jobs) && s.jobs.every(j => identifier(j?.id))
  const hasRuns = Array.isArray(s.runs) && s.runs.every(r => identifier(r?.job))
  const jobs = hasJobs ? s.jobs : [], runs = hasRuns ? s.runs : []
  // The designer can use a schedule list alone, but it cannot prove a run.
  const ok = !s.offline && fresh(s.time) && (s.ok === undefined || typeof s.ok === 'boolean') &&
    hasJobs && (hasRuns || s.runs === undefined)
  const active = fresh(s.activity?.time) && now - s.activity.time < 30000 &&
    Array.isArray(s.activity.staff) && s.activity.staff.every(p => identifier(p?.id))
  const staff = active ? s.activity.staff : []
  const groups = ok ? evidence(jobs, runs, now) : new Map()
  const jobsPartial = ok && s.jobsPartial === true
  const partial = jobsPartial || (ok && s.runsPartial === true)
  const uncertain = partial || !hasRuns || [...groups.values()].some(g => g.unknown)
  const agents = new Set(
    [...(Array.isArray(s.agents) ? s.agents : []), ...jobs.map((j) => j.agent), ...staff.map((p) => p.agent)].filter(Boolean),
  )
  for (const [k, v] of Object.entries(feeds)) {
    if (k === 'sessions' || k === 'decisions') add(k, v, active, s.activity?.time)
    else add(k, v, ok, s.time)
    if (partial && ['planner', 'faults', 'receipts'].includes(k)) sources.get(k).uncertain = true
  }
  const h = s.signals?.hardware,
    at = s.signals?.hardwareAt
  add('host', feeds.host, ok && !!s.host, s.time, s.host?.ram + '% RAM')
  add('disk', feeds.disk, !!h && fresh(at), at, h?.free + ' GiB free')
  add('watts', feeds.watts, h?.watts != null && fresh(at), at, h?.watts + ' W')
  add(
    'gateway',
    feeds.gateway,
    (ok && typeof s.ok === 'boolean') || fresh(s.gatewayDownAt),
    s.gatewayDownAt || s.time,
    s.ok ? 'Responding' : 'Check gateway',
  )
  if ((ok && s.ok === false) || fresh(s.gatewayDownAt))
    events.push({
      id: 'health',
      label: 'Gateway check failed',
      state: 'error',
      at: s.gatewayDownAt || s.time,
      keys: ['gateway'],
    })
  for (const a of agents) add('agent:' + a, 'Agent · ' + a, active, s.activity?.time)
  for (const j of jobs) {
    const key = 'job:' + j.id
    add(key, j.name, ok, s.time)
    sources.get(key).uncertain = partial || !hasRuns || groups.get(j.id)?.unknown
  }
  if (active)
    for (const p of staff) {
      const keys = ['sessions']
      if (p.agent) keys.push('agent:' + p.agent)
      if (p.waiting) keys.push('decisions')
      events.push({
        id: 'session:' + p.id,
        keys,
        at: p.since || p.updated || s.activity.time,
        label: p.agent || p.role || 'Session',
        state: p.waiting ? 'pending' : 'running',
      })
    }
  if (ok) {
    const counted = new Set()
    for (const j of jobs) {
      const keys = ['planner', 'job:' + j.id]
      if (j.agent) keys.push('agent:' + j.agent)
      if (j.next > now)
        events.push({ id: 'next:' + j.id, keys, label: j.name, at: j.next, state: 'next' })
      if (j.active)
        events.push({ id: 'active:' + j.id, keys, label: j.name, at: j.active, state: 'running' })
    }
    for (const r of unique(runs).sort((a, b) => b.end - a.end)) {
      if (!timestamp(r.end, now)) continue
      const group = groups.get(r.job)
      // Keep a directly observed failure actionable. A success in a partial
      // snapshot is historical evidence, not an all-clear or a recovery.
      const confirmed = !!group && !group.unknown && group.end === r.end &&
        (!partial || r.result === 'error')
      const current = confirmed && now - r.end < 86400000
      const keys = ['planner']
      if (group) keys.push('job:' + r.job)
      if (r.agent) keys.push('agent:' + r.agent)
      if (current && r.result === 'error' && !counted.has(r.job)) {
        keys.push('faults')
        counted.add(r.job)
      }
      if (['delivered', 'not-delivered'].includes(r.delivery)) keys.push('receipts')
      if (!['ok', 'error'].includes(r.result)) continue
      events.push({
        id: 'run:' + r.id,
        current,
        confirmed,
        conflict: group?.conflict,
        keys,
        label: r.name + ' · run' + (keys.includes('receipts') ? ' / ' + r.delivery : ''),
        at: r.end,
        state: r.result === 'ok' ? 'completed' : 'error',
        delivery: r.delivery,
      })
    }
  }
  let external = []
  if (s.feeds) {
    try { external = adapters(s.feeds, now) } catch { /* independent of the schedule reading */ }
  }
  const gh = s.personal?.mode === 'github' && s.personal.github
  for (const f of external) {
    const k = 'feed:' + f.source
    // A local producer with the same ID is not a verified GitHub reading.
    // Keep ordinary adapters and all event lifetimes unchanged.
    const github = gh && !f.events.length && (
      (f.source === 'claw-world-github' && gh.merged7d != null && f.observed === (gh.mergedAt ?? gh.observed)) ||
      (f.source === 'claw-world-reviews' && gh.reviewRequests != null && f.observed === (gh.reviewsAt ?? gh.observed))
    )
    add(k, f.name, github ? now - f.observed < 10 * 60000 : fresh(f.observed), f.observed)
    if (fresh(f.observed)) for (const e of f.events) events.push({ ...e, id: k + ':' + e.id, keys: [k] })
  }
  return {
    sources, events: unique(events).sort((a, b) => b.at - a.at),
    jobs: ok ? jobs : [], staff, ok, uncertain, partial, jobsPartial,
  }
}
export function view(sources, ledger) {
  const selected = sources.map((k) => ledger.sources.get(k))
  const events = ledger.events.filter((e) => e.keys.some((k) => sources.includes(k)))
  const now = events.filter((e) => e.state !== 'next'),
    next = events.filter((e) => e.state === 'next').at(-1)
  const missing = selected.some((s) => !s?.available || s.uncertain)
  // A broad room may have dozens of jobs. Mirror the agent's handover priority.
  // Only the latest failed result per schedule carries the faults key. Historical
  // errors stay in chronological order and cannot mask a recovery.
  const top =
    now.find((e) => e.id === 'health') ||
    now.find((e) => e.keys.includes('faults')) ||
    now.find((e) => e.state === 'pending') ||
    now.find((e) => e.state === 'running') ||
    now.find(e => e.current !== false)
  const unavailable = missing || now.length > 0
  const state = top?.state || (!sources.length ? 'disconnected' : unavailable ? 'unavailable' : 'idle')
  const jobs = ledger.jobs.filter(
    (j) =>
      sources.includes('planner') ||
      sources.includes('job:' + j.id) ||
      sources.includes('agent:' + j.agent),
  )
  return {
    events: now,
    state,
    top,
    next,
    missing,
    jobs,
    active: now.filter((e) => e.state === 'running').length,
    detail: selected
      .filter((s) => s?.available && s.detail)
      .map((s) => s.detail)
      .join(' · '),
  }
}

// Count the latest run per active schedule. Historical failures superseded by
// a newer result, unconfirmed deliveries and stale snapshots are different.
export function handover(ledger) {
  const faults = ledger.events.filter(e => e.keys.includes('faults'))
  const waiting = ledger.events.filter(e => e.keys.includes('decisions') && e.state === 'pending')
  const gateway = ledger.events.find(e => e.id === 'health')
  const first = gateway || faults[0] || waiting[0]
  return {
    summary: {
      fresh: ledger.ok,
      gateway: gateway ? 'check' : ledger.ok ? 'responding' : 'unknown',
      ...(ledger.partial ? { partial: true } : {}),
      schedules: ledger.ok && !ledger.jobsPartial ? ledger.jobs.length : null,
      failedLastRuns24h: ledger.ok && (!ledger.uncertain || faults.length) ? faults.length : null,
      waitingSessions: ledger.sources.get('sessions')?.available ? waiting.length : null,
      priority: gateway ? 'gateway' : faults.length ? 'failed run' : waiting.length ? 'decision' : null,
    },
    first,
  }
}

// Prefer an explicit job binding over a shared feed. Never infer the job
// from room names, a URL parameter or a private name in a chat message.
export function attentionRoom(rooms, event) {
  if (!event) return
  const keys = [
    ...event.keys.filter(k => k.startsWith('job:')),
    'gateway', 'faults', 'decisions', 'planner', 'sessions',
    ...event.keys.filter(k => k.startsWith('agent:')),
    'receipts',
  ]
  for (const key of keys) {
    if (!event.keys.includes(key)) continue
    const match = rooms.find(r => !r.hidden && r.sources.includes(key))
    if (match) return match
  }
}
