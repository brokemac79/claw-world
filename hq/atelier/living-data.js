// Each reading is an observation at a point in time. Silence never means success.
export const day = 86400000
export const freshFor = 25000
const counts = ['sessions', 'helpers', 'waiting', 'queued']
export function readPulse(value) {
  const stamp = (n) => Number.isSafeInteger(n) && n >= 0 && n < 8640000000000000
  if (!value || !stamp(value.now) || !Array.isArray(value.samples) || value.samples.length > 8642)
    throw Error('Missing readings')
  let last = -1
  const samples = value.samples.map((row) => {
    if (!row || !stamp(row.at) || row.at <= last || row.at > value.now || row.at < value.now - day)
      throw Error('Invalid time')
    const at = row.at
    last = at
    if (row.unknown === true) return { at, unknown: true }
    if (row.unknown !== undefined) throw Error('Invalid status')
    if (
      counts.some((k) => !Number.isSafeInteger(row[k]) || row[k] < 0) ||
      row.sessions + row.helpers + row.queued > 100 ||
      row.waiting > row.sessions + row.helpers
    )
      throw Error('Invalid reading')
    const { sessions, helpers, queued, waiting } = row
    return { at, sessions, helpers, queued, waiting }
  })
  return { now: value.now, samples }
}
export function atTime(samples, time) {
  let lo = 0,
    hi = samples.length
  while (lo < hi) {
    const i = Math.floor((lo + hi) / 2)
    if (samples[i].at <= time) lo = i + 1
    else hi = i
  }
  const row = samples[lo - 1]
  return !row || row.unknown || time - row.at >= freshFor ? null : row
}
export function readout(row) {
  if (!row) return 'No reading'
  const items = []
  if (row.sessions) items.push(row.sessions + ' active ' + (row.sessions === 1 ? 'session' : 'sessions'))
  if (row.helpers) items.push(row.helpers + (row.helpers === 1 ? ' helper' : ' helpers'))
  if (row.queued) items.push(row.queued + ' queued')
  if (row.waiting) items.push(row.waiting + ' awaiting permission')
  return items.join(' · ') || 'Resting'
}
// Reduce a whole day into a narrow strip. Empty bins stay empty.
export function peaks(samples, start, end, n) {
  const bins = Array.from({ length: n }, () => null)
  for (const p of samples) {
    if (p.at < start || p.at > end || p.unknown) continue
    const k = Math.min(n - 1, Math.floor(((p.at - start) / Math.max(1, end - start)) * n)),
      b = bins[k]
    const active = p.sessions + p.helpers
    if (
      !b ||
      (p.waiting && !b.waiting) ||
      (Boolean(p.waiting) === Boolean(b.waiting) &&
        (active > b.active || (active === b.active && p.queued > b.queued)))
    )
      bins[k] = { active, at: p.at, waiting: p.waiting, queued: p.queued }
  }
  return bins
}
// Everything here describes invented neighbours. A presence-only plot has no activity field.
export function streetAt(hour) {
  const m = Math.floor(hour * 60)
  const open =
    (m >= 462 && m < 501) ||
    (m >= 550 && m < 658) ||
    (m >= 770 && m < 839) ||
    (m >= 926 && m < 1020) ||
    (m >= 1140 && m < 1284)
  const helpers =
    m >= 572 && m < 612
      ? 5
      : m >= 625 && m < 642
        ? 2
        : m >= 791 && m < 817
          ? 3
          : m >= 957 && m < 1007
            ? 4
            : m >= 1170 && m < 1195
              ? 1
              : 0
  return {
    sessions: Number(open) + Number(m >= 990 && m < 1014),
    helpers,
    waiting: Number(m >= 612 && m < 625),
    queued: Number(m >= 565 && m < 571),
  }
}
export function sampleDay() {
  const now = Date.UTC(2026, 11, 20)
  return {
    now,
    samples: Array.from({ length: 8641 }, (_, i) => ({ at: now - day + i * 10000, ...streetAt(i / 360) })),
  }
}
export function publicPlot(listing) {
  // Use only decorative settings chosen by the owner. Never derive the public
  // facade, worker count or lighting from the private sample history.
  return {
    alias: listing.alias,
    tint: listing.tint,
    style: listing.style,
    slot: listing.slot,
    state: 'recent',
    online: false,
  }
}
// Only preset names and four appearance choices can cross between installations.
// No identifiers, arbitrary text, contact information, links or activity fields.
export const signs = [
  'Ant',
  'Pip',
  'Nova',
  'Sunny',
  'Tango',
  'Bean',
  'Otis',
  'Ziggy',
  'Dot',
  'Fenn',
  'Ivy',
  'Maple',
  'Poppy',
  'Ash',
  'Jazz',
  'Pixel',
]
const codePattern = /^CW-([A-Z]{2,6})-([0-2])([0-4])([0-2])([0-3])$/
export function readDesign(value) {
  if (typeof value !== 'string' || value.length > 24) return null
  const match = codePattern.exec(value.trim().toUpperCase())
  if (!match) return null
  const [, name, style, tint, hat, cat] = match
  const alias = signs.find((k) => k.toUpperCase() === name)
  if (!alias) return null
  return { alias, style: +style, tint: +tint, hat: +hat, cat: +cat }
}
export function designCode({ alias, style, tint, hat, cat }) {
  const code = 'CW-' + alias.toUpperCase() + '-' + style + tint + hat + cat
  if (!readDesign(code)) throw Error('Invalid appearance')
  return code
}
export function savedFriends(codes) {
  const clean = []
  if (Array.isArray(codes))
    for (const code of codes.slice(0, 4)) {
      const friend = readDesign(code)
      if (friend && !clean.includes(designCode(friend))) clean.push(designCode(friend))
    }
  return clean
}
