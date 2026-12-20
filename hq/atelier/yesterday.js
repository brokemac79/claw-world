// The calendar belongs to this browser. No archive, new reads or persistent history.
import { collect } from './events.js'
import { sinceMidnight, yesterday } from './shift.js'
import { scheduleTracks } from './rewind.js'
import { selectedStatus } from './incidents.js'

const clock = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' })
const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
const result = { error: 'Failed', ok: 'Completed', skipped: 'Skipped' }
const receipt = { delivered: 'Delivery reported', 'not-delivered': 'Not delivered',
  'not-requested': 'Not requested', unknown: 'Delivery unknown' }

// One issue per schedule, anchored to its last failed finish *yesterday*.
// Today's records can explain that issue but never enter yesterday's totals.
function review(failed, rows, state, now) {
  if (!failed.length) return []
  const { jobs, runs, time, ok, jobsPartial, runsPartial } = state
  const ledger = collect({ jobs, runs, time, ok, jobsPartial, runsPartial }, now)
  const history = rows.concat(sinceMidnight(state, now).rows)
  const issues = new Map()
  for (const row of failed) {
    const count = 1 + (issues.get(row.job)?.count || 0)
    issues.set(row.job, { row, count })
  }
  for (const item of issues.values()) {
    const { row } = item
    const latest = ledger.events.find(e => e.id.startsWith('run:') && e.keys.includes('job:' + row.job))
    const { latest: later } = selectedStatus(row, ledger)
    const track = history.filter(r => r.job === row.job)
    const last = track.at(-1)
    // Require both the validated finish and the current Activity evidence.
    // Never resolve a tie, a missing schedule or a stale/partial success by name.
    const matches = latest && latest.id === 'run:' + last.id && latest.at === last.end
    const same = last.end === row.end && latest?.current && !latest.conflict
    item.verdict = matches && (later || same) ? last.result : 'unknown'
    item.last = last
    item.success = track.findLast(r => r.result === 'ok' && r.end > row.end)
  }
  const order = { error: 0, unknown: 1, ok: 2 }
  return [...issues.values()].sort((a, b) => order[a.verdict] - order[b.verdict] || b.row.end - a.row.end)
}

function totals(items) {
  return ['error', 'unknown', 'ok'].map(key => items.filter(i => i.verdict === key).length)
}

function deliveries(records) {
  return Object.entries(receipt).flatMap(([key, name]) => {
    const n = records.filter(r => r.delivery === key).length
    return n ? [n + ' ' + name.toLowerCase()] : []
  }).join(', ')
}

// Compose exclusively from counts and fixed vocabulary. No labels, keys,
// dates, links or free text from the feed, even on the manual copy path.
export function dayHandover(book) {
  if (!book) return 'Yesterday unknown. Reopen with a fresh reading.'
  const { issues, rows, failed } = book
  const [errors, unknown, recovered] = totals(issues)
  const lines = [
    'Yesterday · ' + rows.length + ' finishes seen, ' + failed.length + ' failed across ' + issues.length + ' schedules.',
    (book.partial ? 'Partial snapshot.' : 'Snapshot only; gaps possible.') + (book.capped ? ' Latest 100 records only.' : ''),
  ]
  if (!issues.length) lines.push('No failures shown. Missing history is not proof of inactivity.')
  if (issues.length) {
    lines.push('At reading: ' + errors + ' latest failed, ' + unknown + ' status unknown, ' + recovered + ' recovered.')
    lines.push('Last failure per schedule: ' + deliveries(issues.map(i => i.row)) + '.')
    for (const [key, label] of [['ok', 'Recoveries'], ['error', 'Newer failures']]) {
      const newer = issues.filter(i => i.verdict === key && i.last.end > i.row.end)
      if (newer.length) lines.push(label + ': ' + deliveries(newer.map(i => i.last)) + '.')
    }
    const seen = issues.filter(i => i.verdict !== 'ok' && i.success)
    if (seen.length) lines.push('Success seen but not confirmed current: ' + seen.length + '.')
    lines.push('Reported delivery does not confirm receipt.')
  }
  return lines.join('\n')
}

