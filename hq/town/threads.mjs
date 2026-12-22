import { randomBytes, randomUUID } from 'node:crypto'
import { cardDetails, controlOrigin } from './thread-card.mjs'
import { threadRows, transcript } from './thread-data.mjs'
import { matches } from '../atelier/connect.js'
import { consume } from './thread-ticket.mjs'
import { profileGateway } from './thread-rpc.mjs'
import { reviewRoom } from './review.mjs'
import { privateRoute, plain, requireDesk as check, strict, secret } from './thread-http.mjs'

const rooms =
  'engineering agents mailroom library scheduler home servers gateway research comms studio satellite weather infrastructure power storage maintenance'.split(
    ' ',
  )
const localRoom = (key) => /^agent:[\w-]+:clawworld:([a-z]+):[0-9a-f-]{36}$/.exec(key)?.[1]
function group(row) {
  const tagged = localRoom(row.key)
  if (rooms.includes(tagged)) return tagged
  if (row.key.includes(':cron:')) return 'scheduler'
  const hints = matches(row.title)
  if (hints.length !== 1) return 'agents'
  const hint =
    { post: 'mailroom', news: 'mailroom', recording: 'studio', archives: 'library', shopping: 'engineering' }[
      hints[0]
    ] || hints[0]
  return rooms.includes(hint) ? hint : 'agents'
}
function canReply(row, raw) {
  const ownChat = rooms.includes(localRoom(row.key)) || /^agent:[\w-]+:(main|dashboard:[\w-]+)$/.test(row.key)
  return !!(
    ownChat &&
    row.sessionId &&
    row.updatedAt &&
    ['finished', 'failed', 'idle'].includes(row.status) &&
    raw.kind === 'direct' &&
    raw.sharingRole === 'owner' &&
    raw.createdVia === 'operator' &&
    !raw.isBackground &&
    !raw.archived &&
    !raw.sendDisabledReason &&
    !raw.permissionModePending &&
    !raw.hasActiveRun &&
    !raw.activeRunIds?.length &&
    !raw.parentSessionKey &&
    !raw.spawnedBy &&
    !raw.deliveryContext?.to &&
    !raw.lastTo &&
    !raw.origin?.to &&
    [raw.lastChannel, raw.channel, raw.deliveryContext?.channel, raw.origin?.provider].every(
      (v) => !v || v === 'webchat',
    ) &&
    (!raw.effectiveCommunication || raw.effectiveCommunication.send === 'always')
  )
}

