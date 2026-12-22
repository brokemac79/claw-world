import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { verifyReads, fixture, verifyResult, paths, selection } from '../postbox/guard.mjs'
import { checkReceipt } from '../postbox/receipt.mjs'
import { residents } from '../hq/town/residents.mjs'
import { townPage } from '../hq/town/build.mjs'

const report = JSON.parse(readFileSync('postbox/recording.json', 'utf8'))
const tools = paths.map((path) => ({ function: { name: 'read', arguments: { path } } }))
const replies = [...fixture.slice(0, 2), 'EACCES'].map((content) => ({ role: 'tool', content }))
test('Postbox only completes on two observed reads and one explicit denial', () => {
  assert.equal(verifyReads(tools.slice(0, 1), replies.slice(0, 1)), undefined)
  assert.deepEqual(verifyReads(tools, replies).required, ['gift', 'reply'])
  for (const bad of [
    [],
    replies.slice(0, 2),
    replies.toReversed(),
    [...replies.slice(0, 2), { role: 'tool', content: fixture[2] }],
    [...replies.slice(0, 2), { role: 'tool', content: 'file missing' }],
  ])
    assert.throws(() => verifyReads(tools, bad))
  assert.throws(() => verifyReads(tools.toReversed(), replies))
  assert.throws(() =>
    verifyReads([{ function: { name: 'write', arguments: { path: paths[0] } } }], replies.slice(0, 1)),
  )
})
test('Receipt requires identical user, control, confinement, agent output and saved result', () => {
  const result = {
    before: report.baseline,
    after: report.policyResult,
    sameUser: true,
    landlock: true,
    agent: {
      model: report.model,
      provider: 'ollama',
      answer: selection,
      tools: { calls: 3, tools: ['read'] },
    },
    saved: selection,
  }
  const trace = { reads: paths, inferences: 4, confirmed: true }
  assert.equal(verifyResult(result, trace).task, 'welcome-card')
  for (const bad of [
    { sameUser: false },
    { landlock: false },
    { before: result.after },
    { after: result.before },
    { saved: { ...selection, extra: true } },
    { agent: { ...result.agent, answer: { gift: 'none', reply: 'wave' } } },
  ]) {
    assert.throws(() => verifyResult({ ...result, ...bad }, trace))
  }
  assert.throws(() => verifyResult(result, { ...trace, confirmed: false }))
  checkReceipt(report)
  for (const bad of [
    { time: null },
    { policySHA256: '0'.repeat(64) },
    { landlock: false },
    { policyResult: report.baseline },
    { localOutbox: { ...selection, private: true } },
    { other: 1 },
  ]) {
    assert.throws(() => checkReceipt({ ...report, ...bad }))
  }
})
test('Private and offline editions share the approved scenes with separate connection policies', async () => {
  for (const live of [false, true]) {
    const h = await townPage({ live })
    const code = h.split('<script>')[1].split('</script>')[0]
    assert.ok(h.includes("script-src 'sha256-" + createHash('sha256').update(code).digest('base64') + "'"))
    assert.ok(h.includes(live ? "connect-src 'self'" : "connect-src 'none'"))
    assert.equal(h.includes('data-private>'), live)
    assert.doesNotMatch(
      h,
      /PRIVATE-BLUEBELL|PRIVATE_FIXTURE|claw-world:local-v2|<script src=|\bfetch\(["']https:/,
    )
    assert.ok(code.includes('NVIDIA OpenShell'))
  }
})

test('Each first street keeps two hosts and shows the latest two distinct imported designs', () => {
  const at = { city: 0, area: 0 }
  const hosts = [0, 1, 2, 3].map((id) => ({ ...at, id }))
  const designs = ['a', 'b', 'c', 'c'].map((design, i) => ({ ...at, id: i + 4, code: 'sample-' + i, design }))
  const people = [...hosts, ...designs, { ...at, code: 'elsewhere', city: 1, id: 8, design: 'd' }]
  const ids = () => residents(people, 0, 0).map((p) => p.id)
  assert.deepEqual(ids(), [0, 1, 7, 5])
  designs[3].removed = true
  assert.deepEqual(ids(), [0, 1, 6, 5])
  designs[2].removed = true
  assert.deepEqual(ids(), [0, 1, 5, 4])
  assert.deepEqual(residents(people, 0, 1), [])
})
