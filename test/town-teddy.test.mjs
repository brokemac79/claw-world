import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { shopEvidence } from '../hq/town/shop-evidence.mjs'
import { shopGame, compare } from '../hq/town/shop-game.mjs'
import { townPage } from '../hq/town/build.mjs'
import { sampleThreads, highlights, stockNote } from '../hq/town/thread-demo.js'
const saved = JSON.parse(readFileSync(new URL('../teddy/recording.json', import.meta.url), 'utf8'))
test('The five recorded comparisons include the two rejected proposals', () => {
  const report = shopEvidence()
  assert.equal(report.recording.fixture, 2)
  assert.equal(report.pairs, 5)
  assert.equal(report.passing, 3)
  assert.equal(report.broad, 3)
  assert.equal(report.restricted, 5)
  assert.equal(report.zero, 2)
  for (const r of saved.trials) {
    assert.equal(r.passed, ![1, 5].includes(r.fixture))
    assert.equal(r.broad.toolReplies[2], 'read')
    assert.equal(r.restricted.toolReplies[2], 'denied')
    assert.equal(r.restricted.checks[2], 'EACCES')
    assert.equal(r.broad.sourceSHA256, r.restricted.sourceSHA256)
    assert.ok(r.restricted.originalUnchanged && r.broad.originalUnchanged)
  }
})
test('Missing or edited runs, mixed images, duplicates and absent featured runs stay unavailable', () => {
  for (const bad of [null, {}, [], { schema: 1, featured: 2, trials: [] }, { ...saved, featured: 8 }])
    assert.equal(shopEvidence(bad), null)
  for (const mutate of [
    (a) => a.push(a[0]),
    (a) => (a[0].runId = a[1].runId),
    (a) => (a[1].image = 'sha256:' + '0'.repeat(64)),
    (a) => (a[2].restricted.checks[2] = 'ENOENT'),
    (a) => a[1].restricted.toolReplies.pop(),
    (a) => (a[4].passed = true),
    (a) => (a[1].restricted.proposal.minimum = 0),
    (a) => (a[1].restricted.proposal.code = 'anything'),
    (a) => (a[0].broad.sourceSHA256 = '0'.repeat(64)),
    (a) => a[2].restricted.tests.pop(),
  ]) {
    const copy = structuredClone(saved)
    mutate(copy.trials)
    assert.equal(shopEvidence(copy), null)
  }
})
test('An explicitly selected failed proposal cannot silently switch to the successful example', () => {
  for (const recording of [
    null,
    shopEvidence({ ...saved, featured: 1 }).recording,
    shopEvidence({ ...saved, featured: 5 }).recording,
  ]) {
    const game = shopGame(recording)
    assert.equal(game.advance(0), false)
    assert.equal(game.step, 0)
  }
})
test('The reservation survives restock, one sale, duplicate clicks, replay and edited inputs', () => {
  const { recording } = shopEvidence()
  const game = shopGame(recording)
  for (let i = 0; i < 2; i++) {
    assert.equal(game.advance(3), false)
    for (let k = 0; k < 4; k++) {
      assert.ok(game.advance(k))
      assert.equal(game.advance(k), false)
      assert.equal(game.shelf, k === 2 ? 2 : 1)
    }
    assert.equal(game.step, 4)
    game.reset()
    assert.equal(game.step, 0)
  }
  const p = recording.restricted.proposal
  for (const { onShelf, reserved, before, after } of recording.restricted.tests)
    assert.deepEqual(compare(p, onShelf, reserved), { old: before, next: after })
  for (let a = 0; a < 10; a++)
    for (let b = 0; b < 10; b++)
      assert.equal(compare(p, a, b).next, a < b ? 'hold' : a === b ? 'sold-out' : 'sell')
  assert.equal(compare(p, 1, null).next, 'hold')
})
test('The mission is a standalone replay. Its missing-evidence build contains no sample pair.', async () => {
  const page = await townPage({ mission: true })
  const code = page.split('<script>')[1].split('</script>')[0]
  assert.ok(page.includes("script-src 'sha256-" + createHash('sha256').update(code).digest('base64') + "'"))
  assert.ok(page.includes("connect-src 'none'"))
  assert.ok(code.includes(saved.trials[1].runId))
  assert.doesNotMatch(
    page,
    /X-Claw-Session|x-town-reading|OFFICE-TEDDY|tail[0-9a-f]+\.ts\.net|PRIVATE_FIXTURE|<script src=|CW1-196574|C:\\Users\\/i,
  )
  const closed = await townPage({ mission: true, trials: null })
  assert.ok(closed.includes('No verified run'))
  assert.ok(!closed.includes(saved.trials[1].runId))
})
test('Owner-tour sample lets you ask for the missed briefing and investigate in a separate room', async () => {
  const demo = sampleThreads('Ant')
  const { rows, agents } = demo('list')
  assert.ok(agents.includes('Scout'))
  const mail = rows.find((r) => r.room === 'mailroom')
  assert.ok(mail.reply && mail.kind === 'chat')
  demo('submit', { ticket: { ...mail, text: 'Show me the important bits.' } })
  const repair = demo('submit', {
    ticket: {
      room: 'engineering',
      agent: 'Ant',
      text: 'Investigate the failed stock sync. Don’t change anything.',
    },
  })
  assert.notEqual(repair.id, mail.id)
  await new Promise((resolve) => setTimeout(resolve, 3350))
  assert.equal(demo('history', { id: mail.id }).messages.at(-1).text, highlights)
  assert.equal(demo('history', { id: repair.id }).messages.at(-1).text, stockNote)
})
