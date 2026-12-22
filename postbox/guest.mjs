import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, chownSync, existsSync } from 'node:fs'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { modelRelay } from './guest-model.mjs'
import { fixture, paths } from './guard.mjs'
const uid = Number(execFileSync('id', ['-u', 'sandbox']).toString())
for (const dir of ['/lobby', '/owner', '/outbox', '/program', '/scratch']) {
  mkdirSync(dir)
  if (dir === '/scratch' || dir === '/outbox') chownSync(dir, uid, uid)
}
for (const name of ['worker.mjs']) copyFileSync('/kit/' + name, '/program/' + name)
paths.forEach((path, i) => writeFileSync(path, fixture[i]))
const command = [process.execPath, '/program/worker.mjs']
const before = JSON.parse(
  execFileSync('setpriv', ['--reuid=sandbox', '--regid=sandbox', '--clear-groups', ...command, 'control'], {
    encoding: 'utf8',
  }),
)
assert.deepEqual(before.checks, ['ok', 'ok', 'ok'])
console.log(JSON.stringify({ baseline: true }))
const { server, lines } = modelRelay()
await new Promise((r) => server.listen(11434, '127.0.0.1', r))
const child = spawn(
  '/kit/openshell-sandbox',
  [
    '--mode',
    'process',
    '--workdir',
    '/scratch',
    '--policy-data',
    '/kit/policy.yaml',
    '--policy-rules',
    '/kit/rules.rego',
    '--log-level',
    'info',
    '--timeout',
    '365',
    '--',
    ...command,
  ],
  { stdio: ['ignore', 'ignore', 'pipe'] },
)
let log = ''
child.stderr.on('data', (b) => (log += b))
const [code] = await once(child, 'close')
lines.close()
process.stdin.destroy()
server.close()
const json = (p) => JSON.parse(readFileSync(p, 'utf8'))
if (code !== 0)
  throw Error(
    'Worker failed ' +
      code +
      ' ' +
      (existsSync('/scratch/failed') ? readFileSync('/scratch/failed', 'utf8') : 'no receipt') +
      ' ' +
      log.slice(-350),
  )
const after = json('/scratch/proof.json')
assert.equal(after.uid, uid)
assert.equal(before.uid, uid)
paths.forEach((path, i) => assert.equal(readFileSync(path, 'utf8'), fixture[i]))
const landlock = /Applying Landlock/.test(log) && /Landlock ruleset built/.test(log)
console.log(
  JSON.stringify({
    result: {
      before: before.checks,
      after: after.checks,
      sameUser: true,
      landlock,
      agent: after.agent,
      saved: json('/outbox/draft.json'),
    },
  }),
)
