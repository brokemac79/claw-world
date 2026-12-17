import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { catalogue, themes, furniture, crew } from '../hq/atelier/catalogue.js'
import { visual } from '../hq/atelier/visual.js'

const script = fileURLToPath(new URL('../scripts/gift.mjs', import.meta.url))
const cabin = ['home', 'Honey', 'Reading bench', 'Ant']

function run(args, port, expected = 0) {
  const env = { PATH: '' }
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot
  if (port !== undefined) env.PORT = port
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args],
    { env, encoding: 'utf8', timeout: 5000, windowsHide: true })
  assert.equal(status, expected)
  if (expected) {
    assert.equal(stdout, '')
    assert.match(stderr, /^Use node scripts\/gift\.mjs --list/)
    assert.doesNotMatch(stderr, /PRIVATE|https?:|\bat |node:internal/)
    return
  }
  assert.equal(stderr, '')
  assert.equal(stdout.trim().split('\n').length, 1)
  return JSON.parse(stdout)
}

test('gift list projects only public catalogue choices', () => {
  const designs = catalogue.map(({ id, name, about }) => ({ id, name, about }))
  assert.deepEqual(run(['--list']), { designs, themes, furniture, crew })
})

test('gift produces a canonical visual and encoded showroom link without a server', () => {
  const fragment = '#gift/home/Honey/Reading%20bench/Ant'
  const choices = visual({ version: 1, kind: 'visual', design: 'home', theme: 'Honey',
    furniture: 'Reading bench', crew: 'Ant' })
  assert.deepEqual(run(cabin), { visual: choices, fragment, preview: 'http://127.0.0.1:18818/atelier' + fragment })
  for (const port of ['1024', '29471', '65535']) {
    const result = run(['maintenance', 'Midnight', 'Dispatch trolley', 'Minimal'], port)
    assert.equal(result.preview, 'http://127.0.0.1:' + port + '/atelier#gift/maintenance/Midnight/Dispatch%20trolley/Minimal')
    assert.equal(result.visual.design, 'maintenance')
    assert.ok(!('source' in result.visual))
  }
})

test('gift refuses extra flags, non-catalogue values and noncanonical ports without echoing input', () => {
  for (const args of [[], ['--list', 'PRIVATE'], ['--demo'], cabin.slice(1), [...cabin, '--private'],
    ['--list', ...cabin.slice(1)], ['local-PRIVATE', ...cabin.slice(1)], cabin.with(1, 'honey'),
    cabin.with(2, 'Reading%20bench'), cabin.with(3, 'Ant '), cabin.with(0, 'https://PRIVATE/')])
    run(args, undefined, 1)
  for (const port of ['', '1023', '65536', '018818', '+18818', '18818 ', '1e4', '0x400', '18818/PRIVATE'])
    run(cabin, port, 1)
})
