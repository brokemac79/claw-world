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
