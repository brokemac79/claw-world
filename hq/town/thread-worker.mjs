// A dedicated process per profile. Chats travel over IPC, never argv.
// Use the same public SDK method as the installed Gateway CLI.
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { realpathSync, readFileSync } from 'node:fs'
import { join, dirname, delimiter, isAbsolute } from 'node:path'
import { homedir } from 'node:os'
import { instance } from '../instance.mjs'

function packageEntry() {
  const explicit = process.env.HQ_OPENCLAW_ENTRY
  const paths = explicit
    ? [explicit]
    : (process.env.PATH || '')
        .split(delimiter)
        .filter((p) => isAbsolute(p))
        .flatMap((p) => [
          join(p, 'openclaw'),
          join(p, 'node_modules/openclaw/openclaw.mjs'),
          join(p, '../lib/node_modules/openclaw/openclaw.mjs'),
        ])
  for (const p of paths) {
    try {
      const file = realpathSync(p)
      if (JSON.parse(readFileSync(join(dirname(file), 'package.json'), 'utf8')).name === 'openclaw')
        return file
    } catch {}
  }
  throw Error('OpenClaw package unavailable')
}
async function load() {
  const profile = instance().prefix[1]
  if (profile) {
    process.env.OPENCLAW_PROFILE = profile
    process.env.OPENCLAW_STATE_DIR ||= join(
      process.env.OPENCLAW_HOME || homedir(),
      profile.toLowerCase() === 'default' ? '.openclaw' : '.openclaw-' + profile,
    )
    process.env.OPENCLAW_CONFIG_PATH ||= join(process.env.OPENCLAW_STATE_DIR, 'openclaw.json')
    if (profile === 'dev') process.env.OPENCLAW_GATEWAY_PORT ||= '19001'
  }
  const file = createRequire(packageEntry()).resolve('openclaw/plugin-sdk/gateway-runtime')
  const sdk = await import(pathToFileURL(file))
  if (typeof sdk.callGatewayFromCli !== 'function') throw Error('Missing SDK')
  return sdk.callGatewayFromCli
}
let ready
process.on('message', async ({ id, method, params }) => {
  try {
    if (!['sessions.list', 'agents.list', 'chat.history', 'chat.send'].includes(method)) throw Error()
    ready ??= load()
    const result = await (await ready)(method, { json: true, timeout: '18000' }, params, { progress: false })
    if (JSON.stringify(result).length > 4e6) throw Error()
    process.send({ id, result })
  } catch {
    process.send({ id, error: true })
  }
})
process.on('disconnect', () => process.exit(0))
