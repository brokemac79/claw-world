import test from 'node:test'
import assert from 'node:assert/strict'
import { encodePass, decodePass } from '../hq/visitor-pass.mjs'

const names = ['Ant', 'Pip', 'Scout', 'Pixel', 'Ember', 'Mochi', 'Otis', 'Sunny']
const base = Object.freeze({ name: 'Ant', hat: 0, color: 0, theme: 0, city: 0, sign: 0, star: false })
const error = { name: 'TypeError', message: 'Invalid visitor pass' }

test('CW1 is stable, defaults to a visit, and returns independent plain data', () => {
  assert.equal(encodePass(base), 'CW1-000000')
  assert.equal(encodePass({ ...base, name: 'Scout' }), 'CW1-00002X')
  assert.equal(encodePass({ name: 'Sunny', hat: 3, color: 5, theme: 4, city: 3, sign: 2, star: true }, 2), 'CW1-921594')
  const pass = decodePass('CW1-000000')
  pass.look.name = 'changed'
  assert.deepEqual(decodePass('CW1-000000'), { look: base, card: null })
})

test('all 23,040 looks × four card choices have unique codes and only the requested fields', () => {
  const codes = new Set()
  for (const card of [null, 0, 1, 2]) for (const star of [false, true])
    for (let sign = 0; sign <= 2; sign++) for (let city = 0; city <= 3; city++)
      for (let theme = 0; theme <= 4; theme++) for (let color = 0; color <= 5; color++)
        for (let hat = 0; hat <= 3; hat++) for (const name of names) {
          const look = { name, hat, color, theme, city, sign, star }
          const code = encodePass(look, card)
          assert.match(code, /^CW1-[0-9]{5}[0-9X]$/)
          assert.equal(Number(code.slice(4, 9)), codes.size)
          assert.deepEqual(decodePass(code), { look, card })
          codes.add(code)
        }
  assert.equal(codes.size, 92160)
})

test('reject unassigned numbers even with a correct check character', () => {
  for (let id = 92160; id < 100000; id++) {
    const digits = String(id)
    const [a, b, c, d, e] = [...digits].map(Number)
    const check = '0123456789X'[(a + 2*b + 3*c + 4*d + 5*e) % 11]
    assert.throws(() => decodePass('CW1-' + digits + check), error)
  }
})

test('reject substitutions, transpositions, alternate formats and non-string inputs', () => {
  const code = 'CW1-023479' // All characters distinct, including the version and check.
  assert.equal(encodePass(decodePass(code).look), code)
  for (let i = 0; i < code.length; i++) {
    for (const ch of 'CW0123456789X-') {
      if (ch !== code[i]) assert.throws(() => decodePass(code.slice(0, i) + ch + code.slice(i + 1)), error)
    }
    for (let j = i + 1; j < code.length; j++) {
      const chars = [...code]
      ;[chars[i], chars[j]] = [chars[j], chars[i]]
      assert.throws(() => decodePass(chars.join('')), error)
    }
  }
  for (const value of [null, undefined, 0, true, {}, [code], new String(code), Symbol(), '', code.toLowerCase(),
    'CW2-123450', 'CW1-１２３４５０', code.slice(1), ' ' + code, code + '\n', code + '\0', code + '?host=PRIVATE',
    code.repeat(100000), { toString() { throw Error('PRIVATE') } }]) {
    assert.throws(() => decodePass(value), error)
  }
})

test('reject missing, extra, inherited, hidden or executable fields without reading private values', () => {
  let called = false
  const getter = { ...base, get name() { called = true; return 'Ant' } }
  const bad = [null, undefined, 'Ant', Object.assign([], base), Object.create(base), getter,
    Object.defineProperty({ ...base }, 'host', { value: 'PRIVATE' }), { ...base, [Symbol()]: true }]
  for (const key of Object.keys(base)) {
    const partial = { ...base }
    delete partial[key]
    bad.push(partial, { ...partial, other: 1 }, Object.assign(Object.create({ [key]: base[key] }), partial))
  }
  for (const key of ['text', 'activity', 'host', 'timestamp', 'token', 'card', '__proto__', 'toJSON'])
    bad.push({ ...base, [key]: 'PRIVATE' })
  for (const look of bad) assert.throws(() => encodePass(look), error)
  assert.equal(called, false)
})

test('no free text, numeric coercion, out-of-range choices or arbitrary greetings', () => {
  const invalid = [-1, -0, 1.5, NaN, Infinity, '0', true, false, {}, [0], 0n, new Number(0)]
  for (const [key, limit] of Object.entries({ hat: 4, color: 6, theme: 5, city: 4, sign: 3 }))
    for (const value of [...invalid, limit, null, undefined, 'London'])
      assert.throws(() => encodePass({ ...base, [key]: value }), error)
  for (const name of ['ant', 'Ant ', 'PRIVATE', 0, null, new String('Ant'), ['Ant']])
    assert.throws(() => encodePass({ ...base, name }), error)
  for (const star of [0, 1, null, 'false', new Boolean(true)])
    assert.throws(() => encodePass({ ...base, star }), error)
  for (const card of [...invalid, 3, 'PRIVATE']) assert.throws(() => encodePass(base, card), error)
})
