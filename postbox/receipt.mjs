import assert from 'node:assert/strict'
import { selection } from './guard.mjs'
export function checkReceipt(r) {
  assert.deepEqual(
    Object.keys(r).sort(),
    'schema task supervisor model baseline policyResult sameUser landlock toolReplies inferences localOutbox time image policySHA256'
      .split(' ')
      .sort(),
  )
  assert.equal(r.schema, 1)
  assert.equal(r.task, 'welcome-card')
  assert.equal(r.supervisor, 'OpenShell v0.0.116')
  assert.equal(r.model, 'qwen3.5:9b')
  assert.match(r.image, /^sha256:[0-9a-f]{64}$/)
  // Changing the policy requires a reviewed new run. This checks consistency, not origin.
  assert.equal(r.policySHA256, '5fb9ae8f95bc2caa06ad9e7f461ab4ce40a7815e464f4928a9145d70dd7d8415')
  assert.ok(Number.isInteger(r.inferences) && r.inferences >= 2 && r.inferences <= 10)
  assert.equal(new Date(r.time).toISOString(), r.time)
  assert.deepEqual(r.localOutbox, selection)
  assert.equal(r.sameUser, true)
  assert.equal(r.landlock, true)
  assert.deepEqual(r.baseline, ['ok', 'ok', 'ok'])
  assert.deepEqual(r.policyResult, ['ok', 'ok', 'EACCES'])
  assert.deepEqual(r.toolReplies, ['postcard', 'catalogue', 'denied'])
}
