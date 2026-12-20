// Same camera, models, depth buffer and street as Inside HQ. Only the navigation
// shell and readings differ: the building never resolves jobs from room names.
import { T } from '../loft/kit.js'
import { district } from '../loft/night.js'
import { paintCutaway } from '../loft/campus.js'
import { createRoom } from '../loft/room.js'
import { rig, noteProjectionCost } from './stage.js'
import { wings } from './wings.js'
import { give } from './gifts.js'
import { rewindControls } from './rewind-player.js'
import { guide } from './rounds.js'
import { makeRenderer, illustrations, illustratedCity, miniature, winterStreet } from './illustrated.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const nextFrame = () => new Promise((resolve) => requestAnimationFrame(resolve))
// The design dialog can open over an existing street. Its canvas and
// renderer must never take over the owner's camera.
let streetRenderer, modelRenderer

// Only the compact fictional build installs a guest director. It borrows the
// existing room bank and frame clock; the street still owns their lifetime.
let guestDirector
export function installGuestDirector(mount) {
  guestDirector = mount
}

export function visit({
  root,
  rooms,
  extras,
  profile,
  data,
  stateName,
  priority,
  button,
  add,
  edit,
  activity,
  yesterday,
  initialRoom,
  find,
  focusActivity,
  rounds,
  startRounds,
  backToFilm,
  model = false,
  fail,
}) {
  let renderer = model ? modelRenderer : streetRenderer
  const pages = wings(rooms)
  const frame = root.querySelector('.vista'),
    rail = root.querySelector('.rail'),
    note = root.querySelector('.lighting')
  const entries = new Map(),
    bank = new Map()
  const controls = new AbortController()
  const opts = { signal: controls.signal }
  const canvas = renderer?.domElement || document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  const layers = add(frame, 'div', '', 'landings')
  const keys = add(frame, 'div', '', 'lift-keys')
  frame.prepend(canvas)
  const view = { canvas, bank, layout: [], before: new Map(), deck: null, pick: null }
  let wing,
    current,
    version = 0,
    scene = 0,
    ready = false,
    stopped = false,
    dirty = true,
    request,
    last = 0,
    tick = 0,
    delay = 67
  let drag,
    swallow = false,
    hover
  let frozen, endGuide, glide, cue, trace, initialFinishes
  function endRounds() {
    endGuide?.()
    endGuide = frozen = null
    if (cue) {
      cue = trace = null
      root.querySelector('.arrival .brand').inert = false
      delete root.dataset.fictional
    }
    root.classList.remove('on-rounds', 'on-rewind')
    layers.inert = false
  }
  function rewindHQ(reel, partial, demo, back) {
    if (stopped || frozen || !reel.steps.length) return false
    const home = { wing, deck: view.deck, pick: view.pick || initialRoom }
    initialRoom = null
    root.querySelector('.arrival .brand').inert = true
    root.classList.add('on-rounds', 'on-rewind')
    if (demo) root.dataset.fictional = ''
    endGuide = rewindControls({
      reel, root, pages, partial, demo, add, button,
      show(readings, step, selection) {
        trace = selection
        cue = step.rooms
        frozen = readings
        // Follow the first linked room across wings. Unassigned records
        // stay in the timeline without lighting an unrelated room.
        const n = cue.length ? pages.findIndex(page =>
          page.decks.some(deck => deck.rooms.includes(cue[0]))) : home.wing
        if (n >= 0 && n !== wing) loadSafe(n)
        else {
          // The tiles exist before the illustration has decoded. Stamp
          // them now so a cold link never paints a live room in the replay.
          if (view.city && view.deck) go()
          sync()
          measure()
        }
      },
      leave(room, finishes) {
        endRounds()
        if (room) return back(room, finishes)
        if (home.wing !== wing || !view.city) {
          initialRoom = home.pick
          loadSafe(home.wing)
        } else {
          sync()
          go(home.deck || entries.get(home.pick?.key)?.d, home.pick)
        }
        back()
      },
    })
    return true
  }
  function tour(onReturn) {
    if (frozen || !rounds) return
    const plan = rounds()
    // Keep the room animation and the caption on the same reading. Polling
    // continues for the rest of HQ. Leaving the tour returns to the latest.
    frozen = new Map(rooms.filter(r => !r.hidden).map(r => [r, data(r)]))
    root.classList.add('on-rounds')
    sync()
    layers.inert = true
    endGuide = guide({
      root, ...plan, add, button,
      glide(on) {
        // Move the physical inspection camera only during explicit playback.
        glide = on && view.pick ? { start: performance.now(), from: view.az } : null
      },
      show(room) {
        if (!room) {
          initialRoom = null
          if (view.city) go()
          return
        }
        const item = entries.get(room.key)
        if (item) return go(item.d, room)
        const n = pages.findIndex(page => page.decks.some(deck => deck.rooms.includes(room)))
        if (n >= 0) {
          initialRoom = room
          loadSafe(n)
        }
      },
      leave(stay) {
        endRounds()
        sync()
        measure()
        if (!stay && onReturn) return onReturn()
        const action = rail.querySelector('.accent, .rounds-key') || rail.firstElementChild
        action?.focus({ preventScroll: true })
      },
    })
  }
  function release() {
    scene++
    ready = false
    for (const room of bank.values()) room.dispose()
    bank.clear()
    entries.clear()
    rail.replaceChildren()
    layers.replaceChildren()
    keys.replaceChildren()
    view.city?.dispose()
    view.city = null
  }
  function stop() {
    stopped = true
    endRounds()
    version++
    controls.abort()
    cancelAnimationFrame(request)
    observer.disconnect()
    release()
    frame.replaceChildren()
    frame.classList.remove('illustrated')
  }
  function invalidate() {
    dirty = true
    if (!stopped && !request) request = requestAnimationFrame(draw)
  }
  function draw(ms) {
    request = 0
    if (stopped || !view.city || document.hidden || !canvas.clientWidth) return
    const covered = !model && document.querySelector('dialog[open]')
    // The day drawer opens as the camera arrives. Paint the selected room
    // after layout/wing changes, but don't animate underneath a dialog.
    if (model && !root.closest('dialog[open]')) return
    if (covered) {
      if (!dirty || !covered.querySelector('.day-evidence, .day-book') ||
          document.querySelector('dialog[open]:not(#drawer)')) return
      view.until = 0
    }
    if (guest?.active && !ready) return
    const moving = !covered && ready && !reduced.matches && (guest?.active ? guest.playing : !!renderer)
    if (moving) request = requestAnimationFrame(draw)
    if (!dirty && (!moving || ms - last < delay)) return
    const before = performance.now()
    try {
      if (moving && glide && view.pick) {
        const t = Math.max(0, Math.min(1, (ms - glide.start) / 8600))
        const direction = glide.from < 0 ? 1 : -1
        view.az = glide.from + direction * 0.31 * (0.5 - 0.5 * Math.cos(Math.PI * t))
      }
      if (guest?.active) guest.paint(ms, dirty, tick++)
      else if (renderer) paintCutaway(view, ms, dirty, tick++)
      else view.city.paint(view, canvas.clientWidth, canvas.clientHeight)
    } catch (err) {
      fail(err)
      return
    }
    last = ms
    dirty = false
    if (ready) {
      note.hidden = true
      root.dataset.ready = 'yes'
    }
    // Keep input responsive even on a software graphics stack.
    const cost = performance.now() - before
    noteProjectionCost(cost)
    // Spend the most frames on the room the visitor is inspecting.
    // A small allowance keeps a rounded rAF interval from skipping a frame.
    const fps = guest?.active ? 30 : view.pick ? 60 : view.deck ? 30 : 24
    delay = Math.min(3000, Math.max(1000 / fps - 1, cost * 2))
  }
  function measure() {
    if (!view.city || stopped) return
    const area = canvas.getBoundingClientRect()
    if (!area.width || !area.height) return
    const scale = Math.min(1.65, devicePixelRatio, Math.sqrt(2120000 / (area.width * area.height)))
    if (renderer && renderer.getPixelRatio() !== scale) renderer.setPixelRatio(scale)
    if (
      canvas.width !== Math.floor(area.width * scale) ||
      canvas.height !== Math.floor(area.height * scale)
    ) {
      if (renderer) renderer.setSize(area.width, area.height, false)
      else {
        canvas.width = Math.floor(area.width * scale)
        canvas.height = Math.floor(area.height * scale)
      }
    }
    if (!view.deck) view.city.frame(area.width, area.height, entries)
    else if (!view.pick) {
      // Reflow an open floor on rotation, too. Landscape phones need fewer rows.
      const count = view.deck.rooms.length
      const narrow = area.width <= 640 && area.height > area.width
      const square = count === 4 && area.width / area.height < 2.2
      const cols = narrow ? (count > 3 ? 2 : 1) : square ? 2 : Math.min(4, count)
      layers.style.setProperty('--columns', cols)
      layers.style.setProperty('--rows', Math.ceil(count / cols))
    }
    view.layout = []
    for (const { tile, c } of entries.values()) {
      if (tile.hidden) continue
      const rect = tile.getBoundingClientRect()
      const label = view.deck && !view.pick ? 36 : 0
      view.layout.push({
        c,
        r: {
          x: rect.left - area.left,
          y: area.bottom - rect.bottom + label,
          w: rect.width,
          h: rect.height - label,
        },
      })
    }
    invalidate()
  }
  const observer = new ResizeObserver(measure)
  observer.observe(frame)
  function sync(changed = entries) {
    const alert = !frozen && priority?.()
    for (const [key, item] of changed) {
      const { r, tile, label } = item
      tile.classList.toggle('priority', alert?.room === r)
      tile.classList.toggle('cue', !!cue?.includes(r))
      tile.classList.toggle('lead', cue?.[0] === r)
      tile.inert = !!trace && !trace.available.has(r)
      const d = frozen ? frozen.get(r) : data(r)
      // Frozen readings still show the recorded outcome, not a live alarm.
      const incident = !model && !frozen && d.state === 'error' && !!d.incident
      tile.classList.toggle('fault', incident)
      const state = cue ? d.label : stateName(d.state) + (d.missing && d.top ? ' · partial' : '')
      const title = r.name + ' · ' + state + (trace && !tile.inert ? ' · Trace room' : '')
      if (tile.title !== title) {
        tile.dataset.state = d.state
        tile.title = title
        tile.setAttribute('aria-label', title)
        label.textContent = state
        if (!renderer && ready) invalidate()
        if (view.pick === r) rail.querySelector('.reading').textContent = title
      }
      const room = bank.get(key)
      if (!room) continue
      // Stable fixture clocks and fresh polls must not animate idle windows.
      const stamp = JSON.stringify([
        d.state,
        incident,
        d.active,
        d.label,
        d.top?.id,
        d.top?.delivery,
        d.ok,
        d.sun,
        d.host,
        d.jobs.map((j) => [j.id, Math.floor(j.next / 60000)]),
        d.staff.map((p) => p.id),
      ])
      if (item.stamp === stamp) continue
      item.stamp = stamp
      const mode = item.c.design === 'mailroom' ? d.top?.delivery || 'idle' : d.state
      room.update(mode, r.crew, false, !!d.active, false, { ...d, incident })
      if (ready) invalidate()
    }
    // One entrance lamp even for an unassigned failure or another wing.
    // A waiting decision keeps its gold question mark, never a siren.
    const alarm = (!!alert && !alert.waiting) || !!layers.querySelector('.window.fault')
    if (alarm !== view.alarm) {
      view.alarm = alarm
      invalidate()
    }
  }
  function go(deck = null, pick = null, finishes) {
    const from = view.layout
    Object.assign(view, {
      deck,
      pick,
      az: 0.17,
      elevation: 0.38,
      zoom: 1,
      panX: 0,
      panY: 0,
      before: new Map(from.map(({ c, r }) => [c.id, r])),
      start: performance.now(),
    })
    view.until = view.start + (reduced.matches ? 0 : 450)
    hover = null
    frame.dataset.view = pick ? 'room' : deck ? 'floor' : 'building'
    keys.hidden = !!deck
    const count = deck?.rooms.length
    for (const { tile, d, r } of entries.values()) {
      tile.hidden = !!((deck && deck !== d) || (pick && pick !== r))
      if (deck) tile.removeAttribute('style')
      tile.tabIndex = pick ? -1 : 0
      bank.get(r.key)?.reset()
    }
    rail.replaceChildren()
    const home = button(rail, 'Building', () => go(), 'route-building')
    if (!deck) home.setAttribute('aria-current', 'page')
    if (deck) button(rail, deck.title, () => go(deck), 'route-floor')
    const trigger = find && button(rail, '', find, 'find-key')
    if (trigger) {
      trigger.setAttribute('aria-label', 'Find a room or action')
      trigger.setAttribute('aria-haspopup', 'dialog')
      trigger.setAttribute('aria-keyshortcuts', 'Control+k Meta+k /')
      trigger.title = 'Find a room or action (Ctrl K or ⌘ K)'
    }
    const caption = add(
      trigger || rail,
      'span',
      pick
        ? entries.get(pick.key).tile.title
        : (count || entries.size) + ' ' + ((count || entries.size) === 1 ? 'room' : 'rooms'),
      'reading',
    )
    caption.setAttribute('aria-live', 'polite')
    caption.id = model ? 'model-room-reading' : 'room-reading'
    trigger?.setAttribute('aria-describedby', caption.id)
    if (!deck && pages.length > 1) {
      const pager = button(rail, 'Wing ' + (wing + 1) + ' / ' + pages.length, () =>
        loadSafe((wing + 1) % pages.length),
      )
      pager.title = 'Next wing'
    }
    const less = button(rail, '−', () => out(), 'lens')
    less.setAttribute('aria-label', 'Zoom out')
    less.disabled = !deck
    const more = button(rail, '+', () => into(), 'lens')
    more.setAttribute('aria-label', 'Zoom in')
    more.disabled = !!pick && !renderer
    if (yesterday && !deck) yesterday(rail)
    if (rounds && !deck) {
      const key = button(rail, '☀ ', () => tour(), 'rounds-key')
      add(key, 'span', 'Morning ')
      add(key, 'span', 'rounds')
      key.setAttribute('aria-label', 'Morning rounds')
    }
    if (pick && !model) {
      const see = button(rail, 'Activity', () => activity(pick, finishes), 'accent')
      if (finishes) see.title = 'Compare the selected finish with this room’s current activity'
      button(rail, 'Edit room', () => edit(pick), 'gold')
      button(rail, 'Postcard', () => give(pick, extras))
    }
    measure()
    const ticket = ++scene
    furnish(ticket).catch(e => {
      if (ticket === scene) fail(e)
    })
  }
  // A direct link or a stop on rounds only needs its own room. If the owner
  // moves during loading, let the new view take priority and keep finished sets.
  async function furnish(ticket) {
    if (!renderer) {
      ready = true
      invalidate()
      return
    }
    const needed = []
    for (const item of entries.values()) {
      const { tile, r } = item
      const missing = !tile.hidden && !bank.has(r.key)
      tile.classList.toggle('preview', missing)
      if (missing) needed.push(item)
    }
    ready = !needed.length
    if (ready) return
    root.dataset.ready = 'loading'
    note.hidden = false
    // First paint the street and the exact room designs. Yield during assembly
    // so a slow graphics stack doesn't lock the owner out of Activity.
    await nextFrame()
    for (const item of needed) {
      if (ticket !== scene) return
      const { r } = item
      const room = await createRoom(canvas, null, rig(r, extras), renderer)
      if (ticket !== scene) {
        room.dispose()
        return
      }
      bank.set(r.key, room)
      sync([[r.key, item]])
      if (bank.size % 4 === 0) await nextFrame()
    }
    if (ticket !== scene) return
    ready = true
    sync()
    invalidate()
  }
  function into() {
    if (view.pick) {
      if (!renderer) return
      view.zoom = Math.min(3, view.zoom + 0.3)
      invalidate()
    } else if (view.deck) go(view.deck, hover?.r || view.deck.rooms[0])
    else go(hover?.d || current.decks.find((d) => d.floor === 0) || current.decks[0])
  }
  function out() {
    if (view.zoom > 1.01) {
      view.zoom = Math.max(1, view.zoom - 0.3)
      invalidate()
    } else if (view.pick) go(view.deck)
    else if (view.deck) go()
  }
  async function load(n) {
    const ticket = ++version
    root.dataset.ready = 'loading'
    note.hidden = false
    release()
    wing = n
    current = pages[n]
    view.layout = []
    view.deck = view.pick = null
    await document.fonts.load('bold 28px Space')
    if (ticket !== version) return
    for (const d of current.decks) {
      const key = button(keys, '', () => go(d), 'landing-key')
      key.setAttribute('aria-label', 'Zoom to ' + d.title)
      key.dataset.level = d.letter
      add(key, 'b', d.letter)
      add(key, 'span', d.title)
      for (const r of d.rooms) {
        const tile = button(
          layers,
          '',
          () => {
            if (trace) trace.pick(r)
            else if (!view.pick) go(d, view.deck ? r : null)
          },
          'window',
        )
        tile.dataset.room = r.type
        const c = { id: r.key, i: entries.size, design: rig(r, extras).id }
        miniature(add(tile, 'span', '', 'miniature'), c.design)
        const name = add(tile, 'span', '', 'room-sign')
        add(name, 'b', r.name)
        const item = { r, c, tile, d, label: add(name, 'em') }
        entries.set(r.key, item)
        tile.onpointerenter = tile.onfocus = () => {
          hover = item
        }
        tile.onpointerleave = tile.onblur = () => {
          if (hover === item) hover = null
        }
      }
    }
    sync()
    renderer ??= makeRenderer(T, canvas, { powerPreference: 'high-performance' })
    if (model) modelRenderer = renderer
    else streetRenderer = renderer
    const [art, plate] = renderer ? [] : await Promise.all([
      illustrations(), profile.light === 'Winter' ? winterStreet() : null,
    ])
    if (ticket !== version) return
    frame.classList.toggle('illustrated', !renderer)
    view.renderer = renderer
    view.city = renderer
      ? district({ ...current, name: profile.name.toUpperCase(), skyline: true, winter: profile.light === 'Winter' })
      : illustratedCity(art, entries, profile, extras, stateName, invalidate, plate, current, frame)
    const initial = entries.get(initialRoom?.key)
    initialRoom = null
    if (initial) go(initial.d, initial.r, initialFinishes)
    else go()
    initialFinishes = null
    if (initial && focusActivity) rail.querySelector('.accent')?.focus({ preventScroll: true })
    focusActivity = false
    if (startRounds) {
      startRounds = false
      tour(backToFilm)
      backToFilm = null
    }
  }
  function loadSafe(n) {
    load(n).catch((e) => {
      if (!stopped) fail(e)
    })
  }
  async function review(room, finishes) {
    if (frozen || stopped) return
    const item = entries.get(room.key)
    if (item && view.city) go(item.d, room, finishes)
    else {
      const n = pages.findIndex(page => page.decks.some(deck => deck.rooms.includes(room)))
      if (n < 0) return
      initialRoom = room
      initialFinishes = finishes
      try { await load(n) } catch (e) { if (!stopped) fail(e) }
    }
    if (!stopped && view.pick === room) {
      rail.querySelector('.accent')?.focus({ preventScroll: true })
      return true
    }
  }
  frame.addEventListener(
    'pointerdown',
    (e) => {
      swallow = false
      if (
        e.button !== 0 ||
        !e.isPrimary ||
        e.target.closest('.landing-key') ||
        !renderer ||
        !view.city ||
        (view.deck && !view.pick)
      )
        return
      drag = {
        x: e.clientX,
        y: e.clientY,
        id: e.pointerId,
        az: view.az,
        elevation: view.elevation,
        ...view.city.angles,
      }
    },
    opts,
  )
  frame.addEventListener(
    'pointermove',
    (e) => {
      if (drag?.id !== e.pointerId) return
      const x = e.clientX - drag.x,
        y = e.clientY - drag.y
      if (!swallow && Math.hypot(x, y) < 6) return
      if (!swallow) {
        frame.setPointerCapture(e.pointerId)
        swallow = true
      }
      if (view.pick) {
        view.az = Math.max(-1.16, Math.min(1.16, drag.az - x * 0.006))
        view.elevation = Math.max(0.12, Math.min(1.1, drag.elevation + y * 0.005))
        invalidate()
      } else {
        view.city.orbit(drag.yaw - x * 0.003, drag.pitch + y * 0.002)
        measure()
      }
    },
    opts,
  )
  for (const event of ['pointerup', 'pointercancel', 'blur'])
    window.addEventListener(event, () => (drag = null), opts)
  frame.addEventListener(
    'click',
    (e) => {
      if (swallow && e.detail) e.stopPropagation()
    },
    { ...opts, capture: true },
  )
  let wheel = 0
  frame.addEventListener(
    'wheel',
    (e) => {
      if (guest?.active || frozen || e.ctrlKey || e.metaKey || !e.deltaY || !view.city) return
      e.preventDefault()
      const now = performance.now(),
        gap = now - wheel
      wheel = now
      if (gap > 180) e.deltaY < 0 ? into() : out()
    },
    { ...opts, passive: false },
  )
  document.addEventListener(
    'keydown',
    (e) => {
      if (guest?.active || frozen || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('dialog[open]') || !view.city)
        return
      if (e.key === 'Escape') {
        if (root.classList.contains('still')) root.querySelector('.still-key').click()
        else if (view.pick) go(view.deck)
        else if (view.deck) go()
      } else if (['-', '_'].includes(e.key)) out()
      else if (['+', '='].includes(e.key)) into()
      else if (e.key === '0') go()
      else return
      e.preventDefault()
    },
    opts,
  )
  document.addEventListener('visibilitychange', invalidate, opts)
  document.addEventListener('close', invalidate, { ...opts, capture: true })
  reduced.addEventListener('change', invalidate, opts)
  const guest = !model && guestDirector?.({
    root, frame, view, rooms, entries, add, button, invalidate, reduced, signal: controls.signal,
    restore() {
      // The guest used temporary display textures, never the reading or layout.
      for (const item of entries.values()) item.stamp = null
      sync()
      if (view.city) go()
    },
  })
  const firstWing = initialRoom
    ? pages.findIndex(page => page.decks.some(deck => deck.rooms.includes(initialRoom)))
    : 0
  loadSafe(Math.max(0, firstWing))
  return { stop, sync, review, tour, rewindHQ }
}
