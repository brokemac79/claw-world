import { collect, handover } from './events.js'

const stamp = n => Number.isSafeInteger(n) && n > 0

// Use the receipt time of each reading, not the end of the watch, to judge
// freshness. serverTime advances on every HTTP request, even for cached data.
function reading({ state, at }) {
  const valid = stamp(at) && stamp(state?.time) && typeof state.ok === 'boolean' &&
    Array.isArray(state.runs) && (state.offline === undefined || state.offline === false)
  const ledger = collect({ ...state, time: valid ? state.time : undefined }, at)
  const latest = new Map()
  for (const event of ledger.events) {
    if (!event.confirmed) continue
    const key = event.keys.find(k => k.startsWith('job:'))
    if (key) latest.set(key, event)
  }
  const { summary } = handover(ledger)
  const staff = ledger.staff
  const identified = summary.waitingSessions != null && stamp(state.activity.time) &&
    staff.every(p => typeof p.waiting === 'boolean') && new Set(staff.map(p => p.id)).size === staff.length
  const waiting = identified ? new Set(staff.filter(p => p.waiting).map(p => p.id)) : null
  return { state, at, ledger, latest, summary, waiting }
}

// No disappearing failure or reused run ID can prove recovery. Require the
// original failure in both windows and one distinct, unambiguous new finish.
function uniqueRun(rows, key, event) {
  const matches = rows.filter(r => 'run:' + r.id === event.id ||
    ('job:' + r.job === key && r.end === event.at))
  return matches.length === 1 ? matches[0] : null
}

function retainedFailure(first, b, key, old) {
  const retained = uniqueRun(b.state.runs, key, old)
  return first && retained &&
    first.id === retained.id && first.job === retained.job && first.end === retained.end &&
    first.agent === retained.agent && first.delivery === retained.delivery && retained.result === 'error'
}

function recovery(a, b, key, old, next) {
  if (old.conflict || next.conflict || next.state !== 'completed') return false
  return retainedFailure(uniqueRun(a.state.runs, key, old), b, key, old) &&
    uniqueRun(b.state.runs, key, next)
}

// A browser can follow one schedule even if a newer, unrelated alert takes
// priority. Keep a minimal in-memory anchor, never the owner snapshot or name.
export function followFailure(first, event) {
  const key = event?.keys.find(k => k.startsWith('job:'))
  if (!key || !event.keys.includes('faults')) return null
  const a = reading(first), old = a.latest.get(key)
  if (!a.summary.fresh || a.summary.partial || !old?.current || old.conflict || old.id !== event.id ||
      old.at !== event.at || old.at > first.state.time || !old.keys.includes('faults')) return null
  const row = uniqueRun(first.state.runs, key, old)
  if (!row) return null
  const { id, job, agent, end, delivery } = row
  return follow({ id, job, agent, end, delivery }, key, first.state.time,
    new Set(first.state.runs.map(r => 'run:' + r.id)))
}

function follow(anchor, key, since, known) {
  const old = { id: 'run:' + anchor.id, at: anchor.end }
  const unknown = { status: 'unknown' }
  return second => {
    const b = reading(second), next = b.latest.get(key)
    if (!b.summary.fresh || b.summary.partial || !next?.current || next.conflict || b.state.time < since ||
        !retainedFailure(anchor, b, key, old)) return unknown
    if (next.id === old.id) return { status: 'waiting' }
    if (known.has(next.id) || next.at <= since || next.at > b.state.time ||
        !uniqueRun(b.state.runs, key, next)) return unknown
    return {
      status: next.state === 'completed' ? 'passed' : 'failed',
      at: next.at,
      delivery: ['delivered', 'not-delivered', 'not-requested'].includes(next.delivery)
        ? next.delivery : 'unknown',
    }
  }
}

function changes(a, b) {
  const counts = { newFailures: 0, continuingFailures: 0, recovered: 0, unresolved: 0 }
  const keys = new Set([...a.ledger.jobs, ...b.ledger.jobs].map(j => 'job:' + j.id))
  const known = new Set(a.state.runs.map(r => 'run:' + r.id))
  for (const key of keys) {
    const before = a.ledger.sources.get(key), after = b.ledger.sources.get(key)
    if (!before || !after || before.uncertain || after.uncertain) {
      counts.unresolved++
      continue
    }
    const old = a.latest.get(key), next = b.latest.get(key)
    const was = old?.keys.includes('faults'), failed = next?.keys.includes('faults')
    if (!was && !failed) continue
    if (was && failed && old.id === next.id && old.at === next.at) {
      counts.continuingFailures++
      continue
    }
    // A newly visible row could be backfill, not work since the first sample.
    if (!next?.current || known.has(next.id) || next.at <= a.state.time ||
        next.at > b.state.time || (old && next.at <= old.at)) {
      counts.unresolved++
    } else if (failed) {
      if (was) counts.continuingFailures++
      else counts.newFailures++
    } else if (recovery(a, b, key, old, next)) {
      counts.recovered++
      const delivery = counts.delivery ??= { delivered: 0, notDelivered: 0, notRequested: 0, unknown: 0 }
      if (next.delivery === 'delivered') delivery.delivered++
      else if (next.delivery === 'not-delivered') delivery.notDelivered++
      else if (next.delivery === 'not-requested') delivery.notRequested++
      else delivery.unknown++
    } else counts.unresolved++
  }
  return counts
}

// Inputs: two { state, at } observations from the same private HQ. Returns
// counts and fixed vocabulary only. Session and schedule clocks are independent.
export function compareReadings(first, second) {
  const a = reading(first), b = reading(second)
  const ordered = stamp(a.at) && stamp(b.at) && b.at > a.at
  const newWaiting = ordered && a.waiting && b.waiting && b.state.activity.time > a.state.activity.time
    ? [...b.waiting].filter(id => !a.waiting.has(id)).length : null
  const result = { current: b.summary, changes: null, newWaiting }
  if (!a.summary.fresh || !b.summary.fresh) return { comparison: 'unavailable', ...result }
  if (!ordered || b.state.time <= a.state.time) return { comparison: 'not advanced', ...result }
  // Missing jobs may appear in neither list. Even zero unresolved keys
  // would not prove that nothing changed. Keep the current alerts above.
  if (a.summary.partial || b.summary.partial) return { comparison: 'partial', ...result }
  result.changes = changes(a, b)
  return { comparison: result.changes.unresolved || newWaiting == null ? 'partial' : 'compared', ...result }
}
