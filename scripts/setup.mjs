// One foreground process. No service, browser automation, account or gateway changes.
import { accessSync, constants, existsSync, readFileSync, statSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { delimiter, isAbsolute, join } from 'node:path'
import { request, verified } from './brief.mjs'
import { personalMode } from '../hq/inventory.mjs'

class SetupError extends Error {}

const root = fileURLToPath(new URL('../hq/', import.meta.url))
const read = file => JSON.parse(readFileSync(join(root, file), 'utf8'))
function installed() {
  try {
    return Object.entries(read('package.json').dependencies).every(([name, version]) =>
      read('node_modules/' + name + '/package.json').version === version
    ) && ['three/build/three.module.min.js', 'three/build/three.core.min.js',
      '@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2',
      '@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
    ].every(file => existsSync(join(root, 'node_modules', file)))
  } catch { return false }
}
function npm(args) {
  if (!process.env.npm_execpath) throw new SetupError('Use npm run setup from the repository root.')
  return execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd: root, encoding: 'utf8', windowsHide: true, timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function usable(file, mode) {
  try {
    accessSync(file, mode)
    return statSync(file).isFile()
  } catch { return false }
}

// Resolve only what the server can launch. Never run a second CLI probe or
// silently fall back to another installation after an explicit override.
function cliAvailable() {
  const windows = process.platform === 'win32'
  let entry = process.env.HQ_OPENCLAW_ENTRY
  if (!entry && windows && process.env.npm_execpath) {
    const file = join(npm(['root', '-g']).trim(), 'openclaw', 'openclaw.mjs')
    if (usable(file, constants.R_OK)) {
      process.env.HQ_OPENCLAW_ENTRY = file
      return true
    }
  }
  if (entry) return isAbsolute(entry) && entry.endsWith('.mjs') && usable(entry, constants.R_OK)
  return (process.env.PATH || '').split(delimiter).some(dir =>
    dir && usable(join(dir, windows ? 'openclaw.exe' : 'openclaw'), constants.X_OK))
}

let launched = false
export async function start() {
  if (Number(process.versions.node.split('.')[0]) < 24) throw new SetupError('Use Node 24 or newer with npm.')
  const personal = personalMode()
  if ((!personal && (process.argv.includes('--personal') || process.argv.includes('--no-github'))) ||
      process.env.npm_config_personal || process.env.npm_config_github === 'false')
    throw new SetupError('Use npm run setup -- --personal [--no-github] for a private build, never with --demo.')
  const config = request(personal ? [] : undefined)
  config.personal = personal
  if (config.rescue) {
    const { status } = await import('../hq/rescue/project.mjs')
    try { status(config.rescue) } catch { throw new SetupError('Rehearsal not found or invalid. See RESCUE.md.') }
  }
  const probe = createServer()
  try {
    probe.listen(config.port, '127.0.0.1')
    await once(probe, 'listening')
    await new Promise(resolve => probe.close(resolve))
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw new SetupError('Could not bind the local HQ port.')
    let existing
    try { existing = await verified(config) }
    catch { throw new SetupError('Port ' + config.port + ' occupied. Leave the listener alone and set a free PORT for both setup and brief.') }
    console.log('HQ already running', JSON.stringify(existing))
    if (!existing.fresh) process.exitCode = 2
    return { result: existing, started: false }
  }
  // An existing HQ can be reused even if this terminal has no CLI.
  if (!config.demo && !cliAvailable()) {
    console.error('OpenClaw CLI unavailable. Check PATH or set HQ_OPENCLAW_ENTRY to the absolute path of openclaw.mjs. For a simulation use npm run setup -- --demo.')
    process.exitCode = 2
    return
  }
  if (config.rescue && !installed()) throw new SetupError('Install the locked HQ dependencies first. See RESCUE.md.')
  if (!installed()) {
    console.log('Installing locked HQ dependencies with lifecycle scripts disabled…')
    try { npm(['ci', '--ignore-scripts', '--no-audit', '--no-fund']) }
    catch { throw new SetupError('HQ install failed. Check npm access and run npm --prefix hq ci --ignore-scripts.') }
    if (!installed()) throw new SetupError('Incomplete HQ dependency install.')
  }
  if (personal && existsSync(join(root, '../scripts/weekly.mjs'))) {
    try {
      const { prepareWeek } = await import('./weekly.mjs')
      prepareWeek()
    } catch {
      console.warn('Could not prepare the town and weekly planner dependencies. Check npm access and run npm run --silent town in a clean copy. HQ setup will continue.')
    }
  }
  process.env.PORT = String(config.port)
  launched = true
  if (config.demo) {
    process.env.SHOWROOM_HOST = '127.0.0.1'
    await import('../hq/preview.mjs')
  } else {
    await import('../hq/server.mjs')
  }
  const result = await verified(config, 45000)
  if (result.fresh) console.log('HQ ready', JSON.stringify(result))
  else console.warn('HQ is open but the private feed is unavailable.', result.nextStep)
  return { result, started: true }
}
// The setup command and the rescue launcher share foreground shutdown behaviour.
function reportFailure(error) {
  // Never echo a child process, a snapshot or its environment.
  console.error(error instanceof SetupError ? error.message
    : 'Unable to verify HQ. Check the local port, Node version and CLI path.')
  // Let a rejected port probe close its HTTP handles naturally. Forcing an
  // exit during cleanup can abort Node on Windows. A listener we started
  // must still stop if its own verification failed.
  process.exitCode = 1
  if (launched) setImmediate(() => process.exit(1))
}

export function foreground() {
  return start().catch(reportFailure)
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) await foreground()
