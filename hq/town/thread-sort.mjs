export const orders = [
  ['activity', 'Last activity'],
  ['updated', 'Last updated'],
  ['created', 'Newest created'],
  ['oldest', 'Oldest created'],
  ['owner', 'Owner'],
  ['title', 'Title A–Z'],
  ['agent', 'Agent'],
  ['room', 'Room'],
  ['working', 'Working first'],
]
export const kinds = [
  ['', 'All types'],
  ['chat', 'Chats'],
  ['automation', 'Automations'],
  ['helper', 'Helpers'],
  ['channel', 'Channels'],
  ['other', 'Other'],
]
export const flags = [
  ['', 'All threads'],
  ['pinned', 'Pinned'],
  ['unread', 'Unread'],
  ['reply', 'Can reply'],
  ['archived', 'Archived'],
  ['snoozed', 'Snoozed'],
]
export function sortMode(value) {
  return orders.some(([k]) => k === value) ? value : 'activity'
}
export const rowTime = (row, mode) =>
  mode === 'created' || mode === 'oldest'
    ? row.createdAt
    : mode === 'updated'
      ? row.updatedAt
      : row.activityAt || row.updatedAt
const collate = new Intl.Collator('en', { sensitivity: 'base', numeric: true })
const alphabetical = (a, b) => (!a || !b ? Number(!!b) - Number(!!a) : collate.compare(a, b))
const byDate = (a, b, asc = false) => (!a || !b ? Number(!!b) - Number(!!a) : asc ? a - b : b - a)
const rank = (r) => ['active', 'waiting', 'failed', 'idle', 'finished'].indexOf(r.status)
const working = (r) => (rank(r) < 0 ? 6 : rank(r))
export function orderedRows(rows, mode, roomName = (id) => id) {
  mode = sortMode(mode)
  return [...rows].sort((a, b) => {
    let primary
    switch (mode) {
      case 'owner':
      case 'agent':
      case 'title':
        primary = alphabetical(a[mode], b[mode])
        break
      case 'room':
        primary = alphabetical(roomName(a.room), roomName(b.room))
        break
      case 'working':
        primary = working(a) - working(b)
        break
      default:
        primary = byDate(rowTime(a, mode), rowTime(b, mode), mode === 'oldest')
    }
    return (
      primary ||
      byDate(a.activityAt || a.updatedAt, b.activityAt || b.updatedAt) ||
      byDate(a.updatedAt, b.updatedAt) ||
      alphabetical(a.title, b.title) ||
      alphabetical(a.agent, b.agent) ||
      alphabetical(a.room, b.room) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
    )
  })
}
export function filteredRows(
  rows,
  { filter = 'all', query = '', byAgent = '', byRoom = '', kind = '', flag = '' } = {},
  roomName = (id) => id,
) {
  const q = query.trim().toLowerCase()
  return rows.filter(
    (r) =>
      (filter === 'all' ||
        (filter === 'active' ? ['active', 'waiting'].includes(r.status) : r.status === filter)) &&
      (!byAgent || r.agent === byAgent) &&
      (!byRoom || r.room === byRoom) &&
      (!kind || r.kind === kind) &&
      (!flag || (flags.some(([f]) => f === flag) && r[flag] === true)) &&
      [r.title, r.agent, roomName(r.room), r.owner].some((v) => v?.toLowerCase().includes(q)),
  )
}
