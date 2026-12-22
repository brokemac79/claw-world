import { setTimeout as sleep } from 'node:timers/promises'
import { instance, verifyTarget } from '../hq/instance.mjs'
import { personalPlan } from '../hq/personal.js'
import { recent } from '../hq/atelier/shift.js'
import { collect, handover } from '../hq/atelier/events.js'
import { blueprint, designCounts } from '../hq/atelier/blueprint.js'
import { showroomSnapshot, showroomAt } from '../hq/atelier/sample.js'

export function options(args = process.argv.slice(2), port = process.env.PORT) {
  const rescue = args.length === 3 && args[0] === '--demo' && args[1] === '--rescue' &&
    /^[a-f0-9]{32}$/.test(args[2]) ? args[2] : null
  if (!rescue && (args.length > 1 || (args.length && args[0] !== '--demo')))
    throw Error('Use no arguments for private HQ or --demo for the fictional showroom.')
  const demo = args.includes('--demo')
  const number = Number(port || (rescue ? 18819 : demo ? 18818 : instance().port))
  if (!Number.isInteger(number) || number < 1024 || number > 65535)
    throw Error('PORT must be a local port from 1024 to 65535.')
  return { demo, rescue, port: number, origin: 'http://127.0.0.1:' + number }
}

export async function check({ demo, origin, rescue, personal, startupMs = 0 }, wait = 0) {
  const read = async path => {
    const res = await fetch(origin + path, { redirect: 'error', signal: AbortSignal.timeout(4000) })
    if (!res.ok) throw Error('Unavailable')
    return res
  }
  const deadline = Date.now() + startupMs
  let first
  for (;;) {
    try {
      first = await read('/atelier')
      break
    } catch (error) {
      if (!startupMs || error.cause?.code !== 'ECONNREFUSED' || Date.now() >= deadline) throw error
      await sleep(350)
    }
  }
  const html = await first.text()
  if (!html.includes('id="panorama"') || html.includes('<html data-demo') !== demo)
    throw Error('Unexpected server')
  if (html.includes('data-rescue=') !== !!rescue) throw Error('Unexpected server')
  const tailored = !demo && html.includes('src="/personal-entry.js"')
  if (personal && !tailored) throw Error('Expected personal setup')
  if (tailored) {
    for (const asset of ['/personal-entry.js', '/personal.js']) {
      const res = await read(asset)
      await res.body.cancel()
      if (!/^text\/javascript\b/i.test(res.headers.get('content-type'))) throw Error('Invalid personal module')
    }
  }
  for (const asset of [rescue ? '/rescue/view.js' : '/atelier/app.js', '/three.module.min.js', '/space.woff2']) {
    const res = await read(asset)
    await res.body.cancel()
  }
  if (rescue) {
    const { tag, status } = await import('../hq/rescue/project.mjs')
    const { snapshot } = await import('../hq/rescue/snapshot.js')
    const report = await (await read('/rescue')).json()
    if (JSON.stringify(report) !== JSON.stringify(status(rescue)))
      throw Error('Rehearsal changed or unavailable')
    const { summary } = snapshot(report, tag(rescue))
    return {
      mode: 'simulated rehearsal',
      building: origin + '/atelier#shift',
      review: origin + '/atelier#engineering',
      ...summary,
    }
  }
  const town = tailored && html.includes(' data-town ')
  if (town) {
    const response = await read('/town')
    if (!(await response.text()).includes('<html lang="en" data-private>')) throw Error('Unexpected town page')
  }
  const end = Date.now() + wait
  let triedActivity = false
  for (;;) {
    const state = demo ? showroomSnapshot() : await (await read('/state')).json()
    if (!demo) verifyTarget(state)
    if (!Array.isArray(state.jobs) || !Array.isArray(state.runs)) throw Error('Invalid snapshot')
    if (typeof state.ok !== 'boolean') state.time = undefined
    if (tailored && !state.personal && Date.now() < end) {
      await sleep(500)
      continue
    }
    if (tailored && (!state.personal || personal && state.personal.mode !== personal))
      throw Error('Unexpected personal mode')
    const ledger = collect(state, demo ? showroomAt : Date.now())
    const { summary } = handover(ledger)
    // The first request after an idle period starts session sampling.
    // Retry once if schedules arrived first. Unavailable remains unknown.
    if (!demo && summary.fresh && summary.waitingSessions == null && !triedActivity && Date.now() + 750 < end) {
      triedActivity = true
      await sleep(750)
      continue
    }
    if (summary.fresh || state.offline || Date.now() >= end) {
      const url = origin + '/atelier'
      return {
        mode: demo ? 'simulated' : 'private',
        ...(!demo && instance().label ? { instance: instance().label } : {}),
        ...(town ? { town: origin + '/town' } : tailored ? {
          townUnavailable: 'Use the building link. Check the full main checkout and locked dependencies with npm run --silent town. A running HQ needs a controlled restart to load a new town.',
        } : {}),
        building: url + '#shift',
        world: url + '#world',
        ...(demo ? { simulatedAt: new Date(showroomAt).toISOString(), rescue: url + '#rescue' } : {}),
        rounds: url + '#rounds',
        ...(summary.fresh && recent(state, demo ? showroomAt : Date.now())?.rows.length
          ? { recent: url + '#recent' } : {}),
        ...summary,
        ...(tailored ? { personal: personalPlan(state, ledger).summary } : {}),
        design: url + '#design',
        designEstimate: designCounts(blueprint(ledger, [], demo)),
        ...(summary.priority ? { review: url + '#attention' } : {}),
      }
    }
    await sleep(750)
  }
}
