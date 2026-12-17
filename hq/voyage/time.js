// Virtual locations only. Never infer a visitor's time zone or location.
export const zones = [
  'Europe/London', 'Europe/London', 'Europe/London',
  'America/New_York', 'America/Los_Angeles', 'America/Chicago',
  'Asia/Tokyo', 'Asia/Tokyo', 'Asia/Tokyo',
  'America/Sao_Paulo', 'America/Sao_Paulo', 'America/Manaus',
  'Europe/Berlin', 'Europe/Berlin', 'Europe/Berlin',
  'Asia/Kolkata', 'Asia/Kolkata', 'Asia/Kolkata',
  'Australia/Sydney', 'Australia/Melbourne', 'Australia/Perth',
  'America/Toronto', 'America/Vancouver', 'America/Toronto',
  'Europe/Paris', 'Europe/Paris', 'Europe/Paris',
  'Africa/Johannesburg', 'Africa/Johannesburg', 'Africa/Johannesburg',
  'Africa/Nairobi', 'Africa/Nairobi', 'Africa/Nairobi',
  'Europe/Madrid', 'Europe/Madrid', 'Europe/Madrid',
  'Asia/Seoul', 'Asia/Seoul', 'Asia/Seoul',
  'America/Mexico_City', 'America/Mexico_City', 'America/Monterrey',
  'Asia/Jakarta', 'Asia/Jakarta', 'Asia/Jakarta',
  'Pacific/Auckland', 'Pacific/Auckland', 'Pacific/Auckland',
  'Africa/Cairo', 'Africa/Cairo', 'Africa/Cairo',
  'Europe/Stockholm', 'Europe/Stockholm', 'Europe/Stockholm',
]
const formats = new Map()
export function reading(zone, time) {
  if (!formats.has(zone)) formats.set(zone, new Intl.DateTimeFormat('en-GB', {
    timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'short', day: 'numeric',
    weekday: 'short', hour: '2-digit', minute: '2-digit',
  }))
  const { weekday, day, month, year, hour, minute } =
    Object.fromEntries(formats.get(zone).formatToParts(time).map(({ type, value }) => [type, value]))
  return { clock: hour + ':' + minute, date: [weekday, day, month].join(' '), year }
}

// Search actual instants, including DST changes and non-integral offsets.
// All atlas zones have minute offsets divisible by 15. Strictly future.
export function nextMorning(zone, now) {
  const step = 15 * 60000
  const start = Math.floor(now / step) * step
  for (let n = 1; n <= 108; n++) {
    const instant = start + n * step
    if (reading(zone, instant).clock === '09:00') return instant
  }
  throw new RangeError('No local morning found')
}

export function handoverText(place, instant) {
  const zone = zones[place.key]
  const there = reading(zone, instant)
  const home = reading(zones[0], instant)
  return [
    'Help me plan a one-off OpenClaw handover for ' + place.name + ' at ' + there.clock +
      ' on ' + there.date + ' ' + there.year + ' (' + zone + ').',
    'That is ' + home.clock + ' in London on ' + home.date + ' ' + home.year +
      ' (' + new Date(instant).toISOString() + '). Check the date is still in the future.',
    'Follow AGENTS.md in brokemac79/claw-world on main. Use only the fictional demo. ' +
      'Run npm run --silent brief -- --demo to preview the format. Stop any demo you started.',
    'Return a simulated summary of gateway health, counts, failed runs and waiting decisions. ' +
      'Omit identifiers and links. Do not schedule, send, retry or access private data.',
  ].join(' ')
}
