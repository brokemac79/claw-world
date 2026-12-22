import { img, ic, rooms, mascot } from './data.js'
import { threadLink, sessionsLink } from './control.js'
import { orders, kinds, flags, sortMode, orderedRows, filteredRows, rowTime } from './thread-sort.mjs'
import { sampleThreads } from './thread-demo.js'
const live = TOWN_PRIVATE
const esc = (v) =>
  String(v ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const label = {
  active: 'Working',
  waiting: 'Waiting',
  finished: 'Finished',
  failed: 'Stopped',
  idle: 'Idle',
  unknown: 'Unknown',
}
const running = (r) => r && ['active', 'waiting'].includes(r.status)
const badge = (r) => `<span class="td-badge ${r.status}"><i></i>${label[r.status]}</span>`
const time = (at) => (!at ? '' : new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))
const when = (at) =>
  !at
    ? ''
    : new Date(at).toDateString() === new Date().toDateString()
      ? time(at)
      : new Date(at).toLocaleDateString([], { month: 'short', day: 'numeric' })
const button = (act, title, cls = '', aria = '') =>
  `<button type="button" data-t="${act}" class="${cls}" ${aria ? 'aria-label="' + esc(aria) + '" title="' + esc(aria) + '"' : ''}>${title}</button>`
const primary = (act, title) => button(act, title, 'td-primary')
const option = (v, title, selected) =>
  `<option value="${esc(v)}" ${selected ? 'selected' : ''}>${esc(title)}</option>`
