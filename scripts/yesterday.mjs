import { get, globalAgent } from 'node:http'
import { instance, verifyTarget } from '../hq/instance.mjs'
import { dayBook, dayHandover } from '../hq/atelier/yesterday.js'
import { options } from './hq-check.mjs'

function settings(args) {
  const target = instance()
  const { port, origin } = options([])
  const env = process.env
  if (globalAgent.options.proxyEnv ||
      [env.PORT, env.npm_config_port].some(value => value !== undefined && value !== String(port)) ||
      ['demo', 'rescue', 'profiles', 'profile', 'instance', 'zone'].some(k => env['npm_config_' + k]))
    throw Error()

  // The UI uses local Date midnights. Change only this one-shot Node process.
  if (args.length) {
    const [flag, zone] = args
    if (args.length !== 2 || flag !== '--zone' || zone.length > 100 ||
        !/^(?:UTC|[A-Za-z]+(?:\/[A-Za-z0-9_+-]+)+)$/.test(zone)) throw Error()
    const name = new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone
    process.env.TZ = name
    if (Intl.DateTimeFormat().resolvedOptions().timeZone !== name) throw Error()
  }
  return { target, origin }
}

// No proxy, redirects, asset fetches or archive. Both requests use one fixed origin.
function read(url, type, limit) {
  return new Promise((resolve, reject) => {
    get(url, { agent: false, signal: AbortSignal.timeout(4000) }, async res => {
      try {
        if (res.statusCode !== 200 || res.headers['content-type']?.split(';')[0].trim().toLowerCase() !== type)
          throw Error()
        const chunks = []
        for await (const chunk of res) {
          limit -= chunk.length
          if (limit < 0) throw Error()
          chunks.push(chunk)
        }
        resolve(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
      } catch {
        res.destroy()
        reject()
      }
    }).on('error', reject)
  })
}

async function yesterday() {
  const { target, origin } = settings(process.argv.slice(2))
  const html = await read(origin + '/atelier', 'text/html', 256 * 1024)
  const root = html.match(/<html\b[^>]*>/i)?.[0]
  if (!root || !html.includes('id="panorama"') || /\bdata-(demo|rescue)\b/i.test(html) ||
      (root.match(/\sdata-hq\b/gi)?.length ?? 0) !== Number(!!target.key) ||
      (target.key && !root.includes(' data-hq="' + target.key + '"'))) throw Error()

  const state = JSON.parse(await read(origin + '/state', 'application/json', 8 * 1024 * 1024))
  verifyTarget(state, target)
  if (state.demo || state.rescue || state.simulated || (state.mode !== undefined && state.mode !== 'private') ||
      !Array.isArray(state.jobs) || !Array.isArray(state.runs) ||
      [state.jobsPartial, state.runsPartial].some(v => v !== undefined && typeof v !== 'boolean')) throw Error()

  // Never let a replayed server clock make stale data current. In particular,
  // don't answer for a different calendar day on either side of midnight.
  const now = Date.now()
  const { serverTime } = state
  if (serverTime !== undefined && (!Number.isSafeInteger(serverTime) || serverTime > now + 5000 ||
      now - serverTime >= 75000 || serverTime - state.time >= 75000 || state.time > serverTime + 5000 ||
      new Date(serverTime).toDateString() !== new Date(now).toDateString())) return null
  return dayBook(state, now, [])
}

function report(book) {
  if (!book) return { status: 'unknown', counts: null, handover: dayHandover(null) }
  const { rows, failed, issues, unseen } = book
  const verdict = key => issues.filter(i => i.verdict === key).length
  const lines = [dayHandover(book)]
  if (unseen == null) lines.push('Schedule coverage unknown.')
  else if (unseen) lines.push(unseen + ' listed with no visible finish. They may not have been due.')
  if (!issues.length) lines.push('Reported delivery does not confirm receipt.')
  return {
    status: 'fresh', coverage: book.partial ? 'partial' : 'snapshot', limit: 100, capped: book.capped, unseen,
    counts: {
      finishes: rows.length, schedules: book.schedules, failed: failed.length,
      skipped: rows.filter(r => r.result === 'skipped').length,
      failedSchedules: issues.length, latestFailed: verdict('error'), recovered: verdict('ok'),
      unknown: verdict('unknown'), notDelivered: book.missing, deliveryUnknown: book.unknown,
    },
    handover: lines.join('\n'),
  }
}

try {
  const book = await yesterday()
  console.log(JSON.stringify(report(book)))
  if (!book) process.exitCode = 2
} catch {
  // Never return a URL, configuration value, exception or any part of a feed.
  console.log(JSON.stringify(report(null)))
  process.exitCode = 1
}