export function createDesk({ target, gateway = profileGateway(), verify = consume }) {
  const boot = randomBytes(16).toString('hex')
  const profile = target.label || 'Default profile'
  let session,
    until,
    timer,
    pending,
    review,
    inFlight = false,
    agents = [],
    rows = new Map(),
    seen = new Map()
  const close = () => {
    clearTimeout(timer)
    session = pending = undefined
    rows.clear()
    seen.clear()
    agents = []
    review?.close()
    review = undefined
    gateway.stop()
  }
  function auth(key) {
    check(session && key === session && Date.now() < until, 'Pair this tab with your private HQ.', 401)
  }
  function find(id) {
    const r = rows.get(id)
    check(r && r.sessionId, 'Thread changed or unavailable. Refresh your list.', 409)
    return r
  }
  const from = async (key) => {
    const all = await gateway.call('agents.list', {})
    auth(key)
    const ids = all.agents
      .map((a) => a?.id)
      .filter((v) => typeof v === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}$/.test(v))
    const reply = await gateway.call('sessions.list', {
      limit: 100,
      includeDerivedTitles: true,
      includeLastMessage: false,
      includeActivitySummary: true,
    })
    auth(key)
    check(
      Array.isArray(reply?.sessions) && !reply.stale && !reply.error,
      'Could not refresh this profile.',
      502,
    )
    const details = cardDetails(reply)
    const native = !!controlOrigin(process.env.HQ_CONTROL_UI_ORIGIN)
    const next = new Map(),
      list = []
    for (const row of threadRows(reply)) {
      const raw = reply.sessions.find((v) => v?.key === row.key)
      if (
        !row.sessionId ||
        !ids.includes(row.agent) ||
        raw.workspaceReadDisabledReason ||
        raw.hiddenFromInvolvingMe
      )
        continue
      const tagged = localRoom(row.key)
      const room = group(row)
      const old = Array.from(rows.values()).find((r) => r.key === row.key && r.sessionId === row.sessionId)
      let started = seen.get(row.key)
      if (started?.sessionId && started.sessionId !== row.sessionId) {
        seen.delete(row.key)
        started = null
      }
      const id = old?.id || (started && !started.sessionId ? started.id : null) || secret()
      const busy =
        started &&
        started.at > Date.now() - 45000 &&
        row.updatedAt <= started.before &&
        row.status !== 'active'
      if (!busy) seen.delete(row.key)
      const title =
        row.title === 'Untitled thread'
          ? started?.title ||
            old?.title ||
            (tagged ? room[0].toUpperCase() + room.slice(1) + ' chat' : 'Chat · ' + row.agent)
          : row.title
      const { control, ...extra } = details(row, raw)
      const card = {
        ...extra,
        ...(native && control ? { control } : {}),
        id,
        title,
        room,
        agent: row.agent,
        updatedAt: row.updatedAt,
        status: busy ? 'waiting' : row.status,
        reply: !busy && canReply(row, raw),
      }
      next.set(id, { ...card, key: row.key, sessionId: row.sessionId })
      list.push(card)
    }
    for (const [addr, p] of seen) {
      if (p.at < Date.now() - 45000) {
        seen.delete(addr)
        continue
      }
      if (!next.has(p.id))
        list.unshift({
          id: p.id,
          title: p.title,
          room: p.room,
          agent: p.agent,
          updatedAt: p.at,
          activityAt: p.at,
          createdAt: p.at,
          kind: 'chat',
          status: 'waiting',
          reply: false,
          starting: true,
        })
    }
    rows = next
    agents = ids
    return { agents, rows: list, profile, more: !!reply.hasMore }
  }
  async function handle(o, key) {
    const fields = (...keys) => strict(o, ['action', ...keys])
    if (o.action === 'pair') {
      fields('code')
      check(verify(boot, o.code), 'Code invalid or expired. Use your own terminal to get a fresh one.', 401)
      close()
      session = secret()
      until = Date.now() + 3600000
      timer = setTimeout(close, 3600000).unref()
      return { token: session, profile, until, serverTime: Date.now() }
    }
    auth(key)
    switch (o.action) {
      case 'lock':
        fields()
        close()
        return {}
      case 'list':
        fields()
        return from(key)
      case 'history': {
        fields('id')
        const row = find(o.id)
        const data = await gateway.call('chat.history', { sessionKey: row.key, limit: 100 })
        auth(key)
        check(
          data?.sessionId === row.sessionId &&
            find(o.id).sessionId === row.sessionId &&
            Array.isArray(data.messages),
          'This thread changed. Refresh before opening it.',
          409,
        )
        return { messages: transcript(data) }
      }
      case 'prepare': {
        fields('id', 'agent', 'room', 'text')
        const text = plain(o.text, 3000)
        check(
          !/^(?:\/|!|(?:stop|abort|cancel|halt|pause|exit|interrupt|esc|quit|never mind|stop now)[.! ]*$)/i.test(
            text,
          ),
          'Use a regular chat message. Run commands in OpenClaw.',
        )
        check(!inFlight && agents.includes(o.agent) && rooms.includes(o.room))
        const r = o.id === '' ? null : find(o.id)
        check(
          !r || (r.reply && o.agent === r.agent && o.room === r.room),
          'Follow this run or start a new chat instead.',
          409,
        )
        const ticket = secret()
        pending = { ticket, row: r, agent: o.agent, room: o.room, text, expires: Date.now() + 60000 }
        return { ticket, text, profile, agent: o.agent, room: o.room, title: r?.title || 'New thread' }
      }
      case 'submit': {
        fields('ticket')
        const p = pending
        check(
          p && p.ticket === o.ticket && p.expires > Date.now() && !inFlight,
          'Review this message again.',
          409,
        )
        pending = null
        inFlight = true
        try {
          const { row, agent, room, text } = p
          await from(key)
          auth(key)
          check(agents.includes(agent) && p.expires > Date.now(), 'Review your target again.', 409)
          if (row) {
            const live = find(row.id)
            check(
              live.reply &&
                live.agent === agent &&
                live.room === room &&
                live.title === row.title &&
                live.updatedAt === row.updatedAt &&
                live.key === row.key &&
                live.sessionId === row.sessionId,
              'The thread changed. Read the latest reply first.',
              409,
            )
          }
          const sessionKey = row?.key || 'agent:' + agent + ':clawworld:' + room + ':' + randomUUID()
          const id = row?.id || secret()
          const idempotencyKey = randomUUID()
          const result = await gateway.call('chat.send', {
            sessionKey,
            ...(row ? { sessionId: row.sessionId } : {}),
            message: text,
            deliver: false,
            idempotencyKey,
          })
          auth(key)
          check(
            result?.status === 'started' && typeof result.runId === 'string' && result.runId.length,
            'OpenClaw did not confirm a new run. Check the thread before trying again.',
            502,
          )
          const title =
            row?.title || threadRows({ sessions: [{ key: sessionKey, label: text }] })[0]?.title || 'New chat'
          seen.set(sessionKey, {
            at: Date.now(),
            before: row?.updatedAt || 0,
            sessionId: row?.sessionId,
            id,
            agent,
            room,
            title,
          })
          return { id }
        } finally {
          inFlight = false
        }
      }
      case 'review': {
        fields('text')
        check(!review || review.expired(), 'End the current review first.', 409)
        const fresh = await reviewRoom(o.text)
        try {
          auth(key)
          check(!review || review.expired(), 'Review already open.', 409)
          review = fresh
          return review.view()
        } catch (e) {
          fresh.close()
          throw e
        }
      }
      case 'reviewState':
        fields()
        return { review: review && !review.expired() ? review.view() : null }
      case 'comment':
        fields('text')
        check(review && !review.expired(), 'Review ended.', 410)
        review.comment(o.text)
        return review.view()
      case 'endReview':
        fields()
        review?.close()
        review = null
        return {}
      default:
        check(false)
    }
  }
  return { boot, handle, close, route: (origin) => privateRoute(origin, handle) }
}
