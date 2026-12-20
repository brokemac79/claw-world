// A guided replay over the existing winter street and its room cameras.
// Only scripts/tour.mjs supplies this projection of the verified film day.
// Its two desk runs, local fit and two writers are separate steps.
import { T } from '../loft/kit.js'
import { stageDisplay, stageMinute } from '../loft/fittings.js'
import { paintCutaway } from '../loft/campus.js'

const minutes = stamp => Number(stamp.slice(0, 2)) * 60 + Number(stamp.slice(3))
const clock = n => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0')
const range = slot => slot.start + '–' + slot.end
// Keep the late attempt on-screen, past the dashed 15:12 deadline.
const first = 13 * 60
const spanMinutes = 145
const at = stamp => ((minutes(stamp) - first) / spanMinutes * 100) + '%'
const stops = ['Alert', 'Home', 'Work', 'Find a gap', 'Files']
const cases = [
  ['homeRead','Read Home input'], ['workRead','Read Work input'],
  ['homeSourceChange','Edit Home input'], ['workSourceChange','Edit Work input'],
  ['decisionRead','Read own decision'], ['otherDecision','Read other decision'],
  ['decisionChange','Change a decision'], ['homeWrite','Write Home file'], ['workWrite','Write Work file'],
]

export function playFilmDay(context, finish, keys) {
  const { root, frame, entries, view, reduced, add, button, invalidate } = context
  const { settings, home, work, roles, meeting, duration } = JSON.parse(document.getElementById('film-day-data').content.textContent)
  const { walk, pickup, deadline } = settings
  const room = type => [...entries.values()].find(e => e.r.type === type)
  const shots = [null, room('home'), room('engineering'), room('scheduler'), room('mailroom')]
  const monitor = [[], ['PICKUP', pickup], ['MIGRATION', duration + ' MIN'], [duration + ' MIN', 'BY ' + deadline], []]
  const camera = new T.OrthographicCamera(-8, 8, 5, -5, .1, 100)
  let proposed
  let index, started, modal, clue, trial, call, improved, current
  const session = new AbortController()
  const opts = { signal: session.signal }
  const bar = add(root, 'nav', '', 'play-bar')
  bar.setAttribute('aria-label', 'Snow Day')
  const start = add(bar, 'a', '‹ Start Here')
  start.href = 'Claw-World-Start-Here.html'
  const progress = add(bar, 'ol')
  progress.setAttribute('aria-label', 'Replay progress')
  const steps = stops.map(s => add(progress, 'li', s))
  button(bar, 'Explore HQ', finish)
  const article = add(root, 'section', '', 'play-card')
  const eyebrow = add(article, 'div', '', 'play-kicker')
  const title = add(article, 'h1')
  title.tabIndex = -1
  const intro = add(article, 'p')
  const actions = add(article, 'div', '', 'play-actions')
  const detail = add(article, 'div', '', 'play-hint')
  detail.setAttribute('role', 'status')
  const links = add(article, 'div', '', 'play-links')
  const badge = add(root, 'aside', '', 'play-slate')
  const bottom = add(root, 'section', '', 'play-clock')
  bottom.setAttribute('aria-label', 'The afternoon, in local time')
  const heading = add(bottom, 'div', '', 'plot-caption')
  const plot = add(bottom, 'div', '', 'plot-strip')
  const footer = add(bottom, 'div', '', 'plot-foot')
  root.classList.add('play-day')
  frame.inert = true
  const rail = type => {
    const row = add(plot, 'div', '', type)
    return (a, b, label, cls) => {
      const item = add(row, 'span', label, cls)
      item.style.left = at(a)
      item.style.width = (minutes(b) - minutes(a)) / spanMinutes * 100 + '%'
      item.title = label + ' · ' + a + '–' + b
      return item
    }
  }
  const block = rail('plot-real')
  block(meeting.start, meeting.end, 'Meeting', 'meeting')
  block(home.start, home.end, 'Pickup', 'family')
  const mark = rail('plot-proposal')
  const due = add(plot, 'i', '', 'plot-due')
  due.style.left = at(deadline)
  due.title = 'Due ' + deadline
  function setClock(slot, wrong = false) {
    trial?.remove()
    trial = null
    footer.replaceChildren()
    heading.replaceChildren()
    add(heading, 'b', slot ? 'Review ' + range(slot) : 'Wed 23 Dec · Sample day')
    add(heading, 'span', 'Due ' + deadline)
    if (slot) trial = mark(slot.start, slot.end, 'Review', wrong ? 'plot-miss' : 'plot-fit')
    add(footer, 'span', 'Meeting ' + range(meeting), 'plot-meet')
    add(footer, 'span', 'Pickup trip ' + range(home), 'plot-home')
    add(footer, 'span', '13:00–15:25', 'plot-end')
  }
  function fact(a, b) {
    const line = add(badge, 'div')
    add(line, 'span', a)
    add(line, 'b', b)
  }
  function link(label, href) {
    const a = add(links, 'a', label)
    a.href = href
    return a
  }
  function main(label, action) { return button(actions, label, action, 'play-primary') }
  function showProof() {
    const box = modal = add(document.body, 'dialog', '', 'key-sheet key-record day-receipt')
    box.setAttribute('aria-labelledby', 'role-proof')
    const top = add(box, 'div', '', 'key-heading')
    add(top, 'span', 'Recorded · NVIDIA OpenShell')
    const close = button(top, 'Close', () => box.close())
    add(box, 'h2', 'Who could do what?').id = 'role-proof'
    add(box, 'p', 'The same nine test actions were allowed for each role before confinement. See what the sandbox allowed during the filmed run.')
    const options = add(box, 'div', '', 'proof-roles')
    const result = add(box, 'div', '', 'proof-record')
    const tabs = ['Home', 'Work', 'Home writer', 'Work writer'].map((name, i) => button(options, name, () => choose(i)))
    function choose(i) {
      result.replaceChildren()
      tabs.forEach((b, n) => b.setAttribute('aria-pressed', n === i))
      const { checks, control } = roles[i]
      const pass = row => cases.filter(([id]) => row[id] === 'allowed').length
      add(result, 'h3', pass(control) + ' of 9 allowed before · ' + pass(checks) + ' inside')
      const list = add(result, 'ul')
      for (const [id, label] of cases) {
        const row = add(list, 'li')
        add(row, 'span', label)
        const ok = checks[id] === 'allowed'
        add(row, 'b', ok ? 'Allowed' : 'Blocked', ok ? 'okay' : '')
      }
      add(result, 'p', i < 2 ? 'These are test actions. The OpenClaw agent itself used only its read tool.' : 'The writer is code. It received one approved event and wrote one local calendar file.')
    }
    choose(index === 4 ? 2 : index === 1 ? 0 : 1)
    box.onclose = () => {
      box.remove()
      if (modal === box) modal = null
      invalidate()
    }
    box.showModal()
    close.focus({preventScroll:true})
  }
  function ask(start) {
    const end = minutes(start) + duration
    const interval = { start, end: clock(end) }
    const late = end - minutes(deadline)
    const caught = end - minutes(home.start)
    const picked = start === work.start
    proposed = start
    invalidate()
    const message = picked ? 'Exactly. The review ends as the meeting starts.' :
      late > 0 ? interval.end + ' is ' + late + ' minutes late. Try earlier.' :
      'You’ll have to leave ' + caught + ' minutes before the review ends.'
    detail.textContent = message
    detail.dataset.fit = picked ? 'yes' : 'no'
    for (const b of call.children) b.setAttribute('aria-pressed', String(b.textContent === start))
    setClock(interval, !picked)
    improved.hidden = !picked
    clue.hidden = picked
    detail.scrollIntoView({ block:'nearest' })
  }
  function move(to) {
    proposed = null
    index = to
    started = performance.now()
    current = shots[to]
    root.dataset.play = String(to)
    root.scrollTop = article.scrollTop = 0
    for (const [i, s] of steps.entries()) {
      if (i === to) s.setAttribute('aria-current', 'step')
      else s.removeAttribute('aria-current')
      s.classList.toggle('passed', i < to)
    }
    actions.replaceChildren()
    detail.replaceChildren()
    delete detail.dataset.fit
    badge.replaceChildren()
    links.replaceChildren()
    setClock(to === 4 ? work : null)
    if (to === 0) {
      eyebrow.textContent = 'Snow Day  /  Recorded OpenClaw run'
      title.textContent = 'School closes early.'
      intro.textContent = 'Pickup is at ' + pickup + '. A release is due at ' + deadline + '. Can you fit both without telling Work your family schedule?'
      main('Ask Home first →', () => move(1))
      detail.textContent = 'Replay a real run with fictional data. No account or calendar changes.'
    } else if (to === 1) {
      eyebrow.textContent = 'Home  /  ' + roles[0].reads + ' files read'
      title.textContent = 'Leave at ' + home.start + '.'
      intro.textContent = 'It’s a ' + walk + '-minute walk each way. You’ll be back at ' + home.end + '. Who needs to see those times?'
      fact('School pickup', pickup)
      fact('Walk each way', walk + ' min')
      main('Just the local planner →', () => move(2))
      button(actions, 'Tell Work too', () => {
        detail.textContent = 'Work only needs to estimate a code check. The local planner can fit it around pickup. Nothing has been sent.'
      }, 'play-alt')
    } else if (to === 2) {
      eyebrow.textContent = 'Work  /  ' + roles[1].reads + ' files read'
      title.textContent = 'Find ' + duration + ' minutes.'
      intro.textContent = 'A database change needs a migration check. Work read only change counts and review rules. The school note and your busy times stayed private.'
      fact('Change summary', '1 database · 1 doc')
      fact('Review needed', duration + ' min')
      main('Find a gap →', () => move(3))
    } else if (to === 3) {
      eyebrow.textContent = 'Your planner  /  Local only'
      title.textContent = 'When can you start?'
      intro.textContent = duration + ' min needed. Meeting ' + range(meeting) + '. Pickup trip ' + range(home) + '. Finish by ' + deadline + '.'
      fact('Check length', duration + ' min')
      fact('Finish by', deadline)
      call = add(actions, 'div', '', 'play-options')
      for (const t of [work.start, meeting.end, home.end]) {
        button(call, t, () => ask(t)).setAttribute('aria-pressed', 'false')
      }
      improved = main('See what happened →', () => move(4))
      improved.hidden = true
      clue = button(actions, 'Show the fit', () => { ask(work.start); improved.focus() }, 'play-alt')
    } else {
      eyebrow.textContent = 'After approval  /  Recorded result'
      title.textContent = 'Both fit.'
      intro.textContent = 'Review at ' + work.start + '. Leave at ' + home.start + '. After approval, two writers made one calendar file each. Neither could write to the other outbox.'
      fact('Home calendar', range(home))
      fact('Work calendar', range(work))
      const check = add(actions, 'a', 'Check the four files →', 'play-primary')
      check.href = 'Claw-World-Snow-Day.html#check-example'
      detail.textContent = 'Two calendars, a review checklist and a private receipt.'
      link('Try a shorter walk', 'Claw-World-Film-Day.html')
    }
    if (to > 0) {
      button(links, '‹ Back', () => move(to - 1))
      button(links, 'OpenShell checks', showProof)
    }
    if (to === 0 || to === 4) button(links, 'Give Work a key', keys)
    if (to === 4) button(links, 'Play again', () => move(0))
    title.focus({ preventScroll: true })
    invalidate()
  }
  function direct() {
    if (!current) return
    const { r } = current
    const time = index === 3 ? (proposed ? minutes(proposed) : first) : undefined
    const screen = proposed ? ['START', proposed] : monitor[index]
    view.bank.get(r.key)?.update(index === 4 ? 'delivered' : 'running', r.crew, false, true, false,
      { jobs: [], staff: [], active: 1, replaying: true, sun: .8, signals: { lights: { on: true } }, [stageDisplay]: screen, [stageMinute]: time })
  }
  function paint(ms, dirty, tick) {
    const { renderer, canvas, bank } = view
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    if (!current) {
      if (renderer) paintCutaway({ ...view, alarm: false }, ms, dirty, tick)
      else view.city.paint({canvas,alarm:false}, w, h)
      return
    }
    if (!renderer) {
      if (dirty) view.city.paint({ canvas, layout:[{c:current.c,r:{x:0,y:0,w,h}}], deck:true, pick:true }, w, h)
      return
    }
    const model = bank.get(current.r.key)
    if (!model) return
    if (dirty) direct()
    const seconds = Math.max(0, ms - started) / 1000
    const t = reduced.matches ? 1 : Math.min(1, seconds / 1.3)
    const settled = 1 - (1 - t) ** 3
    const aspect = w / h
    const span = Math.max(5.15, 7.9 / aspect) * (1.09 - .09 * settled)
    const turn = (index % 2 ? .15 : -.15) + (reduced.matches ? 0 : .15 * (1 - settled) + .045 * Math.sin(seconds * .61))
    Object.assign(camera, {left:-span*aspect,right:span*aspect,top:span,bottom:-span})
    camera.position.setFromSphericalCoords(23, Math.PI / 2 - .425, turn)
    camera.position.y += 1.94
    camera.lookAt(0, 1.94, 0)
    camera.updateProjectionMatrix()
    renderer.setScissorTest(false)
    renderer.clear()
    renderer.setViewport(0, 0, w, h)
    renderer.setScissor(0, 0, w, h)
    renderer.setScissorTest(true)
    model.draw(ms, {x:0,y:0,w,h}, true, camera)
  }
  document.addEventListener('keydown', e => {
    if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return
    if (e.key === 'Escape') {
      e.preventDefault()
      e.stopImmediatePropagation()
      finish()
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault()
      move(index - 1)
    }
  }, { ...opts, capture:true })
  move(0)
  return {
    get playing() { return !!view.renderer },
    paint,
    destroy() {
      session.abort()
      modal?.close()
      modal?.remove()
      for (const node of [bar, article, badge, bottom]) node.remove()
      frame.inert = false
      root.classList.remove('play-day')
      delete root.dataset.play
    },
  }
}
