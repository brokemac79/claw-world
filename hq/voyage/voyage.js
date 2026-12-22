import { places, clamp, halo, circle, pill } from '../../world/client/atlas.js'
import { geoInterpolate } from '../../world/client/geo.js'
import { routeMap } from './globe.js'
import { neighbourhood } from '../../world/client/city.js'
import { signals, district, streetNote, festivalRule } from '../../world/client/street-life.js'
import { arrive, desk } from '../../world/client/visits.js'
import { samples, lobby, greetings } from '../../world/client/lanterns.js'
import { zones, reading, nextMorning, handoverText } from './time.js'
import { makeTokyo, envelope } from './tokyo.js'

const towns = places.flatMap(p => p.towns)
const london = towns[0]
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const ease = x => x * x * (3 - 2 * x)
const delta = (a, b) => ((b - a + 540) % 360 + 360) % 360 - 180
const asClock = (key, when) => reading(zones[key], when)

// All markup is constant. Towns, times and the copyable request use text nodes.
const frame = `
  <div class="vw-bar">
    <button class="vw-up">‹ Demo HQ</button>
    <span class="vw-logo">Claw World</span>
    <span class="vw-badge">Simulated</span>
    <button class="vw-pause" aria-pressed="false">Pause motion</button>
  </div>
  <div class="vw-scene">
    <canvas aria-label="Interactive globe. Drag to rotate or use the city selector."></canvas>
    <div class="vw-glass">
      <button class="vw-centre" title="Re-centre view" aria-label="Re-centre view">◎</button>
      <div class="vw-caption"></div>
    </div>
  </div>
  <section class="vw-console" aria-label="Journey">
    <div class="vw-atlas">
      <div class="vw-over">World atlas　/　54 cities</div>
      <div class="vw-picker">
        <select aria-label="Destination city"></select>
        <button class="vw-prev" aria-label="Previous destination">‹</button>
        <button class="vw-next" aria-label="Next destination">›</button>
      </div>
      <div class="vw-country"></div>
      <div class="vw-times">
        <div><span>London</span><strong></strong><small></small></div>
        <b aria-hidden="true">⟶</b>
        <div><span></span><strong></strong><small></small></div>
      </div>
      <div class="vw-when" role="group" aria-label="Preview time">
        <button aria-pressed="true">Now</button>
        <button aria-pressed="false">Next 9 am there</button>
      </div>
      <div class="vw-sentence" aria-live="polite"></div>
      <button class="vw-fly vw-hot"></button>
      <button class="vw-plan">Plan with OpenClaw</button>
      <button class="vw-trace">Did the file arrive? →</button>
    </div>
    <div class="vw-tokyo" hidden></div>
    <div class="vw-street" hidden>
      <div class="vw-over">Neighbourhood festival</div>
      <h2></h2>
      <div class="cw-flag"></div>
      <div class="cw-tools" aria-label="Explore the street">
        <button data-feature="van">Delivery van</button>
        <button data-feature="crane">Crane</button>
        <button data-feature="fireworks">Release fireworks</button>
      </div>
      <div class="vw-door"></div>
      <div class="vw-who"></div>
      <p class="vw-welcome"></p>
      <div class="vw-neighbours">
        <button aria-label="Previous neighbour">‹</button>
        <select aria-label="Visit a fictional neighbour"></select>
        <button aria-label="Next neighbour">›</button>
      </div>
      <div class="cw-sign"></div>
      <div class="cw-desk"></div>
      <details class="vw-rules"><summary>Why is there a festival?</summary></details>
      <button class="vw-home vw-hot">Return to demo HQ →</button>
      <p class="vw-note">Fictional neighbours. Visitors see a lobby. Your rooms and job history stay local.</p>
    </div>
    <div class="vw-request" hidden>
      <div class="vw-over">Morning handover</div>
      <h2>Ask OpenClaw</h2>
      <p>Preview the plan with your agent. Nothing is scheduled or sent by this page.</p>
      <textarea aria-label="Handover request" readonly spellcheck="false"></textarea>
      <button class="vw-copy vw-hot">Copy request</button>
      <p role="status" class="vw-note"></p>
      <button class="vw-back">Back to the globe</button>
    </div>
  </section>`

