// Private --personal startup, before Atelier reads its v1 layout. A saved value,
// including an empty design or unreadable data, always wins.
import { firstVisit, layoutKey, ensureInstance } from './atelier/blueprint.js'
import { personalPlan } from './personal.js'
import { definition, restore } from './atelier/catalogue.js'
import { collect } from './atelier/events.js'

async function seed() {
  const target = document.documentElement.dataset.hq
  const key = layoutKey(target)
  try {
    if (localStorage.getItem(key) !== null) return 'saved'
  } catch {
    firstVisit.temporary = true
  }
  // After idle, /state can return yesterday's reading while starting a new
  // sample. Wait only for this first read, not for a failed or partial feed.
  const signal = AbortSignal.timeout(12000)
  let triedSessions = false
  for (const delay of [0, 500, 1000, 2000, 3000, 4500]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay))
    const res = await fetch('/state', { cache: 'no-store', redirect: 'error', signal })
    if (!res.ok) return
    const state = await res.json()
    ensureInstance(state, target)
    if (state.offline) return
    const ledger = collect(state, state.serverTime || Date.now())
    if (!state.personal || !ledger.ok) continue
    if (!triedSessions && !ledger.sources.get('sessions')?.available && delay < 4500) {
      triedSessions = true
      continue
    }
    const { layout, summary } = personalPlan(state, ledger)
    if (layout) {
      restore(layout)
      if (!firstVisit.temporary) {
        try {
          if (localStorage.getItem(key) !== null) return 'saved'
          localStorage.setItem(key, JSON.stringify(layout))
        } catch {
          // A readable store may reject writes. Never overwrite another tab.
          firstVisit.temporary = true
        }
      }
      firstVisit.layout = layout
      firstVisit.reasons = new Map(layout.rooms.map((r, i) => [r.key, summary.rooms[i].reason]))
      return 'built'
    }
    return
  }
}
const loading = document.createElement('dialog')
loading.className = 'personal-opening'
loading.setAttribute('aria-label', 'Opening private HQ')
loading.textContent = 'Checking your OpenClaw rooms…'
document.body.append(loading)
loading.showModal()
firstVisit.status = 'unavailable'
try { firstVisit.status = await seed() || 'unavailable' }
catch { /* A failed reading must not replace a saved layout. */ }
finally { loading.close(); loading.remove() }
// This module is served only for private personal setup. Group by actual
// direct links, not the proposed layout: owners can rename or move rooms.
firstVisit.directory = ({ panel, entries, rooms, plan, add, button, when, floorName, move, reopen, resume }) => {
  const visible = rooms.filter(r => !r.hidden)
  const roomLabel = r => visible.some(other => other !== r && other.name === r.name)
    ? r.name + ' · ' + floorName(r.floor) + ' · Room ' + (visible.indexOf(r) + 1) : r.name
  const byTitle = new Map(), byKey = new Map()
  for (const entry of entries) {
    if (!byTitle.has(entry.title)) byTitle.set(entry.title, [])
    byTitle.get(entry.title).push(entry)
    byKey.set(entry.key, [])
  }
  for (const r of rooms) for (const key of new Set(r.sources)) byKey.get(key)?.push(r)
  const items = entries.map(entry => {
    const { key, title, next, reason } = entry
    const twins = byTitle.get(title)
    const position = twins.length > 1 ? ' · ' + (twins.indexOf(entry) + 1) + ' of ' + twins.length : ''
    const time = position && Number.isSafeInteger(next) && next > 0 && next <= 8640000000000000
      ? ' · Next ' + when(next) : ''
    const links = byKey.get(key)
    const topics = plan?.suggestions.get(key)?.topics || []
    const clue = topics.length > 1 ? 'Multiple topics · ' + topics.map(id => definition(id).name).join(' / ') : reason
    return { entry, links, topics, clue, label: title + position + time }
  })
  const groups = visible.map(r => ({ room: r, rows: items.filter(i => i.links.includes(r)) }))
    .filter(group => group.rows.length)
  const uncertain = rows => rows.filter(i => !i.entry.clear).length
  groups.sort((a, b) => uncertain(b.rows) - uncertain(a.rows))
  const mixed = items.filter(i => i.topics.length > 1).length
  const unclear = entries.filter(e => !e.clear).length
  const box = add(panel, 'section', '', 'personal-groups')
  // Holding Enter on a destination must never immediately fire Undo.
  box.onkeydown = event => {
    if (event.repeat && event.key === 'Enter' && event.target.tagName === 'BUTTON') event.preventDefault()
  }
  add(box, 'span', (unclear - mixed) + ' without a match · ' + mixed + ' mixed', 'eyebrow')
  const receipt = add(box, 'div')
  const search = add(box, 'input')
  search.type = 'search'
  search.autocomplete = 'off'
  search.setAttribute('autocorrect', 'off')
  search.maxLength = 200
  search.style.marginBottom = '12px'
  search.spellcheck = false
  search.placeholder = 'Find a schedule or room…'
  search.setAttribute('aria-label', 'Find a schedule or room')
  const status = add(box, 'div')
  status.setAttribute('role', 'status')
  const body = add(box, 'div')
  function back() {
    search.value = ''
    list()
    search.focus()
  }
  function choose(item) {
    body.replaceChildren()
    status.textContent = ''
    const { entry, links, label, clue, topics } = item
    const from = links[0]
    const index = from.sources.indexOf(entry.key)
    const chosen = add(body, 'strong', label)
    chosen.setAttribute('role', 'status')
    chosen.style.display = 'block'
    add(body, 'small', clue, 'eyebrow')
    if (links.length !== 1 || from.sources.lastIndexOf(entry.key) !== index) {
      add(body, 'p', 'Shared connection. Use Edit HQ to change individual links, including hidden rooms.')
    } else if (visible.length < 2) {
      add(body, 'p', 'In ' + roomLabel(from) + '. Add another room in Edit HQ to move this link.')
    } else {
      add(body, 'p', 'Move from ' + roomLabel(from) + ' · This link and browser only.')
      const targets = add(body, 'div', '', 'tools')
      const related = r => Number(topics.includes(r.type))
      for (const to of visible.filter(r => r !== from).sort((a, b) => related(b) - related(a))) {
        const action = button(targets, roomLabel(to), event => {
          if (event.detail > 1) return
          const error = move(entry, from, to)
          if (error) { status.textContent = error; return }
          reopen({ moved: { entry, from, to, index, label } })
        }, related(to) ? 'accent' : '')
        action.setAttribute('aria-label', 'Move to ' + roomLabel(to))
      }
      add(body, 'small', 'Title clues only. For a new room, use Edit HQ.')
    }
    button(body, 'Cancel', back, 'option')
  }
  function list() {
    const text = search.value.trim().toLowerCase()
    const matches = new Set(items.filter(i => i.entry.title.toLowerCase().includes(text) ||
      i.links.some(r => !r.hidden && r.name.toLowerCase().includes(text))))
    body.replaceChildren()
    status.textContent = text ? matches.size + ' matching schedules' : ''
    if (matches.size === 1 && text) return choose([...matches][0])
    if (!matches.size) return
    let directory = body
    if (!text) {
      directory = add(body, 'details', '', 'record')
      const heading = add(directory, 'summary', 'Browse by room · ' + groups.length + (groups.length === 1 ? ' group' : ' groups'))
      heading.style.cursor = 'pointer'
      const top = groups[0]
      if (top && uncertain(top.rows)) {
        const sample = top.rows.filter(i => !i.entry.clear).slice(0, 2).map(i => i.entry.title.slice(0, 32))
        const preview = add(heading, 'small', roomLabel(top.room) + ' · ' + sample.join(', ') +
          (uncertain(top.rows) > 2 ? ' +' + (uncertain(top.rows) - 2) + ' more' : ''))
        preview.style.display = 'block'
      }
    }
    for (const { room, rows } of groups) {
      const shown = rows.filter(i => matches.has(i))
      if (!shown.length) continue
      const group = add(directory, 'details', '', 'record')
      const summary = add(group, 'summary', roomLabel(room) + ' · ' + shown.length)
      summary.style.cursor = 'pointer'
      const count = uncertain(shown)
      if (count) add(summary, 'span', '  /  ' + count + ' to check', 'pending')
      group.open = !!text
      for (const item of shown) {
        const row = button(group, item.label, () => {
          choose(item)
          body.querySelector('button').focus()
        }, 'option')
        add(row, 'small', item.clue, item.entry.clear ? '' : 'pending')
      }
    }
  }
  search.oninput = list
  list()
  if (resume?.moved) {
    const { entry, from, to, index, label } = resume.moved
    add(receipt, 'p', label + ' moved to ' + roomLabel(to) + '.', 'completed')
    const undo = button(receipt, 'Undo move', event => {
      if (event.detail > 1) return
      const error = move(entry, to, from, index)
      if (error) { status.textContent = error; return }
      reopen({ undone: true })
    })
    undo.focus()
  } else {
    if (resume?.undone) status.textContent = 'Move undone. Original link restored.'
    if (matchMedia('(pointer: fine)').matches || resume?.undone) search.focus()
  }
}

firstVisit.plan = personalPlan
await import('./atelier/app.js')
await import('./voyage/owner.js')
