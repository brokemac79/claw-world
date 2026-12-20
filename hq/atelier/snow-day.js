// Only bundled into Claw-HQ.html. The parent posts after iframe.load; at
// that point the fonts and the 17 models may still be loading.
import { installGuestDirector } from './london.js'
import { schedule, walks } from '../../snow-day/plan.mjs'
import { liveRail } from './watch-reads.js'
import { readSignal } from './watch-signal.js'
import { delivery } from './snow-delivery.js'
import { cutaway } from './snow-cutaway.js'

const decisions = ['pending', 'approved', 'declined', 'conflict']
function valid(m) {
  return m !== null && typeof m === 'object' && Object.getPrototypeOf(m) === Object.prototype &&
    Object.keys(m).length === 3 && ['type', 'walk', 'decision'].every(k => Object.hasOwn(m, k)) &&
    m.type === 'claw-world:snow-day' && walks.includes(m.walk) && decisions.includes(m.decision)
}

if (window !== parent && location.href === 'about:srcdoc' && window.origin === 'null' &&
    document.documentElement.matches('[data-offline][data-demo]')) {
  // Sandboxed srcdoc has an opaque origin, including under file:. Identify
  // the direct embedder by WindowProxy, not by an origin string like "null".
  let current, update, exploring = false, stop = 0
  window.addEventListener('message', event => {
    if (event.source !== parent || !event.isTrusted) return
    // The live frame accepts only progress for its original fixture.
    const watch = readSignal(event.data)
    if (watch && (!current || current.watch?.scope === watch.scope)) {
      current = {watch}
      update?.()
      return
    }
    if (current?.watch || current?.delivery) return
    if (!current && ['claw-world:four:files','claw-world:four:folder','claw-world:four:minimal'].includes(event.data)) {
      current = { delivery: event.data.split(':').at(-1) }
      update?.()
      return
    }
    if (!valid(event.data)) return
    const { walk, decision } = event.data
    if (current?.walk === walk && current.decision === decision) return
    if (!current || current.walk !== walk || [decision, current.decision].includes('conflict')) stop = 0
    current = { walk, decision }
    update?.()
  })
  installGuestDirector(context => {
    let tour
    const { rooms, signal } = context
    const room = type => rooms.find(r => r.type === type && !r.hidden)
    function refresh() {
      if (!current) return
      const pair = [room(current.delivery || current.watch ? 'library' : 'home'), room('engineering')]
      if (pair.includes(undefined)) return
      if (current.watch) {
        if (tour) tour.receive(current.watch)
        else tour = liveRail(context, pair, current.watch)
        return
      }
      if (current.delivery) {
        tour ??= delivery(context, pair, current.delivery)
        return
      }
      tour ??= guide(context, pair, {
        save(i, away) { stop = i; exploring = away },
      })
      tour.load(current, stop, exploring)
    }
    update = refresh
    signal.addEventListener('abort', () => {
      if (update === refresh) update = null
      tour?.destroy()
    })
    refresh()
    return {
      get active() { return !!tour?.active },
      get playing() { return tour.playing },
      paint(...args) { tour.paint(...args) },
    }
  })
}

const range = slot => slot.start + '–' + slot.end
function script({ walk, decision }) {
  if (decision === 'conflict') return [
    ['Home', 'Two notices disagree.', 'Two confirmed pickup times. Home must ask the school.', 'Time unconfirmed', 'Waiting'],
    ['Decision', 'Stopped at Home.', 'No time crossed. Engineering never started. No files made.', 'Needs clarification', 'Not started'],
  ]
  const { busy, after, before, pickup } = schedule(walk)
  const shared = range(busy), check = range(after)
  const ending = {
    pending: ['Awaiting approval.', 'The check fits before the walk. No files made.', 'Busy ' + shared, 'Proposed ' + check],
    approved: ['Approved. Both fit.', 'Two separate .ics files. No calendar changed.', 'Busy ' + shared, 'Check ' + check],
    declined: ['Original kept.', 'The check still overlaps by ' + walk + ' minutes. No files made.', 'Busy ' + shared, 'Original ' + range(before)],
  }[decision]
  return [
    ['Home', 'School closes early.', 'Pickup at ' + pickup + ' • ' + walk + ' minutes each way. The walk overlaps work.', 'Busy ' + shared, 'Original ' + range(before)],
    ['Handoff', 'Only two times cross.', 'The school notice and route stay at Home.', 'Start + end', 'Busy time only'],
    ['Engineering', 'A database change.', 'Move the 30-minute migration check before the busy time.', 'Busy ' + shared, 'Proposed ' + check],
    ['Decision', ...ending],
  ]
}

