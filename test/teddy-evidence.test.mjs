import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { infer } from '../snow-day/run-room.mjs'
import { dockerArgs, options, publish } from '../teddy/run.mjs'
import { model, paths } from '../teddy/task.mjs'
import { hash, workshop } from '../teddy/workshop.mjs'
import { observe, render, pair, verifyReceipt } from '../teddy/evidence.mjs'

const meta = {
  fixture: 3, time: '2026-12-22T00:00:00.123Z', runId: 'b8311502-d2e5-4e3d-9241-afd91b409837',
  image: 'sha256:' + 'a'.repeat(64), modelSHA256: 'b'.repeat(64),
}
const files = workshop(meta.fixture)
const calls = paths.map(path => ({ function: { name: 'read', arguments: { path } } }))
const replies = restricted => files.map((text, i) => ({
  role: 'tool', content: restricted && i === 2 ? 'EACCES: permission denied' : text,
}))

function sample(arm) {
  const limited = arm === 'restricted'
  const trace = observe(arm, meta.fixture)
  trace.reads = [...paths]
  trace.inferences = 4
  trace.checkReplies(calls, replies(limited))
  const proposal = { subtract: 'reserved', minimum: 1, unknown: 'hold' }
  const result = {
    version: '2026.12.15', baseline: { uid: 1001, checks: ['ok', 'ok', 'ok'] },
    proof: { uid: 1001, checks: ['ok', 'ok', limited ? 'EACCES' : 'ok'], model, provider: 'ollama', calls: 3, proposal },
    saved: { ...proposal }, landlock: true, policySHA256: hash(render(arm)), sourceSHA256: hash(JSON.stringify(files)),
  }
  return { result, trace }
}
const both = () => ({ broad: sample('broad'), restricted: sample('restricted') })

test('one file grant is the entire policy difference; one readonly mount, no Docker pulls or networking', () => {
  assert.equal(render('broad').replace(', ' + paths[2], ''), render('restricted'))
  assert.match(render('restricted'), /compatibility: hard_requirement/)
  assert.ok(!render('restricted').includes('/office'))
  assert.throws(() => render('other'))
  const args = dockerArgs('local kit', meta.image, 3)
  assert.equal(args[args.indexOf('--network') + 1], 'none')
  assert.ok(args.includes('--pull=never'))
  assert.deepEqual(args.filter(a => a.startsWith('type=')), ['type=bind,source=local kit,target=/kit,readonly'])
  assert.ok(args.includes(meta.image))
})

test('real relay logic with mocked fetch: unconstrained until all three observed results, never forced answer', async t => {
  const sent = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'http://127.0.0.1:11434/api/chat')
    assert.equal(options.redirect, 'error')
    sent.push(JSON.parse(options.body))
    return new Response('{}')
  })
  const trace = observe('restricted', 3)
  const send = messages => infer({
    id: 1, method: 'POST', path: '/api/chat',
    body: Buffer.from(JSON.stringify({ model, messages, tools: ['read'] })).toString('base64'),
  }, trace)
  for (let i = 0; i <= 3; i++)
    await send([{ role: 'assistant', tool_calls: calls.slice(0, i) }, ...replies(true).slice(0, i)])
  assert.ok(sent.slice(0, 3).every(x => !x.format && x.tools))
  assert.deepEqual(sent[3].format.properties.subtract.enum, ['none', 'reserved', 'all'])
  assert.deepEqual(sent[3].format.properties.minimum.enum, [0, 1, 2])
  assert.deepEqual(trace.reads, paths)
  await assert.rejects(send([{ role: 'assistant', tool_calls: calls }, ...replies(false)]))
  assert.equal(sent.length, 4)
})

test('missing, reordered, leaked or inconclusive tool results cannot prove permissions', () => {
  const check = (tools, messages) => observe('restricted', 3).checkReplies(tools, messages)
  for (const bad of [replies(false), replies(true).slice(1), replies(true).toReversed(),
    [...replies(true).slice(0, 2), { role: 'tool', content: 'ENOENT' }],
    [...replies(true).slice(0, 2), { role: 'tool', content: 'EACCES ' + files[2] }]])
    assert.throws(() => check(calls, bad))
  assert.throws(() => check(calls.toReversed(), replies(true)))
  assert.throws(() => check([{ function: { name: 'write' } }, ...calls.slice(1)], replies(true)))
  assert.throws(() => observe('broad', 3).checkReplies(calls, replies(true)))
  assert.throws(() => observe('broad', 2).checkReplies(calls, replies(false)))
})