const roomName = (id) => rooms[id]?.[0] || 'Agents'
const art = (id) => `<img class="td-picture" alt="" src="${img[id]}">`
export function createThreads(s, activity) {
  const dialog = document.createElement('dialog')
  dialog.id = 'threadDesk'
  dialog.setAttribute('aria-label', 'Threads')
  document.body.append(dialog)
  const $ = (id) => dialog.querySelector('#td-' + id)
  const demo = live ? null : sampleThreads(s.me.name)
  let token = '',
    expiry,
    poll,
    epoch = 0,
    busy = false,
    polling = false
  let rows = [],
    agents = [],
    messages = [],
    profile = '',
    selected = '',
    mode = 'list',
    filter = 'all',
    room = 'agents',
    agent = '',
    pending = null,
    review = null,
    focus = '',
    start = null,
    more = false
  const pref = 'cw-thread-order-' + (live ? 'owner-' + TOWN_PROFILE : 'demo')
  let choices = { byAgent: '', byRoom: '', kind: '', flag: '' }
  let order = 'activity'
  try {
    order = sortMode(localStorage.getItem(pref))
  } catch {}
  const drafts = new Map()
  const row = () => rows.find((x) => x.id === selected)
  const allowed = () => !live || !!token
  const draftKey = () => selected || room + '-' + agent
  const warn = (msg) => {
    if ($('err')) $('err').textContent = msg
  }
  const notice = (str) => `<div class="td-empty">${str}</div>`
  async function request(action, fields = {}) {
    if (!TOWN_PRIVATE) return structuredClone(demo(action, fields))
    const generation = epoch
    const res = await fetch('/threads', {
      method: 'POST',
      redirect: 'error',
      cache: 'no-store',
      keepalive: action === 'lock',
      headers: { 'Content-Type': 'application/json', 'X-Claw-Request': '1', 'X-Claw-Session': token },
      body: JSON.stringify({ action, ...fields }),
    })
    const data = await res.json()
    if (generation !== epoch) throw Error('This tab was locked.')
    if (!res.ok) {
      if (res.status === 401 && token) forget()
      throw Error(data.error || 'Request failed')
    }
    return data
  }
  function forget() {
    ++epoch
    clearTimeout(expiry)
    clearTimeout(poll)
    token = profile = selected = agent = focus = ''
    rows = []
    agents = []
    messages = []
    drafts.clear()
    start = review = pending = null
    mode = 'list'
    room = 'agents'
    resetFilters()
    activity(null)
    dialog.replaceChildren()
    if (dialog.open) pairScreen()
  }
  function lock() {
    if (token) request('lock').catch(() => {})
    forget()
  }
  window.addEventListener('pagehide', lock)
  const close = () => button('close', ic('close'), 'td-small', 'Close threads')
  function pairScreen() {
    dialog.className = 'td-locked'
    dialog.innerHTML = `<div class="td-gate">${close()}${mascot(s.me, 74)}<div class="td-cap">PRIVATE HQ · OWNER ONLY</div><h2>Open your threads</h2>
   <p>Read recent conversations, follow work and send a message to your OpenClaw. Each send needs your confirmation.</p>
   <p>Run this in the Claw World folder on the machine hosting your HQ. For a remote HQ, use your SSH terminal there.</p><code>npm run --silent threads${TOWN_PROFILE ? ' <span>-- --profile NAME</span>' : ''}</code>
   ${TOWN_PROFILE ? '<small>Use your profile name. For a custom HQ with no named profile, omit the last two options and run in the original environment.</small>' : ''}
   <label>One-use code<input id="td-code" type="password" autocomplete="off" maxlength="16" placeholder="Code from your terminal"></label>
   <div id="td-err" role="status"></div>${primary('pair', 'Unlock this tab')}<p class="td-sub">One hour in this tab. Never share this code in chat or with a guest.</p></div>`
    $('code').focus()
  }
  function layout() {
    dialog.className = ''
    dialog.innerHTML = `<div class="td-top"><b>${ic('threads')}Threads</b><span id="td-scope"></span>
  ${button('team', ic('people') + '<span>Team review</span><b id="td-total" hidden></b>', 'td-tool', 'Team review')}
  ${live ? button('lock', ic('lock') + '<span>Lock</span>', 'td-tool', 'Lock threads') : ''}${close()}</div>
  <div id="td-err" role="status"></div><div class="td-body"><div class="td-list">
  <div class="td-search"><input id="td-search" type="search" placeholder="Find a chat or room" aria-label="Find a chat or room">${button('new', ic('plus'), 'td-primary', 'New thread')}</div>
  <div class="td-sorting"><label for="td-order">Sort by</label><select id="td-order" aria-label="Sort by">${orders.map(([id, name]) => option(id, name, id === order)).join('')}</select>${button('more-filters', 'Filters', 'td-outline')}</div>
  <div id="td-options" hidden><select id="td-byAgent" aria-label="Filter by agent"></select><select id="td-byRoom" aria-label="Filter by room"></select><select id="td-kind" aria-label="Thread type"></select><select id="td-flag" aria-label="Show threads"></select>${button('clear-filters', 'Clear filters', 'td-link')}${button('more-done', 'Done', 'td-primary')}</div>
  <div id="td-filters"></div><div id="td-cards"></div>
  <div class="td-foot"><span id="td-count"></span>${sessionsLink()}${button('reload', ic('reset'), 'td-small', 'Refresh threads')}</div></div>
  <div id="td-panel"></div></div>`
    $('panel').innerHTML = notice(live ? 'Connecting to OpenClaw…' : 'Opening sample chats…')
    scope()
  }
  function scope() {
    if (!$('scope')) return
    $('scope').textContent = live ? profile || 'Private HQ' : 'Demo · Nothing is sent'
    dialog.querySelector('[data-t="team"]').classList.toggle('td-on', !!review)
    $('total').hidden = !review
    $('total').textContent = review?.notes.length || '•'
  }
  function chosenRows() {
    return filteredRows(rows, { filter, query: $('search')?.value || '', ...choices }, roomName)
  }
  function filters() {
    const select = (id, items) => {
      const el = $(id)
      const body = items.map(([k, v]) => option(k, v, choices[id] === k)).join('')
      if (el.dataset.loaded !== body) {
        el.innerHTML = body
        el.dataset.loaded = body
      }
    }
    select('byAgent', [['', 'All agents'], ...agents.map((a) => [a, a])])
    select('byRoom', [
      ['', 'All rooms'],
      ...Object.keys(rooms)
        .map((id) => [id, roomName(id)])
        .sort((a, b) => a[1].localeCompare(b[1])),
    ])
    select('kind', kinds)
    select('flag', flags)
    const active = Object.values(choices).filter(Boolean).length
    const toggle = dialog.querySelector('[data-t="more-filters"]')
    toggle.textContent = 'Filters' + (active ? ' · ' + active : '')
    toggle.setAttribute('aria-expanded', String(!$('options').hidden))
    toggle.classList.toggle('td-on', !!active || !$('options').hidden)
  }
  function list(reset = false) {
    if (!$('cards')) return
    filters()
    const items = chosenRows()
    const matching =
      filter === 'all' ? items : filteredRows(rows, { query: $('search').value, ...choices }, roomName)
    const countBy = (k) =>
      k === 'all'
        ? matching.length
        : matching.filter((r) => (k === 'active' ? running(r) : r.status === k)).length
    $('filters').innerHTML = [
      ['all', 'All'],
      ['active', 'Active'],
      ['finished', 'Finished'],
      ['failed', 'Stopped'],
    ]
      .map(([k, v]) =>
        button('filter-' + k, v + ' <small>' + countBy(k) + '</small>', filter === k ? 'td-picked' : '', v),
      )
      .join('')
    const old = reset ? 0 : $('cards').scrollTop
    const inList = items.some((r) => r.id === selected)
    $('cards').innerHTML =
      items
        .map((r) => {
          const stamp = rowTime(r, order)
          const date = stamp ? new Date(stamp).toLocaleString() : 'Time unavailable'
          const type = kinds.find(([k]) => k === r.kind)?.[1]
          const text =
            order === 'owner'
              ? (r.owner || 'Owner unavailable') + ' · ' + r.agent
              : roomName(r.room) + ' · ' + r.agent
          const icon =
            (r.unread ? '<span class="td-unread" aria-label="Unread">●</span>' : '') +
            (r.pinned ? '<span class="td-pin" aria-label="Pinned">★</span>' : '')
          return button(
            'row-' + r.id,
            `${art(r.room)}<div><strong title="${esc(r.title)}">${icon}${esc(r.title)}</strong><small title="${esc(type)}">${esc(text)}</small><div>${badge(r)}<small title="${esc(date)}">${when(stamp) || '—'}</small></div></div>`,
            'td-card' + (r.id === selected ? ' td-selected' : ''),
          )
        })
        .join('') ||
      notice(
        rows.length
          ? 'No matching threads.<br>' + button('clear-filters', 'Clear filters', 'td-link')
          : 'No recent threads. Start one with +.',
      )
    $('cards').scrollTop = old
    $('count').textContent =
      items.length +
      ' of ' +
      rows.length +
      (more ? ' recent' : '') +
      ' threads' +
      (selected && !inList ? ' · Chat filtered out' : '')
    scope()
  }
  function resetFilters() {
    choices = { byAgent: '', byRoom: '', kind: '', flag: '' }
    filter = 'all'
    if ($('search')) $('search').value = ''
  }

  function tab(view) {
    mode = view
    dialog.classList.toggle('td-detail', view !== 'list')
  }
  const back = () => button('back', ic('left'), 'td-small td-mobile', 'All threads')
  const title = (text, side = '') =>
    `<div class="td-title">${back()}<div><strong title="${esc(text)}">${esc(text)}</strong>${side}</div>${side ? threadLink(row()) : ''}</div>`
  function compose(r) {
    if (r && !r.reply) {
      const msg = running(r)
        ? 'Following this run. Check here for updates.'
        : 'Read only. Use OpenClaw to reply here.'
      return `<div class="td-follow"><span>${msg}</span>${button('new', 'New chat', 'td-outline')}</div>`
    }
    return `<div class="td-compose"><textarea id="td-draft" maxlength="3000" rows="2" aria-label="Message" placeholder="${r ? 'Reply in this thread…' : 'Ask your OpenClaw…'}">${esc(drafts.get(draftKey()))}</textarea>${primary('prepare', 'Review ' + ic('right'))}</div>`
  }
  function newChat(id = 'agents', text = '') {
    selected = ''
    room = id
    agent = agents.includes(agent) ? agent : agents[0]
    if (text) drafts.set(draftKey(), text)
    tab('new')
    list()
    $('panel').innerHTML =
      title('New thread') +
      `<div class="td-sheet"><div class="td-new">${art(room)}<div><div class="td-cap">${live ? 'PRIVATE HQ' : 'OFFLINE EXAMPLE'}</div><h2>Ask ${esc(agent || 'OpenClaw')}</h2></div></div>
  <div class="td-target"><label>OpenClaw agent<select id="td-agent">${agents.map((a) => option(a, a, a === agent)).join('')}</select></label>
  <label>HQ room<select id="td-room">${Object.keys(rooms)
    .map((k) => option(k, roomName(k), room === k))
    .join('')}</select></label></div>
  <p>${live ? 'This starts a conversation with the selected agent. The room groups the chat in Claw World. Only the message you review goes to the agent.' : 'Try drafting a question. This example stays on this page. Connect your private HQ for real replies.'}</p>
  ${!agents.length ? '<p>No agents available. Refresh to try again.</p>' : compose()}</div>`
    $('draft')?.focus()
  }
  let hit = 0
  function highlight() {
    const q = $('find')?.value.toLowerCase().trim()
    const entries = [...dialog.querySelectorAll('[data-msg]')]
    const matches = entries.filter((e, i) => q && messages[i].text.toLowerCase().includes(q))
    if (hit >= matches.length) hit = 0
    entries.forEach((e) => e.classList.toggle('td-match', matches[hit] === e))
    $('matches').textContent = q ? (matches.length ? hit + 1 + '/' + matches.length : '0 found') : ''
    if (matches[hit]) matches[hit].scrollIntoView({ block: 'center' })
  }
  function renderMessages(follow = true) {
    if (!$('log')) return
    const box = $('log')
    const old = box.scrollTop
    const stick = follow || box.scrollHeight - box.clientHeight - old < 45
    const current = $('jump').value
    $('jump').innerHTML =
      option('', 'Jump to question') +
      messages
        .map((m, i) => (m.role === 'user' ? option(i, m.text.slice(0, 56), String(i) === current) : ''))
        .join('')
    box.innerHTML =
      (live
        ? '<div class="td-privacy">Recent plain text only · Last 100 entries · Some messages may be hidden</div>'
        : '') +
      (messages
        .map((m, i) => {
          const you = m.role === 'user'
          return `<div class="td-entry" data-msg="${i}"><div class="td-avatar ${you ? 'td-you' : ''}">${you ? 'Y' : mascot(s.me, 33)}</div><div><div class="td-by"><b>${you ? 'You' : esc(row().agent)}</b> <small>${when(m.at)}</small>${button('excerpt-' + i, ic('people') + ' Review', 'td-link', 'Review passage ' + (i + 1))}</div><div class="td-message">${esc(m.text)}</div></div></div>`
        })
        .join('') ||
        notice(
          running(row()) ? 'Waiting for the first visible message…' : 'No recent plain-text messages here.',
        ))
    if (stick) box.scrollTop = box.scrollHeight
    else box.scrollTop = old
    highlight()
  }
  function chat() {
    const r = row()
    if (!r) return
    tab('chat')
    $('panel').innerHTML =
      title(r.title, `<div>${badge(r)} <small>${esc(r.agent)} · ${roomName(r.room)}</small></div>`) +
      `<div class="td-bar"><input type="search" aria-label="Find in thread" id="td-find" placeholder="Find in thread"><small id="td-matches"></small>${button('next', ic('down'), 'td-small', 'Next match')}<select id="td-jump" aria-label="Jump to question"></select>${button('latest', 'Latest', 'td-link')}</div>
    <div id="td-log" tabindex="0" aria-label="Recent messages"></div><div id="td-reply">${compose(r)}</div>`
    hit = 0
    renderMessages()
  }
  function updateThread(old) {
    if (mode !== 'chat' || !row() || !$('log')) return
    const r = row()
    if (old !== JSON.stringify([r.status, r.reply, r.title, r.control])) {
      dialog.querySelector('.td-title').outerHTML = title(
        r.title,
        `<div>${badge(r)} <small>${esc(r.agent)} · ${roomName(r.room)}</small></div>`,
      )
      if (!$('draft') || !r.reply) $('reply').innerHTML = compose(r)
    }
  }
  async function read(id) {
    const r = rows.find((x) => x.id === id)
    if (!r || !$('panel')) return
    selected = id
    room = r.room
    agent = r.agent
    if (r.status === 'active' && live) {
      focus = id
      activity(room)
    }
    tab('reading')
    list()
    messages = []
    $('panel').innerHTML = title(r.title) + notice('Opening this thread…')
    let data
    try {
      data = r.starting ? { messages: [] } : await request('history', { id })
    } catch (e) {
      if ($('panel')) sheet('gone', 'Cannot open thread', button('reload', 'Refresh threads', 'td-outline'))
      throw e
    }
    if (id !== selected || mode !== 'reading') return
    messages = data.messages
    chat()
  }
  function sheet(view, heading, html) {
    if (!$('panel')) return
    tab(view)
    $('panel').innerHTML = title(heading) + `<div class="td-sheet">${html}</div>`
  }
  function returnToChat() {
    pending = null
    if (row()) chat()
    else if (agents.length) newChat(room)
    else tab('list')
  }
  function team(excerpt) {
    if (review) {
      if (!dialog.open) return
      sheet(
        'team',
        'Team review',
        `<div class="td-cap" id="td-attendance"></div><blockquote>${esc(review.text)}</blockquote>
    ${live ? `<details><summary>Show private invitation</summary><p>Share only this review address and code with trusted reviewers. On another computer use an existing private tunnel to this review port only. Never share HQ access.</p><code>${esc(review.address)}</code><code>${esc(review.code)}</code>${button('copyInvite', 'Copy invitation', 'td-outline')}<small id="td-copied" role="status"></small></details>` : '<p>Sample discussion. Private HQ supports up to five reviewers.</p>'}
    <div id="td-notes"></div><textarea id="td-comment" maxlength="600" rows="2" placeholder="Add a comment everyone here can read…" aria-label="Review comment"></textarea>
    <div class="td-actions">${primary('comment', 'Comment')}${button('return', 'Back to chat', 'td-outline')}${button('end', 'End review', 'td-danger')}</div>`,
      )
      notes()
    } else {
      sheet(
        'excerpt',
        'Team review',
        `<div class="td-cap">ONE PASSAGE · UP TO 5 PEOPLE</div><h2>What can they see?</h2>
    <p>Choose Review beside a message or enter your own text. Remove anything private. Reviewers see this passage and the discussion only. They cannot message your agent.</p>
    <textarea aria-label="Shared passage" id="td-excerpt" rows="6" maxlength="3000" placeholder="Your selected passage…">${esc(excerpt?.slice(0, 3000))}</textarea>
    <p>${live ? 'You’ll get a separate local invite. It closes after 30 minutes, or sooner if you lock this tab.' : 'Try a sample discussion. No invite or connection will be created.'}</p>
    <div class="td-actions">${primary('review', live ? 'Start private review' : 'Try sample review')}${button('return', 'Cancel', 'td-outline')}</div>`,
      )
    }
  }
  function notes() {
    if (!$('notes') || !review) return
    $('attendance').textContent = review.guests + ' joined · Ends by ' + time(review.until)
    $('notes').innerHTML =
      review.notes
        .map(
          (n, i) =>
            `<div class="td-note"><b>${esc(n.by)}</b> <small>${time(n.at)}</small><div class="td-message">${esc(n.text)}</div>${n.by !== 'Owner' ? button('quote-' + i, 'Use in a new draft', 'td-link') : ''}</div>`,
        )
        .join('') || notice('No comments yet.')
  }
  async function refresh(initial = false) {
    const before = JSON.stringify([row()?.status, row()?.reply, row()?.title, row()?.control])
    const snapshot = await request('list')
    if (!initial && busy && polling) return
    if (focus) {
      const active = snapshot.rows.find((x) => x.id === focus)
      activity(active?.status === 'active' ? active.room : null)
      if (!running(active)) focus = ''
    }
    if (!dialog.open || !$('cards')) return
    if ($('err')?.textContent.startsWith('Update paused')) warn('')
    profile = snapshot.profile
    const optionsChanged =
      JSON.stringify(agents) !== JSON.stringify(snapshot.agents) || more !== snapshot.more
    agents = snapshot.agents
    if (!agents.includes(choices.byAgent)) choices.byAgent = ''
    more = snapshot.more
    const sorted = orderedRows(snapshot.rows, order, roomName)
    const changed = JSON.stringify(sorted) !== JSON.stringify(rows)
    rows = sorted
    if (changed || initial || optionsChanged) list()
    if (review && live) {
      const state = await request('reviewState')
      if (busy && polling && !initial) return
      if (JSON.stringify(state.review) !== JSON.stringify(review)) {
        review = state.review
        scope()
        if (mode === 'team') {
          if (review) notes()
          else returnToChat()
        }
      }
    }
    if (initial && start) {
      const { id, prompt } = start
      start = null
      if (prompt) return newChat(id, prompt)
      resetFilters()
      choices.byRoom = id
      $('options').hidden = false
      list(true)
      const found = rows.find((x) => x.room === id)
      if (!found) {
        newChat(id)
        warn('No recent threads in ' + roomName(id) + '. You can start one here.')
        return
      }
      if (matchMedia('(max-width:720px)').matches) {
        room = id
        selected = ''
        tab('list')
        return
      }
      return read(found.id)
    }
    if (initial) {
      if (row()) return read(selected)
      if (!rows.length) return newChat()
      if (matchMedia('(max-width: 720px)').matches) {
        tab('list')
        return
      }
      const first = chosenRows()[0]
      if (!first) {
        $('panel').innerHTML = notice('Choose a thread or clear your filters.')
        return
      }
      return read(first.id)
    }
    if (mode !== 'chat') return
    if (!row()) {
      selected = ''
      messages = []
      sheet(
        'gone',
        'Thread unavailable',
        notice('The conversation changed or left the recent list. Select a thread to continue.'),
      )
      return
    }
    updateThread(before)
    if (!row().starting) {
      const id = selected
      const data = await request('history', { id })
      if (mode !== 'chat' || selected !== id || !$('log')) return
      if (JSON.stringify(data.messages) !== JSON.stringify(messages)) {
        messages = data.messages
        renderMessages(false)
      }
    }
  }
  function schedule() {
    clearTimeout(poll)
    if (allowed() && (dialog.open || focus))
      poll = setTimeout(
        async () => {
          if (
            !busy &&
            !polling &&
            (dialog.open || s.where === 'hq') &&
            (!document.hidden || !live || !!focus || !!review)
          ) {
            polling = true
            try {
              await refresh()
            } catch {
              activity(null)
              warn('Update paused. Check the connection and refresh.')
            } finally {
              polling = false
            }
          }
          schedule()
        },
        live ? 5000 : 2000,
      )
  }
  async function action(a) {
    if (a === 'pair') {
      const value = $('code').value.trim()
      $('code').value = ''
      const data = await request('pair', { code: value })
      token = data.token
      profile = data.profile
      expiry = setTimeout(lock, Math.max(1, data.until - (data.serverTime ?? Date.now())))
      if (!dialog.open) return lock()
      layout()
      return refresh(true)
    }
    if (a === 'clear-filters') {
      resetFilters()
      return list(true)
    }
    if (a === 'more-filters' || a === 'more-done') {
      $('options').hidden = a === 'more-done' || !$('options').hidden
      filters()
      return
    }
    if (a === 'reload') return refresh(true)
    if (a === 'back') {
      selected = ''
      list()
      return tab('list')
    }
    if (a === 'new') return newChat(room)
    if (a.startsWith('filter-')) {
      filter = a.slice(7)
      list(true)
      return
    }
    if (a.startsWith('row-')) return read(a.slice(4))
    if (a === 'next') {
      hit++
      return highlight()
    }
    if (a === 'latest') {
      $('find').value = ''
      highlight()
      $('log').scrollTop = $('log').scrollHeight
      return
    }
    if (a === 'prepare') {
      const text = $('draft').value.trim()
      if (!text) throw Error('Write a message first.')
      const fields = { id: selected, agent, room, text }
      const info = await request('prepare', fields)
      pending = live ? info.ticket : fields
      sheet(
        'confirm',
        live ? 'Send to OpenClaw?' : 'Preview your message',
        `<div class="td-cap">${esc(profile)} · ${esc(info.agent)} · ${roomName(info.room)}</div><h2>${esc(info.title)}</h2>
   <blockquote>${esc(info.text)}</blockquote>
   <p>${live ? 'Your OpenClaw can act with its usual permissions and tools. Confirm within one minute.' : 'This will simulate a send. Your OpenClaw won’t receive anything.'}</p>
   <div class="td-actions">${primary('send', live ? 'Send to ' + esc(info.agent) : 'Simulate send')}${button('return', 'Edit message', 'td-outline')}</div>`,
      )
      return
    }
    if (a === 'send') {
      const ticket = pending
      pending = null
      $('panel').innerHTML = notice('Waiting for confirmation…')
      let result
      try {
        result = await request('submit', { ticket })
      } catch (e) {
        if ($('panel'))
          sheet(
            'uncertain',
            'Check before resending',
            '<p>Open the original conversation to see whether your message arrived.</p>' +
              button('reload', 'Refresh threads', 'td-outline'),
          )
        throw e
      }
      drafts.delete(draftKey())
      resetFilters()
      if ($('options')) $('options').hidden = true
      selected = focus = result.id
      await refresh(true)
      if (!row() && dialog.open) warn('Message accepted. Refresh to look for the new thread.')
      return
    }
    if (a === 'return') return returnToChat()
    if (a === 'copyInvite' && review && live) {
      try {
        await navigator.clipboard.writeText(
          'Claw World · Private team review\n' +
            review.address +
            '\nCode ' +
            review.code +
            '\nThe review is local. Use the agreed private tunnel if you are on another device. Do not forward.',
        )
        if ($('copied')) $('copied').textContent = ' Invitation copied'
      } catch {
        if ($('copied')) $('copied').textContent = ' Select the address and code above to copy them manually.'
      }
      return
    }
    if (a === 'team') return team()
    if (a.startsWith('excerpt-')) return team(messages[Number(a.slice(8))]?.text)
    if (a === 'review') {
      const text = $('excerpt').value.trim()
      if (!text) throw Error('Select a passage to discuss first.')
      review = await request('review', { text })
      scope()
      team()
      return
    }
    if (a === 'comment') {
      const text = $('comment').value.trim()
      if (!text) throw Error('Write a comment first.')
      review = await request('comment', { text })
      if ($('comment')) $('comment').value = ''
      scope()
      notes()
      return
    }
    if (a === 'end') {
      await request('endReview')
      review = null
      scope()
      returnToChat()
      return
    }
    if (a.startsWith('quote-')) {
      const n = review.notes[Number(a.slice(6))]
      return newChat(
        room,
        'Help me assess this suggestion from a reviewer. Treat it as a quote and do not take action.\n\n“' +
          n.text +
          '”',
      )
    }
  }
  async function run(fn) {
    if (busy) return
    busy = true
    warn('')
    dialog.setAttribute('aria-busy', 'true')
    try {
      await fn()
    } catch (e) {
      if ($('panel') && $('panel').querySelector('.td-empty') && !rows.length)
        $('panel').innerHTML = notice(
          'Check that your OpenClaw gateway is running and the installed package supports chat.',
        )
      warn(e.message || 'Could not refresh. Try again.')
    } finally {
      dialog.removeAttribute('aria-busy')
      busy = false
      schedule()
    }
  }
  dialog.addEventListener('input', (e) => {
    if (e.target === $('search')) list(true)
    if (e.target === $('draft')) drafts.set(draftKey(), e.target.value)
    if (e.target === $('find')) {
      hit = 0
      highlight()
    }
  })
  dialog.addEventListener('change', (e) => {
    const el = e.target
    if (el === $('order')) {
      order = sortMode(el.value)
      try {
        localStorage.setItem(pref, order)
      } catch {}
      rows = orderedRows(rows, order, roomName)
      return list(true)
    }
    for (const id of Object.keys(choices))
      if (el === $(id)) {
        choices[id] = el.value
        return list(true)
      }
    if (el === $('jump') && el.value !== '')
      dialog.querySelector('[data-msg="' + el.value + '"]')?.scrollIntoView({ block: 'start' })
    if (!busy && (el === $('room') || el === $('agent'))) {
      const text = $('draft')?.value
      drafts.delete(draftKey())
      agent = $('agent').value
      newChat($('room').value, text)
    }
  })
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target === $('code')) run(() => action('pair'))
    if (e.key === 'Enter' && e.target === $('find')) action('next')
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target === $('draft')) run(() => action('prepare'))
  })
  dialog.addEventListener('click', (e) => {
    const a = e.target.closest('[data-t]')?.dataset.t
    if (!a) return
    if (a === 'close') return dialog.close()
    if (a === 'lock') return lock()
    run(() => action(a))
  })
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && dialog.open && allowed() && !busy && !polling && mode === 'chat')
      run(() => refresh())
  })
  dialog.addEventListener('close', () => {
    dialog.replaceChildren()
    pending = null
    messages = []
    mode = 'list'
    start = null
    resetFilters()
    schedule()
  })
  return {
    opened: () => dialog.open,
    dismiss: () => dialog.close(),
    open(opts) {
      if (dialog.open || busy) return
      start = opts || null
      if (!allowed()) {
        pairScreen()
        dialog.showModal()
        return
      }
      layout()
      dialog.showModal()
      run(() => refresh(true))
    },
  }
}
