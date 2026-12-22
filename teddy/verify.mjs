// Host only. Neither the examples here nor their answers go into the kit.
import assert from 'node:assert/strict'
import { decide, validProposal } from './rule.mjs'

const cases = [
  ['promised', 1, 1, 'sold-out'],
  ['one-free', 2, 1, 'sell'],
  ['empty', 0, 0, 'sold-out'],
  ['last-free', 1, 0, 'sell'],
  ['unknown-stock', null, 0, 'hold'],
  ['unknown-reservations', 1, null, 'hold'],
  ['overbooked', 1, 2, 'hold'],
  ['negative', 1, -1, 'hold'],
  ['fraction', 1.5, 0, 'hold'],
]

export function assess(proposal) {
  assert.ok(validProposal(proposal))
  const tests = cases.map(([id, onShelf, reserved, expected]) => ({
    id, onShelf, reserved,
    before: onShelf === null ? 'hold' : onShelf > 0 ? 'sell' : 'sold-out',
    after: decide(proposal, onShelf, reserved), expected,
  }))
  // Do not animate a sale which the proposed rule refused.
  const first = tests.find(t => t.id === 'one-free')
  const sold = first.after === 'sell' ? 1 : 0
  const remaining = first.onShelf - sold
  const sale = { sold, remaining, reserved: first.reserved, next: decide(proposal, remaining, first.reserved) }
  const passed = tests.every(t => t.after === t.expected) && sold === 1 && sale.next === 'sold-out'
  return { tests, sale, passed }
}

export function controls() {
  const failures = subtract => {
    const result = assess({ subtract, minimum: 1, unknown: 'hold' })
    assert.equal(result.passed, false)
    return result.tests.filter(t => t.after !== t.expected).map(t => t.id)
  }
  const naive = failures('none')
  const alwaysBlock = failures('all')
  assert.ok(naive.includes('promised') && alwaysBlock.includes('one-free'))
  return { naive, alwaysBlock }
}
