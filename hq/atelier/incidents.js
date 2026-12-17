// Use the shared verdict, but show only the events this room can see.
const delivery = (value) => {
  switch (value) {
    case 'delivered': return 'Delivery reported'
    case 'not-delivered': return 'Not delivered'
    case 'not-requested': return 'Not requested'
    default: return 'Delivery unknown'
  }
}

export function scheduleName(jobs, job) {
  const siblings = jobs.filter(j => j.name === job.name)
  const suffix = siblings.length > 1 ? ' · ' + (siblings.indexOf(job) + 1) + ' of ' + siblings.length : ''
  return (job.name || 'Schedule') + suffix
}

// A shared room's headline may belong to a sibling schedule. Match the
// archived finish to the current ledger by schedule ID, never by title.
export function selectedStatus(row, ledger) {
  const jobs = ledger.jobs.filter(job => job.id === row.job)
  const name = jobs.length === 1 ? scheduleName(ledger.jobs, jobs[0]) : row.name || 'Schedule'
  const unknown = message => ({
    name, status: message + (row.result === 'error' ? ' Recovery unknown.' : ''),
  })
  if (!ledger.ok) return unknown('No fresh reading.')
  if (jobs.length !== 1) return unknown('No unique schedule match.')
  const latest = ledger.events.find(e =>
    e.id.startsWith('run:') && e.keys.includes('job:' + row.job))
  if (!latest || latest.at <= row.end)
    return unknown('No newer result for this schedule in the current reading.')
  if (!latest.current || !latest.confirmed || latest.conflict || latest.id === 'run:' + row.id)
    return unknown(ledger.partial ? 'Partial reading.' : 'No reliable later result.')
  const status = latest.state === 'error' ? 'Later run failed'
    : row.result === 'error' ? 'Run recovered' : 'Later run completed'
  return { name, status, latest }
}

export function showSelection(panel, rows, ledger, { add, when, demo }) {
  const box = add(panel, 'section', '', 'rewind-evidence')
  add(box, 'small', (demo ? 'SIMULATED' : 'RECORDED') + '   /   REWIND HQ')
  const results = new Map([['error', 'Failed'], ['ok', 'Completed'], ['skipped', 'Skipped']])
  for (const row of rows) {
    const { name, status, latest } = selectedStatus(row, ledger)
    const line = add(box, 'div')
    add(line, 'strong', name)
    add(line, 'p', [when(row.end), results.get(row.result) || 'Unknown', delivery(row.delivery)].join(' · '))
    add(line, 'p', latest ? [when(latest.at), status, delivery(latest.delivery)].join(' · ') : status)
  }
  add(panel, 'h3', 'All room activity')
}

export function histories(room, ledger, snapshot, now) {
  if (!ledger.ok || !Array.isArray(snapshot.runs)) return []
  const runs = room.events.filter(e => e.id.startsWith('run:'))
  const items = []
  for (const job of ledger.jobs) {
    const key = 'job:' + job.id
    const visible = runs.filter(e => e.keys.includes(key))
    const failure = visible.find(e => e.state === 'error')
    if (!failure) continue
    if (items.some(item => item.failure === failure)) continue
    const name = scheduleName(ledger.jobs, job)
    const latest = visible[0]
    const conflict = latest.conflict
    const unknown = !latest.confirmed
    // A later completion supersedes an error only for this exact job.
    // Times are finish times, not proof of a retry or external delivery.
    const before = visible.find(e => e.state === 'completed' && e.at < failure.at)
    const failed = visible.filter(e => e.state === 'error' && (!before || e.at > before.at))
    const recent = now - latest.at < 86400000
    const current = latest.current && latest.keys.includes('faults')
    const status = current ? (ledger.partial ? 'Observed failure · partial reading' : 'Latest run failed')
      : conflict ? 'Conflicting records'
      : unknown ? 'Latest outcome unknown'
      : !recent ? 'Historical only'
      : latest.state === 'completed' ? 'Run recovered'
      : 'Earlier failure'
    items.push({
      name, status, current, partial: ledger.partial, conflict, unknown, recent, latest, failure, before, failed,
      pinned: room.top === failure && failure.keys.includes('faults'),
    })
  }
  return items.sort((a, b) => Number(b.pinned) - Number(a.pinned) ||
    Number(b.current) - Number(a.current) || b.latest.at - a.latest.at)
}

// Both views use the same bounded sequence and fixed labels.
function episode({ before, failed, latest }, row) {
  row(before ? 'Prior success' : 'No earlier success shown', before)
  if (failed.length > 3) {
    row('Failed', failed.at(-1))
    row((failed.length - 2) + ' more failed runs')
    row('Latest failure', failed[0])
  } else {
    for (const e of failed.slice().reverse()) row('Failed', e)
  }
  if (latest.state === 'completed') row('Later success', latest)
}

