import { instance } from '../hq/instance.mjs'
import { issue } from '../hq/town/thread-ticket.mjs'
const args = process.argv.slice(2)
try {
  if (!process.stdout.isTTY)
    throw Error('Run this command in your own interactive terminal. Never paste a pairing code in chat.')
  if (args.length) {
    if (args.length !== 2 || args[0] !== '--profile' || !args[1])
      throw Error('Use npm run --silent threads or add -- --profile NAME.')
    process.env.HQ_OPENCLAW_PROFILE = args[1]
  }
  const target = instance()
  const port = Number(process.env.PORT || target.port)
  if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error()
  const address = 'http://127.0.0.1:' + port + '/town'
  const res = await fetch(address, { redirect: 'error', signal: AbortSignal.timeout(6000) })
  await res.body?.cancel()
  const boot = res.headers.get('x-town-pair')
  if (!res.ok || !boot || res.headers.get('x-town-profile') !== (target.key || 'default')) throw Error()
  const code = issue(boot)
  console.log('Private HQ · ' + (target.label || 'Default profile') + ' · ' + address)
  console.log('Choose Threads. Enter this one-use code within 5 minutes on this computer only.')
  console.log(code)
  console.log('Access lasts 60 minutes in one tab. Lock it from Threads. Never share this code.')
} catch (e) {
  console.error(
    e.message?.startsWith('Run this') || e.message?.startsWith('Use npm')
      ? e.message
      : 'Could not pair this profile. Start its updated private HQ first and check the local port.',
  )
  process.exitCode = 1
}
