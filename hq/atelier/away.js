import { scheduleName } from './incidents.js'

// Local civil time in an owner's HQ. The paused showroom always uses UTC.
const minute = 60000
const day = 1440 * minute
export function wall(at, demo = false) {
  return new Date(at - (demo ? 0 : new Date(at).getTimezoneOffset() * minute)).toISOString().slice(0, 16)
}
function instant(value, demo) {
  if (!/^20\d\d-\d\d-\d\dT\d\d:\d\d$/.test(value)) return
  const t = Date.parse(value + (demo ? 'Z' : ''))
  if (!Number.isFinite(t) || wall(t, demo) !== value) return
  if (!demo) {
    // A clock going back can put the same wall minute at two different instants.
    for (const d of [-day, day]) {
      const other = Date.parse(value + 'Z') + new Date(t + d).getTimezoneOffset() * minute
      if (other !== t && wall(other) === value) return
    }
  }
  return t
}
export function bounds(from, to, demo = false) {
  const a = instant(from, demo), b = instant(to, demo)
  if (!from || !to) return { error: 'Enter both dates and times.' }
  if (b <= a || b - a > day) return { error: 'Choose a later return, up to 24 hours after leaving.' }
  if (b - a !== Date.parse(to + 'Z') - Date.parse(from + 'Z'))
    return { error: 'Check the dates. Avoid skipped or repeated times and clock changes.' }
  return { a, b }
}

// Accept only the exact single-event Home export. Extract two floating times,
// never event titles, calendar URLs or arbitrary .ics properties.
export function homeTimes(raw) {
  if (typeof raw !== 'string' || raw.length > 512) return
  const lines = raw.replaceAll('\r\n', '\n').split('\n')
  const [, date, start] = /^DTSTART:(20\d{6})T(\d{4})00$/.exec(lines[6]) || []
  const [, endDate, end] = /^DTEND:(20\d{6})T(\d{4})00$/.exec(lines[7]) || []
  if (!date || date !== endDate || start >= end || !/^DTSTAMP:20\d{6}T\d{6}Z$/.test(lines[5])) return
  const expected = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Claw World//Snow Day//EN', 'BEGIN:VEVENT',
    'UID:snow-home-' + date + 'T' + start + '00-' + end + '@claw.world.invalid',
    lines[5], lines[6], lines[7], 'SUMMARY:School pickup and return', 'CLASS:PRIVATE', 'TRANSP:OPAQUE',
    'END:VEVENT', 'END:VCALENDAR', '']
  if (lines.length !== expected.length || lines.some((s, i) => s !== expected[i])) return
  const local = s => date.slice(0,4) + '-' + date.slice(4,6) + '-' + date.slice(6) + 'T' +
    s.slice(0,2) + ':' + s.slice(2)
  const from = local(start), to = local(end)
  if (!bounds(from, to, true).error) return { from, to }
}

// One row per observed next start, irrespective of how many rooms show it.
// Do not project recurrence, silently fill gaps or equate a run with delivery.
export function checkAway(ledger, state, now, a, b) {
  if (!ledger.ok || state.ok !== true || state.offline || !Number.isSafeInteger(state.time) ||
    now - state.time >= 75000 || state.time - now > 5000)
    return { error: 'No fresh schedule reading. Check your gateway and try again.' }
  const due = [], finished = [], seen = new Set(), byKey = new Map()
  let missing = 0, earlier = 0
  for (const job of ledger.jobs) {
    if (seen.has(job.id)) return { error: 'Duplicate schedule IDs. Check the reading before using these times.' }
    seen.add(job.id)
    const key = 'job:' + job.id
    const name = scheduleName(ledger.jobs, job)
    byKey.set(key, name)
    if (!Number.isSafeInteger(job.next) || job.next <= now || job.next > 8640000000000000) missing++
    else if (job.next < a) earlier++
    else if (job.next < b) {
      const last = ledger.events.find(e => e.id.startsWith('run:') && e.keys.includes(key))
      const known = last?.current && last.confirmed && !last.conflict
      due.push({ key, name, time: job.next, failed: !!known && last.state === 'error',
        latest: known ? last.state : null })
    }
  }
  for (const e of ledger.events) {
    if (!e.id.startsWith('run:') || e.at < Math.max(now - day, a) || e.at >= b || e.at > now) continue
    const key = e.keys.find(k => byKey.has(k))
    finished.push({ key, name: byKey.get(key) || e.label, time: e.at,
      result: e.conflict ? 'uncertain' : e.state, failed: !e.conflict && e.state === 'error' })
  }
  due.sort((x,y) => x.time - y.time)
  return { due, finished, missing, earlier, partial: ledger.partial, old: a < now - day }
}

