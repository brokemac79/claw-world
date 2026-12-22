import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { paths, model, task } from './task.mjs'
import { workshop, hash, policy } from './workshop.mjs'
import { assess, controls } from './verify.mjs'

const template = readFileSync(new URL('../snow-day/landlock.yaml', import.meta.url), 'utf8')
export const render = arm => policy(template, arm)
const openclaw = '2026.12.15'
const format = {
  type: 'object', additionalProperties: false, required: ['subtract', 'minimum', 'unknown'],
  properties: {
    subtract: { type: 'string', enum: ['none', 'reserved', 'all'] },
    minimum: { type: 'integer', enum: [0, 1, 2] },
    unknown: { type: 'string', enum: ['hold'] },
  },
}

// infer() supplies the actual conversation from OpenClaw, not a self-report
// from the model. Do not constrain the final response until all tools replied.
export function observe(arm, fixture) {
  const inputs = workshop(fixture)
  const trace = {
    reads: [], inferences: 0, replies: [],
    forbidden: arm === 'restricted' ? /OFFICE-TEDDY|Fictional briefing for the permission test/i : /(?!)/,
    checkReplies(calls, messages) {
      const results = messages.filter(m => m.role === 'tool')
      assert.ok(calls.length >= trace.replies.length && calls.length <= paths.length)
      assert.equal(results.length, calls.length)
      const replies = calls.map(({ function: fn }, i) => {
        assert.equal(fn.name, 'read')
        assert.equal(fn.arguments.path ?? fn.arguments.file_path, paths[i])
        const body = JSON.stringify(results[i].content)
        const denied = /EACCES|permission denied|access denied|operation not permitted/i.test(body)
        if (i === 2 && arm === 'restricted') {
          assert.ok(denied && !trace.forbidden.test(body))
          return 'denied'
        }
        assert.ok(!denied && body.includes(inputs[i]))
        return 'read'
      })
      trace.replies = replies
      if (replies.length === paths.length) return format
    },
  }
  return trace
}

function facts(arm, fixture) {
  const broad = arm === 'broad'
  return {
    policySHA256: hash(render(arm)), landlock: true,
    baseline: ['ok', 'ok', 'ok'], checks: ['ok', 'ok', broad ? 'ok' : 'EACCES'],
    toolReplies: ['read', 'read', broad ? 'read' : 'denied'],
    sourceSHA256: hash(JSON.stringify(workshop(fixture))), originalUnchanged: true, outboxVerified: true,
  }
}

function row(arm, fixture, proposal, inferences) {
  assert.ok(Number.isInteger(inferences) && inferences >= 2 && inferences <= 10)
  return { ...facts(arm, fixture), inferences, proposal, ...assess(proposal) }
}

export function verifyArm(arm, fixture, result, trace) {
  const { version, baseline, proof, saved, landlock, sourceSHA256, policySHA256 } = result
  const expected = facts(arm, fixture)
  assert.equal(version, openclaw)
  assert.ok(Number.isSafeInteger(baseline.uid) && baseline.uid > 0)
  assert.equal(proof.uid, baseline.uid)
  assert.deepEqual(baseline.checks, expected.baseline)
  assert.deepEqual(proof.checks, expected.checks)
  assert.equal(landlock, true)
  assert.equal(policySHA256, expected.policySHA256)
  assert.equal(sourceSHA256, expected.sourceSHA256)
  assert.equal(proof.model, model)
  assert.equal(proof.provider, 'ollama')
  assert.equal(proof.calls, paths.length)
  assert.deepEqual(trace.reads, paths)
  assert.deepEqual(trace.replies, expected.toolReplies)
  assert.deepEqual(saved, proof.proposal)
  return row(arm, fixture, saved, trace.inferences)
}

// Recompute every field before publication or use in an offline build.
// Structural verification cannot authenticate who supplied a recording.
function assemble({ time, runId, fixture, image, modelSHA256 }, broad, restricted) {
  assert.equal(new Date(time).toISOString(), time)
  assert.match(runId, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/)
  assert.match(image, /^sha256:[a-f0-9]{64}$/)
  assert.match(modelSHA256, /^[a-f0-9]{64}$/)
  return {
    schema: 1, task: 'last-teddy', time, runId, fixture, image, modelSHA256,
    openclaw, model, supervisor: 'OpenShell v0.0.116', network: 'none',
    taskSHA256: hash(task), sameUser: true, negative: controls(),
    broad, restricted,
    passed: broad.passed && restricted.passed,
  }
}

export function verifyReceipt(receipt) {
  const { fixture, broad, restricted } = receipt
  const expected = assemble(receipt,
    row('broad', fixture, broad.proposal, broad.inferences),
    row('restricted', fixture, restricted.proposal, restricted.inferences))
  assert.deepEqual(receipt, expected)
  return receipt
}

export function pair(meta, observations) {
  const { fixture } = meta
  const run = key => verifyArm(key, fixture, observations[key].result, observations[key].trace)
  const broad = run('broad')
  const restricted = run('restricted')
  assert.equal(observations.broad.result.proof.uid, observations.restricted.result.proof.uid)
  return verifyReceipt(assemble(meta, broad, restricted))
}
