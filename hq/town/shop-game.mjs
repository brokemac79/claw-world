import { decide } from '../../teddy/rule.mjs'

// Local replay only. A missing recording must never fall back to a winning rule.
export function compare(proposal, onShelf, reserved) {
  return {
    old: onShelf === null ? 'hold' : onShelf > 0 ? 'sell' : 'sold-out',
    next: decide(proposal, onShelf, reserved),
  }
}
export function shopGame(recording) {
  let step = 0,
    shelf = 1
  const proposal = recording?.restricted?.proposal
  const check = () => compare(proposal, shelf, 1)
  return {
    get step() {
      return step
    },
    get shelf() {
      return shelf
    },
    reset() {
      step = 0
      shelf = 1
    },
    advance(from) {
      if (!recording?.passed || step !== from) return false
      if (step === 0) {
        step = 1
        return true
      }
      if (step === 1 && check().old === 'sell' && check().next === 'sold-out') {
        step = 2
        return true
      }
      if (step === 2 && decide(proposal, shelf + 1, 1) === 'sell') {
        shelf++
        step = 3
        return true
      }
      if (step === 3 && check().next === 'sell' && decide(proposal, shelf - 1, 1) === 'sold-out') {
        shelf--
        step = 4
        return true
      }
      return false
    },
  }
}
