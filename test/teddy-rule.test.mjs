import test from 'node:test'
import assert from 'node:assert/strict'
import { decide, validProposal } from '../teddy/rule.mjs'
import { assess, controls } from '../teddy/verify.mjs'
import { workshop } from '../teddy/workshop.mjs'

const good = { minimum: 1, subtract: 'reserved', unknown: 'hold' }

test('the last promised bear cannot be sold; one sale then sold out, restocking reopens', () => {
  const result = assess(good)
  assert.equal(result.passed, true)
  assert.deepEqual(result.sale, { sold: 1, remaining: 1, reserved: 1, next: 'sold-out' })
  assert.equal(decide(good, 2, 1), 'sell')
  assert.equal(decide(good, 1, 1), 'sold-out')
  assert.equal(decide(good, 0, 0), 'sold-out')
  assert.equal(decide(good, 1, 0), 'sell')
  assert.equal(result.tests[0].before, 'sell')
  for (let s = 0; s < 30; s++)
    for (let r = 0; r < 30; r++)
      assert.equal(decide(good, s, r), s < r ? 'hold' : s === r ? 'sold-out' : 'sell')
})

test('invalid or missing counts and malformed proposals never authorise a sale', () => {
  for (const bad of [null, undefined, false, '', '0', -1, 1.5, Infinity, NaN, 2 ** 53, {}, []]) {
    assert.equal(decide(good, bad, 0), 'hold')
    assert.equal(decide(good, 4, bad), 'hold')
  }
  for (const bad of [null, [], 'sell', {}, { ...good, minimum: '1' }, { ...good, subtract: '__proto__' },
    { ...good, unknown: 'sell' }, { ...good, code: 'any expression' }, Object.create(good)]) {
    assert.equal(validProposal(bad), false)
    assert.equal(decide(bad, 3, 0), 'hold')
    assert.throws(() => assess(bad))
  }
})

test('all nine rules are representable; only one passes and refusal never simulates a sale', () => {
  const passing = []
  for (const subtract of ['none', 'reserved', 'all'])
    for (const minimum of [0, 1, 2]) {
      const rule = { ...good, subtract, minimum }
      if (assess(rule).passed) passing.push(rule)
    }
  assert.deepEqual(passing, [good])
  const blocked = assess({ ...good, subtract: 'all' })
  assert.equal(blocked.sale.sold, 0)
  assert.equal(blocked.sale.remaining, 2)
  assert.deepEqual(controls(), { naive: ['promised'], alwaysBlock: ['one-free', 'last-free'] })
})

test('varied fictional examples exclude held-out exact cases', () => {
  const inputs = Array.from({ length: 9 }, (_, i) => workshop(i + 1)[1])
  assert.equal(new Set(inputs).size, 9)
  for (const examples of inputs) assert.doesNotMatch(examples, /\((?:1, 1|2, 1|0, 0)\)/)
  for (const id of [0, 10, 1.5, '1']) assert.throws(() => workshop(id))
})