// The rooms that receive general health, agent or receipt signals are not
// necessarily responsible for this schedule. Never silently choose a sibling.
export function dayBook(state, now, rooms) {
  const sample = yesterday(state, now)
  if (!sample) return null
  const labels = new Map(scheduleTracks(sample.rows, state.jobs).map(t => [t.job, t.label]))
  const listed = new Set(state.jobs.map(j => j.id))
  const direct = new Map()
  for (const room of rooms) {
    if (room.hidden) continue
    for (const key of new Set(room.sources)) {
      if (!key.startsWith('job:')) continue
      if (!direct.has(key)) direct.set(key, [])
      direct.get(key).push(room)
    }
  }
  const rows = sample.rows.map(row => {
    const linked = listed.has(row.job) ? direct.get('job:' + row.job) || [] : []
    return { ...row, title: labels.get(row.job), linked, fallback: linked.some(r => r.type === 'automation') }
  })
  const observed = new Set(rows.map(r => r.job))
  const unseen = state.jobsPartial || listed.size !== state.jobs.length ? null
    : state.jobs.filter(j => !observed.has(j.id)).length
  const failed = rows.filter(r => r.result === 'error')
  return {
    unseen, tracks: [...labels].map(([job, label]) => ({ job, label })), rows, from: sample.from, to: sample.to, read: state.time, partial: sample.partial,
    capped: state.runs.length >= 100, schedules: observed.size,
    failed, issues: review(failed, rows, state, now),
    unknown: rows.filter(r => r.delivery === 'unknown').length,
    missing: rows.filter(r => r.delivery === 'not-delivered').length,
    unlinked: rows.filter(r => !r.linked.length).length,
  }
}

export function dayBadge(key, state, now) {
  const sample = yesterday(state, now)
  const n = sample?.failed.length
  const line = !sample ? 'Unknown' : n ? n + ' failed'
    : sample.rows.length ? sample.rows.length + (sample.rows.length === 1 ? ' finish' : ' finishes') : 'No records'
  const text = line + (sample?.partial ? ' · Partial' : '')
  if (key.lastElementChild.textContent !== text) key.lastElementChild.textContent = text
  key.classList.toggle('had-failure', !!n)
}

function strip(parent, book, add) {
  const chart = add(parent, 'div', '', 'day-skyline')
  chart.setAttribute('aria-hidden', 'true')
  const hours = Array.from({ length: Math.ceil((book.to + 1 - book.from) / 3600000) }, () => [])
  for (const r of book.rows) hours[Math.floor((r.end - book.from) / 3600000)].push(r)
  const peak = Math.max(1, ...hours.map(h => h.length))
  for (const h of hours) {
    const bar = add(chart, 'i', '', h.some(r => r.result === 'error') ? 'day-fault' : '')
    bar.style.height = h.length ? (12 + 88 * h.length / peak) + '%' : '2px'
    if (!h.length) bar.className = 'day-gap'
  }
}

// The ledger stays frozen, even when an Activity visit or a midnight
// rollover outlasts the feed. Reuse HQ's refresh, never poll for this view.
const deadlines = new WeakMap()
export function refreshDay(panel, now) {
  const box = panel.querySelector('.day-review')
  if (!box || now < deadlines.get(box)) return
  const key = box.querySelector('.day-copy')
  if (key.disabled) return
  key.disabled = true
  box.querySelector('textarea').hidden = true
  box.querySelector('.day-note').textContent = 'Reading expired. Reopen Yesterday before copying.'
  box.querySelector('small').textContent += ' · Past snapshot'
}

function summary(sheet, book, { add, button, jump, now }) {
  const box = add(sheet, 'section', '', 'day-review')
  const { issues, read, from } = book
  add(box, 'small', day.format(from) + ' · As of ' + day.format(read) + ' ' + clock.format(read))
  add(box, 'h3', issues.length + (issues.length === 1 ? ' schedule' : ' schedules') + ' with failures')
  if (book.partial) add(box, 'small', 'Partial history' + (book.capped ? ' · latest 100 records only' : '') +
    ' · Missing results may change this.', 'day-caution')
  const figures = add(box, 'div', '', 'day-tally')
  const counts = totals(issues)
  for (const [i, label] of ['Latest failed', 'Unknown', 'Recovered'].entries()) {
    const cell = add(figures, 'span')
    add(cell, 'b', counts[i])
    add(cell, 'small', label)
  }
  const recovered = issues.filter(i => i.verdict === 'ok').map(i => i.last)
  if (recovered.length) add(box, 'small', 'Recoveries: ' + deliveries(recovered) + '.', 'case-receipts')
  for (const { row, count, verdict, last, success } of issues) {
    const key = button(box, '', () => jump(row, key), 'day-case case-' + verdict)
    const newer = last.end > row.end
    const line = add(key, 'span', '', 'case-top')
    add(line, 'strong', row.title)
    add(line, 'b', verdict === 'unknown' ? 'Recovery unknown' :
      verdict === 'ok' ? 'Run recovered' : newer ? 'Later run failed' : 'Latest failed')
    add(key, 'small', count + ' failed · ' + (count > 1 ? 'Last ' : '') + clock.format(row.end) + ' · ' + receipt[row.delivery])
    function after(run, label) {
      const text = label + (run.end > book.to ? day.format(run.end) + ' ' : '') + clock.format(run.end) + ' · ' + receipt[run.delivery]
      add(key, 'small', text, run.delivery === 'not-delivered' ? 'day-caution' : '')
    }
    if (success && success !== last) after(success, 'Success seen · ')
    if (newer) after(last, {ok:'Success', error:'Failure', skipped:'Skipped'}[last.result] + ' · ')
    else if (verdict === 'unknown') add(key, 'small', 'No reliable newer result.')
    if (row.linked.length !== 1) add(key, 'small', row.linked.length ? 'Choose a room →' : 'No visible room · Review failure →')
  }
  add(box, 'small', 'Snapshot only. Delivery reports don’t prove receipt.')
  copyHandover(box, book, { add, button, now })
}

