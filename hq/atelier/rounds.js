import { handover, attentionRoom } from './events.js'

const clock = (at, demo) => demo ? new Date(at).toISOString().slice(11, 16) + ' UTC'
  : new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
const stamp = (time, at, demo) =>
  (demo || new Date(time).toDateString() === new Date(at).toDateString() ? ''
    : new Date(time).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ' ') + clock(time, demo)
const count = (n, word) => n + ' ' + word + (n === 1 ? '' : 's')
const receipt = delivery => {
  if (delivery === 'delivered') return 'Delivery was reported.'
  if (delivery === 'not-delivered') return 'The result was not delivered.'
  if (delivery === 'not-requested') return 'No delivery was requested.'
  return 'No delivery confirmation.'
}

// Current evidence only. Never plan the journey from a name, a URL parameter
// or the historical replay. A saved layout may have no matching room at all.
export function itinerary(rooms, ledger, at) {
  const { summary, first } = handover(ledger)
  const stops = []
  const linked = e => attentionRoom(rooms, e)
  function visit(event, title, text, tone) {
    const room = linked(event)
    if (room) stops.push({ room, title, text, tone, at: event.at })
  }
  const waiting = ledger.events.filter(e => e.keys.includes('decisions') && e.state === 'pending')
  const faults = ledger.events.filter(e => e.keys.includes('faults'))
  const runs = ledger.events.filter(e => e.id.startsWith('run:') && at - e.at < 86400000)
  const seen = new Set()
  let success, recovered, score = 0
  for (const run of runs) {
    const job = run.keys.find(k => k.startsWith('job:'))
    if (!job || seen.has(job)) continue
    seen.add(job)
    if (!run.current || run.state !== 'completed') continue
    const dest = linked(run)
    if (!dest) continue
    // Prefer a recovery, then a job-specific room with a receipt. A shared
    // Scheduler can be showing the failure of a different job at the same time.
    const fixed = !run.conflict && runs.some(r => r.keys.includes(job) && r.state === 'error' && r.at < run.at)
    const rank = 1 + 4 * Number(fixed) + 2 * Number(dest.sources.includes(job)) +
      Number(run.delivery === 'delivered')
    if (rank <= score) continue
    score = rank
    success = run
    recovered = fixed
  }
  const jobName = e => ledger.jobs.find(j => e.keys.includes('job:' + j.id))?.name || 'A schedule'
  if (success) {
    visit(success, recovered ? 'Back on track' : 'Completed',
      jobName(success) + (recovered ? ' passed after a failed run. ' : ' finished. ') +
      receipt(success.delivery), 'good')
  }
  const pending = waiting.find(linked)
  if (pending) {
    visit(pending, 'Decision waiting', pending.label + ' needs permission. Review the request in OpenClaw.', 'waiting')
  } else if (!waiting.length) {
    const running = ledger.events.find(e => e.state === 'running' && e.id.startsWith('active:') && linked(e))
    if (running) visit(running, 'In progress', running.label + ' was still running at this reading.', 'good')
  }
  // End on the same priority as the agent's review link. More failures remain
  // visible in the overview count and the full Activity history.
  for (const fault of faults.filter(linked).slice(0, 2).reverse()) {
    visit(fault, summary.partial ? 'Observed failure' : 'Latest run failed', jobName(fault) + ' failed. ' + receipt(fault.delivery), 'fault')
  }
  if (first?.id === 'health') {
    visit(first, 'Check the gateway', 'The gateway check failed. Check the connection before retrying work.', 'fault')
  }
  const schedules = summary.schedules == null ? 'Schedule count unknown' : count(summary.schedules, 'schedule')
  const lines = [
    summary.gateway === 'check' ? 'Gateway check failed.' : '',
    summary.partial ? 'Partial reading.' : '',
    summary.fresh
      ? schedules + ' · ' + (summary.failedLastRuns24h == null
        ? 'Failure count unknown.'
        : count(summary.failedLastRuns24h, 'failure') + ' to review (24h).')
      : 'No fresh schedule reading. Check the connection to OpenClaw.',
    summary.waitingSessions == null ? 'Session status unknown.' : count(summary.waitingSessions, 'decision') + ' waiting.',
  ]
  // A shared source can describe a failure without an individually linked job.
  // If the first priority has no destination, finish at the building, not a
  // lower-priority room that could look like the source of the alert.
  if (first && !linked(first)) {
    stops.push({ title: 'No linked room', tone: 'waiting', text:
      'The top alert (' + summary.priority + ') has no visible room. Review it at the Front desk.' })
  }
  if (summary.fresh && !summary.partial && !first && !stops.length) lines.push('No recent linked highlights.')
  return [{ title: 'Morning rounds', text: lines.filter(Boolean).join(' ') }, ...stops]
}

