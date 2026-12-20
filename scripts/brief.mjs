import { fileURLToPath } from 'node:url'
import { options, check } from './hq-check.mjs'

// npm may consume flags before "--" instead of passing them to the script.
// Never let a request for a showroom silently become a private CLI read.
export function request(args) {
  try {
    const config = options(args)
    if (!config.demo && process.env.npm_config_demo) throw Error()
    if (process.env.npm_config_port && Number(process.env.npm_config_port) !== config.port) throw Error()
    return config
  } catch {
    console.error('Check the OpenClaw profile and conflicting overrides. Use the same PORT (1024–65535) for setup and brief. For the showroom append -- --demo to both npm commands.')
    process.exit(1)
  }
}

export async function verified(config, wait = 30000) {
  const result = await check(config, wait)
  // The demo brief is computed locally, unlike a private /state reading.
  // A catch-all HTML page can return 200 for every asset. Require the demo module.
  if (config.demo && !config.rescue) {
    const res = await fetch(config.origin + '/atelier/sample.js', {
      redirect: 'error', signal: AbortSignal.timeout(4000),
    })
    await res.body?.cancel()
    if (!res.ok || !/^text\/javascript\b/i.test(res.headers.get('content-type'))) throw Error()
  }
  if (!result.fresh)
    result.nextStep = 'Check local OpenClaw CLI access, then retry npm run --silent brief with PORT=' + config.port + '.'
  return result
}

// A background setup may still be installing the locked HQ packages when
// the agent checks the link. Wait only for a missing private listener.
// Once a server responds, any mode, profile or response error is final.
function startupBrief(config) {
  return verified({ ...config, startupMs: config.demo ? 0 : 12000 })
}

// import.meta.main was added in Node 24.2.
if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) {
  const config = request()
  try {
    const result = await startupBrief(config)
    console.log(JSON.stringify(result))
    if (!result.fresh) process.exitCode = 2
  } catch {
    const start = config.rescue ? 'see RESCUE.md' : 'use npm run setup' + (config.demo ? ' -- --demo' : '')
    console.error('No verified HQ. Check the mode and PORT=' + config.port + ', then ' + start + '.')
    process.exitCode = 1
  }
}