function guide({ root, frame, view, entries, add, button, reduced, signal, restore, invalidate }, pair, state) {
  const top = add(root, 'div', '', 'frost-top')
  const brand = add(top, 'div', '❄  Snow Day')
  add(brand, 'small', 'Recorded example')
  button(top, 'Explore 17 rooms ↗', leave)
  const copy = add(root, 'div', '', 'frost-copy')
  copy.setAttribute('role', 'status')
  copy.setAttribute('aria-atomic', 'true')
  const title = add(copy, 'strong'), detail = add(copy, 'span')
  // The projection itself is inert. Include its changing times in the live caption.
  const transcript = add(copy, 'div', '', 'frost-transcript')
  const snowbank = add(root, 'div', '', 'frost-bank')
  const layer = add(frame, 'div', '', 'frost-layer')
  const scene = cutaway({ layer, view, entries, add, pair })
  const nav = add(root, 'nav', '', 'frost-stops')
  nav.setAttribute('aria-label', 'Snow Day walkthrough')
  const toggle = button(nav, '', play, 'frost-play')
  const resume = button(root.querySelector('.arrival'), '❄ Resume Snow Day', enter, 'frost-resume')
  const pieces = [top, copy, layer, nav, snowbank]
  let active = false, playing = false, i, lines, story, keys, elapsed, previous
  const last = () => i === lines.length - 1
  const duration = () => lines[i][0] === 'Handoff' ? 5200 : 4600

  function controls() {
    root.classList.toggle('snow-playing', playing)
    toggle.textContent = last() ? '↺ Replay' : reduced.matches ? 'Next →' : playing ? 'Ⅱ Pause' : '▶ Play'
  }
  function select(n, autoplay, mid = false) {
    i = n
    elapsed = mid || reduced.matches ? duration() / 2 : 0
    previous = null
    playing = autoplay && !last() && !reduced.matches
    state.save(i, !active)
    const [name, headline, text, home, work] = lines[i]
    root.dataset.snowStop = name
    title.textContent = headline
    detail.textContent = text
    keys.forEach((key, index) => {
      if (i === index) key.setAttribute('aria-current', 'step')
      else key.removeAttribute('aria-current')
    })
    const message = scene.set(story, name, home, work)
    transcript.textContent = message || 'Home: ' + home + '. Engineering: ' + work + '.'
    controls()
    invalidate()
  }
  function play() {
    if (last()) return select(0, true)
    if (reduced.matches) return select(i + 1, false)
    playing = !playing
    previous = null
    controls()
    invalidate()
  }
  function visibility(on) {
    active = on
    root.classList.toggle('snow-guide', on)
    frame.inert = on
    for (const node of pieces) node.hidden = !on
    resume.hidden = on
    if (!on) {
      root.classList.remove('snow-playing')
      delete root.dataset.snowStop
      delete root.dataset.snowOutcome
    }
  }
  function leave() {
    playing = false
    state.save(i, true)
    visibility(false)
    restore()
    resume.focus({ preventScroll: true })
  }
  function enter() {
    if (root.classList.contains('still')) root.querySelector('.still-key').click()
    visibility(true)
    root.dataset.snowOutcome = story.decision
    select(i, true)
    keys[i].focus({ preventScroll: true })
  }
  document.addEventListener('keydown', e => {
    if (!active || e.altKey || e.isComposing) return
    if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault()
      return
    }
    if (e.ctrlKey || e.metaKey) return
    if (e.key === 'Escape') leave()
    else if (['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) {
      const target = e.key === 'Home' ? 0 : e.key === 'End' ? keys.length - 1 :
        Math.max(0, Math.min(keys.length - 1, i + (e.key === 'ArrowRight' ? 1 : -1)))
      select(target, false, true)
      keys[i].focus({ preventScroll: true })
    } else return
    e.preventDefault()
    e.stopImmediatePropagation()
  }, { capture: true, signal })
  reduced.addEventListener('change', () => {
    if (active) select(i, false, true)
  }, { signal })
  document.addEventListener('visibilitychange', () => { previous = null }, { signal })

  return {
    get active() { return active },
    get playing() { return playing },
    load(data, n, away) {
      const focused = nav.contains(document.activeElement)
      const changed = !!story && data.walk === story.walk && !away && i === n &&
        ![story.decision, data.decision].includes('conflict')
      story = data
      lines = script(data)
      i = n
      nav.replaceChildren(toggle)
      keys = lines.map(([name], index) => {
        const key = button(nav, '', () => select(index, playing, !playing))
        add(key, 'small', '0' + (index + 1))
        add(key, 'span', name)
        return key
      })
      visibility(!away)
      if (away) return
      root.dataset.snowOutcome = story.decision
      select(i, changed ? playing : true, changed && !playing)
      if (focused) keys[i].focus({ preventScroll: true })
    },
    paint(ms, dirty, tick) {
      if (playing && previous !== null) elapsed += Math.max(0, Math.min(500, ms - previous))
      previous = ms
      if (playing && elapsed >= duration()) select(i + 1, true)
      scene.draw(ms, elapsed / duration(), dirty, tick, reduced.matches)
    },
    destroy() {
      visibility(false)
      for (const node of [...pieces, resume]) node.remove()
    },
  }
}
