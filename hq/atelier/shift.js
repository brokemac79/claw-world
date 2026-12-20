import { night } from '../loft/metrics.js'
export { training } from './sample.js'

export function shift(h, utc = false) {
  if (!h || !Array.isArray(h.runs) || !Number.isFinite(h.at)) throw Error('No history')
  const [from, to] = utc ? [Date.UTC(2026, 11, 12, 22), Date.UTC(2026, 11, 13, 8)] : night(h.at)
  const rows = [
    ...new Map(
      h.runs
        .filter((r) => r.id && Number.isFinite(r.end) && r.end >= from && r.end <= to)
        .map((r) => [r.id, r]),
    ).values(),
  ].sort((a, b) => a.end - b.end)
  const failed = rows.filter((r) => r.result === 'error')
  return {
    from,
    to,
    rows,
    partial: h.complete !== true,
    failed,
    delivered: rows.filter((r) => r.delivery === 'delivered').length,
  }
}
export function destinations(run, rooms, start = false) {
  const keys = ['job:' + run.job, ...(run.agent ? ['agent:' + run.agent] : []), 'planner']
  if (!start && run.result === 'error') keys.push('faults')
  if (!start && ['delivered', 'not-delivered'].includes(run.delivery)) keys.push('receipts')
  return [...new Set(keys.flatMap((k) => rooms.filter((r) => !r.hidden && r.sources.includes(k))))]
}
export function highlights(rows) {
  if (rows.length <= 9) return rows
  const failed = rows.filter((r) => r.result === 'error').slice(-8)
  return [...new Set([...failed, ...rows.slice().reverse()])].slice(0, 9).sort((a, b) => a.end - b.end)
}
export function outcome(r) {
  return {
    result: { ok: 'Completed', error: 'Failed', skipped: 'Skipped' }[r.result] || 'Unknown result',
    receipt:
      { 'not-requested': 'Not requested', 'not-delivered': 'Not delivered', delivered: 'Delivered' }[
        r.delivery
      ] || 'No receipt recorded',
  }
}
export function hasStart(r) {
  return Number.isFinite(r.at) && r.at > 0 && r.at < r.end
}
export function frames(rows) {
  // At a handoff, close the previous run before opening the next one.
  // Stable sort keeps ledger order for simultaneous events of the same kind.
  return rows
    .flatMap((r) => [
      ...(hasStart(r) ? [{ r, start: true, time: r.at }] : []),
      { r, start: false, time: r.end },
    ])
    .sort((a, b) => a.time - b.time || Number(a.start) - Number(b.start))
}

// Time until the final recorded cue appears. That frame stays up until dismissed.
export function dwell(cue) {
  return cue.start ? 1800 : 3200
}
export function playbackMs(rows) {
  return frames(rows)
    .slice(0, -1)
    .reduce((sum, cue) => sum + dwell(cue), 0)
}

// A replay of available finishes, not a claim of continuous 24-hour coverage.
// As in collect(), gateway health is separate from the freshness of the reading.
export function recent(state, now) {
  return finishesIn(state, now, Number.isSafeInteger(state?.time) ? state.time - 86400000 : 0, state?.time)
}

// Use two local midnights, not a 24-hour subtraction. The source timestamp
// still bounds every accepted record, including today's conflict evidence.
export function yesterday(state, now) {
  if (!Number.isSafeInteger(now)) return null
  const date = new Date(now)
  const until = date.setHours(0, 0, 0, 0)
  const from = date.setDate(date.getDate() - 1)
  if (!Number.isFinite(from) || !Number.isSafeInteger(state?.time) || state.time < until) return null
  return finishesIn(state, now, from, until - 1)
}

// A later finish can explain yesterday even on a 25-hour local day.
// Reuse the same identity checks across the entire reading before slicing.
export function sinceMidnight(state, now) {
  if (!Number.isSafeInteger(now)) return null
  const from = new Date(now).setHours(0, 0, 0, 0)
  if (!Number.isFinite(from) || !(state?.time >= from)) return null
  return finishesIn(state, now, from, state.time)
}

function finishesIn(state, now, from, through) {
  const stamp = n => Number.isSafeInteger(n) && n > 0 && n <= 8640000000000000
  const to = state?.time
  if (!stamp(now) || !stamp(to) || now - to >= 75000 || to > now + 5000 ||
      (state.offline !== undefined && state.offline !== false) || typeof state.ok !== 'boolean' ||
      !Array.isArray(state.jobs) || !Array.isArray(state.runs)) return null

  const key = s => typeof s === 'string' && /^[\w.-]{1,96}$/.test(s)
  const byId = new Map(), byFinish = new Map()
  // A full /state page may already have dropped older finishes.
  let partial = state.runs.length >= 100 || state.jobsPartial === true || state.runsPartial === true

  // An archived schedule need not still be listed, but two matches are ambiguous.
  const listed = new Set(), ambiguous = new Set()
  for (const job of state.jobs) {
    if (!key(job?.id)) return null
    if (listed.has(job.id)) ambiguous.add(job.id)
    listed.add(job.id)
  }
  if (ambiguous.size) partial = true

  for (const r of state.runs) {
    const { id, job, end, result } = r ?? {}
    const identified = typeof id === 'string' && /^[\w.:-]{1,128}$/.test(id)
    const slot = key(job) && stamp(end) ? job + ':' + end : null
    if (!identified || !slot || ambiguous.has(job) || end > to || !['ok', 'error', 'skipped'].includes(result)) {
      partial = true
      if (identified) byId.set(id, null)
      if (slot) byFinish.set(slot, null)
      continue
    }

    // Copy primitives only. Never shorten an identifier into a different binding.
    const named = typeof r.name === 'string' && r.name.length <= 160 && r.name.trim() &&
      !/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/.test(r.name)
    const delivery = ['delivered', 'not-delivered', 'not-requested', 'unknown'].includes(r.delivery)
      ? r.delivery : 'unknown'
    const row = { id, job, name: named ? r.name : 'Schedule', end, result, delivery }
    if ((!named && r.name != null) || (r.delivery != null && delivery !== r.delivery)) partial = true
    if (key(r.agent)) row.agent = r.agent
    else if (r.agent != null) partial = true
    if (stamp(r.at) && hasStart(r)) row.at = r.at
    else if (r.at != null && r.at !== end) partial = true

    // Null is a permanent veto: a third copy cannot resurrect a disputed ID.
    const prior = byId.get(id)
    if (prior === undefined) byId.set(id, row)
    else if (prior && ['job', 'agent', 'name', 'at', 'end', 'result', 'delivery'].some(k => prior[k] !== row[k])) {
      byId.set(id, null)
      partial = true
    }
    // Match the ledger's result/receipt conflict rule, not just the run ID.
    const peer = byFinish.get(slot)
    if (peer === undefined) byFinish.set(slot, row)
    else if (peer && (peer.result !== result || peer.delivery !== delivery)) {
      byFinish.set(slot, null)
      partial = true
    }
  }

  const rows = [...byId.values()]
    .filter(r => r && r.end >= from && r.end <= through && byFinish.get(r.job + ':' + r.end))
    .sort((a, b) => a.end - b.end)
    .slice(-100)
  const failed = rows.filter(r => r.result === 'error')
  const delivered = rows.filter(r => r.delivery === 'delivered').length
  return { from, to: through, rows, failed, delivered, partial }
}