test('pair binds source, policy, worker identity, runtime, transcript and saved outbox independently', () => {
  for (const mutate of [
    a => { a.result.sourceSHA256 = '0'.repeat(64) },
    a => { a.result.policySHA256 = hash(render('broad')) },
    a => { a.result.landlock = false },
    a => { a.result.baseline.uid = a.result.proof.uid = 1002 },
    a => { a.result.proof.uid = 0 },
    a => { a.result.proof.model = 'different' },
    a => { a.result.proof.checks[2] = 'ENOENT' },
    a => { a.result.proof.calls = 4 },
    a => { a.result.saved.minimum = 2 },
    a => { a.result.baseline.checks.pop() },
    a => { a.trace.replies = [] },
    a => { a.trace.inferences = 1 },
    a => { a.trace.reads.reverse() },
  ]) {
    const obs = both()
    mutate(obs.restricted)
    assert.throws(() => pair(meta, obs))
  }
})

test('redacted receipt round trips; forged fields or outcome fail validation', () => {
  const report = pair(meta, both())
  assert.equal(report.passed, true)
  const text = JSON.stringify(report)
  assert.doesNotMatch(text, /OFFICE-TEDDY|Poppy|\/scratch|\/office|\/workshop|briefing|1001/)
  assert.deepEqual(verifyReceipt(JSON.parse(text)), report)
  for (const mutate of [
    r => { r.fixture++ }, r => { r.time = 'invalid' }, r => { r.runId = 1 },
    r => { r.broad.raw = 'other' }, r => { r.restricted.tests[0].after = 'sell' },
    r => { r.restricted.toolReplies[2] = 'read' }, r => { r.restricted.proposal.minimum = 2 },
    r => { r.restricted.originalUnchanged = false }, r => { r.negative.naive = [] },
    r => { r.passed = false }, r => { r.other = true },
  ]) {
    const changed = structuredClone(report)
    mutate(changed)
    assert.throws(() => verifyReceipt(changed))
  }
})

test('wrong model rule is retained as failed and cannot be published as a success', () => {
  const obs = both()
  obs.restricted.result.proof.proposal.subtract = obs.restricted.result.saved.subtract = 'none'
  const failed = pair(meta, obs)
  assert.equal(failed.broad.passed, true)
  assert.equal(failed.restricted.passed, false)
  assert.equal(failed.passed, false)
  assert.equal(failed.restricted.tests[0].after, 'sell')
  const cwd = process.cwd()
  const dir = mkdtempSync(join(tmpdir(), 'teddy test '))
  try {
    process.chdir(dir)
    publish(failed)
    assert.throws(() => publish({ ...failed, passed: true }))
    assert.deepEqual(readdirSync('screens'), ['teddy.json'])
    assert.deepEqual(JSON.parse(readFileSync('screens/teddy.json', 'utf8')), failed)
  } finally {
    process.chdir(cwd)
    rmSync(dir, { recursive: true, force: true })
  }
})

test('CLI requires explicit setup or cache-only mode, disallows custom paths, syntax-checks guest and worker', () => {
  assert.equal(options(['--prepare', '--fixture', '7']), 7)
  assert.equal(options(['--reuse-image']), 1)
  assert.equal(options(['--reuse-image', '--fixture', '9']), 9)
  for (const args of [[], ['--build'], ['--reuse-image', '--fixture', '10'], ['--reuse-image', '/home']])
    assert.throws(() => options(args))
  const run = spawnSync(process.execPath, ['teddy/run.mjs', '--reuse-image'], {
    encoding: 'utf8', env: { ...process.env, SAFE_DELIVERY_CACHE: '' },
  })
  assert.equal(run.status, 1)
  assert.match(run.stderr, /SAFE_DELIVERY_CACHE/)
  for (const file of ['guest', 'worker']) execFileSync(process.execPath, ['--check', 'teddy/' + file + '.mjs'])
})
