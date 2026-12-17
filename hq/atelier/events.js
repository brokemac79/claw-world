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
const unique = (a) => [...new Map(a.map((e) => [e.id, e])).values()]
export function collect(s = {}, now = Date.now()) {
  const sources = new Map(),
    events = []
  function add(key, label, available = true, at = now, detail = '') {
    sources.set(key, { key, label, available, at, detail })
  }
  const fresh = (t) => Number.isFinite(t) && now - t < 75000 && t <= now + 5000
  const ok = !s.offline && fresh(s.time),
    active = fresh(s.activity?.time) && now - s.activity.time < 30000
  const jobs = s.jobs || [],
    runs = s.runs || [],
    staff = s.activity?.staff || []
  const agents = new Set(
    [...(s.agents || []), ...jobs.map((j) => j.agent), ...staff.map((p) => p.agent)].filter(Boolean),
  )
  for (const [k, v] of Object.entries(feeds)) {
    if (k === 'sessions' || k === 'decisions') add(k, v, active, s.activity?.time)
    else add(k, v, ok, s.time)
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
  for (const j of jobs) add('job:' + j.id, j.name, ok, s.time)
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
    const latest = new Set()
    for (const j of jobs) {
      const keys = ['planner', 'job:' + j.id]
      if (j.agent) keys.push('agent:' + j.agent)
      if (j.next > now)
        events.push({ id: 'next:' + j.id, keys, label: j.name, at: j.next, state: 'next' })
      if (j.active)
        events.push({ id: 'active:' + j.id, keys, label: j.name, at: j.active, state: 'running' })
    }
    for (const r of [...runs].sort((a, b) => b.end - a.end)) {
      if (!timestamp(r.end, now)) continue
      const job = jobs.find((j) => j.id === r.job),
        keys = ['planner']
      if (job) keys.push('job:' + r.job)
      if (r.agent) keys.push('agent:' + r.agent)
      if (job && !latest.has(r.job) && now - r.end < 86400000 && r.result === 'error')
        keys.push('faults')
      latest.add(r.job)
      if (['delivered', 'not-delivered'].includes(r.delivery)) keys.push('receipts')
      if (!['ok', 'error'].includes(r.result)) continue
      events.push({
        id: 'run:' + r.id,
        keys,
        label: r.name + ' · run' + (keys.includes('receipts') ? ' / ' + r.delivery : ''),
        at: r.end,
        state: r.result === 'ok' ? 'completed' : 'error',
        delivery: r.delivery,
      })
    }
  }
  for (const f of s.feeds || []) {
    const k = 'feed:' + f.source
    add(k, f.name, fresh(f.observed), f.observed)
    if (fresh(f.observed)) for (const e of f.events) events.push({ ...e, id: k + ':' + e.id, keys: [k] })
  }
  return { sources, events: unique(events).sort((a, b) => b.at - a.at), jobs: ok ? jobs : [], ok }
}
export function view(sources, ledger) {
  const selected = sources.map((k) => ledger.sources.get(k))
  const events = ledger.events.filter((e) => e.keys.some((k) => sources.includes(k)))
  const now = events.filter((e) => e.state !== 'next'),
    next = events.filter((e) => e.state === 'next').at(-1)
  const missing = selected.some((s) => !s?.available)
  // A broad room may have dozens of jobs. Mirror the agent's handover priority.
  // Only the latest failed result per schedule carries the faults key. Historical
  // errors stay in chronological order and cannot mask a recovery.
  const top =
    now.find((e) => e.id === 'health') ||
    now.find((e) => e.keys.includes('faults')) ||
    now.find((e) => e.state === 'pending') ||
    now.find((e) => e.state === 'running') ||
    now[0]
  const state = top?.state || (!sources.length ? 'disconnected' : missing ? 'unavailable' : 'idle')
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
      schedules: ledger.ok ? ledger.jobs.length : null,
      failedLastRuns24h: ledger.ok ? faults.length : null,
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
