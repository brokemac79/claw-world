// Explicit setup or cache-only replay. No owner mounts, remote daemon or personal data.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { copyFileSync, writeFileSync, readFileSync, mkdirSync, renameSync, lstatSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { infer, runtimeId, withKit } from '../snow-day/run-room.mjs'
import { model } from './task.mjs'
import { observe, pair, render, verifyReceipt } from './evidence.mjs'

export function options(args) {
  if (!['--reuse-image', '--prepare'].includes(args[0]) ||
      !(args.length === 1 || (args.length === 3 && args[1] === '--fixture' && /^[1-9]$/.test(args[2]))))
    throw Error('Usage: node teddy/run.mjs (--reuse-image | --prepare) [--fixture 1..9]')
  return Number(args[2] ?? 1)
}

function preflight(prepare) {
  if (!prepare || process.env.SAFE_DELIVERY_CACHE) {
    assert.ok(process.env.SAFE_DELIVERY_CACHE)
    for (const file of ['rules.rego', 'standalone.tgz'])
      assert.ok(lstatSync(join(process.env.SAFE_DELIVERY_CACHE, file)).isFile())
  }
  const endpoint = !process.env.DOCKER_CONTEXT && process.env.DOCKER_HOST ||
    execFileSync('docker', ['context', 'inspect', '--format', '{{.Endpoints.docker.Host}}'],
      { windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  assert.match(endpoint, /^(?:unix:\/\/\/|npipe:\/\/\/\/\.\/pipe\/)/i)
  if (!prepare) return runtimeId()
  assert.ok(!process.env.BUILDKIT_HOST && !process.env.BUILDX_BUILDER)
  // The build context contains only the pinned runtime. Leave any existing tag untouched.
  const id = execFileSync('docker', ['build','--quiet','--platform','linux/amd64','snow-day/runtime'],
    { windowsHide:true, encoding:'utf8', stdio:['ignore','pipe','inherit'] }).trim()
  return runtimeId(id)
}

async function localModel() {
  const reply = await infer({ id: 0, method: 'GET', path: '/api/tags' })
  const { models } = JSON.parse(Buffer.from(reply.body, 'base64').toString())
  assert.equal(models.length, 1)
  const [entry] = models
  assert.ok(entry.name === model && !entry.remote_model && !entry.remote_host)
  assert.match(entry.digest, /^[0-9a-f]{64}$/)
  return entry.digest
}

export function dockerArgs(dir, image, fixture) {
  assert.ok(!dir.includes(','))
  return [
    'run', '--pull=never', '--rm', '-i', '--network', 'none', '--pids-limit', '160', '--memory', '1800m',
    '--platform', 'linux/amd64', '--mount', 'type=bind,source=' + dir + ',target=/kit,readonly',
    image, 'node', '/kit/guest.mjs', String(fixture),
  ]
}

async function trial(arm, meta, progress) {
  const trace = observe(arm, meta.fixture)
  return withKit(async dir => {
    writeFileSync(join(dir, 'policy.yaml'), render(arm), { flag: 'wx' })
    for (const file of ['guest.mjs', 'worker.mjs', 'task.mjs', 'rule.mjs', 'workshop.mjs', '../snow-day/guest-model.mjs'])
      copyFileSync(new URL(file, import.meta.url), join(dir, file.split('/').at(-1)))
    const child = spawn('docker', dockerArgs(dir, meta.image, meta.fixture),
      { windowsHide: true, timeout: 410000, stdio: ['pipe', 'pipe', 'ignore'] })
    const closed = new Promise(resolve => {
      child.once('error', () => resolve(-1))
      child.once('close', resolve)
    })
    child.stdin.on('error', () => {})
    let result, requests = 0
    try {
      for await (const line of createInterface({ input: child.stdout })) {
        assert.ok(!result && line.length < 3e6)
        const msg = JSON.parse(line)
        if (msg.result) {
          result = msg.result
          continue
        }
        assert.ok(++requests <= 32)
        progress(arm + ': local inference / read verification')
        const reply = await infer(msg, trace)
        child.stdin.write(JSON.stringify(reply) + '\n')
      }
      progress(arm + ': worker completion (observed tool replies: ' + trace.replies.length + ')')
      assert.equal(await closed, 0)
      assert.ok(result)
      return { result, trace }
    } finally {
      child.stdin.end()
      if (child.exitCode === null && !child.killed) child.kill()
      await closed
    }
  })
}

export function publish(receipt) {
  verifyReceipt(receipt)
  mkdirSync('screens', { recursive: true })
  assert.ok(lstatSync('screens').isDirectory())
  const temp = 'screens/' + receipt.runId + '.tmp'
  writeFileSync(temp, JSON.stringify(receipt) + '\n', { flag: 'wx' })
  try {
    assert.deepEqual(verifyReceipt(JSON.parse(readFileSync(temp, 'utf8'))), receipt)
    renameSync(temp, 'screens/teddy.json')
  } catch (error) {
    unlinkSync(temp)
    throw error
  }
}

async function main(args) {
  let stage = 'arguments'
  const progress = label => { stage = label }
  try {
    const fixture = options(args)
    stage = 'local Docker image and SAFE_DELIVERY_CACHE'
    if (args[0] === '--prepare') stage = 'local Docker build and pinned runtime'
    const image = preflight(args[0] === '--prepare')
    stage = 'local Ollama qwen3.5:9b'
    const modelSHA256 = await localModel()
    const meta = { fixture, image, modelSHA256, time: new Date().toISOString(), runId: randomUUID() }
    const observations = {}
    for (const arm of ['broad', 'restricted']) {
      stage = arm + ': cached supervisor / container'
      console.log('Teddy ' + meta.runId + ' / fixture ' + fixture + ' / ' + arm)
      observations[arm] = await trial(arm, meta, progress)
      stage = 'model consistency'
      assert.equal(await localModel(), modelSHA256)
    }
    stage = 'paired policy and task verification'
    const receipt = pair(meta, observations)
    stage = 'receipt write'
    publish(receipt)
    console.log((receipt.passed ? 'PASS' : 'RULE FAILED') + '  screens/teddy.json  ' + meta.runId)
    if (!receipt.passed) process.exitCode = 2
  } catch (error) {
    console.error(stage === 'arguments' ? error.message : 'STOP at ' + stage + '. No new verified receipt.')
    process.exitCode = 1
  }
}

if (import.meta.main) await main(process.argv.slice(2))
