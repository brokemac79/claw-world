// Test process only. Stub at Node's execFile boundary: no PATH, shell or real CLI.
import processAPI from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { promisify } from 'node:util'
import os from 'node:os'
import fs from 'node:fs/promises'
const now = Date.now()
const jobs = [
  { id: 'build', name: 'GitHub nightly build', agentId: 'ash', state: { nextRunAtMs: now + 3600000 } },
  { id: 'digest', name: 'Inbox digest', agentId: 'pip', state: { runningAtMs: now - 18000 } },
  { id: 'second', name: 'Inbox digest', agentId: 'ash', state: {} },
]
const fixture = {
  health: { ok: true },
  'cron list': {
    jobs:
      process.env.FIXTURE === 'redaction'
        ? [{ id: 'PRIVATE', name: 'Post', payload: 'PRIVATE', state: {} }]
        : jobs,
  },
  'cron runs': {
    entries: [
      {
        jobId: 'build',
        runId: 'build-1',
        jobName: jobs[0].name,
        runAtMs: now - 130000,
        ts: now - 100000,
        status: 'error',
        deliveryStatus: 'delivered',
      },
    ],
    total: 1,
    hasMore: false,
  },
  'agents list': [{ id: 'ash', workspace: 'PRIVATE' }, { id: 'pip' }],
  'skills list': { skills: [{ name: 'gmail-PRIVATE', eligible: true }] },
  'gateway call': {
    sessions: [
      {
        agentId: 'ash',
        key: 'PRIVATE',
        status: 'running',
        permissionModePending: true,
        startedAt: now - 35000,
      },
    ],
  },
}
if (process.env.FIXTURE === 'conflicting-runs') {
  const history = fixture['cron runs']
  history.entries.unshift({ ...history.entries[0], status: 'ok' })
  history.total = 2
}
function stub() {
  throw Error('Unexpected subprocess')
}
stub[promisify.custom] = async (file, args) => {
  const key = args.slice(0, args[0] === 'health' ? 1 : 2).join(' ')
  if (file !== 'openclaw' || !Object.hasOwn(fixture, key) || !args.includes('--json'))
    throw Error('Unexpected CLI command')
  return { stdout: JSON.stringify(fixture[key]), stderr: '' }
}
processAPI.execFile = stub
os.cpus = () => [{}, {}]
os.loadavg = () => [0, 0, 0]
os.freemem = () => 4
os.totalmem = () => 8
os.uptime = () => 7200
fs.statfs = async () => ({ blocks: 100, bfree: 40, bavail: 40, bsize: 2 ** 30 })
const read = fs.readFile
fs.readFile = (name, ...args) =>
  String(name).startsWith('/sys/') ? Promise.reject(Error('No sensors')) : read(name, ...args)
syncBuiltinESMExports()
await import('../hq/server.mjs')
