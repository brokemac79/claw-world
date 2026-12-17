import { traceJob } from './rewind.js'
import { outcome, destinations } from './shift.js'

// A time step is one recorded instant, even if several schedules finished
// together. The slider moves from finish to finish, not through wall time.
export function rewindControls({ root, add, button, reel, pages, demo, partial, show, leave }) {
  const bar = add(root, 'section', '', 'rewind')
  bar.setAttribute('aria-label', 'Rewind HQ')
  const text = add(bar, 'div', '', 'rewind-caption')
  text.setAttribute('aria-live', 'polite')
  text.setAttribute('aria-atomic', 'true')
  const position = add(text, 'small')
  const title = add(text, 'h2')
  const note = add(text, 'p')
  const trail = add(bar, 'div', '', 'rewind-trail')
  const tracks = reel.tracks || []
  const traceLabel = tracks.length ? 'Room or schedule' : 'Trace a room'
  const hint = add(trail, 'span', traceLabel)
  let target
  const enter = button(trail, demo ? 'Visit room →' : 'Open live room →',
    () => { if (target) leave(target, steps[i].rows) }, 'rewind-enter')
  const choose = add(trail, 'select')
  choose.setAttribute('aria-label', tracks.length ? 'Trace a room or schedule' : traceLabel)
  const all = reel.steps.map((step, index) => ({ ...step, index }))
  // Assign numbers using the same floors and room slots as Find, even if
  // the other Studio has no finishes or the two jobs finish in reverse.
  const locations = new Map()
  for (const [wing, page] of pages.entries()) for (const deck of page.decks)
    deck.rooms.forEach((room, index) => locations.set(room,
      (pages.length > 1 ? 'Wing ' + (wing + 1) + ' · ' : '') + deck.title + ' · Room ' + (index + 1)))
  const order = [...locations.keys()]
  const available = new Set(all.flatMap(step => step.rooms))
  const linked = order.filter(room => available.has(room))
  const fold = name => name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  choose.add(new Option('All rooms', ''))
  if (tracks.length) {
    const jobs = add(choose, 'optgroup')
    jobs.label = 'Schedules'
    for (const [n, track] of tracks.entries()) jobs.append(new Option(track.label, 'j' + n))
  }
  const group = tracks.length && linked.length ? add(choose, 'optgroup') : choose
  if (group !== choose) group.label = 'Rooms'
  for (const [n, room] of linked.entries()) {
    const unique = order.filter(r => fold(r.name) === fold(room.name))
    const suffix = unique.length === 1 ? '' : ' · ' + (unique.indexOf(room) + 1) + ' of ' + unique.length + ' · ' + locations.get(room)
    group.append(new Option(room.name + suffix, String(n)))
  }
  trail.hidden = !linked.length && !tracks.length
  const track = add(bar, 'div', '', 'rewind-track')
  const marks = add(track, 'div', '', 'rewind-marks')
  marks.setAttribute('aria-hidden', 'true')
  const seek = add(track, 'input')
  seek.type = 'range'
  seek.min = 0
  seek.step = 1
  seek.setAttribute('aria-label', 'Recorded finishes')
  const controls = add(bar, 'div', '', 'rewind-controls')
  let i = reel.initial ?? 0, timer, last, pins, steps = all
  const previous = button(controls, '←', () => jump(i - 1))
  previous.setAttribute('aria-label', 'Earlier finish')
  const play = button(controls, 'Play', () => {
    if (timer) return pause()
    if (i === last) paint(0)
    schedule()
  }, 'gold')
  const next = button(controls, '→', () => jump(i + 1))
  next.setAttribute('aria-label', 'Later finish')
  const exit = button(controls, 'Summary', () => leave())
  const life = new AbortController()
  const opts = { signal: life.signal }
  const stamp = t => new Date(t).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit',
    ...(demo ? { timeZone: 'UTC' } : { timeZoneName: 'shortOffset' }),
  }) + (demo ? ' UTC' : '')
  function select(room, trackJob) {
    const time = steps[i].time
    choose.value = trackJob ? 'j' + tracks.indexOf(trackJob) : room ? String(linked.indexOf(room)) : ''
    // Narrow the controls to this room. The rest of the building still
    // shows the last known finishes at the same instant.
    steps = trackJob ? traceJob(all, trackJob.job, order) : !room ? all : all.filter(s => s.rooms.includes(room)).map(s => ({
      ...s, rooms: [room], rows: s.rows.filter(r => destinations(r, [room]).length),
    }))
    last = steps.length - 1
    seek.max = last
    track.hidden = previous.hidden = next.hidden = play.hidden = !last
    marks.replaceChildren()
    pins = steps.map(({ rows }) => add(marks, 'span', '',
      rows.some(r => r.result === 'error') ? 'fail' : rows.every(r => r.result === 'ok') ? 'pass' : ''))
    jump(Math.max(0, steps.findLastIndex(s => s.time <= time)))
  }
  choose.onchange = () => choose.value.startsWith('j')
    ? select(null, tracks[Number(choose.value.slice(1))])
    : select(choose.value ? linked[Number(choose.value)] : null)
  function pick(room) {
    select(room)
    ;(last ? seek : choose).focus({ preventScroll: true })
  }
  const trace = { pick, available: new Set(linked) }
  function pause() {
    clearTimeout(timer)
    timer = null
    play.textContent = i === last ? 'Again' : 'Play'
  }
  function schedule() {
    if (i === last || document.hidden) return pause()
    play.textContent = 'Pause'
    timer = setTimeout(() => {
      if (root.dataset.ready === 'yes') paint(i + 1)
      schedule()
    }, 2400)
  }
  function jump(n) {
    paint(Math.min(last, Math.max(0, n)))
    pause()
  }
  function paint(n) {
    i = n
    const step = steps[i]
    const { time, rows, rooms } = step
    target = choose.value ? rooms[0] : null
    hint.hidden = !!target
    enter.hidden = !target
    enter.title = target ? 'Leave replay and visit ' + target.name : ''
    hint.textContent = choose.value ? 'No room linked' : traceLabel
    seek.value = String(i)
    previous.disabled = i === 0
    next.disabled = i === last
    pins.forEach((pin, at) => pin.classList.toggle('now', i === at))
    const source = demo ? 'Simulated' : tracks.length ? 'Private' : 'Recorded'
    const count = (i + 1) + '/' + steps.length
    position.textContent = source + (tracks.length ? ' · Recent' : '') + ' · ' + stamp(time) +
      ' · ' + count + (partial ? ' · Partial' : '')
    const one = rows[0]
    title.textContent = rows.length === 1 ? one.name || 'Schedule' : rows.length + ' simultaneous finishes'
    const receipt = one.delivery === 'delivered' ? 'Delivery reported' : outcome(one).receipt
    const summary = rows.length === 1 ? outcome(one).result + ' · ' + receipt :
      rows.filter(r => r.result === 'error').length + ' failed'
    const dest = rooms.length ? rooms[0].name + (rooms.length > 1 ? ' + ' + (rooms.length - 1) : '') :
      'No room linked'
    note.textContent = summary + '　·　' + dest
    text.scrollTop = 0
    note.title = rooms.map(r => r.name).join(' · ')
    seek.setAttribute('aria-valuetext', [position.textContent, title.textContent, note.textContent].join(' · '))
    text.dataset.tone = pins[i].classList.contains('fail') ? 'fail' : ''
    show(reel.at(step.index), step, trace)
    if (document.activeElement === previous && !i || document.activeElement === next && i === last)
      seek.focus({ preventScroll: true })
  }
  seek.oninput = () => jump(Number(seek.value))
  document.addEventListener('visibilitychange', pause, opts)
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    if (e.key === 'Escape') leave()
    else if (e.target === seek || e.target === choose) return
    else if (e.key === 'ArrowLeft') jump(i - 1)
    else if (e.key === 'ArrowRight') jump(i + 1)
    else return
    e.preventDefault()
  }, opts)
  select(null, tracks.find(t => t.job === reel.job))
  const initial = last ? seek : trail.hidden ? exit : choose
  initial.focus({ preventScroll: true })
  return () => {
    pause()
    life.abort()
    bar.remove()
  }
}
