// Private, one reading at a time. Never forward a source label, key or server object.
import { collect, handover } from '../atelier/events.js'
import { matches } from '../atelier/connect.js'
import { recent as finishes } from '../atelier/shift.js'

const ids = [
  'engineering', 'agents', 'mailroom', 'library', 'scheduler', 'home', 'servers', 'gateway',
  'research', 'comms', 'studio', 'satellite', 'weather', 'infrastructure', 'power', 'storage', 'maintenance',
]
const topics = ['engineering', 'library', 'home', 'research', 'studio', 'weather']
const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')
const integer = (n, max) => Number.isSafeInteger(n) && n >= 0 && n <= max
const current = (at, now, ttl) => Number.isSafeInteger(at) && at > 0 && at <= now + 5000 && now - at < ttl
const flagged = value => value !== undefined && value !== false
const room = (mode, state, task, note, when = 'Now', active = 0) => ({ state, task, note, when, mode, active })
const missing = task => room('stale', 'Unknown', task, 'No current reading is available.', '—')

function ago(at, now) {
  const minutes = Math.floor((now - at) / 60000)
  if (minutes < 1) return 'Just now'
  return minutes < 60 ? minutes + 'm ago' : Math.floor(minutes / 60) + 'h ago'
}

// This is a category hint, not a saved connection. Never match on run names,
// session text, or a second schedule with the same display name.
function topic(name) {
  const hints = matches(name)
  return hints.length === 1 && topics.includes(hints[0]) ? hints[0] : 'scheduler'
}

function sessions(a, now) {
  if (!current(a?.time, now, 25000) || flagged(a.stale) || flagged(a.partial) || flagged(a.incomplete) ||
      !Array.isArray(a.staff) ||
      ![a.sessions, a.helpers, a.queued].every(n => integer(n, 100)) ||
      a.sessions + a.helpers + a.queued > 100 || a.staff.length !== a.sessions + a.helpers) return null
  const seen = new Set(), staff = []
  for (const p of a.staff) {
    if (typeof p?.id !== 'string' || !p.id.trim() || seen.has(p.id) ||
        typeof p.helper !== 'boolean' || typeof p.waiting !== 'boolean') return null
    seen.add(p.id)
    staff.push({ id: p.id, waiting: p.waiting })
  }
  if (a.staff.filter(p => p.helper).length !== a.helpers) return null
  return { time: a.time, staff, sessions: a.sessions, helpers: a.helpers, queued: a.queued }
}

function receipt(status) {
  if (status === 'delivered') return 'Delivery reported'
  if (status === 'not-delivered') return 'Not delivered'
  if (status === 'not-requested') return 'No delivery requested'
  return 'Delivery unknown'
}

function deliveryMode(status) {
  return status === 'delivered' || status === 'not-delivered' ? status : 'idle'
}

function result(r) {
  return r.result === 'error' ? 'Run failed' : r.result === 'skipped' ? 'Run skipped' : 'Run completed'
}

function instruments(rooms, s, now) {
  const ram = s.host?.ram
  if (integer(ram, 100))
    rooms.servers = room('idle', ram + '% RAM', 'Server memory', 'This is the share of memory in use.')
  const h = s.signals?.hardware
  if (!h || !current(s.signals.hardwareAt, now, 60000)) return
  if (integer(h.disk, 100))
    rooms.storage = room('idle', h.disk + '% used', 'Disk space', 'This measures the server’s main disk.')
  if (integer(h.watts, 1000000))
    rooms.power = room('idle', h.watts + ' W', 'Power sensor', 'This is a single power reading.')
}

