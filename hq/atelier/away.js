import { recent } from './shift.js'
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

// Only Snow Day's fixed Home schema, not a general calendar reader.
// Keep the two floating times per trip, never the file or its metadata.
const maxHome = 2048
function validStamp(line) {
  const m = /^DTSTAMP:(20\d\d)(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/.exec(line)
  if (!m) return false
  const iso = m[1] + '-' + m[2] + '-' + m[3] + 'T' + m[4] + ':' + m[5] + ':' + m[6] + '.000Z'
  return Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString() === iso
}
export function homeTrips(raw) {
  if (typeof raw !== 'string' || raw.length > maxHome) return
  const lines = raw.split(raw.includes('\r') ? '\r\n' : '\n')
  // Three header and two footer lines; exactly nine per VEVENT.
  const count = (lines.length - 5) / 9
  if (!Number.isInteger(count) || count < 1 || count > 5 || !validStamp(lines[5])) return
  const expected = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Claw World//Snow Day//EN']
  const trips = []
  let firstDate, previousDate = 0
  for (let i = 0; i < count; i++) {
    const offset = 6 + 9 * i
    const [, date, start] = /^DTSTART:(20\d{6})T(\d{4})00$/.exec(lines[offset]) || []
    const [, endDate, end] = /^DTEND:(20\d{6})T(\d{4})00$/.exec(lines[offset + 1]) || []
    if (!date || date !== endDate || start >= end) return
    expected.push('BEGIN:VEVENT', 'UID:snow-home-' + date + 'T' + start + '00-' + end + '@claw.world.invalid',
      lines[5], lines[offset], lines[offset + 1], 'SUMMARY:School pickup and return',
      'CLASS:PRIVATE', 'TRANSP:OPAQUE', 'END:VEVENT')
    const iso = date.slice(0,4) + '-' + date.slice(4,6) + '-' + date.slice(6)
    const local = s => iso + 'T' + s.slice(0,2) + ':' + s.slice(2)
    const from = local(start), to = local(end)
    if (bounds(from, to, true).error) return
    // A week can skip days and cross a weekend, but cannot repeat a date.
    const dateMs = Date.parse(iso)
    firstDate ??= dateMs
    if (count > 1 && (new Date(dateMs).getUTCDay() % 6 === 0 ||
      dateMs <= previousDate || dateMs - firstDate >= 7 * day)) return
    previousDate = dateMs
    trips.push({ from, to })
  }
  expected.push('END:VCALENDAR', '')
  if (lines.every((s, i) => s === expected[i])) return trips
}
export function homeTimes(raw) {
  const trips = homeTrips(raw)
  if (trips?.length === 1) return trips[0]
}

// DTSTAMP can be fixed by the exporter. Judge relevance by the local
// window instead, including a recent return with finish evidence to inspect.
export function homeDays(trips, now) {
  const today = wall(now).slice(0,10)
  const spans = trips.map(t => bounds(t.from, t.to))
  if (spans.some(s => s.error)) return { error: 'Check the local dates and times. Avoid clock changes.' }
  const next = spans.findIndex(s => s.b > now)
  const index = next < 0 ? trips.length - 1 : next
  if (spans[index].b <= now - day) return { error: 'These trips are too old. Choose a current Home export.' }
  const days = spans.map(({ a, b }, i) => {
    const old = b <= now - day
    const { from, to } = trips[i]
    const tag = old ? 'Too old' : from.startsWith(today) ? 'Today' : i === next ? 'Next' : ''
    const date = new Date(a).toLocaleDateString('en-GB', {
      weekday: tag ? undefined : 'short', day: 'numeric', month: 'short',
      year: from.slice(0,4) === today.slice(0,4) ? undefined : 'numeric',
    })
    const label = (tag ? tag + ' · ' : '') + date + ' · ' + from.slice(11) + '–' + to.slice(11)
    return { old, label }
  })
  return { index, days }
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

// Compare observations, not invocations: a schedule ID cannot prove which
// occurrence ran. Never keep an outcome across readings, even on a full page.
export function compareStarts(saved, state, now) {
  const history = state.ok === true && state.time >= (saved.through ?? saved.readAt) && recent(state, now)
  if (!history) return { error: 'No fresh finish evidence. Comparison unavailable.' }
  const jobs = new Map()
  for (const job of state.jobs) jobs.set(job.id, jobs.has(job.id) ? null : job)
  // recent() strips malformed starts. Do not confuse those with an
  // omitted start or the server's end-as-start placeholder.
  const invalid = new Set(state.runs.filter(r => r?.at != null &&
    (!Number.isSafeInteger(r.at) || r.at <= 0 || r.at > r.end)).map(r => r.id))
  const rows = saved.starts.map(({ job, name, time }) => {
    const current = jobs.get(job)
    const row = { name, time }
    if (!current) return { ...row, reason: 'No unique schedule match' }
    if (time > now) return current.next === time ? { ...row, due: true } :
      { ...row, reason: 'Next start changed or unavailable' }
    const finishes = history.rows.filter(r => r.job === job && r.end > time &&
      r.end > saved.readAt && r.end < saved.until && r.end <= now && r.end >= now - day)
    // HQ can substitute the finish time when the actual start is missing.
    // Exclude known earlier starts. No start is not proof of a match.
    const eligible = finishes.filter(r => !invalid.has(r.id) && (r.at == null || r.at >= time))
    const failed = eligible.filter(r => r.result === 'error').length
    const succeeded = eligible.filter(r => r.result === 'ok').length
    return { ...row, failed, succeeded, multiple: finishes.length > 1,
      repeat: Number.isSafeInteger(current.next) && current.next > now && current.next < saved.until,
      unknownStart: eligible.some(r => r.at == null),
      finish: eligible.length === 1 && (failed || succeeded) ? eligible[0].end : null }
  })
  return { rows, partial: saved.partial || history.partial }
}

export function awayPanel({ panel, add, button, demo, read, rooms, visit, image }) {
  const root = add(panel, 'section', '', 'away-panel')
  const clock = (at) => wall(at, demo).slice(11)
  const zone = add(root, 'small', '', 'away-zone')
  if (demo) add(root, 'p', 'Which jobs are due while you’re out? Look back when you return to see what finished.')
  const picks = add(root, 'div', '', 'away-picks')
  const dayPicker = demo ? null : add(root, 'div')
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
  // One closure per open panel. A rejected profile reading reaches this
  // panel as an offline snapshot with neither a job list nor a target.
  let saved, toggle, help, result, lastResult
  if (!demo) {
    const controls = add(root, 'div', '', 'away-picks')
    toggle = button(controls, 'Remember starts', () => {
      const capture = !saved
      saved = null
      note.textContent = ''
      update(capture)
    })
    help = add(controls, 'small')
    result = add(root, 'section', '', 'away-trip')
    result.setAttribute('aria-live', 'polite')
  }
  function track({ state, now }, span, data, capture) {
    const profile = document.documentElement.dataset.hq || ''
    const sameHQ = (state.instanceKey ?? '') === profile && Array.isArray(state.jobs)
    const today = wall(now).slice(0, 10)
    if (saved && (!sameHQ || profile !== saved.profile || today !== saved.date ||
      now >= saved.expires || span.a !== saved.from || span.b !== saved.until)) {
      saved = null
      note.textContent = 'Remembered starts cleared. Check the HQ and trip times.'
    }
    const available = !saved && sameHQ && data.due?.length && recent(state, now)
    if (capture && available) {
      saved = { profile, date: today, expires: now + day, from: span.a, until: span.b,
        readAt: state.time, partial: data.partial,
        starts: data.due.map(({ key, name, time }) => ({ job: key.slice(4), name, time })) }
    }
    if (capture && !available) note.textContent = 'No verifiable upcoming starts to remember.'
    toggle.hidden = !saved && !available
    toggle.textContent = saved ? 'Forget starts' : 'Remember starts'
    help.textContent = saved ? saved.starts.length + ' expected · this panel only' :
      available ? 'Keep this panel open to compare finishes until midnight.' : data.due?.length ? 'Cannot verify schedule identity.' : ''
    const comparison = saved && compareStarts(saved, state, now)
    if (comparison?.rows) saved.through = state.time
    const signature = JSON.stringify(comparison)
    if (signature === lastResult) return
    lastResult = signature
    result.replaceChildren()
    if (!comparison) return
    if (comparison.error) add(result, 'small', comparison.error, 'warn')
    else add(result, 'small', 'Times on the left are expected starts. A finish belongs to the same schedule, but can’t confirm an exact start or delivery.')
    if (!profile) add(result, 'small', 'Default HQ · cannot detect a switch between unlabelled hosts.')
    if (comparison.partial) add(result, 'small', 'Partial coverage · schedules or finishes may be missing.', 'warn')
    for (const row of comparison.rows ?? saved.starts) {
      const line = add(result, 'div')
      add(line, 'time', clock(row.time))
      const copy = add(line, 'span')
      add(copy, 'b', row.name)
      const status = row.due ? 'Still due' : row.failed && row.succeeded ? 'Failure and success observed' :
        row.failed ? 'Failure observed' : row.succeeded ? 'Success observed' : 'Inconclusive'
      const detail = [status, row.reason, row.finish && 'finished ' + clock(row.finish),
        row.multiple && 'Multiple finishes · ambiguous', row.repeat && 'Another start listed',
        row.unknownStart && 'Start unknown']
      add(copy, 'small', detail.filter(Boolean).join(' · '), row.failed ? 'warn' : row.succeeded ? 'ok' : '')
    }
  }
  const body = add(root, 'div')
  let version = 0, previous = '', trips, select, clear, edit, hint
  function update(capture = false) {
    const reading = read()
    const { ledger, state, now } = reading
    zone.textContent = demo ? 'Simulated · 13 Dec 2026 · UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone
    // Refresh the labels and expiry, never switch the owner's choice on a poll.
    if (trips) {
      const plan = homeDays(trips, now)
      const index = select ? select.selectedIndex : 0
      if (plan.error || !plan.days[index] || plan.days[index].old)
        return reset(plan.error || 'This trip is too old. Choose the Home file again.')
      if (select) plan.days.forEach(({ old, label }, i) => {
        const option = select.options[i]
        if (option.text !== label) option.text = label
        option.disabled = old
      })
    }
    if (!from.value && !to.value && note.textContent) {
      if (!demo) track(reading, {}, {})
      previous = stamp.textContent = ''
      body.replaceChildren()
      return
    }
    stamp.textContent = ledger.ok && state.ok === true ? 'Schedule reading · ' + clock(state.time) : ''
    const span = bounds(from.value, to.value, demo)
    const data = span.error ? span : checkAway(ledger, state, now, span.a, span.b)
    if (!demo) track(reading, span, data, capture)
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
        const time = add(row, 'time', clock(item.time))
        time.dateTime = new Date(item.time).toISOString()
        time.style.flexShrink = '0'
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
  function forget() {
    version++
    saved = trips = select = null
    dayPicker?.replaceChildren()
    if (!demo) {
      clear.hidden = edit.hidden = true
      fields.hidden = hint.hidden = false
    }
  }
  function reset(message) {
    forget()
    from.value = to.value = ''
    note.textContent = message
    update()
  }
  function preset(before) {
    forget()
    const t = Math.floor(read().now / minute) * minute
    from.value = wall(before ? t - 60 * minute : t, demo)
    to.value = wall(before ? t : t + 15 * minute, demo)
    note.textContent = ''
    update()
  }
  from.oninput = to.oninput = () => { forget(); note.textContent = ''; update() }
  button(picks, 'Next 15 min', () => preset(false))
  button(picks, 'Last hour', () => preset(true))
  if (!demo) {
    const picker = add(root, 'input')
    picker.type = 'file'
    picker.accept = '.ics'
    picker.hidden = true
    const load = button(picks, 'Use home.ics', () => picker.click())
    if (document.documentElement.hasAttribute('data-week')) {
      const link = add(picks, 'a', 'Plan my week ↗')
      link.href = '/week'
      link.target = '_blank'
      link.rel = 'noopener noreferrer'
      link.setAttribute('aria-label', 'Plan my week in a new tab')
    }
    edit = button(picks, 'Edit', () => {
      fields.hidden = false
      edit.hidden = true
      from.focus()
    })
    edit.setAttribute('aria-label', 'Edit times')
    clear = button(picks, 'Clear', () => { reset('Home times cleared.'); load.focus() })
    hint = add(picks, 'small', 'Snow Day Home · one trip or a week. Local to this tab. Nothing saved or sent.')
    picker.onchange = async () => {
      if (!picker.files.length) return
      const file = picker.files.length === 1 ? picker.files[0] : null
      picker.value = ''
      reset('Checking Home times…')
      clear.hidden = false
      const ticket = version
      let raw = ''
      try { if (file && file.size <= maxHome) raw = await file.text() } catch {}
      if (!root.isConnected || ticket !== version) return
      const parsed = homeTrips(raw)
      if (!parsed) {
        if (raw.includes('UID:snow-work-')) return reset('Work or mixed calendar. Choose Save Home .ics in Plan my week.')
        return reset('Invalid Home file. Use the original export, not an example. One trip per day, in date order.')
      }
      const plan = homeDays(parsed, read().now)
      if (plan.error) return reset(plan.error)
      trips = parsed
      const choose = i => {
        saved = null
        from.value = trips[i].from
        to.value = trips[i].to
        note.textContent = ''
        update()
      }
      if (trips.length > 1) {
        fields.hidden = hint.hidden = true
        edit.hidden = false
        const field = add(dayPicker, 'label', 'Home trip · ' + trips.length + ' days · this tab only')
        select = add(field, 'select')
        select.autocomplete = 'off'
        for (const [i, day] of plan.days.entries()) add(select, 'option', day.label).value = i
        select.selectedIndex = plan.index
        select.onchange = () => choose(select.selectedIndex)
        select.focus()
      }
      choose(plan.index)
    }
  }
  preset(false)
  return () => { if (root.isConnected) update() }
}
