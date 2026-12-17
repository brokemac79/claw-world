import { get, globalAgent } from 'node:http'
import { options } from './hq-check.mjs'
import { verified } from './brief.mjs'
import { shift, training } from '../hq/atelier/shift.js'

// One bounded read from the verified loopback origin. No redirect or proxy.
// HQ itself may update its optional daily archive on this GET.
function history(origin) {
  return new Promise((resolve, reject) => {
    get(origin + '/ledger/history', { agent: false, signal: AbortSignal.timeout(12000) }, async res => {
      try {
        if (res.statusCode !== 200 || !/^application\/json\b/i.test(res.headers['content-type'])) throw Error()
        const chunks = []
        let remaining = 8 * 1024 * 1024
        for await (const chunk of res) {
          remaining -= chunk.length
          if (remaining < 0) throw Error()
          chunks.push(chunk)
        }
        resolve(JSON.parse(Buffer.concat(chunks).toString()))
      } catch (error) {
        res.destroy()
        reject(error)
      }
    }).on('error', reject)
  })
}

const timestamp = n => Number.isSafeInteger(n) && n > 0
const key = s => typeof s === 'string' && s.trim().length > 0

// shift() deduplicates by run ID. Don't let contradictory copies pick a
// winner by input order, or silently discard malformed finishes as out of range.
function validate(h) {
  if (!timestamp(h?.at) || !Array.isArray(h.runs) || h.runs.length > 1600 ||
      (h.complete !== undefined && typeof h.complete !== 'boolean')) throw Error()
  const seen = new Map()
  for (const r of h.runs) {
    if (!key(r?.id) || !key(r.job) || !timestamp(r.end) || r.end > h.at ||
        (r.result != null && typeof r.result !== 'string') ||
        (r.delivery != null && typeof r.delivery !== 'string')) throw Error()
    const prior = seen.get(r.id)
    if (prior && ['job', 'agent', 'end', 'result', 'delivery'].some(k => prior[k] !== r[k])) throw Error()
    seen.set(r.id, r)
  }
}

function counts({ rows, failed, delivered }) {
  const succeeded = rows.filter(r => r.result === 'ok').length
  const skipped = rows.filter(r => r.result === 'skipped').length
  const notDelivered = rows.filter(r => r.delivery === 'not-delivered').length
  const notRequested = rows.filter(r => r.delivery === 'not-requested').length
  return {
    total: rows.length, succeeded, failed: failed.length, skipped,
    unknown: rows.length - succeeded - failed.length - skipped,
    delivery: {
      reported: delivered, notDelivered, notRequested,
      unknown: rows.length - delivered - notDelivered - notRequested,
    },
  }
}

// Local wall time to the minute, with each endpoint's own offset (including DST).
function stamp(ms, demo) {
  const offset = demo ? 0 : -new Date(ms).getTimezoneOffset()
  const local = new Date(ms + offset * 60000).toISOString().slice(0, 16)
  const pad = n => String(n).padStart(2, '0')
  return local + (offset < 0 ? '-' : '+') + pad(Math.floor(Math.abs(offset) / 60)) + ':' + pad(Math.abs(offset) % 60)
}

function underway(ms) {
  const hour = new Date(ms).getHours()
  return hour >= 22 || hour < 8
}

async function read(report) {
  const config = options()
  const { demo, origin, port } = config
  if (config.rescue || process.env.npm_config_rescue || (!demo && process.env.npm_config_demo) ||
      (process.env.npm_config_port && Number(process.env.npm_config_port) !== port) ||
      globalAgent.options.proxyEnv) throw Error()

  // Give an idle HQ a short chance to refresh its ordinary state.
  const check = await verified(config, 5000)
  report.mode = check.mode
  report.night = origin + '/atelier#night'
  if (!check.fresh) {
    report.coverage = 'stale'
    return
  }
  report.currentPriority = demo ? null : check.priority
  report.coverage = 'unavailable'
  const timeZone = demo ? 'UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone
  if (!timeZone) return
  const h = demo ? training() : await history(origin)
  validate(h)
  const now = Date.now()
  // The ledger caches for 120s after sampling. Allow 30s for collection,
  // but never describe the previous window or an unfinished night as closed.
  if (!demo && (h.at > now || now - h.at > 150000 || underway(h.at) !== underway(now))) {
    report.coverage = 'stale'
    return
  }
  const result = shift(h, demo)
  report.window = {
    timeZone, from: stamp(result.from, demo), to: stamp(result.to, demo),
    inProgress: !demo && underway(h.at),
  }
  report.counts = counts(result)
  if (result.rows.length) report.rewind = origin + '/atelier#rewind'
  report.coverage = result.partial ? 'partial' : 'ledger-reported-complete'
}

const report = {
  mode: null, night: null, rewind: null, currentPriority: null,
  coverage: 'unverified', window: null, counts: null,
}
try {
  await read(report)
} catch {
  // No server bodies, exception messages, paths or command arguments in the handover.
}
console.log(JSON.stringify(report))
process.exitCode = !report.mode ? 1 : report.counts ? 0 : 2
