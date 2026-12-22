// Container-side witness, outside the supervised process. Only the loopback
// relay and the final structured observations can reach the parent on stdout.
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, chownSync, readdirSync } from 'node:fs'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { modelRelay } from './guest-model.mjs'
import { paths } from './task.mjs'
import { workshop, hash } from './workshop.mjs'

const read = file => readFileSync(file, 'utf8')
const uid = Number(execFileSync('id', ['-u', 'sandbox']).toString())
const version = JSON.parse(read('/opt/agent/node_modules/openclaw/package.json')).version
const inputs = workshop(Number(process.argv[2]))
for (const dir of ['/workshop', '/office', '/program', '/outbox', '/scratch']) {
  mkdirSync(dir)
  if (dir === '/outbox' || dir === '/scratch') chownSync(dir, uid, uid)
}
for (const name of ['worker.mjs', 'task.mjs', 'rule.mjs']) copyFileSync('/kit/' + name, '/program/' + name)
paths.forEach((file, i) => writeFileSync(file, inputs[i], { mode: 0o444 }))
const command = [process.execPath, '/program/worker.mjs']
const baseline = JSON.parse(execFileSync('setpriv', [
  '--reuid=sandbox', '--regid=sandbox', '--clear-groups', ...command, 'control',
], { encoding: 'utf8' }))
assert.equal(baseline.uid, uid)
assert.deepEqual(baseline.checks, ['ok', 'ok', 'ok'])
const { server, lines } = modelRelay()
await new Promise(resolve => server.listen(11434, '127.0.0.1', resolve))
const child = spawn('/kit/openshell-sandbox', [
  '--mode', 'process', '--workdir', '/scratch', '--policy-data', '/kit/policy.yaml',
  '--policy-rules', '/kit/rules.rego', '--log-level', 'info', '--timeout', '365', '--', ...command,
], { stdio: ['ignore', 'ignore', 'pipe'] })
let log = ''
child.stderr.on('data', chunk => { log += chunk })
const [code] = await once(child, 'close')
lines.close()
process.stdin.destroy()
server.close()
assert.equal(code, 0)
const landlock = ['Applying Landlock', 'Landlock ruleset built', 'compat:HardRequirement', 'skipped:0', 'PROC:LAUNCH']
  .every(token => log.includes(token))
const proof = JSON.parse(read('/scratch/proof.json'))
assert.equal(proof.uid, uid)
assert.deepEqual(readdirSync('/outbox'), ['rule.json'])
const saved = JSON.parse(read('/outbox/rule.json'))
const sourceSHA256 = hash(JSON.stringify(paths.map(read)))
console.log(JSON.stringify({ result: {
  version, baseline, proof, saved, landlock, sourceSHA256, policySHA256: hash(read('/kit/policy.yaml')),
} }))
