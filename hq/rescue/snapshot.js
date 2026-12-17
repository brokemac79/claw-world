import { sample, demoBindings } from '../atelier/sample.js'
import { training } from '../atelier/shift.js'
import { collect, handover } from '../atelier/events.js'

export const job = 'sample' + demoBindings.engineering

// Same fixed clock and immutable archive as Night Shift. Later checks are a
// separate morning shift; never rewrite the original or float it with wall time.
export function snapshot(report, project) {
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
    (closed && pending) ||
    (closed ? !/^[a-f0-9]{64}$/.test(receiptSHA256) : receiptSHA256 !== null)
  )
    throw Error('Unverified rehearsal')
  const { at, runs } = training()
  const state = sample(at)
  state.jobs = state.jobs.map(({ id, name, agent }) => ({ id, name, agent }))
  state.runs = runs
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