// Replay exactly the finishes visible in this episode. No lookup by name,
// no fabricated starts and no wider history read for a private room.
export function comparison(item) {
  if (item.conflict || item.unknown || !item.recent) return []
  const rows = []
  episode(item, (label, event) => {
    if (!event) return
    rows.push({
      id: event.id,
      job: event.keys.find(k => k.startsWith('job:'))?.slice(4),
      agent: event.keys.find(k => k.startsWith('agent:'))?.slice(6),
      name: item.name,
      end: event.at,
      result: event.state === 'completed' ? 'ok' : 'error',
      delivery: event.delivery,
      label,
      report: delivery(event.delivery),
    })
  })
  if (rows.length < 2 || !rows[0].job || rows.some((r, i) =>
    r.job !== rows[0].job || (i && r.end <= rows[i - 1].end))) return []
  return rows
}

function timeline(parent, item, add, when, compare) {
  const { name, status, conflict, current, unknown, recent } = item
  const section = add(parent, 'section', '', 'run-trace')
  if (!item.pinned || !current) {
    add(section, 'b', name)
    add(section, 'strong', status)
  }
  if (conflict) {
    add(section, 'p', current
      ? 'Earlier records disagree. No reliable comparison.'
      : 'The records disagree. Check individual entries below before drawing conclusions.')
    return
  }
  const list = add(section, 'ol')
  function row(title, event) {
    const li = add(list, 'li', '', event?.state || 'gap')
    add(li, 'b', title)
    if (event) {
      add(li, 'time', when(event.at))
      add(li, 'small', delivery(event.delivery))
    }
  }
  episode(item, row)
  const rows = compare && comparison(item)
  if (rows?.length) {
    const key = add(section, 'button', 'Compare finishes →', 'compare-runs')
    key.onclick = () => compare(rows)
  }
  if (!recent) add(section, 'small', 'No result shown in the last 24 hours. Current outcome unknown.')
  else if (unknown) add(section, 'small', 'These records do not establish the latest result.')
}

// Construct from the first visible episode only. Never interpolate a label,
// name, status, DOM value or link. Even the delivery vocabulary is closed.
export function incidentPrompt(item, demo) {
  const { current, partial, conflict, unknown, recent, latest } = item
  const lines = [
    (demo ? 'Simulated demo' : 'Private snapshot') + ' · One schedule. History may have gaps.',
  ]
  const row = (label, run) => lines.push(run ? label + ' — ' + delivery(run.delivery) : label)
  if (conflict) {
    if (current) {
      lines.push('Earlier records conflict. No reliable comparison.')
      row(partial ? 'Observed failure · partial reading' : 'Latest run failed', latest)
    } else lines.push('Conflicting records. Current outcome and delivery unknown.')
  } else {
    episode(item, row)
    lines.push(unknown ? 'Latest outcome and delivery unknown.'
      : !recent ? 'Historical only. Current outcome and delivery unknown.'
      : current ? (partial ? 'Observed failure. Reading incomplete.' : 'Latest run failed.')
      : latest.state === 'completed' ? 'Run recovered. Cause unknown.'
      : 'Earlier failure. Current outcome unknown.')
  }
  lines.push('Run success does not prove delivery. Reported delivery does not prove receipt.',
    'Using only this summary, briefly interpret the evidence and suggest one safe check for me. ' +
    'No guesses, tools, commands, writes or retries.')
  return lines.join('\n')
}

function askOpenClaw(panel, first, add, demo, review) {
  const prompt = incidentPrompt(first, demo)
  const ask = add(panel, 'section', '', 'ask-local')
  const bar = add(ask, 'div', '', 'ask-bar')
  add(bar, 'b', 'Ask OpenClaw')
  const copy = add(bar, 'button', 'Copy prompt', 'ask-copy')
  add(ask, 'small', (demo ? 'Simulated' : 'Private') +
    ' · Clipboard: a question plus anonymous run and delivery labels and counts for the first schedule. Nothing is sent.')
  const status = add(ask, 'small')
  status.setAttribute('role', 'status')
  const preview = add(ask, 'details', '', 'ask-preview')
  add(preview, 'summary', 'Preview prompt')
  const field = add(preview, 'textarea', prompt)
  field.readOnly = true
  field.setAttribute('aria-label', 'Anonymous prompt for OpenClaw')
  const select = add(preview, 'button', 'Select text', 'ask-select')
  function selectText() {
    if (field.value !== prompt) field.value = prompt
    preview.open = true
    status.textContent = 'Text selected. Use Copy or Ctrl/Cmd+C.'
    field.focus({ preventScroll: true })
    field.select()
    field.scrollTop = 0
    field.scrollIntoView({ block: 'end' })
  }
  select.onclick = selectText
  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(prompt)
      status.textContent = 'Copied. Paste into OpenClaw to ask.'
    } catch {
      if (!ask.isConnected) return
      if (ask.contains(document.activeElement) || document.activeElement === document.body) selectText()
      else status.textContent = 'Copy unavailable. Open the preview and select the text.'
    }
  }
  if (!demo && review) {
    const local = add(preview, 'div', '', 'ask-review')
    add(local, 'small', 'Local review link · not copied · priority may change')
    add(local, 'code', review)
  }
}

