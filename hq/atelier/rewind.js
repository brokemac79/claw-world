import { destinations } from './shift.js'

function reading(rows) {
  const first = rows[0]
  const mixed = rows.some(r => r.result !== first.result)
  const result = mixed ? null : first?.result
  const state = result === 'error' ? 'error' : result === 'ok' ? 'completed' : 'idle'
  const label = !first ? 'No finish yet' : mixed ? 'Mixed finishes'
    : result === 'error' ? 'Failed' : result === 'ok' ? 'Completed'
    : result === 'skipped' ? 'Skipped' : 'Unknown result'
  // A shared room can agree on execution without agreeing on delivery.
  const receipt = first?.delivery
  const agreed = ['delivered', 'not-delivered', 'not-requested'].includes(receipt) &&
    rows.every(r => r.delivery === receipt)
  return {
    state, mode: state, label, active: 0, incident: state === 'error',
    headline: rows.length === 1 && typeof first.name === 'string' ? first.name : label,
    top: first && !mixed ? {
      id: rows.length === 1 ? first.id : 'finishes:' + first.end,
      at: first.end, delivery: agreed ? receipt : null,
    } : null,
    jobs: [], staff: [], signals: {},
  }
}

export function rewind(rows, rooms) {
  const steps = []
  const tracks = new Map(rooms.filter(room => !room.hidden).map(room => [room, []]))
  for (const row of [...rows].sort((a, b) => a.end - b.end)) {
    let step = steps.at(-1)
    if (!step || step.time !== row.end) {
      step = { time: row.end, rows: [], rooms: [] }
      steps.push(step)
    }
    step.rows.push(row)
    const index = steps.length - 1
    for (const room of destinations(row, rooms)) {
      const track = tracks.get(room)
      if (track.at(-1)?.index !== index) {
        track.push({ index, rows: [] })
        step.rooms.push(room)
      }
      track.at(-1).rows.push(row)
    }
  }

  // Seek independently of the previous frame. Index -1 is the quiet building.
  function at(index) {
    const frame = new Map()
    for (const [room, track] of tracks) {
      let lo = 0, hi = track.length
      while (lo < hi) {
        const mid = Math.floor((lo + hi) / 2)
        if (track[mid].index <= index) lo = mid + 1
        else hi = mid
      }
      frame.set(room, reading(track[lo - 1]?.rows ?? []))
    }
    return frame
  }
  return { steps, at }
}
