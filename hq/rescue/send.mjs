// Optional owner-started, one-turn bridge. No command, agent or prompt from HTTP.
import { randomBytes, randomUUID } from 'node:crypto'
import { execFile } from 'node:child_process'
import { isAbsolute, join } from 'node:path'
import { existsSync } from 'node:fs'
import { promisify } from 'node:util'
import { request } from '../voyage/tokyo.js'

import { instance } from '../instance.mjs'
const run = promisify(execFile)
export async function turn(agent, id, prompt) {
  let entry = process.env.HQ_OPENCLAW_ENTRY
  if (!entry && process.platform === 'win32' && process.env.APPDATA) {
    const standard = join(process.env.APPDATA, 'npm', 'node_modules', 'openclaw', 'openclaw.mjs')
    if (existsSync(standard)) entry = standard
  }
  if (entry && (!isAbsolute(entry) || !entry.endsWith('.mjs'))) throw Error('Invalid CLI path')
  const args = [...instance().prefix, 'agent', '--agent', agent, '--session-id', id, '--message', prompt, '--json']
  const { stdout } = await run(entry ? process.execPath : 'openclaw', entry ? [entry, ...args] : args,
    { windowsHide: true, timeout: 610000, maxBuffer: 2097152 })
  const result = JSON.parse(stdout)
  if (result.error || (result.status && result.status !== 'ok')) throw Error('Unconfirmed')
  const payloads = result.result?.payloads ?? result.payloads
  if (!Array.isArray(payloads) || !payloads.length || payloads.some(p => p.isError)) throw Error('No reply')
  // Keep agent output in the launching terminal. Strip terminal control sequences.
  for (const p of payloads) {
    if (typeof p.text === 'string') console.log(p.text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, ''))
  }
}

export function oneTurn(origin, agent, invoke = turn, now = Date.now) {
  if (!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(origin) || new URL(origin).origin !== origin ||
      typeof agent !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(agent))
    throw Error('Use IPv4 loopback and an explicit agent ID')
  const code = randomBytes(10).toString('hex')
  const expires = now() + 600000
  let spent = false
  return {
    code,
    async send(req, res) {
      const h = req.headers
      const finish = status => res.writeHead(status, { 'Cache-Control': 'no-store' }).end()
      if (req.method !== 'POST' || req.url !== '/send-rescue' || h.host !== origin.slice(7) ||
          h.origin !== origin || (h['sec-fetch-site'] && h['sec-fetch-site'] !== 'same-origin') ||
          h['x-rescue-code'] !== code || h['transfer-encoding'] || h['content-length'] !== '0')
        return finish(403)
      if (spent || now() >= expires) return finish(410)
      spent = true
      const id = 'rescue-' + randomUUID()
      console.log('OpenClaw session ' + id)
      try {
        await invoke(agent, id, request)
        return finish(204)
      } catch {
        console.error('No confirmed reply. Check the session before retrying.')
        return finish(502)
      }
    },
  }
}