export function createVoyage(trigger, receiptPanel = null) {
  const ui = document.createElement('dialog')
  ui.className = 'voyage'
  ui.setAttribute('aria-label', 'Claw World atlas')
  ui.innerHTML = frame
  document.body.append(ui)
  const find = s => ui.querySelector(s)
  const homeLink = document.querySelector('.arrival > .tour-start')
  if (homeLink) find('.vw-up').after(homeLink.cloneNode(true))
  const canvas = find('canvas')
  const c = canvas.getContext('2d', { alpha: false })
  const globe = routeMap(c)
  const select = find('.vw-picker select')
  for (const country of places) {
    const group = document.createElement('optgroup')
    group.label = country.name
    for (const town of country.towns) group.append(new Option(town.name, town.key))
    select.append(group)
  }
  const people = find('.vw-neighbours select')
  const souvenir = new Map()
  const visitor = {alias:'Claw HQ',city:london.key,style:0}
  let streetLife, streetStart
  find('.vw-rules').append(festivalRule)
  const timeButtons = [...ui.querySelectorAll('.vw-when button')]
  const pause = find('.vw-pause')
  let link, target = towns[6], mode = 'atlas', scene, neighbour, morning = false
  let time, flight, midpoint, view, motion, drag, hits = [], last = 0, loop = 0
  let manualPause = false, w, h, timer
  let chapter = 0, sent = 0, fromHQ = false, opener, deskFlight, deskActive = false, upLabel
  const still = () => reduced.matches || manualPause
  const minute = () => Math.floor(Date.now() / 60000) * 60000
  const resetView = () => {
    if (mode === 'street') {
      const door = scene.tiles.find(tile => tile.resident === neighbour)
      view = [door.x, door.y - 50]
    } else view = [...midpoint]
    motion = drag = null
    invalidate()
  }
  function invalidate() {
    last = 0
    if (!loop && ui.open && !document.hidden) loop = requestAnimationFrame(draw)
  }
  function size() {
    const scale = Math.min(devicePixelRatio, 1.65)
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (!w || !h) return
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
    c.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0)
    invalidate()
  }
  const resize = new ResizeObserver(size)
  // A live rehearsal supplies its own checks. Its map must never use the
  // showroom's recorded sequence, even if the owner made the same repair.
  const tokyo = (receiptPanel || makeTokyo)(find('.vw-tokyo'), {
    explain(asking, desk, question) {
      if (mode !== 'tokyo' || receiptPanel) return
      deskActive = desk
      find('.vw-badge').textContent = desk ? 'Fictional desks' :
        asking ? 'Fictional exercise' : 'Simulated replay'
      find('.vw-up').textContent = question ? '‹ Desk' : desk ? '‹ Receipt' : upLabel
      canvas.setAttribute('aria-label', desk ? 'Local exchange between the London and Tokyo desks.' :
        'Fictional release from London to Tokyo.')
    },
    frame(index, at, utc, step) {
      deskFlight = step?.role === 'Tokyo' ? geoInterpolate(target.loc, london.loc) : null
      chapter = index
      sent = still() ? -Infinity : performance.now()
      time = at
      find('.vw-caption').textContent = step
        ? (deskFlight ? 'Tokyo → London　·　Reply ' : 'London → Tokyo　·　Notice ') + step.revision
        : utc + ' London　·　' + asClock(target.key, at).clock + ' Tokyo'
      resetView()
    },
    visit: () => receiptPanel ? close() : find('.vw-fly').click(),
  })
  function replay(direct, agent = false, hashes = false) {
    fromHQ = direct
    motion = null
    show('tokyo')
    choose(towns.find(t => t.name === 'Tokyo').key, true)
    tokyo.start(agent, hashes)
  }
  find('.vw-trace').onclick = () => replay(false)

  function updateTime() {
    const now = minute(), zone = zones[target.key]
    // Freeze a planned moment until the visitor changes it. Never silently roll a copied plan.
    time = morning ? nextMorning(zone, now) : now
    const home = asClock(0, time), away = asClock(target.key, time)
    const pair = ui.querySelectorAll('.vw-times div')
    for (const [side, town, value] of [[pair[0], london, home], [pair[1], target, away]]) {
      side.querySelector('span').textContent = town.name
      side.querySelector('strong').textContent = value.clock
      side.querySelector('small').textContent = value.date
    }
    const local = target.key === london.key
    find('.vw-times').classList.toggle('single', local)
    timeButtons[1].textContent = local ? 'Next 9 am' : 'Next 9 am there'
    const next = asClock(0, nextMorning(zone, now))
    find('.vw-sentence').textContent = local
      ? 'Choose another city to compare its local time with London.'
      : '9 am in ' + target.name + ' falls at ' + next.clock + ' in London on ' + next.date + '.'
    find('.vw-caption').textContent = mode === 'street' ? 'Select a building or drag to explore' :
      (morning ? 'Next 9 am' : 'Now') + '　·　' + new Date(time).toISOString().slice(11, 16) + ' UTC'
    timeButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === Number(morning))))
    invalidate()
  }

  function choose(key, snap = false) {
    target = towns[(key + towns.length) % towns.length]
    select.value = target.key
    find('.vw-country').textContent = places[target.country].name + '　·　' + zones[target.key].replaceAll('_', ' ')
    find('.vw-fly').textContent = 'Visit ' + target.name + '　→'
    flight = geoInterpolate(london.loc, target.loc)
    midpoint = flight(.5)
    // Look up at the route from slightly south of its midpoint. Keep both endpoints visible.
    midpoint[1] -= Math.max(0, Math.min(23, 80 - flight.distance * 90 / Math.PI))
    if (snap || still() || !view) resetView()
    else motion = { from: view.slice(), to: midpoint, start: performance.now(), duration: 650 }
    updateTime()
  }

  function show(next) {
    if (deskActive) tokyo.stop?.()
    deskActive = false
    deskFlight = null
    mode = next
    ui.dataset.view = mode
    find('.vw-badge').textContent = receiptPanel ? 'Local rehearsal' :
      mode === 'tokyo' ? 'Simulated replay' : 'Simulated'
    for (const id of ['atlas', 'street', 'request', 'tokyo']) find('.vw-' + id).hidden = mode !== id
    const home = receiptPanel ? 'HQ' : opener?.closest('.cinema') ? 'Film' : opener?.closest('#drawer') ? 'Activity' :
      trigger.closest('#panorama').hidden ? 'HQ' : 'Demo HQ'
    upLabel = mode === 'atlas' || (mode === 'tokyo' && fromHQ) ? '‹ ' + home : '‹ Atlas'
    find('.vw-up').textContent = upLabel
    find('.vw-home').textContent = 'Return to ' + home + ' →'
    canvas.setAttribute('aria-label', mode === 'tokyo' ?
      'Fictional release from London to Tokyo. Use the replay controls for each check.' : mode === 'street' ?
      'Street scene. Choose a fictional lobby in the directory or select a building.' :
      'Interactive globe. Drag to rotate or use the city selector.')
    find('.vw-console').scrollTop = 0
    drag = null
    hits = []
    invalidate()
  }

  function visit(slot, feature) {
    const count = people.options.length
    people.selectedIndex = (slot + count) % count
    neighbour = scene.tiles.find(t => t.resident?.slot === people.selectedIndex).resident
    for (const { resident } of scene.tiles) {
      if (resident?.life) resident.life.fireworks = feature === 'fireworks' && resident === neighbour
    }
    const door = lobby(neighbour)
    find('.vw-door').replaceChildren(door)
    find('.cw-sign').textContent = streetNote(neighbour)
    const key = neighbour.city + '/' + neighbour.plot
    const left = souvenir.get(key)
    if (neighbour.accepts) arrive(door,visitor.style,still,left!=null)
    desk(find('.cw-desk'),{
      sender:visitor,recipient:neighbour,left,
      deliver:choice=>souvenir.set(key,choice),
      onArrival:()=>{
        arrive(door,visitor.style,still,true)
      }
    })
    for(const btn of ui.querySelectorAll('[data-feature]'))
      btn.setAttribute('aria-pressed',String(btn.dataset.feature===feature))
    find('.vw-caption').textContent = feature === 'van' ? 'Successful runs bring a parcel van' :
      feature === 'crane' ? 'New HQs have a crane for their first day' :
      feature === 'fireworks' ? 'Sample OpenClaw release · Fireworks light up the roof' :
      'Select a building or drag to explore'
    if (feature === 'fireworks' || feature === 'van') streetStart = performance.now()
    find('.vw-who').textContent = neighbour.alias
    find('.vw-welcome').textContent = '“' + greetings[neighbour.greeting] + '”'
    resetView()
  }

  function street() {
    const residents = samples(target.key).map(r=>({...r,life:signals(r)}))
    streetLife = district(residents)
    streetStart = performance.now()
    scene = neighbourhood(target, residents)
    show('street')
    people.replaceChildren(...residents.map(r => new Option(r.alias, r.slot)))
    find('.vw-street h2').textContent = target.name
    find('.cw-flag').textContent = streetLife.houses+' HQs · '+streetLife.completed+' successful runs'
    visit(target.key % residents.length)
    find('.vw-up').focus({ preventScroll: true })
  }

  function back() {
    const before = mode
    if (mode === 'tokyo') {
      if (tokyo.back()) return
      if (fromHQ) return close()
    }
    scene = neighbour = undefined
    show('atlas')
    choose(target.key, true)
    find(before === 'tokyo' ? '.vw-trace' : before === 'request' ? '.vw-plan' : '.vw-fly')
      .focus({ preventScroll: true })
  }
  function close() {
    if (ui.open) ui.close()
  }
  function open(caseOnly = false, source = trigger, agent = false, filmScene) {
    // Only the active drawer or the paused film may open a scene above it.
    const parent = document.querySelector('dialog[open]')
    if (!ui.open && parent && !(caseOnly && source.closest('#drawer') === parent) &&
        !(filmScene && source.closest('.cinema') === parent)) return
    opener = source
    if (!ui.open) {
      link = location.hash
      ui.showModal()
    }
    clearInterval(timer)
    show('atlas')
    choose(target.key, true)
    size()
    resize.observe(canvas)
    timer = setInterval(() => {
      if (mode === 'atlas' && !morning && !document.hidden && time !== minute()) updateTime()
    }, 10000)
    updateMotion()
    if (filmScene === 'festival') {
      choose(london.key,true)
      street()
    } else if (filmScene === 'street') {
      choose(towns.find(t => t.name === 'Tokyo').key, true)
      street()
    } else if (caseOnly || receiptPanel) replay(true, agent, filmScene === 'hashes')
    else find('.vw-up').focus({ preventScroll: true })
  }
  ui.onclose = () => {
    if (ui.open) return
    tokyo.stop?.()
    clearInterval(timer)
    resize.disconnect()
    cancelAnimationFrame(loop)
    loop = 0
    scene = neighbour = motion = drag = undefined
    if (opener?.getClientRects().length) opener.focus({ preventScroll: true })
    else if (trigger.isConnected) trigger.focus({ preventScroll: true })
    if (link === location.hash && ['#world', '#tokyo', '#rescue', '#neighbours'].includes(link)) {
      try { history.replaceState(null, '', location.pathname + location.search) } catch {}
    }
  }
  // After a file picker some browsers make dialog cancel non-cancelable.
  // Keep keyboard Back inside the exercise until the receipt is visible.
  ui.addEventListener('keydown', event => {
    if (!deskActive || event.key !== 'Escape' || event.defaultPrevented || event.isComposing) return
    event.preventDefault()
    if (!event.repeat) back()
  })
  ui.oncancel = e => {
    if (mode !== 'atlas' || motion?.fly) {
      e.preventDefault()
      if (motion?.fly) resetView()
      else back()
    }
  }
  function updateMotion() {
    if (still() && mode === 'tokyo') sent = -Infinity
    pause.hidden = reduced.matches
    pause.setAttribute('aria-pressed', String(manualPause))
    pause.textContent = manualPause ? 'Play motion' : 'Pause motion'
    if (still() && motion) {
      if (motion.fly) street()
      else resetView()
    }
    invalidate()
  }
  pause.onclick = () => { manualPause = !manualPause; updateMotion() }
  reduced.addEventListener('change', updateMotion)
  document.addEventListener('visibilitychange', () => {
    if (!ui.open || document.hidden) return
    if (mode === 'atlas' && !morning) updateTime()
    invalidate()
  })
  find('.vw-up').onclick = () => mode === 'atlas' || (mode === 'tokyo' && fromHQ && !deskActive) ? close() : back()
  find('.vw-home').onclick = close
  find('.vw-centre').onclick = resetView
  find('.vw-prev').onclick = () => choose(target.key - 1)
  find('.vw-next').onclick = () => choose(target.key + 1)
  select.onchange = () => choose(Number(select.value))
  people.onchange = () => visit(people.selectedIndex)
  for(const btn of ui.querySelectorAll('[data-feature]'))btn.onclick=()=>{
    const feature=btn.dataset.feature
    visit(feature==='fireworks'?2:feature==='crane'?1:0,feature)
  }
  find('.vw-neighbours button:first-child').onclick = () => visit(people.selectedIndex - 1)
  find('.vw-neighbours button:last-child').onclick = () => visit(people.selectedIndex + 1)
  timeButtons.forEach((b, i) => b.onclick = () => { morning = Boolean(i); updateTime() })
  find('.vw-fly').onclick = () => {
    if (still()) return street()
    motion = { from: view.slice(), to: target.loc, start: performance.now(), duration: 1150, fly: true }
    invalidate()
  }
  find('.vw-plan').onclick = () => {
    motion = null
    morning = true
    updateTime()
    show('request')
    find('textarea').value = handoverText(target, time)
    find('.vw-request .vw-note').textContent = 'Paste this into your own OpenClaw chat.'
    find('.vw-copy').focus({ preventScroll: true })
  }
  find('.vw-back').onclick = back
  find('.vw-copy').onclick = async () => {
    const input = find('textarea')
    const message = find('.vw-request .vw-note')
    if (time <= Date.now()) {
      message.textContent = 'This time has passed. Go back to refresh the plan.'
      return
    }
    try {
      await navigator.clipboard.writeText(input.value)
      message.textContent = 'Copied. You decide where to paste it.'
    } catch {
      input.focus()
      input.select()
      message.textContent = 'Text selected. Use your device’s Copy command.'
    }
  }

  function block(t) {
    const z = clamp(Math.min(w / 660, h / 460), .52, 1.65)
    const camera = { x: view[0], y: view[1], k: z / clamp(w / 580, .68, 1) }
    const selected = scene.tiles.find(p => p.resident === neighbour)
    const life = {festival: streetLife.festival, still: still(), elapsed: Math.max(0,(performance.now()-streetStart)/1000)}
    hits = scene.draw(c, w, h, t, camera, null, selected, true, { time, quiet: true, clean: true, life })
      .filter(v => v.p.resident)
    const hit = hits.find(v => v.p === selected)
    if (!hit) return
    const x = hit.x, y = hit.y - hit.h / 2
    halo(c, x, y, 36, '#ffa45c', .75)
    circle(c, x, y, 5, '#ffe4a1')
    if (x < 0 || x > w || y < 14 || y > h) return
    const labelX = neighbour.life.fireworks && !neighbour.life.crane ? x + Math.max(52, 56*z) : x
    const xx = clamp(labelX, 68, w - 68), yy = Math.max(y - 24 - (neighbour.life.crane ? 65*z : 0), 18)
    if (xx !== x || neighbour.life.crane) {
      c.strokeStyle='#ffdc9d'; c.lineWidth=1.25
      c.beginPath(); c.moveTo(x,y); c.lineTo(xx,yy); c.stroke()
    }
    pill(c, xx, yy, neighbour.alias, 'hot', w < 520 ? 11 : 14)
  }

  function draw(ms) {
    loop = 0
    if (!ui.open || document.hidden || !w || !h) return
    if (!still() && !drag && !motion && ms - last < 65 && last) {
      loop = requestAnimationFrame(draw)
      return
    }
    last = ms
    const t = still() ? 2 : ms / 1000
    let zoom = 0
    if (motion) {
      const k = clamp((ms - motion.start) / motion.duration)
      view = motion.from.map((v, i) => v + ease(k) * (i ? motion.to[i] - v : delta(v, motion.to[i])))
      if (motion.fly) zoom = ease(clamp((k - .38) / .62)) * .92
      if (k === 1) {
        if (motion.fly) street()
        motion = null
      }
    }
    if (mode === 'street') block(t)
    else hits = globe({ w, h, t, view, time, zoom,
      flight: deskFlight || flight, source: deskFlight ? target : london,
      target: deskFlight ? london : target, replaying: mode === 'tokyo', chapter, sent, envelope,
      duration: deskActive ? 1450 : 2850 })
    if (!still() && !loop) loop = requestAnimationFrame(draw)
  }

  canvas.onpointerdown = e => {
    if (drag || e.button !== 0 || mode === 'request' || mode === 'tokyo') return
    motion = null
    drag = { x: e.clientX, y: e.clientY, view: view.slice(), id: e.pointerId }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = e => {
    if (!drag || e.pointerId !== drag.id) return
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    if (!drag.moved && Math.hypot(dx, dy) < 5) return
    drag.moved = true
    const [x, y] = drag.view
    if (mode === 'street') {
      const scale = clamp(Math.min(w / 660, h / 460), .52, 1.65)
      view = [clamp(x - dx / scale, -470, 470), clamp(y - dy / scale, -340, 270)]
    } else view = [(x - 175 * dx / w) % 360, clamp(y + 155 * dy / h, -78, 78)]
    invalidate()
  }
  canvas.onpointerup = e => {
    if (!drag || e.pointerId !== drag.id) return
    const click = !drag.moved
    drag = null
    if (!click) return
    const x = e.offsetX, y = e.offsetY
    if (mode === 'street') {
      const hit = hits.find(v => Math.abs(x - v.x) < v.w / 2 && Math.abs(y - v.y) < v.h / 2)
      if (hit) visit(hit.p.resident.slot)
    } else {
      const hit = hits.find(v => v.pad ? Math.abs(x - v.x) < v.pad && Math.abs(y - v.y) < 17 :
        Math.hypot(x - v.x, y - v.y) < 17)
      if (hit) choose(hit.key)
    }
  }
  canvas.onpointercancel = canvas.onlostpointercapture = () => { drag = null }
  return { open, close }
}
