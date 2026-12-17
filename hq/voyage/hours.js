import { places, clamp } from '../../world/client/atlas.js'
import { geoInterpolate } from '../../world/client/geo.js'
import { routeMap } from './globe.js'
import { reading, zones, nextMorning } from './time.js'
import { slot, office, upcoming, handoverWindow, planText } from './planner.js'

const cities = places.flatMap(country => country.towns)
const layout = `
  <div class="vw-bar">
    <button class="vw-up">‹ Back to HQ</button>
    <span class="vw-logo">Claw World</span>
    <span class="vw-badge">Private · Local clock</span>
    <button class="vw-pause" aria-pressed="false">Pause motion</button>
  </div>
  <div class="vw-scene">
    <canvas aria-label="Drag the globe to rotate. Use the two city selectors to change the route."></canvas>
    <div class="vw-glass">
      <button class="vw-centre" aria-label="Re-centre route">◎</button>
      <div class="vw-caption"></div>
    </div>
  </div>
  <section class="vw-console" aria-label="Handover planner">
    <div class="hc-main">
      <div class="vw-over">Handover clock　/　54 cities</div>
      <div class="vw-times">
        <div><select aria-label="From city"></select><strong></strong><small></small></div>
        <button class="hc-swap" aria-label="Swap cities">⇄</button>
        <div><select aria-label="To city"></select><strong></strong><small></small></div>
      </div>
      <div class="hc-sky" aria-hidden="true"><div></div><div></div></div>
      <input aria-label="Preview 24 hours in half-hour steps" type="range" min="0" max="47" step="1" />
      <p class="vw-note">Lit hours · 09–17, Mon–Fri in each city</p>
      <div class="vw-when" role="group" aria-label="Suggest a time">
        <button>Find overlap</button><button>Next 9 am there</button>
      </div>
      <div class="vw-sentence" role="status"></div>
      <button class="vw-hot hc-ask">Plan with OpenClaw</button>
      <details>
        <summary>Compare upcoming runs</summary>
        <div class="hc-list"></div>
        <p class="vw-note">Next start per schedule in the coming 24 hours, grouped by minute. Nothing from this list goes into your request.</p>
      </details>
    </div>
    <div class="vw-request" hidden>
      <div class="vw-over">Private handover</div>
      <h2>Ask OpenClaw</h2>
      <p>Preview a current brief for this handover. This page never schedules or sends anything.</p>
      <textarea readonly spellcheck="false" aria-label="Handover request"></textarea>
      <button class="vw-copy vw-hot">Copy request</button>
      <p role="status" class="vw-note"></p>
      <button class="vw-back">Back to the clock</button>
    </div>
  </section>`