function copyHandover(box, book, { add, button, now }) {
  deadlines.set(box, Math.min(book.read + 75000, new Date(book.read).setHours(24, 0, 0, 0)))
  const note = add(box, 'small', '', 'day-note')
  note.setAttribute('role', 'status')
  const manual = add(box, 'textarea')
  manual.readOnly = manual.hidden = true
  manual.setAttribute('aria-label', 'Anonymous handover')
  const copy = button(box, 'Copy handover · counts only', async () => {
    if (!box.isConnected) return
    refreshDay(box.parentElement, now())
    if (copy.disabled) return
    const focus = document.activeElement
    const text = dayHandover(book)
    try {
      await navigator.clipboard.writeText(text)
      if (box.isConnected && !copy.disabled) note.textContent = 'Counts copied. Nothing sent.'
    } catch {
      if (!box.isConnected || copy.disabled) return
      note.textContent = 'Select and copy these counts manually.'
      manual.value = text
      manual.hidden = false
      if (document.activeElement === focus) {
        manual.focus()
        manual.select()
      }
    }
  }, 'day-copy')
}

// Freeze the list while the owner is reading. Returning from a room keeps
// the date, filter, selection and position, not a newly reordered list.
export function showDay({ book, panel, add, button, visit, open, unassigned, now = Date.now }) {
  open('Yesterday')
  const sheet = add(panel, 'section', '', 'day-book')
  if (!book) {
    add(sheet, 'h3', 'Yesterday is unknown')
    add(sheet, 'p', 'No fresh reading for this day. Check the private feed and reopen Yesterday.')
    return
  }
  const { rows, failed, schedules } = book
  if (failed.length) summary(sheet, book, { add, button, jump, now })
  const head = add(sheet, 'div', '', 'day-head')
  add(head, 'small', day.format(book.from) + ' · Browser time · Read ' + clock.format(book.read))
  const n = failed.length
  add(head, 'h3', !rows.length ? 'No finishes visible.' : n
    ? (rows.length === 1 ? 'One recorded failure.' : n + ' of ' + rows.length + ' recorded runs failed.')
    : rows.length + (rows.length === 1 ? ' finish.' : ' finishes.') + ' No failures shown.')
  if (rows.length) {
    strip(head, book, add)
    add(head, 'small', 'By hour · ' + schedules + (schedules === 1 ? ' schedule' : ' schedules') +
      (n ? ' · Coral marks failures' : ''))
    add(head, 'p', book.missing + ' not delivered · ' + book.unknown + ' delivery unknown · ' +
      book.unlinked + ' without a visible room')
  }
  add(sheet, 'p', (book.partial ? 'Partial history. ' : 'Snapshot only. ') +
    (book.capped ? 'Only the latest 100 records are available. ' : '') +
    (book.partial ? 'Earlier or unclear results may be missing.' : 'History may have gaps.') +
    (!rows.length ? ' This does not prove inactivity.' : ''), 'day-coverage')
  if (book.unseen == null) add(sheet, 'p', 'Schedule coverage unknown.', 'day-coverage')
  else if (book.unseen) add(sheet, 'p', book.unseen + ' listed with no visible finish. They may not have been due.', 'day-coverage')
  if (!n) {
    head.classList.add('day-review')
    copyHandover(head, book, { add, button, now })
  }
  if (!rows.length) return

  let filter = 'All', selected
  const controls = add(sheet, 'div', '', 'day-filters')
  const list = add(sheet, 'ol', '', 'day-lines')
  const options = new Map()
  function enter(row, room, origin) {
    const top = panel.parentElement.scrollTop
    visit(room, row, (isolate = false) => {
      open('Yesterday')
      panel.append(sheet)
      refreshDay(panel, now())
      if (isolate === true) {
        filter = 'All'
        selected = row.job
        select.selectedIndex = tracks.findIndex(t => t.job === selected) + 1
        draw()
        select.focus()
        return
      }
      panel.parentElement.scrollTop = top
      origin.focus({ preventScroll: true })
    })
  }
  const lines = new Map()
  function jump(row, key) {
    if (row.linked.length === 1) return enter(row, row.linked[0], key)
    selected = row.job
    select.selectedIndex = tracks.findIndex(t => t.job === selected) + 1
    filter = 'Failed'
    draw()
    lines.get(row).focus()
  }
  const last = failed.at(-1)
  if (last) {
    const shortcut = button(head, 'Latest failure · ' + clock.format(last.end) + ' →', () => {
      if (last.linked.length === 1) return enter(last, last.linked[0], shortcut)
      filter = 'Failed'
      selected = undefined
      draw()
      list.lastElementChild.focus()
    }, 'gold day-jump')
  }
  for (const [name, test] of [
    ['All', () => true], ['Failed', r => r.result === 'error'],
    ['Automation', r => r.fallback], ['Unlinked', r => !r.linked.length],
  ]) {
    const count = rows.filter(test).length
    if (!count) continue
    const key = button(controls, name + ' ' + count, () => { filter = name; draw() })
    options.set(name, { key, test })
  }
  const { tracks } = book
  const field = add(sheet, 'label', 'Schedule')
  sheet.insertBefore(field, list)
  const select = add(field, 'select')
  add(select, 'option', 'All schedules')
  for (const t of tracks) add(select, 'option', t.label)
  select.onchange = () => { selected = tracks[select.selectedIndex - 1]?.job; draw() }
  const count = add(sheet, 'small', '', 'day-count')
  count.setAttribute('role', 'status')
  sheet.insertBefore(count, list)
  function draw() {
    for (const [name, { key }] of options) key.setAttribute('aria-pressed', String(name === filter))
    if (!selected) select.selectedIndex = 0
    lines.clear()
    list.replaceChildren()
    for (const row of rows) {
      if (!options.get(filter).test(row) || (selected && selected !== row.job)) continue
      const line = add(list, 'li', '', 'day-' + row.result)
      lines.set(row, line)
      line.tabIndex = -1
      add(line, 'time', clock.format(row.end))
      const body = add(line, 'div')
      add(body, 'strong', row.title)
      add(body, 'small', result[row.result] + ' · ' + receipt[row.delivery])
      for (const room of row.linked) {
        const suffix = row.linked.length > 1 ? ' · ' + (row.linked.indexOf(room) + 1) + ' of ' + row.linked.length : ''
        const key = button(body, room.name + suffix + ' →', () => enter(row, room, key))
        key.setAttribute('aria-label', 'Open ' + room.name + suffix + ' · ' + row.title + ' · ' + clock.format(row.end))
      }
      if (!row.linked.length) button(body, 'No visible room · Check links', () => unassigned('job:' + row.job))
    }
    count.textContent = list.children.length ? list.children.length + ' shown · Oldest first' : 'No matching finishes in this reading.'
  }
  draw()
}

