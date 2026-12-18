// One interval, two private readings. No CLI, browser storage or background loop.
import { get } from 'node:http'
import { setTimeout as sleep } from 'node:timers/promises'
import { verifyTarget } from '../hq/instance.mjs'
import { options } from './hq-check.mjs'
import { compareReadings } from '../hq/atelier/compare.js'

function settings(args) {
  const { origin, port } = options([])
  const seconds = args.length ? Number(args[1]) : 20
  if (process.env.npm_config_demo || process.env.npm_config_rescue || process.env.npm_config_seconds ||
      (process.env.npm_config_port && Number(process.env.npm_config_port) !== port) ||
      (args.length && (args.length !== 2 || args[0] !== '--seconds' || !/^[1-9]\d?$/.test(args[1]) || seconds > 60)))
    throw Error()
  return { origin, seconds }
}

// Fixed loopback origin; no redirects, proxy agent, retries or unbounded bodies.
function read(url, limit) {
  return new Promise((resolve, reject) => {
    get(url, { agent: false, signal: AbortSignal.timeout(4000) }, async res => {
      try {
        if (res.statusCode !== 200) throw Error()
        const chunks = []
        for await (const chunk of res) {
          limit -= chunk.length
          if (limit < 0) throw Error()
          chunks.push(chunk)
        }
        resolve(Buffer.concat(chunks).toString())
      } catch (error) {
        res.destroy()
        reject(error)
      }
    }).on('error', reject)
  })
}

async function observe(origin) {
  const html = await read(origin + '/atelier', 256 * 1024)
  if (!html.includes('id="panorama"') || /\bdata-(demo|rescue)\b/i.test(html)) throw Error()
  const state = JSON.parse(await read(origin + '/state', 8 * 1024 * 1024))
  if (!state || !Array.isArray(state.jobs) || !Array.isArray(state.runs)) throw Error()
  verifyTarget(state)
  return { state, at: Date.now() }
}

async function main() {
  let config
  try {
    config = settings(process.argv.slice(2))
    const { origin, seconds } = config
    const first = await observe(origin)
    await sleep(seconds * 1000)
    const result = compareReadings(first, await observe(origin))
    const url = origin + '/atelier'
    console.log(JSON.stringify({
      mode: 'private', ...result, building: url + '#shift',
      ...(result.current.priority ? { review: url + '#attention' } : {}),
    }))
    if (!result.changes) process.exitCode = 2
  } catch {
    console.error(config
      ? 'No verified comparison. Check private HQ and PORT with npm run --silent brief.'
      : 'Private HQ only. Use the same PORT and npm run --silent watch [-- --seconds 1..60].')
    process.exitCode = 1
  }
}

await main()