export function createClock(trigger, observe) {
  const ui = document.createElement('dialog')
  ui.className = 'voyage hc'
  ui.setAttribute('aria-label', 'Claw World handover clock')
  ui.innerHTML = layout
  document.body.append(ui)
  const find = selector => ui.querySelector(selector)
  const [from, to] = ui.querySelectorAll('select')
  const [match, morning] = ui.querySelectorAll('.vw-when button')
  const [upper, lower] = ui.querySelectorAll('.hc-sky div')
  const slider = find('input'), note = find('.vw-sentence')
  const canvas = find('canvas'), context = canvas.getContext('2d', { alpha: false })
  const paint = routeMap(context)
  const ask = find('.hc-ask'), details = find('details')
  const copy = find('.vw-copy'), request = find('.vw-request')
  const paper = find('textarea'), status = find('.vw-request .vw-note')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const pause = find('.vw-pause')
  let paused = false
  let source, target, flight, view, drag, anchor, time, timer, frame, last = 0, rows
  for (const select of [from, to]) {
    for (const p of places) {
      const group = document.createElement('optgroup')
      group.label = p.name
      for (const town of p.towns) group.append(new Option(town.name, town.key))
      select.append(group)
    }
  }
  from.value = '0'
  to.value = '3'
  function draw(ms) {
    frame = 0
    if (!ui.open || document.hidden) return
    const still = paused || reduce.matches
    if (!still) frame = requestAnimationFrame(draw)
    if (last && ms - last < 80) return
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    last = ms
    const scale = Math.min(devicePixelRatio, 1.65)
    const width = Math.round(w * scale), height = Math.round(h * scale)
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
      context.setTransform(width / w, 0, 0, height / h, 0, 0)
    }
    paint({ w, h, view, source, target, time, flight, t: still ? 2 : ms / 1000 })
  }
  function redraw() {
    last = 0
    if (!frame && ui.open) frame = requestAnimationFrame(draw)
  }
  const resize = new ResizeObserver(redraw)
  function centre() {
    view = flight(.5)
    view[1] -= Math.max(0, Math.min(23, 80 - flight.distance * 90 / Math.PI))
    redraw()
  }
  function preview(message) {
    time = anchor + Number(slider.value) * slot
    const clocks = []
    for (const [box, city] of [[from.parentNode, source], [to.parentNode, target]]) {
      const r = reading(zones[city.key], time)
      box.querySelector('strong').textContent = r.clock
      box.querySelector('small').textContent = r.date
      clocks.push(city.name + ' ' + r.date + ' ' + r.clock)
    }
    slider.setAttribute('aria-valuetext', clocks.join(', '))
    const both = office(zones[source.key], time) && office(zones[target.key], time)
    note.textContent = message || (both ? 'Both cities are inside working hours.' :
      'Outside shared hours. Leave a written handover.')
    find('.vw-caption').textContent = 'Preview　·　' + new Date(time).toISOString().slice(11, 16) + ' UTC'
    find('.hc-sky').style.setProperty('--cursor', (Number(slider.value) + .5) * 100 / 48 + '%')
    checkTime()
    redraw()
  }
  function checkTime() {
    const expired = time <= observe().at
    copy.disabled = ask.disabled = expired
    if (expired) {
      const text = 'That time has passed. Pick a future slot.'
      if (note.textContent !== text) note.textContent = text
      if (!request.hidden) status.textContent = text
    }
  }
  function suggest(early = false) {
    const a = zones[source.key], b = zones[target.key], now = observe().at
    const plan = early ? { at: nextMorning(b, now) } : handoverWindow(a, b, now)
    anchor = Math.max((Math.floor(now / slot) + 1) * slot, plan.at - 12 * slot)
    slider.value = (plan.at - anchor) / slot
    for (const [strip, zone] of [[upper, a], [lower, b]]) {
      strip.replaceChildren(...Array.from({ length: 48 }, (_, i) => {
        const mark = document.createElement('i')
        if (office(zone, anchor + i * slot)) mark.className = 'lit'
        return mark
      }))
    }
    preview(early ? '' : plan.shared ? 'Next shared half hour. Check holidays and availability.' :
      'No overlap in seven days. Try a written handover at 9 am on the next workday there.')
  }
  function change() {
    source = cities[Number(from.value)]
    target = cities[Number(to.value)]
    flight = geoInterpolate(source.loc, target.loc)
    centre()
    suggest()
    compare()
  }
  function compare() {
    if (!details.open || !ui.open) return
    const list = find('.hc-list')
    const values = upcoming(observe(true))
    const key = JSON.stringify([source.key, target.key, values])
    if (key === rows) return
    rows = key
    list.replaceChildren()
    if (!values) list.textContent = 'No fresh schedule reading.'
    else if (!values.length) list.textContent = 'No upcoming times reported in the next 24 hours.'
    else {
      function row(...labels) {
        const el = document.createElement('div')
        for (const text of labels) {
          const cell = document.createElement('span')
          cell.textContent = text
          el.append(cell)
        }
        list.append(el)
      }
      const stamp = (city, at) => {
        const r = reading(zones[city.key], at)
        return r.date.slice(0, 3) + ' ' + r.clock
      }
      row(source.name, target.name, 'Due')
      for (const [at, count] of values) row(stamp(source, at), stamp(target, at), count)
    }
  }
  function clearList() {
    rows = null
    find('.hc-list').replaceChildren()
  }
  details.ontoggle = () => {
    if (!details.open) return clearList()
    compare()
    details.scrollIntoView({ block: 'nearest' })
  }
  from.onchange = to.onchange = change
  find('.hc-swap').onclick = () => {
    const previous = to.value
    to.value = from.value
    from.value = previous
    change()
    from.focus({ preventScroll: true })
  }
  slider.oninput = () => preview()
  match.onclick = () => suggest()
  morning.onclick = () => suggest(true)
  find('.vw-centre').onclick = centre
  function mode(planning) {
    details.open = false
    clearList()
    find('.hc-main').hidden = planning
    request.hidden = !planning
    paper.value = planning ? planText(source, target, time) : ''
    status.textContent = 'Check the cities and times before copying.'
    find('.vw-console').scrollTop = 0
    checkTime()
    const focus = planning ? (copy.disabled ? paper : copy) : (ask.disabled ? match : ask)
    focus.focus({ preventScroll: true })
  }
  ask.onclick = () => mode(true)
  find('.vw-back').onclick = () => mode(false)
  copy.onclick = async () => {
    checkTime()
    if (copy.disabled) return
    try {
      await navigator.clipboard.writeText(paper.value)
      status.textContent = 'Copied. Paste into your own OpenClaw chat.'
    } catch {
      paper.focus()
      paper.select()
      status.textContent = 'Text selected. Use your device’s Copy command.'
    }
  }
  canvas.onpointerdown = e => {
    if (drag || e.button !== 0) return
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, view }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = e => {
    if (drag?.id !== e.pointerId) return
    view = [drag.view[0] - (e.clientX - drag.x) * 175 / canvas.clientWidth,
      clamp(drag.view[1] + (e.clientY - drag.y) * 155 / canvas.clientHeight, -78, 78)]
    redraw()
  }
  canvas.onlostpointercapture = () => { drag = null }
  function update() {
    if (!ui.open || document.hidden) return
    checkTime()
    compare()
  }
  document.addEventListener('visibilitychange', () => { update(); redraw() })
  function motion() {
    pause.hidden = reduce.matches
    pause.setAttribute('aria-pressed', String(paused))
    pause.textContent = paused ? 'Play motion' : 'Pause motion'
    redraw()
  }
  pause.onclick = () => { paused = !paused; motion() }
  reduce.addEventListener('change', motion)
  function close() { if (ui.open) ui.close() }
  find('.vw-up').onclick = close
  ui.oncancel = e => {
    if (!request.hidden) { e.preventDefault(); mode(false) }
  }
  ui.onclose = () => {
    clearInterval(timer)
    resize.disconnect()
    cancelAnimationFrame(frame)
    frame = 0
    drag = null
    details.open = false
    clearList()
    paper.value = ''
    if (location.hash === '#world') history.replaceState(null, '', location.pathname + location.search)
    if (trigger.getClientRects().length) trigger.focus({ preventScroll: true })
  }
  return {
    open() {
      if (document.querySelector('dialog[open]')) return
      find('.hc-main').hidden = false
      request.hidden = true
      change()
      ui.showModal()
      find('.vw-console').scrollTop = 0
      find('.vw-up').focus({ preventScroll: true })
      resize.observe(canvas)
      motion()
      timer = setInterval(update, 2000)
    },
    close,
  }
}