export function awayPanel({ panel, add, button, demo, read, rooms, visit, image }) {
  const root = add(panel, 'section', '', 'away-panel')
  const clock = (at) => wall(at, demo).slice(11)
  const zone = demo ? 'Simulated · 13 Dec 2026 · UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone
  add(root, 'small', zone, 'away-zone')
  add(root, 'p', 'Which jobs are due while you’re out? Look back when you return to see what finished.')
  const picks = add(root, 'div', '', 'away-picks')
  const fields = add(root, 'div', '', 'away-fields')
  const input = label => {
    const field = add(add(fields, 'label', label), 'input')
    field.type = 'datetime-local'
    field.autocomplete = 'off'
    return field
  }
  const from = input('Leaving'), to = input('Back by')
  const note = add(root, 'div', '', 'away-note')
  note.setAttribute('role', 'status')
  const stamp = add(root, 'small', '', 'away-stamp')
  const body = add(root, 'div')
  let version = 0, previous = ''
  function update() {
    const { ledger, state, now } = read()
    stamp.textContent = ledger.ok && state.ok === true ? 'Schedule reading · ' + clock(state.time) : ''
    const span = bounds(from.value, to.value, demo)
    const data = span.error ? span : checkAway(ledger, state, now, span.a, span.b)
    const { due, finished, partial, missing, earlier, old, error } = data
    const future = span.b > now, past = span.a < Math.floor(now / minute) * minute || finished?.length > 0
    const next = JSON.stringify([data, past, future, from.value, to.value])
    if (previous === next) return
    previous = next
    body.replaceChildren()
    if (error) { add(body, 'p', error, 'warn'); return }
    const risk = due.filter(j => j.failed)
    const summary = add(body, 'section', '', 'away-summary')
    const total = []
    if (future) total.push(due.length ? due.length + (due.length === 1 ? ' job due' : ' jobs due') : 'No known starts')
    if (past) total.push(finished.length + ' recorded finish' + (finished.length === 1 ? '' : 'es'))
    add(summary, 'strong', total.join(' · ')).setAttribute('role', 'status')
    if (risk.length) {
      const lead = risk[0]
      add(summary, 'p', lead.name + ' failed last time. Next start at ' + clock(lead.time) + '.', 'warn')
      const target = rooms(lead.key)
      if (target) button(summary, 'Check ' + target.name + ' →', () => visit(target), 'gold')
    }
    if (partial) add(summary, 'p', 'Partial reading. Schedules or results may be missing.', 'warn')
    if (future) {
      add(summary, 'small', 'Only the next start per job is known. Repeats and work already running may overlap.')
      if (missing) add(summary, 'small', 'Missing or overdue next times · ' + missing)
      if (earlier) add(summary, 'small', 'Starting before you leave · ' + earlier)
    }
    if (past) add(summary, 'small', (old ? 'Part of this window is too old. ' : '') +
      'Up to 100 recent runs from the last 24 hours. Shows completed and failed runs. Delivery is separate.')
    const list = (title, items) => {
      if (!items.length) return
      add(body, 'h3', title)
      for (const item of items) {
        const target = item.key && rooms(item.key)
        const row = target ? button(body, '', () => visit(target)) : add(body, 'div')
        row.className = 'away-job' + (item.failed ? ' away-alert' : '')
        add(row, 'time', clock(item.time)).dateTime = new Date(item.time).toISOString()
        if (target) image(row, target)
        const copy = add(row, 'span')
        add(copy, 'strong', item.name)
        const status = item.result ? ({ error: 'Failed', completed: 'Completed' }[item.result] || 'Unclear result')
          : item.failed ? 'Last run failed' : item.latest ? 'Last run completed' : 'Last result unclear'
        add(copy, 'small', status + (target ? ' · ' + target.name + ' →' : ''))
      }
    }
    list('Due to start', due)
    list('Finished in this window', finished)
  }
  function set(start, end, description = '') {
    version++
    from.value = start
    to.value = end
    note.textContent = description
    update()
  }
  function preset(before) {
    const { now } = read()
    const t = Math.floor(now / minute) * minute
    const start = t - (before ? 60 * minute : 0)
    set(wall(start, demo), wall(before ? t : t + 15 * minute, demo))
  }
  from.oninput = to.oninput = () => { version++; note.textContent = ''; update() }
  button(picks, 'Next 15 min', () => preset(false))
  button(picks, 'Last hour', () => preset(true))
  if (!demo) {
    const picker = add(root, 'input')
    picker.type = 'file'
    picker.accept = '.ics'
    picker.hidden = true
    button(picks, 'Use home.ics', () => picker.click())
    add(picks, 'small', 'Use a Snow Day pickup file or type local times. Nothing is saved, sent or rescheduled.')
    picker.onchange = async () => {
      const file = picker.files[0]
      if (!file) return
      picker.value = ''
      const ticket = ++version
      let times
      try { if (file.size <= 512) times = homeTimes(await file.text()) } catch {}
      if (!root.isConnected || ticket !== version) return
      if (times) set(times.from, times.to, 'Pickup times loaded. Check the date and local time.')
      else set('', '', 'Choose an original Snow Day home.ics file or enter the times yourself.')
    }
  }
  preset(false)
  return () => { if (root.isConnected) update() }
}
