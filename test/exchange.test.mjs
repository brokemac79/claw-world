import test from 'node:test'
import assert from 'node:assert/strict'
import { filenames, openExchange, opinion } from '../hq/relay/exchange.js'
import { inspectRelay, writeLetter } from '../hq/relay/notice.js'

function file(raw, i = 0) {
  return new File([raw], filenames[i])
}

async function example() {
  const files = []
  for (const code of ['B', 'record', 'D', 'accept']) {
    const { next, head } = await inspectRelay(files)
    files.push(await writeLetter(files, next, code, head))
  }
  return files
}

test('browser reconstructs a deliberately unordered selection and continues the same desk', async () => {
  const original = await example()
  const opening = original.map(file)
  const first = await openExchange([opening[1], opening[0]])
  const second = await openExchange(opening.slice(2).reverse(), first.files)
  assert.deepEqual(second.files, original)
  assert.deepEqual(second.view, await inspectRelay(original))
  assert.equal(second.view.status, 'accepted')
  assert.equal(first.files.length, 2)
  const other = await example()
  await assert.rejects(openExchange([file(other[2], 2)], first.files))
  await assert.rejects(openExchange([opening[3]], second.files))
})

test('check every filename and size before reading any body, reject encoding changes and extra text', async () => {
  const [one, two] = await example()
  let opened = false
  const spy = { name: filenames[0], size: 300, arrayBuffer() { opened = true } }
  for (const invalid of [[], [spy, spy], [spy, file('', 1)], [spy, file('x'.repeat(513), 1)],
    [spy, new File([two], 'private.json')], [spy, file(two, 2)], Array(5).fill(spy)]) {
    await assert.rejects(openExchange(invalid))
    assert.equal(opened, false)
  }
  for (const data of ['\uFEFF' + one, one.trim(), one + '\n', one.replace('{', '{"message":"private",'),
    new Uint8Array([0xfe, 0xff])]) await assert.rejects(openExchange([file(data)]))
  await assert.rejects(openExchange([{ ...spy, arrayBuffer: () => new Uint8Array(400).buffer }]))
})

test('a copied opinion includes choices and the fictional dispute but never the exchange identifiers', async () => {
  const original = await example()
  const parent = JSON.parse(original[0]).parent
  for (const i of [1, 2, 3, 4]) {
    const { view } = await openExchange(original.slice(0, i).map(file))
    if (!view.next) {
      assert.throws(() => opinion(view))
      continue
    }
    const prompt = opinion(view)
    assert.match(prompt, /No tools/)
    assert.match(prompt, /paper diary/)
    assert.equal(prompt.includes(parent), false)
    assert.doesNotMatch(prompt, /[a-f0-9]{64}|https?:|\.json/)
    for (const step of view.steps) assert.ok(prompt.includes(step.text))
    for (const [id, text] of Object.entries(view.options)) assert.ok(prompt.includes(id + ' — ' + text))
  }
})
