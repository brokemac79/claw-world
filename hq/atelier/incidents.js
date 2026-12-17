// Only a failed scheduled run visible in this room can start a history.
// The raw snapshot can veto a conclusion (e.g. skipped or ambiguous runs),
// never supply another room's events or an explanation for a failure.
const delivery = (value) => {
  switch (value) {
    case 'delivered': return 'Delivery reported'
    case 'not-delivered': return 'Not delivered'
    case 'not-requested': return 'Not requested'
    default: return 'Delivery unknown'
  }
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
    const siblings = ledger.jobs.filter(j => j.name === job.name)
    const suffix = siblings.length > 1 ? ' · ' + (siblings.indexOf(job) + 1) + ' of ' + siblings.length : ''
    const name = (job.name || 'Schedule') + suffix
    const records = snapshot.runs.filter(r => r.job === job.id)
    const latest = visible[0]
    // The ledger omits skipped results and deduplicates run IDs. Don't
    // mistake its first visible row for proof when the snapshot disagrees.
    const unknown = records.some(r => !Number.isSafeInteger(r.end) || r.end <= 0 || r.end > latest.at)
    const disputed = records.filter(r => records.some(other =>
      (r.id === other.id && r.end !== other.end) ||
      (r.end === other.end && (r.result !== other.result || delivery(r.delivery) !== delivery(other.delivery)))
    ))
    const ambiguous = ledger.jobs.some(j => j !== job && j.id === job.id)
    const conflict = ambiguous || disputed.length > 0
    const latestConflict = ambiguous || disputed.some(r => r.end === latest.at)
    // A later completion supersedes an error only for this exact job.
    // Times are finish times, not proof of a retry or external delivery.
    const before = visible.find(e => e.state === 'completed' && e.at < failure.at)
    const failed = visible.filter(e => e.state === 'error' && (!before || e.at > before.at))
    const recent = now - latest.at < 86400000
    const current = !latestConflict && !unknown && recent && latest.keys.includes('faults')
    const status = current ? 'Latest run failed'
      : conflict ? 'Conflicting records'
      : unknown ? 'Latest outcome unknown'
      : !recent ? 'Historical only'
      : latest.state === 'completed' ? 'Run recovered'
      : 'Earlier failure'
    items.push({
      name, status, current, conflict, unknown, recent, latest, failure, before, failed,
      pinned: room.top === failure && failure.keys.includes('faults'),
    })
  }
  return items.sort((a, b) => Number(b.pinned) - Number(a.pinned) ||
    Number(b.current) - Number(a.current) || b.latest.at - a.latest.at)
}

function timeline(parent, item, add, when) {
  const { name, status, conflict, latest, before, failed, current, unknown, recent } = item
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
  row(before ? 'Prior success' : 'No earlier success shown', before)
  if (failed.length > 3) {
    row('Failed', failed.at(-1))
    row((failed.length - 2) + ' more failed runs')
    row('Latest failure', failed[0])
  } else {
    for (const e of failed.slice().reverse()) row('Failed', e)
  }
  if (latest.state === 'completed') row('Later success', latest)
  if (!recent) add(section, 'small', 'No result shown in the last 24 hours. Current outcome unknown.')
  else if (unknown) add(section, 'small', 'These records do not establish the latest result.')
}

export function showHistory(panel, items, { add, when, demo, review }) {
  if (!items.length) return
  const box = add(panel, 'section', '', 'run-history')
  add(box, 'h3', 'Run history')
  add(box, 'small', (demo ? 'Simulated · ' : '') + 'Recent snapshot only · May have gaps')
  timeline(box, items[0], add, when)
  if (items.length > 1) {
    const rest = add(box, 'details', '', 'other-runs')
    add(rest, 'summary', 'Other schedules with failures · ' + (items.length - 1))
    for (const item of items.slice(1)) timeline(rest, item, add, when)
  }
  const ask = add(box, 'details', '', 'ask-local')
  add(ask, 'summary', 'Ask OpenClaw to investigate')
  add(ask, 'p', 'Use only ' + (demo ? 'the simulated' : 'my local') +
    ' HQ snapshot. Compare failed runs with prior and later results. Check delivery separately. ' +
    'No names, IDs, error text, changes or retries.')
  if (review) {
    add(ask, 'small', 'Current priority · may change when opened')
    add(ask, 'code', review)
  }
}

// Normal snapshot polls also refresh an open drawer. Do not disturb the
// reader's selection, scroll or expanded sections on an unchanged reading.
export function updateActivity(drawer, live, content) {
  for (const el of content.querySelectorAll('details'))
    el.open = !!live.querySelector('.' + el.className + '[open]')
  if (live.childElementCount === content.childElementCount &&
      [...content.children].every((child, i) => child.isEqualNode(live.children[i]))) return
  const y = drawer.scrollTop
  const focused = document.activeElement
  const restore = live.contains(focused)
  const selector = focused.tagName === 'SUMMARY' ? '.' + focused.parentElement.className + ' summary' : 'button'
  live.replaceChildren(content)
  if (restore) (live.querySelector(selector) || drawer.querySelector('#close')).focus({ preventScroll: true })
  drawer.scrollTop = y
}
