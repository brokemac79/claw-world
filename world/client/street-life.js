// Derive the street from the same public projection that a visitor can read.
// Never sum the OpenClaw subset with the account's GitHub totals.
export const designs = [
  ['Moonlight', 'A little light for the night shift.'],
  ['Roof garden', 'Here’s to growing good things.'],
  ['Harbour', 'Smooth sailing on your next release!'],
  ['Festival', 'Three cheers from your neighbours!'],
]
const amount = n => Number.isSafeInteger(n) && n > 0 ? n : 0
export function signals(row) {
  const data = ['online', 'recent'].includes(row.state) ? row.activity : null
  const delivered = amount(data?.completed)
  const merged = Math.max(amount(data?.merges), amount(data?.ocMerges))
  return { van: delivered > 0, crane: row.newHere === true, fireworks: merged > 0, delivered, merged }
}

export function district(rows) {
  let completed = 0, merges = 0, houses = 0
  const seen = new Set()
  for (const row of rows) {
    if (seen.has(row.plot)) continue
    seen.add(row.plot)
    const {delivered, merged} = signals(row)
    if (delivered || merged) houses++
    completed += delivered
    merges += merged
  }
  // Real streets require the Worker’s distinct-account check. Fictional
  // streets have no account information and keep their authored behaviour.
  const quorum = rows.every(row => row.quorum !== false)
  const festival = quorum && houses >= 3 && (completed >= 25 || merges >= 5)
  return {festival, completed, merges, houses}
}

export function streetNote(row) {
  const {delivered, merged, crane} = signals(row)
  const bits = []
  if (crane) bits.push('New HQ · crane on site')
  if (delivered) bits.push('Van · ' + delivered + ' successful run' + (delivered === 1 ? '' : 's'))
  if (merged) bits.push('Fireworks · ' + merged + ' merged PR' + (merged === 1 ? '' : 's'))
  return bits.join('   /   ')
}

export const festivalRule = 'A festival lights up the city when HQs from at least 3 different accounts share a combined 25 successful runs or 5 merged PRs. Automation runs are per HQ. GitHub totals count once per account.'
export const featured = [
  { activity: { completed: 14, merges: 2 }, accepts: true },
  { newHere: true, activity: { completed: 8 }, accepts: true },
  { activity: { completed: 6, ocMerges: 3 }, accepts: true },
  { accepts: true }, { accepts: false }, { accepts: false },
]
