import { showroomSnapshot, demoBindings, releaseAt } from '../atelier/sample.js'
import { collect, handover } from '../atelier/events.js'

export const job = 'sample' + demoBindings.engineering

// Same fixed clock and immutable archive as Night Shift. Later checks are a
// separate morning shift; never rewrite the original or float it with wall time.
export function snapshot(report, project, previous) {
  const { results, revision, pending, closed, receiptSHA256 } = report
  const last = results?.at(-1)
  if (
    !project ||
    report.project !== project ||
    !Array.isArray(results) ||
    !results.length ||
    results.length > 15 ||
    results[0].build !== 'failed' ||
    typeof pending !== 'boolean' ||
    revision !== 2 * (results.length - 1) + Number(pending) ||
    closed !== (last.tokyo === 'received') ||
    (pending && (closed || results.length === 15)) ||
    (closed ? typeof receiptSHA256 !== 'string' || !/^[a-f0-9]{64}$/.test(receiptSHA256) : receiptSHA256 !== null)
  )
    throw Error('Unverified rehearsal')
  // Checks are append-only. A missed poll can skip revisions, but a lost
  // read cannot authorise a rewrite or replace a closed receipt.
  if (previous && (
    revision < previous.revision ||
    (previous.closed && receiptSHA256 !== previous.receiptSHA256) ||
    previous.results.some((r, i) => r.build !== results[i]?.build || r.tokyo !== results[i]?.tokyo)
  )) throw Error('Inconsistent rehearsal')
  const state = showroomSnapshot()
  const at = state.time
  state.jobs = state.jobs.map(({ id, name, agent }) => ({ id, name, agent }))
  // Begin with the original night through the failed release, without
  // the seven unrelated finishes added to the morning showroom.
  state.runs = state.runs.filter(r => r.end <= releaseAt)
  state.activity = null
  for (const [n, r] of results.entries()) {
    if (
      !['passed', 'failed'].includes(r.build) ||
      !['received', 'not-delivered'].includes(r.tokyo) ||
      (r.tokyo === 'received' && (r.build !== 'passed' || r !== last))
    )
      throw Error('Invalid check')
    if (!n) continue
    state.runs.push({
      id: 'retry-' + n,
      job,
      name: 'Release check ' + n,
      end: at + n * 60000,
      result: r.build === 'passed' ? 'ok' : 'error',
      delivery: r.tokyo === 'received' ? 'delivered' : 'not-delivered',
    })
  }
  const now = at + results.length * 60000
  const ledger = collect({ ...state, time: now }, now)
  const { summary } = handover(ledger)
  const priority = pending
    ? 'check pending'
    : closed
      ? null
      : last.build === 'passed'
        ? 'delivery missing'
        : 'failed run'
  return {
    ledger,
    receiptSHA256,
    summary: {
      ...summary,
      gateway: 'not checked',
      priority,
      rehearsal: {
        original: '07:49 UTC · failed / not delivered',
        revision,
        checks: results.length - 1,
        pending,
        closed,
        build: last.build,
        tokyo: last.tokyo,
        externalDelivery: false,
      },
    },
  }
}