export function privateView(snapshot) {
  const s = snapshot ?? {}
  const now = Date.now()
  const rooms = Object.fromEntries(ids.map(id => [id, missing('Waiting for data')]))
  const validResponse = !flagged(s.stale) && (s.serverTime === undefined || current(s.serverTime, now, 75000))
  const online = validResponse && !flagged(s.offline) && current(s.time, now, 75000)
  const activity = online ? sessions(s.activity, now) : null
  // Project before calling the shared ledger: external feeds and arbitrary
  // metadata must not participate in the town's fixed set of sources.
  const jobs = Array.isArray(s.jobs) && s.jobs.length <= 4096 ? s.jobs.map(j => ({
    id: j?.id, active: online && integer(j?.active, s.time) ? j.active : undefined,
  })) : null
  const runs = Array.isArray(s.runs) && s.runs.length <= 100 ? s.runs.map(r => ({
    id: typeof r?.id === 'string' ? r.id : undefined, job: r?.job,
    end: online && integer(r?.end, s.time) ? r.end : undefined,
    result: r?.result, delivery: r?.delivery,
    agent: typeof r?.agent === 'string' ? r.agent : undefined,
  })) : null
  const data = {
    time: s.time, ok: s.ok, offline: !online || typeof s.ok !== 'boolean',
    gatewayDownAt: validResponse && current(s.gatewayDownAt, now, 75000) ? s.gatewayDownAt : undefined,
    jobs, runs, activity, jobsPartial: flagged(s.jobsPartial) || flagged(s.partial),
    runsPartial: flagged(s.runsPartial) || flagged(s.incomplete),
  }
  const ledger = collect(data, now)
  const { first, summary: report } = handover(ledger)
  const fresh = report.fresh
  const history = fresh ? finishes(data, now) : null
  const partial = !fresh || !activity || ledger.uncertain || !history || history.partial
  let alert = null, summary = 'No fresh reading'
  const recent = []

  if (report.priority === 'gateway') {
    alert = { id: 'gateway', label: 'Check gateway' }
    rooms.gateway = room('error', 'Check', 'Gateway check failed', 'Check the gateway before retrying work.', ago(first.at, now))
    recent.push({ id: 'gateway', task: rooms.gateway.task, when: rooms.gateway.when })
  } else if (fresh) {
    rooms.gateway = room('idle', 'Online', 'Gateway responding', 'The latest gateway check passed.')
  }

  if (activity) {
    const { sessions, helpers, queued } = activity
    const active = sessions + helpers, waiting = report.waitingSessions
    summary = [sessions && count(sessions, 'chat'), helpers && count(helpers, 'helper')].filter(Boolean).join(' · ')
      || (queued ? queued + ' queued' : 'No active chats')
    const task = waiting ? waiting + ' awaiting permission' : summary
    rooms.agents = room(active ? 'running' : 'idle', waiting ? 'Needs you' : active ? 'Active' : 'Idle',
      task, waiting ? 'Review the permission request in OpenClaw.' : 'This counts active chats and helpers.', 'Now', active)
    rooms.satellite = room(sessions ? 'running' : 'idle', count(sessions, 'chat'), 'Active chats',
      'Helpers and queued work are counted separately.', 'Now', sessions)
    rooms.infrastructure = room('idle', queued + ' queued', 'Work queue', 'Queued work has not started yet.')
    if (active || queued) recent.push({ id: 'agents', task, when: 'Now' })
    if (report.priority === 'decision') alert = { id: 'agents', label: 'Review permission' }
  }

  if (fresh) {
    instruments(rooms, s, now)
    const byJob = new Map(s.jobs.map(j => [j.id, topic(j.name)]))
    const linked = new Set(byJob.values())
    const rows = history?.rows.slice().reverse().filter(r => now - r.end < 86400000) ?? []
    const category = e => byJob.get(e.keys.find(k => k.startsWith('job:'))?.slice(4)) || 'scheduler'
    const running = ledger.events.filter(e => e.state === 'running' && e.keys.includes('planner'))
    const faults = ledger.events.filter(e => e.keys.includes('faults'))
    const limited = ledger.uncertain || !history || history.partial
    // A full page can omit older finishes. Keep explicit, undisputed observations
    // while preserving the partial flag. Never infer quiet or fill in gaps.
    const fullPage = runs?.length === 100 && !ledger.uncertain && history?.rows.length === 100
    const totals = (ledger.jobsPartial ? 'At least ' : '') + count(jobs.length, 'schedule')
    if (!activity) summary = 'Chat activity unknown'
    if (activity && !activity.staff.length && !activity.queued && running.length) summary = running.length + ' running'
    rooms.scheduler = room(running.length ? 'running' : 'idle', running.length ? running.length + ' running' : 'Schedules',
      totals, limited ? 'Only part of the schedule history is known.' : 'These are the schedules listed by OpenClaw.',
      'Now', running.length)
    if (running.length) recent.push({ id: category(running[0]), task: 'Scheduled work running', when: 'Now' })

    if (faults.length) {
      rooms.maintenance = room('error', 'Check', (limited ? 'At least ' : '') + count(faults.length, 'failed schedule'),
        'The latest recorded run failed within the last day.', ago(faults[0].at, now))
      if (report.priority === 'failed run') {
        const id = category(first)
        alert = { id: id === 'scheduler' ? 'maintenance' : id, label: 'Review failure' }
      }
    } else if (!limited) {
      rooms.maintenance = room('idle', 'Quiet', 'No current failures seen', 'This covers the latest recorded run per schedule in the last day.')
    }

    for (const id of topics) {
      const active = running.filter(e => category(e) === id).length
      const failure = faults.find(e => category(e) === id)
      if (failure) {
        rooms[id] = room('error', 'Check', 'Scheduled run failed', receipt(failure.delivery) + '. Check this run in OpenClaw.',
          ago(failure.at, now), active)
      } else if (active) {
        rooms[id] = room('running', 'Working', count(active, 'schedule') + ' running', 'Grouped by schedule type.', 'Now', active)
      } else if ((!limited || fullPage) && linked.has(id)) {
        const group = rows.filter(r => byJob.get(r.job) === id)
        const last = group[0]
        if (last?.result === 'ok' && group.every(r => r.end !== last.end || r.delivery === last.delivery)) {
          rooms[id] = room(deliveryMode(last.delivery), 'Completed', 'Scheduled run completed',
            receipt(last.delivery) + (fullPage ? '. Latest visible run. History is limited to 100 runs.' :
              '. Grouped by schedule type.'), ago(last.end, now))
        } else if (!limited) {
          rooms[id] = room('idle', 'Idle', 'No schedule running', 'The listed schedules in this group are quiet.')
        }
      } else if (!ledger.jobsPartial && !linked.has(id)) {
        rooms[id] = room('idle', 'Unlinked', 'No matching schedule', 'No schedule could be grouped here.')
      }
    }

    for (const r of rows) {
      if (recent.length >= 6) break
      recent.push({ id: byJob.get(r.job) || 'scheduler', task: result(r) + ' · ' + receipt(r.delivery), when: ago(r.end, now) })
    }
    const sent = rows.filter(r => r.delivery === 'delivered').length
    if (sent || !limited)
      rooms.comms = room(sent ? 'delivered' : 'idle', (limited ? 'At least ' : '') + sent + ' reported', 'Delivery reports',
        'These are recorded deliveries in the last day, not read receipts.', 'Last 24h')
    const last = rows[0]
    if ((!limited || fullPage) && last && rows.every(r => r.end !== last.end || r.delivery === last.delivery)) {
      const missed = last.delivery === 'not-delivered'
      rooms.mailroom = room(deliveryMode(last.delivery), receipt(last.delivery),
        fullPage ? 'Latest visible delivery' : 'Latest delivery status',
        (fullPage ? 'Only the latest 100 runs are available. ' : '') +
          (missed ? 'OpenClaw reported a missed delivery. Check the destination in Recent runs.' :
            'Delivery is separate from the run result and does not confirm reading.'), ago(last.end, now))
      if (missed && !alert) alert = { id: 'mailroom', label: 'Missed delivery' }
    } else if (!limited && !last) {
      rooms.mailroom = room('idle', 'Quiet', 'No recent receipt', 'No finishes were recorded in the last day.')
    }
  }

  const focus = alert?.id ?? recent[0]?.id ?? (fresh ? 'agents' : 'gateway')
  return { fresh, partial, focus, alert, summary, rooms, recent }
}
