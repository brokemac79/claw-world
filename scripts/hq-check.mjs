import { setTimeout as sleep } from 'node:timers/promises'
import { collect, handover } from '../hq/atelier/events.js'
import { blueprint, designCounts } from '../hq/atelier/blueprint.js'
import { sample } from '../hq/atelier/sample.js'

export function options(args = process.argv.slice(2), port = process.env.PORT) {
  if (args.length > 1 || (args.length && args[0] !== '--demo'))
    throw Error('Use no arguments for private HQ or --demo for the fictional showroom.')
  const demo = args.includes('--demo')
  const number = Number(port || (demo ? 18818 : 18774))
  if (!Number.isInteger(number) || number < 1024 || number > 65535)
    throw Error('PORT must be a local port from 1024 to 65535.')
  return { demo, port: number, origin: 'http://127.0.0.1:' + number }
}

export async function check({ demo, origin }, wait = 0) {
  const read = async path => {
    const res = await fetch(origin + path, { redirect: 'error', signal: AbortSignal.timeout(4000) })
    if (!res.ok) throw Error('Unavailable')
    return res
  }
  const html = await (await read('/atelier')).text()
  if (!html.includes('id="panorama"') || html.includes('<html data-demo') !== demo)
    throw Error('Unexpected server')
  for (const asset of ['/atelier/app.js', '/three.module.min.js', '/space.woff2']) {
    const res = await read(asset)
    await res.body.cancel()
  }
  const end = Date.now() + wait
  for (;;) {
    const state = demo ? sample() : await (await read('/state')).json()
    if (!Array.isArray(state.jobs) || !Array.isArray(state.runs)) throw Error('Invalid snapshot')
    if (typeof state.ok !== 'boolean') state.time = undefined
    const ledger = collect(state)
    const { summary } = handover(ledger)
    if (summary.fresh || state.offline || Date.now() >= end) {
      const url = origin + '/atelier'
      return {
        mode: demo ? 'simulated' : 'private',
        building: url + '#shift',
        ...summary,
        design: url + '#design',
        designEstimate: designCounts(blueprint(ledger, [], demo)),
        ...(summary.priority ? { review: url + '#attention' } : {}),
      }
    }
    await sleep(750)
  }
}
