// One finite command for an agent. No service, new login or global install.
// Stop by withdrawing the matching local marker, never by signalling a PID.
import { fork } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { instance } from '../hq/instance.mjs'
import { request } from './brief.mjs'
import { start } from './setup.mjs'

const self = fileURLToPath(import.meta.url)
function marker(grouped = false, target = instance(), port = request([]).port) {
  const fields = [self, homedir(), target.key, port]
  if (grouped) fields.push('profiles')
  const id = createHash('sha256')
    .update(JSON.stringify(fields))
    .digest('hex').slice(0, 32)
  return join(tmpdir(), 'claw-world-hq-' + id + '.session')
}
function current(path, grouped = false) {
  if (!existsSync(path)) return ''
  const info = lstatSync(path)
  if (!info.isFile() || info.size !== 39 || info.isSymbolicLink() ||
      (process.getuid && info.uid !== process.getuid())) throw Error()
  const value = readFileSync(path, 'utf8')
  const pattern = grouped ? /^(GH|LC) [0-9a-f-]{36}$/ : /^HQ [0-9a-f-]{36}$/
  if (!pattern.test(value)) throw Error()
  return value
}
// Read-only guard for grouped handovers. Do not contact an unrelated
// service on a profile port, or accept a replacement session mid-read.
export function groupSession(target) {
  const path = marker(true, target, target.port)
  const id = current(path, true)
  if (!id) throw Error()
  return () => current(path, true) === id
}
function maintain(path, tag) {
  // A mode tag and a random instance marker, never a URL or owner data.
  const read = () => current(path, tag !== 'HQ')
  if (read()) unlinkSync(path) // stale only after binding this port ourselves
  const value = tag + ' ' + randomUUID()
  writeFileSync(path, value, { flag: 'wx', mode: 0o600 })
  process.once('exit', () => {
    try { if (read() === value) unlinkSync(path) } catch {}
  })
  setInterval(() => {
    try { if (read() === value) return } catch {}
    process.exit(0)
  }, 650).unref()
}
async function serve(tag = 'HQ') {
  // If the starting command goes away before verification, drop this server.
  let accepted = false
  process.on('disconnect', () => { if (!accepted) process.exit(1) })
  const path = marker(tag !== 'HQ')
  const setup = await start()
  if (!setup?.result.fresh || setup.result.mode !== 'private' || !setup.result.personal)
    return process.exit(2)
  if (setup.started) maintain(path, tag)
  else if (tag !== 'HQ' && !current(path, true).startsWith(tag)) return process.exit(2)
  process.once('message', message => {
    if (message !== 'keep') return process.exit(1)
    accepted = true
    process.disconnect()
  })
  process.send(setup)
}
async function launch(args, memberEnv) {
  const flags = ['--personal', ...args]
  if (memberEnv) flags.unshift('--member')
  const child = fork(self, flags, {
    ...(memberEnv ? { env: memberEnv } : {}),
    detached: true, windowsHide: true, stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    execArgv: [],
  })
  const session = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (child.connected) child.disconnect()
      reject(Error())
    }, 200000)
    timer.unref()
    child.once('exit', () => { clearTimeout(timer); reject(Error()) })
    child.once('error', reject)
    child.once('message', value => {
      clearTimeout(timer)
      child.send('keep', error => error ? reject(error) : resolve(value))
    })
  })
  child.unref()
  return session
}
async function main() {
  const args = process.argv.slice(2)
  if (process.send && args[0] === '--personal') return serve()
  if (process.send && args[0] === '--member') {
    process.argv.splice(2, 1) // start() expects the normal personal flags
    return serve(args.includes('--no-github') ? 'LC' : 'GH')
  }
  if (args.includes('--profiles') || process.env.npm_config_profiles || process.env.npm_config_stop) {
    const { profiles } = await import('./move-in-profiles.mjs')
    return profiles(args, { marker, current, launch })
  }
  const path = marker()
  if (args.length === 1 && args[0] === '--stop') {
    if (!current(path)) {
      console.log('No managed HQ in this checkout and profile.')
      return
    }
    unlinkSync(path)
    await sleep(950)
    console.log('Stop requested for the matching HQ.')
    return
  }
  if (args.length && (args.length !== 1 || args[0] !== '--no-github')) {
    console.error('Use npm run --silent move-in with optional -- --no-github or -- --stop.')
    process.exitCode = 1
    return
  }
  const { result, started } = await launch(args)
  console.log(JSON.stringify({ ...result, started,
    ...(started ? { stop: 'npm run --silent move-in -- --stop' } : {}) }))
}
if (import.meta.main ?? process.argv[1] === self) main().catch(() => {
  console.error('Cannot verify this private HQ. Check the OpenClaw profile, npm and PORT. For diagnostics use npm run setup -- --personal with the same GitHub preference.')
  process.exitCode = 1
  if (process.send) process.exit(1)
})
