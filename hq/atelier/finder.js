import { definition } from './catalogue.js'
import { miniature } from './illustrated.js'
import { wings } from './wings.js'
import { attentionRoom } from './events.js'
import { scheduleName } from './incidents.js'

// Names are search terms, never destinations. Keep the exact room reference
// and the same wing and floor order used by the London lift.
const fold = value => value.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
export function directory({ rooms, definitions, ledger, data, stateName, priority, vacant, actions, evidence }) {
  const pages = wings(rooms)
  const entries = actions.map(([name, detail, icon, go, aliases = '', order], index) => ({
    name, detail, icon, go, aliases, group: 'Explore', order: order ?? (index < 3 ? 4 : 7),
  }))
  // One schedule can light several windows. Count the failure once, even if
  // the affected job has no visible room or another job leads its room.
  const names = new Map(), groups = new Map()
  for (const job of ledger.jobs) {
    if (!groups.has(job.name)) groups.set(job.name, [])
    groups.get(job.name).push(job)
  }
  for (const siblings of groups.values()) for (const job of siblings)
    names.set('job:' + job.id, scheduleName(siblings, job))
  const label = key => names.get(key) || ledger.sources.get(key)?.label
  for (const event of ledger.events) {
    if (!event.keys.includes('faults')) continue
    const key = event.keys.find(k => k.startsWith('job:'))
    if (!names.has(key)) continue
    const room = attentionRoom(rooms, event)
    entries.push({
      name: label(key), detail: (room?.name || 'Front desk') + ' · Run history',
      design: room && definition(room.type, definitions).design, icon: '!',
      aliases: 'error failed failure job schedule needs attention', state: 'error', tag: 'Failed',
      group: 'Issues', order: 1, go: () => evidence(key),
    })
  }
  pages.forEach(({ decks }, index) => {
    for (const { title, rooms: floor, floor: level } of decks) {
      floor.forEach((room, i) => {
        const { state, missing, top } = data(room)
        const { design, name } = definition(room.type, definitions)
        const work = room.sources.map(label).filter(Boolean)
        const lead = room === priority?.room
        const failed = top?.keys.includes('faults')
        const gateway = top?.id === 'health'
        const first = top && (failed || gateway || state === 'pending') && attentionRoom(rooms, top) === room
        const tag = (failed ? 'See issue' : stateName(state)) +
          (missing && top ? ' · partial' : '')
        const place = [title]
        if (room.name !== name) place.push(name)
        if (pages.length > 1) place.push('Wing ' + (index + 1))
        if (floor.some(other => other !== room && fold(other.name) === fold(room.name)))
          place.push('Room ' + (i + 1))
        entries.push({
          group: 'Rooms', room, design, state, name: room.name, work, tag,
          aliases: [name, state, 'floor ' + level, level === 0 ? 'ground' : '',
            failed ? 'failure error needs attention' : '', lead ? 'priority' : ''].join(' '),
          detail: place.join(' · '),
          order: first && gateway ? 0 : first && state === 'pending' ? 2 : 5,
        })
      })
    }
  })
  for (const source of vacant) {
    const kind = source.key.startsWith('job:') ? 'Schedule' : source.key.startsWith('agent:') ? 'Agent' : 'Feed'
    const hidden = rooms.some(r => r.hidden && r.sources.includes(source.key))
    entries.push({
      group: 'Unassigned', source, name: label(source.key) || kind, icon: '↗', order: 8,
      detail: kind + (hidden ? ' · Hidden room only' : ' · No direct room'), aliases: kind === 'Schedule' ? 'job' : '',
    })
  }
  return entries.sort((a, b) => a.order - b.order)
}

export function matches(entries, query, group = 'All') {
  const words = fold(query).trim().split(/\s+/).filter(Boolean)
  const results = []
  for (const entry of entries) {
    if (group !== 'All' && entry.group !== group) continue
    const name = fold(entry.name)
    const base = fold([name, entry.group, entry.detail, entry.tag, entry.aliases].join(' '))
    const rest = words.filter(word => !base.includes(word))
    // A multi-word schedule query must match one source, even when a room
    // follows dozens. Surface its label only when it explains a result.
    const reason = rest.length && entry.work?.find(label => rest.every(word => fold(label).includes(word)))
    if (rest.length && !reason) continue
    const rank = !words.length || name === words.join(' ') ? 0 :
      words.every(word => name.includes(word)) ? 1 : reason ? 2 : 3
    results.push({ entry, reason, rank })
  }
  return results.sort((a, b) => a.rank - b.rank)
}

