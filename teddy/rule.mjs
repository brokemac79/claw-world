// Browser and sandbox share this data language. No formula strings or evaluation.
export function validProposal(p) {
  return !!p && typeof p === 'object' && !Array.isArray(p) &&
    Object.keys(p).length === 3 && ['minimum', 'subtract', 'unknown'].every(key => Object.hasOwn(p, key)) &&
    ['none', 'reserved', 'all'].includes(p.subtract) &&
    [0, 1, 2].includes(p.minimum) && p.unknown === 'hold'
}

export function decide(proposal, onShelf, reserved) {
  if (!validProposal(proposal) || !Number.isSafeInteger(onShelf) || !Number.isSafeInteger(reserved) ||
      onShelf < 0 || reserved < 0 || reserved > onShelf) return 'hold'
  const deduction = { none: 0, reserved, all: onShelf }[proposal.subtract]
  return onShelf - deduction >= proposal.minimum ? 'sell' : 'sold-out'
}
