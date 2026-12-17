import { reading, zones } from './time.js'

export const slot = 30 * 60_000

// Test actual half-hour instants, so repeated and skipped local hours have
// the right UTC offset. All 54 atlas cities have whole or half-hour offsets.
export function office(zone, instant) {
  const { clock, date } = reading(zone, instant)
  return !/^(Sat|Sun)/.test(date) && clock >= '09:00' && clock < '17:00'
}

export function handoverWindow(from, to, now) {
  const begin = Math.floor(now / slot) * slot + slot
  let morning
  for (let i = 0; i < 7 * 48; i++) {
    const at = begin + i * slot
    if (!office(to, at)) continue
    if (!morning && reading(to, at).clock === '09:00') morning = at
    if (office(from, at)) return { at, shared: true }
  }
  // Even when no two shifts meet, an agent can prepare an asynchronous handover.
  return { at: morning, shared: false }
}

export function upcoming({ at, next }) {
  if (!Array.isArray(next)) return null
  const slots = new Map()
  for (const t of next) {
    if (!Number.isSafeInteger(t) || t <= at || t > at + 24 * 3600_000) continue
    const minute = Math.floor(t / 60000) * 60000
    slots.set(minute, (slots.get(minute) || 0) + 1)
  }
  return [...slots].sort(([a], [b]) => a - b)
}

// Only city choices and the independently selected half-hour slot go into this
// request. Copy never includes schedule times, owner data, hosts or links.
export function planText(from, to, at) {
  const fmt = place => {
    const zone = zones[place.key], { clock, date, year } = reading(zone, at)
    return place.name + ' ' + clock + ' on ' + date + ' ' + year + ' (' + zone + ')'
  }
  return [
    'Help me prepare a one-off handover from ' + fmt(from) + ' to ' + fmt(to) +
      '. Check both times against ' + new Date(at).toISOString() + ' and confirm it is still in the future.',
    'From my running private Claw World checkout, follow AGENTS.md and run npm run --silent brief once now.' +
      ' If private HQ is unavailable or stale, stop and say so.',
    'Draft a short handover here using only current gateway health and counts of failures and waiting decisions.' +
      ' Mark unknowns and say when you checked. Do not predict future results.',
    'Omit names, IDs, logs and links. Do not schedule, send, retry or change anything.',
  ].join(' ')
}