// Take a local snapshot on open. Never reshuffle options under a pointer or
// reassign Enter because of a poll. The destination renders its current state.
export function find(config) {
  const { add, button, enter, unassigned, caption } = config
  const entries = directory(config)
  const dialog = add(document.body, 'dialog', '', 'finder')
  dialog.setAttribute('aria-label', 'Find in Claw World')
  const bar = add(dialog, 'div', '', 'find-bar')
  const field = add(bar, 'input')
  field.type = 'text'
  field.autocomplete = 'off'
  field.setAttribute('autocorrect', 'off')
  field.spellcheck = false
  field.maxLength = 120
  field.enterKeyHint = 'go'
  field.placeholder = 'Find rooms or work'
  field.setAttribute('role', 'combobox')
  field.setAttribute('aria-label', 'Find a room, schedule or action')
  field.setAttribute('aria-controls', 'find-options')
  field.setAttribute('aria-expanded', 'true')
  field.setAttribute('aria-autocomplete', 'list')
  function dismiss() {
    dialog.close()
    // The native close event is deferred. Retire the listbox ID before a
    // fast second invocation can reference the previous list.
    dialog.remove()
  }
  button(bar, 'Close', dismiss)
  const filters = add(dialog, 'div', '', 'find-filters')
  const info = add(dialog, 'div', '', 'find-info')
  const count = add(info, 'span')
  count.setAttribute('role', 'status')
  add(info, 'span', caption)
  const list = add(dialog, 'div', '', 'find-options')
  list.setAttribute('role', 'listbox')
  list.setAttribute('aria-label', 'Destinations')
  list.id = 'find-options'
  const foot = add(dialog, 'div', '', 'find-foot')
  add(foot, 'span', '↑ ↓  Move　　 ↵  Open　　 Esc  Close')
  add(foot, 'span', 'Ctrl K　 /　 ⌘ K')
  let selected, results, filter = 'All'
  for (const group of ['All', 'Rooms', 'Explore', 'Unassigned']) {
    const key = button(filters, group, () => {
      filter = group
      field.focus()
      paint()
    })
    key.setAttribute('aria-pressed', String(group === filter))
  }
  function highlight(index) {
    if (!results.length) return
    list.children[selected]?.setAttribute('aria-selected', 'false')
    selected = (index + results.length) % results.length
    const row = list.children[selected]
    row.setAttribute('aria-selected', 'true')
    field.setAttribute('aria-activedescendant', row.id)
    row.scrollIntoView({ block: 'nearest' })
  }
  function choose(index) {
    if (!dialog.open || !results[index]) return
    const { room, source, go } = results[index].entry
    dismiss()
    if (room) enter(room)
    else if (source) unassigned(source.key)
    else go()
  }
  function paint() {
    for (const node of filters.children) node.setAttribute('aria-pressed', String(node.textContent === filter))
    results = matches(entries, field.value, filter)
    selected = -1
    field.removeAttribute('aria-activedescendant')
    list.replaceChildren()
    list.scrollTop = 0
    count.textContent = results.length + (results.length === 1 ? ' result' : ' results')
    if (!results.length) add(list, 'p', filter === 'All'
      ? 'No matches. Try a room name, a directly linked schedule or “rounds”.'
      : 'Nothing here. Choose All or change your search.')
    results.forEach(({ entry, reason }, index) => {
      const item = add(list, 'div', '', 'find-item')
      item.setAttribute('role', 'option')
      item.id = 'find-' + index
      item.onclick = () => choose(index)
      if (entry.design) miniature(add(item, 'span', '', 'miniature'), entry.design)
      else add(item, 'span', entry.icon, 'find-icon').setAttribute('aria-hidden', 'true')
      const text = add(item, 'div')
      add(text, 'b', entry.name)
      add(text, 'small', entry.detail + (reason ? ' · ' + reason : ''))
      const tag = add(item, 'span', entry.tag || '→', 'find-tag')
      if (entry.state) tag.dataset.state = entry.state
    })
    highlight(0)
  }
  field.oninput = paint
  field.onkeydown = event => {
    if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.key === 'Enter') choose(selected)
    else if (event.key === 'ArrowDown') highlight(selected + 1)
    else if (event.key === 'ArrowUp') highlight(selected - 1)
    else return
    event.preventDefault()
  }
  dialog.oncancel = event => {
    event.preventDefault()
    dismiss()
  }
  dialog.showModal()
  paint()
}