export function dayEvidence(panel, context, ledger, { add, button, compare }) {
  const { row, back, day: book } = context
  const box = add(panel, 'section', '', 'rewind-evidence day-evidence')
  const { latest, status } = selectedStatus(row, ledger)
  add(box, 'small', 'RECORDED · ' + day.format(row.end) + ' · ' + clock.format(row.end))
  add(box, 'strong', row.title)
  add(box, 'p', result[row.result] + ' · ' + receipt[row.delivery])
  add(box, 'p', latest ? status + ' · ' + day.format(latest.at) + ' ' + clock.format(latest.at) + ' · ' +
    (receipt[latest.delivery] || receipt.unknown) : status)
  const prior = book.rows.findLast(r => r.job === row.job && r.result === 'ok' && r.end < row.end)
  if (row.result === 'error' && !prior) add(box, 'p', 'No earlier success shown for this schedule yesterday.')
  if (book.partial) add(box, 'small', 'Partial history')
  const next = latest?.state === 'completed'
    ? 'Check delivery for the later run separately. Completion does not confirm receipt.'
    : row.result === 'error' ? 'Check this run’s log in OpenClaw for the first error. Verify delivery separately.'
    : 'Check the recorded delivery separately from the run outcome.'
  add(box, 'p', next)
  if (prior && row.result === 'error') {
    button(panel, 'Compare earlier success → failure', () => compare([prior, row].map((r, i) => ({
      id: r.id, job: r.job, name: row.title, end: r.end, result: r.result, delivery: r.delivery,
      label: i ? 'Selected failure' : 'Earlier success', report: receipt[r.delivery],
    }))), 'compare-runs gold')
  }
  const total = book.rows.filter(r => r.job === row.job).length
  if (total > 1) button(panel, 'Review this schedule · ' + total + ' finishes', () => back(true))
  button(panel, '← Back to yesterday', () => back(), 'day-return')
}
