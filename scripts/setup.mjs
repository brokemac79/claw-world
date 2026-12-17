// One foreground process. No service, browser automation, account or gateway changes.
import { existsSync, readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:net'
import { once } from 'node:events'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { options, check } from './hq-check.mjs'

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
  if (!process.env.npm_execpath) throw Error('Use npm run setup from the repository root.')
  return execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
    cwd: root, encoding: 'utf8', windowsHide: true, timeout: 120000, stdio: ['ignore', 'pipe', 'pipe'],
  })
}

async function main() {
  if (Number(process.versions.node.split('.')[0]) < 24) throw Error('Use Node 24 or newer with npm.')
  const config = options()
  if (config.rescue) {
    const { status } = await import('../hq/rescue/project.mjs')
    try { status(config.rescue) } catch { throw Error('Rehearsal not found or invalid. See RESCUE.md.') }
  }
  const probe = createServer()
  try {
    probe.listen(config.port, '127.0.0.1')
    await once(probe, 'listening')
    await new Promise(resolve => probe.close(resolve))
  } catch (e) {
    if (e.code !== 'EADDRINUSE') throw Error('Could not bind the local HQ port.')
    let existing
    try { existing = await check(config, 30000) }
    catch { throw Error('Port occupied. Leave the listener alone and set a different PORT.') }
    console.log('HQ already running', JSON.stringify(existing))
    if (!existing.fresh) process.exitCode = 2
    return
  }
  if (config.rescue && !installed()) throw Error('Install the locked HQ dependencies first. See RESCUE.md.')
  if (!installed()) {
    console.log('Installing locked HQ dependencies with lifecycle scripts disabled…')
    try { npm(['ci', '--ignore-scripts', '--no-audit', '--no-fund']) }
    catch { throw Error('HQ install failed. Check npm access and run npm --prefix hq ci --ignore-scripts.') }
    if (!installed()) throw Error('Incomplete HQ dependency install.')
  }
  process.env.PORT = String(config.port)
  if (config.demo) {
    process.env.SHOWROOM_HOST = '127.0.0.1'
    await import('../hq/preview.mjs')
  } else {
    if (process.platform === 'win32' && !process.env.HQ_OPENCLAW_ENTRY) {
      const entry = join(npm(['root', '-g']).trim(), 'openclaw', 'openclaw.mjs')
      if (existsSync(entry)) process.env.HQ_OPENCLAW_ENTRY = entry
    }
    await import('../hq/server.mjs')
  }
  const result = await check(config, 45000)
  if (result.fresh) console.log('HQ ready', JSON.stringify(result))
  else console.warn('HQ is open but the private feed is unavailable. Verify CLI access. Run npm run brief to retry.')
}
main().catch(error => {
  // Never echo a child process, a snapshot or its environment.
  console.error(error.code || error.cause || error instanceof TypeError
    ? 'Unable to verify HQ. Check the local port, Node version and CLI path.'
    : error.message)
  process.exit(1)
})