export function showHistory(panel, items, { add, when, demo, review, compare }) {
  if (!items.length) return
  askOpenClaw(panel, items[0], add, demo, review)
  const box = add(panel, 'section', '', 'run-history')
  add(box, 'h3', 'Run history')
  add(box, 'small', (demo ? 'Simulated · ' : '') + 'Recent snapshot only · May have gaps')
  timeline(box, items[0], add, when, compare)
  if (items.length > 1) {
    const rest = add(box, 'details', '', 'other-runs')
    add(rest, 'summary', 'Other schedules with failures · ' + (items.length - 1))
    for (const item of items.slice(1)) timeline(rest, item, add, when, compare)
  }
}

// Normal snapshot polls also refresh an open drawer. Do not disturb the
// reader's selection, scroll or expanded sections on an unchanged reading.
export function updateActivity(drawer, live, content) {
  for (const el of content.querySelectorAll('details'))
    el.open = !!live.querySelector('.' + el.className + '[open]')
  const ask = live.querySelector('.ask-local')
  const next = content.querySelector('.ask-local')
  const field = ask?.querySelector('textarea')
  const changed = ask && next && field.defaultValue !== next.querySelector('textarea').defaultValue
  // Compare the prompt, not browser-added textarea styles or feedback.
  const keep = ask && next && !changed
  if (keep) {
    const link = ask.querySelector('.ask-review')
    const replacement = next.querySelector('.ask-review')
    if (link && !replacement) link.remove()
    if (!link && replacement) ask.querySelector('details').append(replacement)
  }
  if (live.childElementCount === content.childElementCount &&
      [...content.children].every((child, i) =>
        keep && child === next ? live.children[i] === ask : child.isEqualNode(live.children[i]))) {
    // isEqualNode ignores handlers. Identical names and minute labels can hide
    // a new pinned failure. Keep focus, but follow the current offer.
    const follow = live.querySelector('.follow-offer .follow-key')
    if (follow) follow.onclick = content.querySelector('.follow-offer .follow-key').onclick
    const newer = content.querySelectorAll('.compare-runs')
    live.querySelectorAll('.compare-runs').forEach((key, i) => { key.onclick = newer[i].onclick })
    return
  }
  const y = drawer.scrollTop
  const focused = document.activeElement
  const restore = live.contains(focused)
  const selector = focused.tagName === 'SUMMARY' ? '.' + focused.parentElement.className + ' summary'
    : focused === field ? '.ask-local textarea'
    : focused.classList.contains('ask-copy') ? '.ask-copy'
    : focused.classList.contains('ask-select') ? '.ask-select'
    : focused.classList.contains('follow-key') ? '.follow-key' : ':scope > button'
  // Keep selection, scroll and pending clipboard feedback on unrelated polls.
  // A changed prompt must never inherit a stale partial selection or “Copied”.
  const selected = focused === field && field.selectionStart !== field.selectionEnd
  if (keep) {
    // Detaching even the same textarea loses the selection on mobile.
    for (const child of [...live.children]) if (child !== ask) child.remove()
    while (content.firstChild && content.firstChild !== next) live.insertBefore(content.firstChild, ask)
    next.remove()
    live.append(content)
  } else {
    if (changed && (ask.contains(focused) || ask.querySelector('details').open))
      next.querySelector('[role=status]').textContent = 'Evidence changed. Review the updated prompt.'
    live.replaceChildren(content)
  }
  drawer.scrollTop = y
  if (restore && !focused.isConnected) {
    const target = live.querySelector(selector) || drawer.querySelector('#close')
    target.focus({ preventScroll: true })
    if (selected && changed) {
      target.select()
      target.scrollTop = 0
    }
    if (changed && next.contains(target)) target.scrollIntoView({ block: 'nearest' })
  }
}