export function guide({ root, stops, at, demo, add, button, show, leave, glide }) {
  const box = add(root, 'section', '', 'rounds')
  box.setAttribute('aria-label', 'Morning rounds')
  const story = add(box, 'div', '', 'rounds-story')
  story.setAttribute('aria-live', 'polite')
  story.setAttribute('aria-atomic', 'true')
  const controls = add(box, 'div', '', 'rounds-controls')
  let current = 0, timer
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const lifetime = new AbortController()
  const opts = { signal: lifetime.signal }
  const prev = button(controls, '←', () => step(-1))
  prev.setAttribute('aria-label', 'Previous stop')
  const play = button(controls, 'Play', () => timer ? pause() : schedule())
  const next = button(controls, 'Next →', () => step(1), 'gold')
  const close = button(controls, '×', () => leave())
  close.setAttribute('aria-label', 'End rounds')
  function pause() {
    clearTimeout(timer)
    timer = undefined
    glide(false)
    play.textContent = 'Play'
  }
  function schedule() {
    if (reduced.matches || document.hidden || current === stops.length - 1) return
    glide(true)
    play.textContent = 'Pause'
    timer = setTimeout(() => {
      if (root.dataset.ready !== 'yes') return schedule()
      step(1)
      schedule()
    }, 9000)
  }
  function step(by = 0) {
    pause()
    if (current + by < 0) return
    if (current + by >= stops.length) return leave(!!stops[current].room)
    current += by
    const stop = stops[current]
    const last = current === stops.length - 1
    story.replaceChildren()
    const line = [
      (current + 1) + ' / ' + stops.length,
      demo ? 'Simulated' : 'Private',
      'Snapshot ' + clock(at, demo),
    ]
    add(story, 'small', line.join('　·　'))
    const title = add(story, 'h2', stop.room?.name || stop.title)
    if (stop.room) add(title, 'span', stop.title + ' · ' + stamp(stop.at, at, demo))
    add(story, 'p', stop.text)
    story.dataset.tone = stop.tone || 'start'
    story.scrollTop = 0
    prev.hidden = stops.length === 1
    prev.disabled = current === 0
    play.hidden = reduced.matches || last
    next.textContent = last ? (stop.room ? 'Stay here' : 'Finish') : 'Next →'
    close.hidden = stops.length === 1
    show(stop.room)
    if (document.activeElement === document.body || document.activeElement === prev && prev.disabled ||
        document.activeElement === play && play.hidden) next.focus({ preventScroll: true })
  }
  function keys(e) {
    if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return
    if (e.key === 'Escape') leave()
    else if (e.key === 'ArrowRight') step(1)
    else if (e.key === 'ArrowLeft') step(-1)
    else return
    e.preventDefault()
  }
  document.addEventListener('keydown', keys, opts)
  document.addEventListener('visibilitychange', pause, opts)
  root.querySelector('.brand').addEventListener('click', pause, opts)
  window.addEventListener('hashchange', pause, opts)
  root.querySelector('.vista').addEventListener('pointerdown', pause, opts)
  reduced.addEventListener('change', () => {
    pause()
    play.hidden = reduced.matches || current === stops.length - 1
  }, opts)
  step()
  next.focus({ preventScroll: true })
  return () => {
    pause()
    lifetime.abort()
    box.remove()
  }
}
