import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, linkSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync,
  symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { inspectRelay, writeLetter } from '../hq/relay/notice.js'
import { verify } from '../hq/rescue/check.mjs'

const offer = choice => writeLetter([], 'offer', choice)
const append = async (files, action, choice) =>
  writeLetter(files, action, choice, (await inspectRelay(files)).head)

test('same approved fictional bytes; editorial judgement is not a delivery or an answer key', async () => {
  const first = await offer('A')
  const pending = await inspectRelay([first])
  assert.equal(verify(Buffer.from(pending.release)).build, 'passed')
  assert.equal(pending.simulated, true)
  assert.equal(pending.status, 'awaiting')
  assert.match(pending.brief, /paper diary/)
  for (const verdict of ['accept', 'owner', 'record', 'wording']) {
    const reply = await append([first], 'reply', verdict)
    const view = await inspectRelay([first, reply])
    assert.equal(view.status, verdict === 'accept' ? 'accepted' : 'objected')
    assert.equal(view.steps[1].text, pending.options[verdict])
    assert.equal(view.next, verdict === 'accept' ? null : 'revise')
    assert.doesNotMatch(JSON.stringify(view), /delivered|receipt|parent|authenticated/i)
  }
})

test('replies bind to an exact offer, not the same wording, revision or a fork', async () => {
  const a = await offer('B'), other = await offer('B')
  const objection = await append([a], 'reply', 'record')
  const pair = [a, objection]
  const c = await append(pair, 'revise', 'C'), d = await append(pair, 'revise', 'D')
  const acceptance = await append([...pair, c], 'reply', 'accept')
  const old = await append([a], 'reply', 'accept')
  for (const files of [[other, objection], [a, acceptance], [...pair, c, old],
    [...pair, d, acceptance], [a, old, c], [objection], [...pair, c, acceptance, d]]) {
    await assert.rejects(inspectRelay(files))
  }
  await assert.rejects(append(pair, 'revise', 'B'))
  await assert.rejects(append([a, old], 'revise', 'A'))
  const again = await append([...pair, c], 'reply', 'wording')
  const last = await inspectRelay([...pair, c, again])
  assert.equal(last.status, 'objected')
  assert.equal(last.next, null)
  await assert.rejects(append([...pair, c, again], 'revise', 'A'))
})

test('strict encoding, constants and role-specific codes; no input prose or duplicate fields', async () => {
  const first = await offer('A')
  const reply = await append([first], 'reply', 'owner')
  const packet = JSON.parse(first)
  await assert.rejects(inspectRelay(['PRIVATE']), /^Error: Invalid notice JSON$/)
  for (const choice of ['constructor', '__proto__', 'accept', ['A'], 1, null, 'A\n', 'PRIVATE'])
    await assert.rejects(offer(choice))
  await assert.rejects(append([first], 'reply', 'A'))
  for (const patch of [{ role: 'Tokyo' }, { simulated: false }, { choice: 'D' }, { revision: '1' },
    { format: 'other' }, { parent: 'PRIVATE' }, { instruction: 'PRIVATE' }, { sha256: '0'.repeat(64) }]) {
    await assert.rejects(inspectRelay([JSON.stringify({ ...packet, ...patch }) + '\n']))
  }
  for (const raw of [first.replace('{', '{"choice":"A",'), 'null', '', '[]', '{', 'x'.repeat(513),
    first.trim(), first + first, first.replace('London', 'PRIVATE'), first.replace('"A"', '["A"]')])
    await assert.rejects(inspectRelay([raw]))
  await assert.rejects(inspectRelay([first, reply.replace('owner', 'accept')]))
})

function desk(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'relay desk '))
  t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 3 }))
  const path = name => join(cwd, name)
  const run = (code, ...args) => {
    const child = spawnSync(process.execPath, [fileURLToPath(new URL('../scripts/relay.mjs', import.meta.url)), ...args], {
      cwd, env: { PATH: '', SystemRoot: process.env.SystemRoot }, encoding: 'utf8', timeout: 5000, windowsHide: true,
    })
    assert.equal(child.status, code)
    assert.doesNotMatch(child.stdout + child.stderr, /PRIVATE|node:|SyntaxError|relay desk/)
    if (code) {
      assert.equal(child.stdout, '')
      assert.match(child.stderr, /Relay refused/)
    } else {
      assert.equal(child.stderr, '')
      return JSON.parse(child.stdout)
    }
  }
  return { path, run: (...args) => run(0, ...args), refuse: (...args) => run(1, ...args) }
}

test('two offline desks: four manual copies, stale command refused, matching inspectable history', t => {
  const london = desk(t), tokyo = desk(t)
  const pass = (from, to, name) => {
    assert.ok(statSync(from.path(name)).size <= 512)
    copyFileSync(from.path(name), to.path(name))
    return to.run('show')
  }
  assert.equal(london.run('show').status, 'draft')
  london.run('offer', 'B')
  assert.equal(tokyo.run('show').status, 'draft')
  const one = pass(london, tokyo, 'london-1.json')
  tokyo.run('reply', 'record', one.head)
  const response = pass(tokyo, london, 'tokyo-1.json')
  london.run('revise', 'C', response.head)
  const two = pass(london, tokyo, 'london-2.json')
  tokyo.refuse('reply', 'accept', one.head)
  tokyo.refuse('reply', 'accept', two.head, 'PRIVATE')
  const result = tokyo.run('reply', 'accept', two.head)
  assert.deepEqual(pass(tokyo, london, 'tokyo-2.json'), result)
  assert.equal(result.status, 'accepted')
  assert.deepEqual(result.steps.map(s => [s.role, s.revision, s.choice]), [
    ['London', 1, 'B'], ['Tokyo', 1, 'record'], ['London', 2, 'C'], ['Tokyo', 2, 'accept'],
  ])
  london.refuse('offer', 'A')
  assert.deepEqual(london.run('show'), result)
  assert.equal(readdirSync(london.path('.')).length, 4)
})

test('no input paths, links, gaps, oversized or malformed files; no replacement', async t => {
  const { run, refuse, path } = desk(t)
  refuse('offer', '../PRIVATE')
  refuse('show', 'PRIVATE')
  assert.equal(readdirSync(path('.')).length, 0)
  const name = path('london-1.json')
  for (const raw of ['PRIVATE', 'x'.repeat(513)]) {
    writeFileSync(name, raw)
    refuse('show')
    refuse('offer', 'A')
    assert.equal(readFileSync(name, 'utf8'), raw)
    unlinkSync(name)
  }
  const original = path('PRIVATE')
  writeFileSync(original, await offer('D'))
  linkSync(original, name)
  refuse('show')
  unlinkSync(name)
  if (process.platform !== 'win32') {
    symlinkSync(original, name)
    refuse('show')
    unlinkSync(name)
  }
  assert.equal(run('show').status, 'draft')
  copyFileSync(original, path('london-2.json'))
  refuse('show')
})
