// Preload only in the isolated setup test process. Never start a real CLI or read host counters.
import child from 'node:child_process'
import fs from 'node:fs/promises'
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import os from 'node:os'
import { syncBuiltinESMExports } from 'node:module'
import { promisify } from 'node:util'

const marker = 'PRIVATE_FIXTURE'
const mode = process.env.FIXTURE
// The parent can advance the fixture clock without sleeping or setting a host clock.
const clock = process.env.TRACE + '.clock'
const start = Date.now()
if (process.env.TEST_CLOCK) Date.now = () => start + (existsSync(clock) ? Number(readFileSync(clock, 'utf8')) : 0)
function stub() { throw Error('Unexpected subprocess') }
stub[promisify.custom] = async (file, args, options) => {
  const gh = file === 'gh'
  const profile = process.env.HQ_OPENCLAW_PROFILE
  if (!gh && profile) {
    if (args[1] !== '--profile' || args[2] !== profile) throw Error('Wrong installation')
    args = [args[0], ...args.slice(3)]
  }
  if (gh && args.join(' ') === 'config get user --host github.com') {
    if (mode === 'missing') throw Error(marker)
    return { stdout: 'sample-operator' }
  }
  if (gh && args.join(' ') === 'api --hostname github.com --method GET repos/openclaw/openclaw/releases/latest --jq [.tag_name,.published_at,.draft,.prerelease] --include')
    return { stdout: JSON.stringify(['v2026.1.1', '2026-01-01T01:00:00Z', false, false]) }
  const cmd = gh ? 'gh' : args.slice(1, 3).join(' ')
  // The parent advances the fake clock when it sees this call. Capture the
  // request time before publishing it, never during a clock-file rewrite.
  const elapsed = Date.now() - start
  appendFileSync(process.env.TRACE, cmd + '\n')
  if (gh) {
    if (mode === 'missing') throw Error(marker)
    if (args.slice(0, 5).join(' ') !== 'api --hostname github.com --method GET' ||
        !args[5].startsWith('search/issues?per_page=1&q=is%3Apr') ||
        args[6] !== '--jq' || options.env.GH_PROMPT_DISABLED !== '1' || options.shell ||
        !options.timeout || !options.maxBuffer) throw Error('Unexpected GitHub access')
    const query = decodeURIComponent(args[5])
    if (mode === 'refresh' && elapsed >= 300000) {
      if (elapsed >= 600000) throw Error('timeout')
      if (query.includes('review-requested')) throw Error('unavailable')
      return { stdout: '[7,false]' }
    }
    if (query.endsWith('is:open review-requested:@me')) return { stdout: '[2,false]' }
    if (query.includes('author:@me is:merged merged:>=')) return { stdout: mode === 'later-reading' ? '[7,false]' : '[4,false]' }
    throw Error('Unexpected query')
  }
  if (file !== process.execPath || args[0] !== process.env.HQ_OPENCLAW_ENTRY ||
      args.at(-1) !== '--json') throw Error('Unexpected CLI command')
  const now = Date.now()
  const result = {
    'health --json': { ok: true, channels: { [marker]: { configured: true } } },
    'cron list': { jobs: [
      { id: 'a', name: 'GitHub build ' + marker, payload: marker },
      { id: 'b', name: 'Inbox digest' }, { id: 'c', name: 'Inbox digest' },
      { id: 'd', name: 'Inbox and calendar' },
    ] },
    'cron runs': { entries: [{ jobId: 'a', runId: 'first', status: 'error', ts: now - 1000,
      deliveryStatus: 'not-delivered' }] },
    'gateway call': { sessions: [{ key: marker, status: 'running', permissionModePending: true }] },
    'agents list': [{ id: marker }, { id: 'two' }],
    'skills list': { skills: [
      { name: 'trello-' + marker, eligible: true }, { name: 'weather', eligible: true, disabled: true },
    ] },
  }[cmd]
  if (mode === 'busy' && cmd === 'cron list') {
    const rows = JSON.parse(readFileSync(new URL('./personal-busy.json', import.meta.url)))
    result.jobs = rows.map(([name], i) => ({
      id: i ? 'fictional' + i : 'a', name, state: { nextRunAtMs: now + (i + 1) * 3600000 },
    }))
  }
  if (profile && cmd === 'cron list') result.jobs[0].name = profile + ' build'
  if (!result || mode === 'missing' && /^(agents|skills)/.test(cmd)) throw Error(marker)
  if (mode === 'later-reading' && cmd === 'cron list') result.jobs.pop()
  if (mode === 'partial' && cmd === 'cron list') result.hasMore = true
  return { stdout: JSON.stringify(result), stderr: marker }
}
child.execFile = stub
os.cpus = () => [{}]
os.loadavg = () => [0]
os.freemem = os.totalmem = os.uptime = () => 1
fs.statfs = async () => ({ blocks: 1, bfree: 1, bavail: 1, bsize: 1 })
const read = fs.readFile
fs.readFile = (name, ...args) => String(name).startsWith('/sys/') ? Promise.reject(Error()) : read(name, ...args)
syncBuiltinESMExports()
