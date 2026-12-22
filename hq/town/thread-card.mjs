import { threadRows } from './thread-data.mjs'

// Deployment setting only. Never derive destinations from chat or profile data.
export function controlOrigin(input) {
  if (!input) return ''
  try {
    const u = new URL(input)
    if (u.pathname !== '/' || u.search || u.hash || u.username || u.password) return ''
    if (
      u.protocol === 'https:' ||
      (u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname))
    )
      return u.origin
  } catch {}
  return ''
}

const stamp = (n) => (Number.isSafeInteger(n) && n > 0 && n <= 8640000000000000 ? n : 0)
const uuid = (key) =>
  key
    .match(/([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i)?.[1]
    .replaceAll('-', '')
    .toLowerCase()
function person(raw) {
  // Treat labels as untrusted text. Never substitute a login, recipient or actor ID.
  const actor = raw.owner?.actor
  if (!actor || typeof actor.label !== 'string' || actor.label === actor.id || actor.label.includes('@'))
    return ''
  const safe = threadRows({ sessions: [{ key: raw.key, sessionId: raw.sessionId, label: actor.label }] })[0]
    ?.title
  return safe && safe !== 'Untitled thread' && safe !== '[redacted]' ? safe.slice(0, 48) : ''
}

// OpenClaw Control uses a compact UUID reference for ordinary conversations.
// A truncated list, ambiguous route, or a channel address falls back to Sessions.
export function cardDetails(reply) {
  const counts = new Map()
  const addresses = new Set()
  for (const r of reply.sessions) {
    if (typeof r?.key !== 'string') continue
    addresses.add(r.key.toLowerCase())
    const ref = uuid(r.key)
    if (ref) counts.set(ref, (counts.get(ref) || 0) + 1)
  }
  return (row, raw) => {
    const createdAt = stamp(raw.createdAt)
    const activityAt =
      Math.max(stamp(raw.lastActivityAt), stamp(raw.lastInteractionAt)) || row.updatedAt || createdAt
    const key = row.key.toLowerCase(),
      agent = row.agent.toLowerCase()
    const own = key.startsWith('agent:' + agent + ':') && /^[a-z0-9][\w-]{0,63}$/.test(agent)
    const main = own && key === 'agent:' + agent + ':main' && raw.isMain !== false
    const channel =
      raw.kind === 'group' ||
      raw.kind === 'channel' ||
      [raw.lastChannel, raw.channel, raw.deliveryContext?.channel, raw.origin?.provider].some(
        (v) => v && v !== 'webchat',
      ) ||
      !!(raw.deliveryContext?.to || raw.lastTo || raw.origin?.to)
    const scheduled = /^agent:[\w-]+:cron:/.test(key) || raw.createdVia === 'cron'
    const helper = key.includes(':subagent:') || !!raw.spawnedBy
    const direct = own && /^agent:[\w-]+:(dashboard|clawworld):/.test(key)
    const kind = scheduled
      ? 'automation'
      : helper
        ? 'helper'
        : main || direct
          ? 'chat'
          : channel
            ? 'channel'
            : 'other'
    const ref = own && uuid(key)
    const unique =
      ref && !reply.hasMore && counts.get(ref) === 1 && !addresses.has('agent:' + agent + ':' + ref)
    const control = main
      ? '/chat/' + agent
      : unique && !channel && (direct || helper || scheduled)
        ? '/chat/' + agent + '/' + ref
        : ''
    return {
      activityAt,
      createdAt,
      kind,
      pinned: raw.pinned === true,
      unread: raw.unread === true,
      archived: raw.archived === true,
      snoozed: stamp(raw.snoozedUntil) > Date.now(),
      owner: person(raw),
      control,
    }
  }
}
