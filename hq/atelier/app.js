import { firstVisit, layoutKey, ensureInstance } from './blueprint.js'
import { folio } from './folio.js'
import { find } from './finder.js'
import { dayBook, dayBadge, showDay, dayEvidence, refreshDay } from './yesterday.js'
import { awayPanel } from './away.js'
import { copyRoom } from './visual.js'
import { give, receive, studio } from './gifts.js'
import { daylight, finishes, elevation, storeys, levelAt, streetHeight, tram } from './house.js'
import { install } from './replay.js'
import { itinerary } from './rounds.js'
import { proposal, approve, describe } from './connect.js'
import {
  templates,
  catalogue,
  room,
  definition,
  restore,
  layout,
  extension,
  themes,
  furniture,
  crew,
  validName,
} from './catalogue.js'
import { collect, view, handover, attentionRoom } from './events.js'
import { histories, showHistory, updateActivity, showSelection } from './incidents.js'
import { followSchedule } from './follow.js'
import { showroomSnapshot, showroomAt, releaseAt, demoBindings, londonStarter } from './sample.js'

// The standalone build embeds only allowlisted static artwork.
const artwork = (path) =>
  document.documentElement.hasAttribute('data-offline') ? window.showroomArt[path] : path
const $ = (id) => document.getElementById(id),
  demo = document.documentElement.hasAttribute('data-demo')
const shiftLinks = ['#shift', '#attention', '#rounds', '#night', '#rewind', '#recent', '#away']
if (demo) shiftLinks.push('#example')
else shiftLinks.push('#world')
const shiftLink = shiftLinks.includes(location.hash)
const { hq, label: instanceLabel } = document.documentElement.dataset
const storage = demo ? 'atelier:sample:v1' : layoutKey(hq)
if (instanceLabel) document.title = instanceLabel + ' · Private Claw HQ'
const drawer = $('drawer'),
  panel = $('panel'),
  house = $('house')
const stage = import('./stage.js').catch(() => null)
const when = (t) =>
  new Date(t).toLocaleString('en-GB', {
    ...(demo ? { timeZone: 'UTC' } : {}),
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }) + (demo ? ' UTC' : '')
const floorName = (f) => (f === 0 ? 'Ground' : f === -1 ? 'Basement' : 'Floor ' + f)
const stateName = (s) =>
  ({
    pending: 'Needs you',
    completed: 'Completed',
    disconnected: 'Not linked',
    unavailable: 'No feed',
    idle: 'Idle',
    running: 'Running',
    error: 'Error',
  })[s]
const add = (p, tag, str = '', cls = '') => {
  const e = document.createElement(tag)
  e.textContent = str
  e.className = cls
  p.append(e)
  return e
}
function button(p, name, fn, cls = '') {
  const b = add(p, 'button', name, cls)
  b.onclick = fn
  return b
}
function option(p, name, desc, fn, cls = '') {
  const b = button(p, name, fn, 'option ' + cls)
  add(b, 'small', desc)
  return b
}
function select(p, label, options, selected, change) {
  const field = add(p, 'label', label),
    el = add(field, 'select')
  for (const val of options) {
    const o = add(el, 'option', typeof val === 'number' ? floorName(val) : val)
    o.value = val
    o.selected = val === selected
  }
  el.onchange = () => change(el.value)
  return el
}
function warn(msg) {
  $('notice').hidden = !msg
  $('notice').textContent = msg
}
let activeRoom, selectedFinishes, updateAway
function forgetAway() {
  if (!updateAway) return
  updateAway = null
  panel.replaceChildren()
}
drawer.addEventListener('close', () => { if (!drawer.open) forgetAway() })
function open(title) {
  forgetAway()
  activeRoom = selectedFinishes = null
  panel.replaceChildren()
  $('title').textContent = title
  if (!drawer.open) drawer.showModal()
  drawer.scrollTop = 0
}
function close() {
  drawer.close()
}
$('close').onclick = close
drawer.onclick = (e) => {
  if (e.target === drawer && e.clientX < drawer.getBoundingClientRect().left) close()
}
let known = false,
  rooms = [],
  extras = [],
  definitions = [],
  floor = 0,
  page = 0,
  focus = null,
  snapshot = {},
  ledger = collect(),
  agentIds = [],
  broken = false,
  offset = 0
const readingTime = () => demo ? showroomAt : Date.now() + offset
const visible = () => rooms.filter((r) => !r.hidden)
const floors = () => [...new Set([...visible().map((r) => r.floor), floor])].sort((a, b) => a - b)
function starter(ids) {
  const a = layout(ids)
  for (const r of a)
    if (demo && Object.hasOwn(demoBindings, r.type)) r.sources = ['job:sample' + demoBindings[r.type]]
  return a
}
// A browser can deny access to storage (including the getter on file:).
// Keep that page entirely in memory, even if access returns. Never overwrite
// a layout or appearance we could not read at startup.
let store, baseline, undo
const temporaryNote = 'Browser storage unavailable. Existing layouts are untouched. Changes disappear on reload.'
let temporary = false
try {
  if (firstVisit.temporary) throw Error('Temporary setup')
  store = window.localStorage
  baseline = store.getItem(storage)
} catch {
  const data = new Map()
  store = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  }
  if (firstVisit.layout) store.setItem(storage, JSON.stringify(firstVisit.layout))
  baseline = store.getItem(storage)
  temporary = true
  warn(temporaryNote)
  $('design-confirmation').textContent = 'Temporary design. Changes disappear on reload.'
}
try {
  known = baseline !== null
  if (known) ({ rooms, extras, definitions } = restore(JSON.parse(baseline)))
  else rooms = demo || shiftLink ? londonStarter(demo) : starter(templates['Personal Assistant'])
  floor = visible()[0]?.floor ?? 0
} catch {
  broken = true
  warn('Saved layout unreadable. Reset from Layouts to enable saving. Classic HQ is unchanged.')
}
function endUndo() {
  undo = null
  $('accepted').hidden = true
}
const conflict =
  'Layout changed in another tab. Reload to see the saved version; no changes saved here.'
function save() {
  if (broken) return
  endUndo()
  try {
    if (store.getItem(storage) !== baseline) return warn(conflict)
    known = true
    $('welcome').hidden = true
    $('inventory').hidden = demo
    const next = JSON.stringify({ version: 1, rooms, extras })
    store.setItem(storage, next)
    baseline = next
  } catch {
    warn('Browser storage unavailable. Changes will last only in this tab.')
  }
}
function locate(r) {
  floor = r.floor
  page = Math.max(
    0,
    Math.floor(
      visible()
        .filter((x) => x.floor === floor)
        .indexOf(r) / 4,
    ),
  )
}
function commit(r) {
  outside = false
  save()
  if (r) locate(r)
  focus = null
  close()
  render()
}
function data(r) {
  const v = view(r.sources, ledger)
  const now = readingTime()
  const slow = v.events.find(
    (e) => e.state === 'running' && e.id.startsWith('active:') && e.at && now - e.at >= 30 * 60000,
  )
  const stale = r.sources.map((k) => ledger.sources.get(k)).find((s) => s && !s.available && s.at)
  return {
    ...v,
    caution: slow
      ? Math.floor((now - slow.at) / 60000) + ' min · check progress'
      : stale
        ? 'last seen ' + when(stale.at)
        : '',
    offline: ['unavailable', 'disconnected'].includes(v.state),
    label: v.detail || stateName(v.state),
    mode: v.state,
    sun: daylight(profile.light) ? 1 : 0,
    ok: r.sources.includes('gateway') ? snapshot.ok : undefined,
    host: r.sources.includes('host') ? snapshot.host : null,
    activity: r.sources.includes('sessions') ? snapshot.activity : null,
    incident: v.state === 'error',
    signals: {},
    staff: ledger.staff.filter((p) => v.events.some((e) => e.id === 'session:' + p.id)),
    headline: v.top?.label?.slice(0, 25),
  }
}
const vacant = () =>
  [...ledger.sources.values()].filter(
    (s) => /^(job|agent|feed):/.test(s.key) && !visible().some((r) => r.sources.includes(s.key)),
  )
function desk() {
  $('clock').textContent = demo ? new Date(showroomAt).toISOString().slice(11, 16) + ' UTC'
    : new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
  const desk = $('desk')
  desk.replaceChildren()
  const all = ledger.events
  for (const [title, key] of [
    ['Now', 'running'],
    ['Next', 'next'],
    ['Needs you', 'pending'],
    ['Last completed', 'completed'],
    ['Last error', 'error'],
  ]) {
    const group = all.filter((e) => e.state === key)
    if (key === 'error' && !group.length) continue
    const e = key === 'next' ? group.at(-1) : group[0]
    const s = add(desk, 'section')
    add(
      s,
      'span',
      title + (group.length > 1 && ['running', 'pending'].includes(key) ? ' · ' + group.length : ''),
      'eyebrow',
    )
    const line = add(
      s,
      'div',
      e ? e.label : ledger.partial ? 'Partial reading' : ledger.ok ? 'None reported' : 'No current reading',
      'summary',
    )
    if (e) add(line, 'small', when(e.at))
    if (group.length > 1 && ['running', 'pending'].includes(key)) {
      button(s, 'See all', () => {
        open(title)
        for (const item of group) add(panel, 'p', item.label + ' · ' + when(item.at))
      })
    }
  }
  $('unmapped').textContent = 'Unassigned sources · ' + (ledger.jobsPartial ? 'partial list' : vacant().length)
  $('badge').textContent = demo
    ? 'Showroom · simulated'
    : ledger.partial ? 'Private · partial reading'
    : ledger.ok ? 'Private · local feed' : 'Private · feed unavailable'
  $('privacy').textContent =
    (demo
      ? 'Fictional activity. No OpenClaw access. '
      : ledger.partial ? 'Incomplete schedule or run data. Only observed results shown. '
      : 'All sources, counted once. Runs aren’t proof of external outcomes. ') +
    'Crew at rest and scenery are decorative. ' +
    (temporary ? temporaryNote : 'Layout saved in this browser only.') +
    (snapshot.feedError ? ' External feed file invalid.' : '')
}
// Count visible windows showing this run, not sources or records in its history.
function affectedRooms(run) {
  return visible().filter(room => view(room.sources, ledger).top?.id === run.id).length
}
function priority() {
  const { summary, first } = handover(ledger)
  if (!first) return
  const room = attentionRoom(rooms, first)
  const label = summary.priority === 'gateway' ? 'Check gateway'
    : summary.priority === 'decision' ? summary.waitingSessions + ' waiting'
    : summary.failedLastRuns24h + (summary.partial ? '+ failed' : ' failed')
  const count = summary.priority === 'failed run' && !summary.partial && summary.failedLastRuns24h === 1
    ? affectedRooms(first) : 0
  return { room, label, count, waiting: summary.priority === 'decision' }
}
function status() {
  desk()
  const day = daylight(profile.light)
  $('city').classList.toggle('daylight', day)
  panorama?.sync()
  const alert = priority()
  $('mode').textContent = demo ? 'Simulated' : alert && !ledger.partial ? 'Private' : $('badge').textContent
  if (temporary) $('mode').append(document.createElement('br'), 'Until reload')
  const action = $('priority')
  action.hidden = !alert
  if (alert) {
    const shared = alert.count > 1
    const label = shared ? alert.label + ' run · ' + alert.count + ' rooms' : alert.label
    const prompt = label + ' · Review ' + (alert.room?.name || 'at the Front desk')
    action.textContent = shared ? alert.label + ' run' : label + ' →'
    if (shared) add(action, 'span', alert.count + ' rooms →', 'affected')
    action.setAttribute('aria-label', prompt)
    action.title = prompt
    action.classList.toggle('waiting', alert.waiting)
  } else {
    action.removeAttribute('aria-label')
    action.removeAttribute('title')
    action.textContent = ''
  }
  const exterior = house.querySelector('.exterior')
  if (exterior) paintStreet(exterior)
  for (const el of house.querySelectorAll('[data-key]')) {
    const r = rooms.find((x) => x.key === el.dataset.key)
    if (!r) continue
    const d = data(r)
    el.textContent =
      (d.detail && d.state === 'idle' ? d.detail : stateName(d.state)) +
      (d.missing && d.top ? ' · partial' : '')
    if (d.caution) el.textContent += ' · ' + d.caution
    el.className = 'state ' + d.state
    const bay = el.closest('.bay')
    if (bay) {
      bay.dataset.mode = d.state
      bay.setAttribute('aria-description', el.textContent)
    }
  }
}
let outside = false
const profileKey = storage + ':house'
const profile = {
  name: 'Claw HQ',
  resident: 'Claw',
  alias: 'Pip',
  light: document.documentElement.hasAttribute('data-tour') ? 'Winter' : demo ? 'Night' : 'Local',
  finish: 'Copper',
}
try {
  const p = JSON.parse(store.getItem(profileKey))
  if (
    p &&
    validName(p.name) &&
    validName(p.alias) &&
    Object.hasOwn(finishes, p.finish) &&
    ['Claw', 'Ant', 'Robot'].includes(p.resident) &&
    ['Local', 'Day', 'Night', 'Winter'].includes(p.light)
  )
    Object.assign(profile, {
      name: p.name,
      alias: p.alias,
      resident: p.resident,
      light: p.light,
      finish: p.finish,
    })
} catch {
  /* browser storage is optional */
}
function customise() {
  open('House & resident')
  const next = { ...profile }
  for (const [key, title] of [
    ['name', 'Building name'],
    ['alias', 'Resident name'],
  ]) {
    const el = add(add(panel, 'label', title), 'input')
    el.maxLength = 20
    el.value = next[key]
    el.oninput = () => (next[key] = el.value.trim())
  }
  for (const [key, label, items] of [
    ['resident', 'Door attendant', ['Claw', 'Ant', 'Robot']],
    ['finish', 'Metalwork', Object.keys(finishes)],
    ['light', 'Light · Local follows this browser', ['Local', 'Day', 'Night', 'Winter']],
  ])
    select(panel, label, items, next[key], (v) => (next[key] = v))
  add(
    panel,
    'p',
    'Decorative only. Naming your resident does not connect an agent or change permissions.',
  )
  button(
    panel,
    'Save appearance',
    () => {
      if (!validName(next.name) || !validName(next.alias)) return alert('Use short plain names.')
      Object.assign(profile, next)
      try {
        store.setItem(profileKey, JSON.stringify(profile))
      } catch {
        warn('Appearance is temporary.')
      }
      close()
      render()
    },
    'gold',
  )
}
let windows
function paintStreet(canvas, force = false) {
  const rows = storeys(visible())
  const readings = new Map(visible().map((r) => [r, data(r).state]))
  const key = [profile.light, daylight(profile.light), ...readings.values()].join(':')
  if (!force && key === canvas.dataset.paint) return
  canvas.dataset.paint = key
  const ready = windows?.naturalWidth > 0
  elevation(
    canvas,
    rows,
    profile,
    (r) => ({ state: readings.get(r) }),
    stateName,
    ready ? windows : null,
    definitions,
  )
  if (ready) canvas.classList.add('furnished')
}
function drawOutside() {
  const rows = storeys(visible())
  const height = streetHeight(rows.length)
  const block = add(house, 'div', '', 'district')
  block.style.setProperty('--ratio', 1280 / height)
  block.style.setProperty('--street', (268 / height) * 100 + '%')
  block.classList.toggle('tall', rows.length > 3)
  block.setAttribute('aria-hidden', 'true')
  const canvas = add(block, 'canvas', '', 'exterior')
  tram(add(block, 'canvas', '', 'tram'))
  if (!windows) {
    windows = new Image()
    windows.src = artwork('/atelier/windows.webp')
  }
  canvas.onclick = (e) => {
    const rect = canvas.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 1280
    const y = ((e.clientY - rect.top) / rect.height) * height
    const i = levelAt(x, y, rows.length)
    if (i !== -1) enter(rows[i])
  }
  function enter(s) {
    floor = s.floor
    page = s.wing
    outside = false
    focus = null
    render()
  }
  const directory = add(house, 'div', '', 'directory')
  for (const s of rows) {
    const b = button(directory, '', () => enter(s))
    add(b, 'b', floorName(s.floor) + (s.wing ? ' · ' + (s.wing + 1) : '') + '  →')
    for (const r of s.row) {
      const line = add(b, 'span', r.name + ' ')
      add(line, 'span').dataset.key = r.key
    }
  }
  const accessible = add(house, 'div', '', 'quiet-description')
  for (const r of visible()) {
    const line = add(accessible, 'span', r.name + ' · ')
    add(line, 'span').dataset.key = r.key
    add(line, 'br')
  }
  const options = add($('levels'), 'div', '', 'street-actions')
  button(options, 'House & resident', customise)
  const cinema = button(options, 'Quiet view', () => {
    const on = document.body.classList.toggle('quiet')
    cinema.textContent = on ? 'Leave quiet view' : 'Quiet view'
  })
  $('hint').textContent = profile.alias + ' · resident on the front step'
  Promise.allSettled([document.fonts.ready, windows.decode()]).then(() => {
    if (canvas.isConnected) paintStreet(canvas, true)
  })
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && document.body.classList.contains('quiet') && !drawer.open) {
    document.body.classList.remove('quiet')
    render()
  }
})

let rev = 0,
  panorama
const root = $('panorama')
const following = !demo ? followSchedule({
  root, add, button, close, activity, when,
  observation: () => ({ state: snapshot, at: Date.now() + offset }),
}) : null
// The film lives in the fictional showroom only. Load it on the first click.
const packedFilm = $('packedFilm')
if (demo && (!document.documentElement.hasAttribute('data-offline') || packedFilm)) {
  const cinema = add(document.body, 'dialog', '', 'cinema')
  cinema.setAttribute('aria-label', 'A Night in the City')
  const bar = add(cinema, 'div', '', 'row')
  add(bar, 'b', 'A Night in the City')
  button(bar, 'Close film', () => cinema.close())
  const video = add(cinema, 'video')
  video.controls = video.playsInline = true
  video.setAttribute('aria-label', 'Claw World · Simulated tour')
  cinema.onclose = () => { if (!cinema.open) video.pause() }
  button(root, '▶　Film · 1:36', () => {
    if (!video.src) video.src = packedFilm ? packedFilm.content.textContent : '/living-hq.mp4'
    cinema.showModal()
    video.play().catch(() => {}) // Native controls remain available if autoplay is blocked.
  }, 'film-key')
}
// The film is exclusive to the showroom. These are the same controls a
// visitor can use from the street. Opening a preview never accepts it.
export function filmBlocked(name) {
  if (broken && (name === 'plan' || name === 'rounds')) return 'Layout unavailable'
  return name === 'rounds' && !visible().length ? 'No visible rooms' : ''
}
export function filmStop(name, key) {
  const cinema = key.closest('.cinema[open]')
  if (!demo || !cinema || filmBlocked(name)) return
  if (name === 'night') return $('replay').click()
  if (name === 'gift') return giftStudio('#gift/home/Honey/Reading%20bench/Ant')
  if (name === 'plan') return design()
  if (name !== 'rounds') return
  const back = () => {
    if (document.querySelector('dialog[open]')) return
    cinema.showModal()
    key.focus({ preventScroll: true })
  }
  cinema.close()
  if (panorama && !root.hidden) panorama.tour(back)
  else building(null, true, false, back)
}
function leaveFilm() {
  document.querySelector('.cinema[open]')?.close()
}
const quietKey = root.querySelector('.still-key')
quietKey.onclick = () => {
  quietKey.textContent = root.classList.toggle('still') ? 'Leave quiet view' : 'Quiet view'
}
function editor(r = null) {
  leaveFilm()
  following?.clear()
  panorama?.stop()
  panorama = null
  root.hidden = true
  if (root.classList.contains('still')) quietKey.click()
  document.body.classList.remove('visiting')
  $('welcome').before($('replay'))
  focus = r
  if (r) locate(r)
  outside = false
  render()
}
$('editor').onclick = () => editor()
$('priority').onclick = () => {
  // Recheck the age and destination of the current reading, even in a tab
  // that has just woken. Never infer a job from the displayed room name.
  refresh()
  const alert = priority()
  if (!alert) return
  if (alert.room) return panorama ? panorama.review(alert.room) : building(alert.room)
  editor()
  warn('The priority has no visible linked room. Review unassigned sources at the Front desk.')
  $('unmapped').focus()
}
// The editor brand returns to the same model, with no file or server navigation.
document.querySelector('header .brand').onclick = (e) => {
  e.preventDefault()
  if (visible().length) building()
}
async function building(initialRoom = null, startRounds = false, focusActivity = false, backToFilm) {
  leaveFilm()
  const ticket = ++rev
  panorama?.stop()
  panorama = null
  if (root.classList.contains('still')) quietKey.click()
  document.body.classList.remove('quiet')
  document.body.classList.add('visiting')
  $('address').textContent = demo ? 'Demo HQ   /   London' : instanceLabel || (profile.name === 'Claw HQ' ? 'Inside HQ' : profile.name)
  quietKey.before($('replay'))
  root.hidden = false
  root.dataset.ready = 'loading'
  stage.then((engine) => engine?.stage([]))
  function fail(error) {
    if (ticket !== rev) return
    console.error(error)
    editor()
    warn('The building could not load. You can still arrange rooms and review activity.')
  }
  try {
    const { visit } = await import('./london.js')
    if (ticket !== rev) return
    panorama = visit({
      root,
      rooms,
      extras: definitions,
      profile,
      data,
      stateName,
      priority,
      button,
      add,
      activity,
      yesterday: demo ? null : yesterdayKey,
      initialRoom,
      startRounds,
      backToFilm,
      rounds: () => {
        refresh()
        const at = readingTime()
        return { demo, at, stops: itinerary(rooms, ledger, at) }
      },
      edit,
      find: findHere,
      focusActivity,
      fail,
    })
  } catch (error) {
    fail(error)
  }
}

function render() {
  const here = ++rev
  const levels = $('levels'),
    pages = $('pages')
  if (!visible().length) outside = false
  if (!outside) document.body.classList.remove('quiet')
  levels.replaceChildren()
  if (visible().length) button(levels, 'Building', () => building(), 'sky-key')
  if (visible().length)
    button(
      levels,
      'Street model',
      () => {
        outside = true
        focus = null
        render()
      },
      outside ? 'active' : '',
    )
  pages.replaceChildren()
  house.replaceChildren()
  button(levels, '☾ Night Shift', () => $('replay').click(), 'mobile-night')
  for (const n of floors())
    button(
      levels,
      floorName(n),
      () => {
        focus = null
        outside = false
        floor = n
        page = 0
        render()
      },
      !outside && n === floor ? 'active' : '',
    )
  const row = visible().filter((r) => r.floor === floor)
  const count = Math.max(1, Math.ceil(row.length / 4))
  page = Math.min(page, count - 1)
  if (!outside && !focus && count > 1) {
    button(pages, '‹', () => {
      page--
      render()
    }).disabled = page === 0
    add(pages, 'span', page + 1 + ' / ' + count)
    button(pages, '›', () => {
      page++
      render()
    }).disabled = page === count - 1
  }
  const list = []
  const mark = (p, r) => {
    add(p, 'span', '', 'state').dataset.key = r.key
  }
  if (outside) drawOutside()
  else if (focus) {
    const r = focus,
      p = add(house, 'div', '', 'detail')
    add(p, 'h2', r.name)
    mark(p, r)
    list.push({ r, out: add(p, 'canvas'), focus: true })
    const tools = add(p, 'div', '', 'tools')
    button(tools, '‹ Floor', () => {
      focus = null
      render()
    })
    button(tools, '−', async () => (await stage)?.zoom(-0.14), 'lens')
    button(tools, '＋', async () => (await stage)?.zoom(0.14), 'lens')
    button(tools, 'Activity', () => activity(r), 'accent')
    button(tools, 'Edit room', () => edit(r), 'gold')
    $('hint').textContent = 'Drag to turn · Double-tap to reset'
  } else if (row.length) {
    const set = row.slice(page * 4, page * 4 + 4)
    const building = add(house, 'div', '', 'facade' + (set.length === 1 ? ' single' : ''))
    for (const [i, r] of set.entries()) {
      const bay = button(
        building,
        '',
        () => {
          focus = r
          render()
        },
        'bay',
      )
      bay.setAttribute('aria-label', 'Enter ' + r.name)
      const out = add(bay, 'canvas')
      out.setAttribute('aria-hidden', 'true')
      list.push({ r, out, side: i % 2 })
      const p = add(bay, 'span', '', 'plate')
      add(p, 'b', r.name)
      mark(p, r)
    }
    if (set.length === 3) button(building, '＋ Add room', () => catalog(), 'bay')
    street(set.length === 1)
    const sign = add(house, 'div', '', 'plaque')
    const logo = add(sign, 'img')
    logo.src = artwork('/loft/mark.svg')
    logo.alt = ''
    sign.append(profile.name.toUpperCase())
    $('hint').textContent = 'Select a room to step inside'
  } else {
    const p = add(house, 'div', '', 'empty')
    add(p, 'h2', 'Make this floor yours')
    add(p, 'p', 'Choose a blueprint or start with a layout.')
    button(p, 'Browse rooms', () => catalog(), 'gold')
    $('hint').textContent = 'Your private floor'
  }
  status()
  stage.then(async (engine) => {
    if (rev !== here) return
    try {
      await engine.stage(list, definitions, data)
      if (rev === here && focus && house.querySelector('.detail canvas.illustration')) {
        $('hint').textContent = 'Illustrated room · Custom finishes appear in 3D'
        for (const control of house.querySelectorAll('.detail .lens')) control.hidden = true
      }
    } catch (e) {
      console.error(e)
      warn('Room artwork unavailable. Use Arrange rooms to manage your HQ.')
    }
  })
}
function activity(r, finishes) {
  open(r.name)
  selectedFinishes = finishes
  activeRoom = r
  paintActivity(r)
}
function paintActivity(r) {
  const panel = document.createDocumentFragment()
  const d = data(r)
  if (selectedFinishes?.day) {
    dayEvidence(panel, selectedFinishes, ledger, { add, button, compare })
    button(panel, 'All room activity', () => activity(r))
    return updateActivity(drawer, $('panel'), panel)
  }
  if (selectedFinishes) showSelection(panel, selectedFinishes, ledger, { add, when, demo })
  const items = histories(d, ledger, snapshot, readingTime())
  const first = items[0]
  if (first?.pinned && first.current) {
    // A room can contain more than 100 records. Show the briefing's evidence
    // before the chronological history, even when many newer jobs are active.
    const signal = add(panel, 'section', '', 'room-signal')
    add(signal, 'small', first.status + '　·　' + when(d.top.at))
    const affected = affectedRooms(d.top)
    if (affected > 1) add(signal, 'small', 'One failed run appears in ' + affected + ' rooms.', 'scope')
    add(signal, 'strong', first.name)
    const delivery = {
      delivered: 'Delivery was reported. The run still failed.',
      'not-delivered': 'The result was not delivered.',
      'not-requested': 'Delivery was not requested.',
    }
    add(signal, 'p', Object.hasOwn(delivery, d.top.delivery)
      ? delivery[d.top.delivery] : 'No delivery confirmation.')
    // The private building and compact showroom have no recorded rescue.
    // Link only this exact sample, even if a visitor has renamed the room.
    if (demo && d.top.at === releaseAt && d.top.keys.includes('job:sample6') &&
        document.querySelector('.tokyo-key')) {
      const replay = button(signal, 'See why →', () => {
        replay.dispatchEvent(new Event('rehearse', { bubbles: true }))
      }, 'replay-file')
      const action = button(signal, 'Rescue with OpenClaw →', () => {
        action.dispatchEvent(new Event('rehearse', { bubbles: true }))
      }, 'rehearse')
      const at = new Date(showroomAt).toISOString().slice(11, 16)
      add(signal, 'small', 'Demo at ' + at + ' UTC · Did London’s file reach the Tokyo team?')
    }
    const failed = items.filter(item => item.current).length
    const waiting = d.events.filter(e => e.state === 'pending').length
    if (failed > 1 || d.active || waiting)
      add(signal, 'div', [failed + ' failed', d.active + ' running', waiting + ' waiting'].join('　·　'))
  }
  following?.offer(panel, r, first?.pinned && first.current ? d.top : null)
  const review = first?.pinned && first.current && handover(ledger).first === d.top &&
    location.protocol === 'http:' && location.hostname === '127.0.0.1' && attentionRoom(rooms, d.top) === r
  showHistory(panel, items, { add, when, demo, compare, review: review && location.origin + '/atelier#attention' })
  const scheduled = r.sources.some(k => k.startsWith('job:') || ['planner', 'faults', 'receipts'].includes(k))
  if (scheduled && (!ledger.ok || !Array.isArray(snapshot.runs)))
    add(panel, 'p', 'No fresh run history. Current outcome and delivery unknown.', 'warn')
  else if (scheduled && ledger.partial)
    add(panel, 'p', 'Partial reading. Missing results cannot confirm recovery.', 'warn')
  else if (r.sources.some(k => k.startsWith('job:')) && !d.events.some(e => e.id.startsWith('run:')))
    add(panel, 'p', 'No scheduled results in this reading. Outcome and delivery unknown.')
  const top = items.find(item => item.latest === d.top)
  const label = top && !top.current && (top.conflict || top.unknown) ? 'Latest result unclear'
    : d.top?.id.startsWith('run:') && d.state === 'error' && !top?.current ? 'Recorded error'
    : stateName(d.state)
  add(panel, 'p', definition(r.type, definitions).about + ' · ' + label)
  if (d.caution) add(panel, 'p', d.caution + ' · time alone cannot confirm a stall.', 'warn')
  if (d.detail) add(panel, 'h3', d.detail)
  for (const k of r.sources) {
    const s = ledger.sources.get(k)
    add(
      panel,
      'p',
      (k.startsWith('job:') && !s?.available ? 'Linked schedule' : s?.label || k) +
        ' · ' +
        (s?.available
          ? 'checked ' + when(s.at)
          : 'unavailable' + (s?.at ? ' · last reading ' + when(s.at) : '')),
    )
  }
  if (!r.sources.length)
    add(panel, 'p', 'No connection. A room design does not read any external service.')
  if (d.next) add(panel, 'p', 'Next · ' + d.next.label + ' · ' + when(d.next.at))
  if (r.sources.includes('planner')) button(panel, 'While I’m away →', checkWindow)
  button(panel, 'Edit connections', () => edit(r), 'gold')
  for (const e of d.events.slice(0, 100)) {
    const line = add(panel, 'div', e.label, 'record')
    add(line, 'small', stateName(e.state) + ' · ' + when(e.at))
  }
  add(
    panel,
    'p',
    'Current snapshots and up to 100 recent scheduled runs. Completion describes the run, not the business outcome. Resolve permissions in OpenClaw.',
  )
  updateActivity(drawer, $('panel'), panel)
}
function edit(r) {
  if (!root.hidden) editor(r)
  open('Edit room')
  const field = add(panel, 'label', 'Room name'),
    input = add(field, 'input')
  input.value = r.name
  input.maxLength = 42
  const change = () => {
    save()
    render()
  }
  input.onchange = () => {
    if (validName(input.value)) r.name = input.value.trim()
    input.value = r.name
    change()
  }
  const tools = add(panel, 'div', '', 'tools')
  button(
    tools,
    'Done',
    () => {
      close()
      render()
    },
    'gold',
  )
  button(tools, 'Duplicate', () => {
    if (rooms.length >= 100) return alert('Room limit reached')
    const copy = {
      ...r,
      key: room(r.type, r.floor, definitions).key,
      name: r.name.slice(0, 35) + ' copy',
      sources: [],
      hidden: false,
    }
    rooms.splice(rooms.indexOf(r) + 1, 0, copy)
    commit(copy)
    focus = copy
    render()
  })
  button(tools, r.hidden ? 'Show' : 'Hide', () => {
    r.hidden = !r.hidden
    commit(r)
  })
  button(
    tools,
    'Remove',
    () => {
      if (confirm('Remove this room and its connections?')) {
        rooms.splice(rooms.indexOf(r), 1)
        commit()
      }
    },
    'warn',
  )
  select(
    panel,
    'Floor',
    Array.from({ length: 26 }, (_, i) => i - 1),
    r.floor,
    (v) => {
      r.floor = Number(v)
      locate(r)
      change()
    },
  )
  for (const [label, key, values] of [
    ['Finish', 'theme', themes],
    ['Furniture', 'furniture', furniture],
    ['Crew', 'crew', crew],
  ])
    select(panel, label, values, r[key], (v) => {
      r[key] = v
      change()
    })
  button(panel, 'Make a room postcard', () => give(r, definitions), 'accent')
  add(panel, 'h3', 'Connections')
  add(
    panel,
    'p',
    'Choose exact sources. The name above never changes these assignments. Agent feeds include active sessions and attributed schedules. No mail, calendars or accounts are read directly.',
  )
  connections(r)
}
function connections(r) {
  const options = new Map(ledger.sources)
  for (const k of r.sources) if (!options.has(k)) options.set(k, { key: k, label: k })
  for (const { key, label, available } of options.values()) {
    const field = add(panel, 'label', '', 'check'),
      box = add(field, 'input')
    box.type = 'checkbox'
    box.checked = r.sources.includes(key)
    field.append(describe({ key, label, available }, ledger))
    box.onchange = () => {
      r.sources = box.checked ? [...r.sources, key] : r.sources.filter((k) => k !== key)
      save()
      render()
    }
  }
}
function thumb(p, id) {
  const img = add(p, 'img')
  img.alt = ''
  img.loading = 'lazy'
  img.src = artwork('/atelier/thumbs/' + id + '.webp')
  return img
}
// Keep the preview open on failure. Never let a stale tab overwrite another
// layout, or show a room in the building before its save actually succeeds.
function acceptGift(copy) {
  if (broken) return 'Saved layout unreadable. No room added.'
  if (rooms.length >= 100) return 'Room limit reached. No room added.'
  copy.floor = floor
  const next = [...rooms, copy]
  try {
    const value = JSON.stringify({ version: 1, rooms: next, extras })
    restore(JSON.parse(value))
    if (store.getItem(storage) !== baseline) return conflict
    store.setItem(storage, value)
    baseline = value
  } catch {
    return 'Could not save the room. Check browser storage. Nothing was added.'
  }
  endUndo()
  rooms = next
  known = true
  $('welcome').hidden = true
  $('inventory').hidden = demo
  locate(copy)
  close()
  building(copy)
}
function giftStudio(fragment) {
  studio({
    fragment,
    destination: (demo ? 'Simulated HQ' : 'Private HQ') + ' · ' + floorName(floor) +
      (temporary ? ' · Until reload' : ''),
    accept: acceptGift,
  })
}
function catalog(selected = null) {
  open('Room catalogue')
  add(
    panel,
    'p',
    'Add to ' +
      floorName(floor) +
      '. Turn any room into a custom space by editing its name, finish, furniture and connections.',
  )
  const input = add(panel, 'input')
  input.placeholder = 'Find a room or workflow'
  input.type = 'search'
  const tools = add(panel, 'div', '', 'tools')
  if (!selected) {
    button(tools, 'Postcard studio', () => giftStudio(), 'accent')
    button(tools, 'Import blueprint', importRoom)
    receive(tools, acceptGift)
  } else add(panel, 'p', 'Connecting · ' + selected.label + ' · ' + selected.key)
  button(tools, 'Custom room', () => create('garden', true))
  const grid = add(panel, 'div', '', 'shelf')
  function create(id, custom = false) {
    if (rooms.length >= 100) return alert('Room limit reached')
    const r = room(id, floor, definitions)
    if (custom) r.name = 'My room'
    function finish() {
      outside = false
      rooms.push(r)
      locate(r)
      save()
      close()
      focus = r
      render()
      if (custom) edit(r)
    }
    if (!selected) return finish()
    // Keep the draft and source in this dialog only. A preset must not add other sources.
    r.sources = [selected.key]
    open('Confirm connection')
    add(panel, 'span', floorName(r.floor), 'code')
    add(panel, 'h3', r.name + ' ← ' + selected.label)
    add(panel, 'p', selected.key + ' · ' + stateName(data(r).state))
    add(panel, 'p', 'Only this source will be connected. This does not run a job or grant access.')
    button(panel, 'Create and connect', finish, 'gold')
    button(panel, 'Cancel', close)
  }
  function show() {
    grid.replaceChildren()
    const found = [...definitions, ...catalogue].filter((x) =>
      (x.name + ' ' + x.about).toLowerCase().includes(input.value.toLowerCase()),
    )
    add(grid, 'span', found.length + (found.length === 1 ? ' design' : ' designs'), 'code')
    for (const d of found) {
      const tile = option(grid, d.name, d.about + (d.source ? ' · preset source' : ''), () =>
        create(d.id),
      )
      tile.prepend(thumb(tile, d.design))
    }
  }
  input.oninput = show
  show()
}
function importRoom() {
  open('Local blueprint')
  add(
    panel,
    'p',
    'Paste a v1 JSON blueprint. Only built-in designs are allowed. No scripts, URLs or automatic connections to outside services.',
  )
  const input = add(panel, 'textarea')
  input.rows = 10
  input.maxLength = 2048
  const note = add(panel, 'p', '', 'warn')
  button(panel, 'Review', () => {
    try {
      const raw = JSON.parse(input.value)
      if (raw.kind === 'visual') {
        const copy = copyRoom(raw, floor)
        panel.replaceChildren()
        add(panel, 'h3', copy.name)
        add(panel, 'p', [copy.theme, copy.furniture, copy.crew].join(' · ') + ' · No connections')
        button(
          panel,
          'Import disconnected room',
          () => {
            if (rooms.length >= 100) return alert('Room limit reached')
            rooms.push(copy)
            commit(copy)
          },
          'gold',
        )
        button(panel, 'Cancel', close)
        return
      }
      const d = extension(raw)
      if (definition(d.id, definitions) || extras.length >= 60)
        throw Error('Duplicate ID or blueprint limit reached')
      panel.replaceChildren()
      add(panel, 'h3', d.name)
      add(panel, 'p', d.about + ' · ' + d.design + ' · ' + (d.source || 'Unlinked'))
      button(
        panel,
        'Save to catalogue',
        () => {
          extras.push(raw)
          definitions.push(d)
          save()
          catalog()
        },
        'gold',
      )
    } catch (e) {
      note.textContent = e.message
    }
  })
}
function manage() {
  open('Arrange rooms')
  add(
    panel,
    'p',
    'Move rooms within a floor, or choose Edit to change floors. Hidden rooms keep their connections.',
  )
  button(panel, 'Add room here', () => catalog(), 'gold')
  for (const f of [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b)) {
    add(panel, 'h3', floorName(f))
    const group = rooms.filter((r) => r.floor === f)
    for (const [i, r] of group.entries()) {
      const line = add(panel, 'div', r.name + (r.hidden ? ' · hidden' : ''), 'record')
      const tools = add(line, 'div', '', 'tools')
      button(tools, 'Edit', () => edit(r))
      button(tools, 'Activity', () => activity(r))
      for (const step of [-1, 1])
        button(tools, step < 0 ? '↑' : '↓', () => {
          const a = rooms.indexOf(r),
            b = rooms.indexOf(group[i + step]),
            pos = drawer.scrollTop
          ;[rooms[a], rooms[b]] = [rooms[b], rooms[a]]
          locate(r)
          focus = null
          outside = false
          save()
          render()
          manage()
          drawer.scrollTop = pos
        }).disabled = !group[i + step]
    }
  }
}
function plans() {
  open('Starter layouts')
  add(panel, 'p', 'Preview before replacing your floor plan. No account needed.')
  for (const [name, ids] of Object.entries(templates)) {
    const el = option(
      panel,
      name,
      ids.map((id) => definition(id).name).join(' · ') || 'Start with an empty floor',
      () => preview(name, ids),
    )
    if (ids.length) {
      const strip = add(el, 'div', '', 'plan-strip')
      for (const id of ids) thumb(strip, id)
    }
  }
  button(
    panel,
    'Reset layout and blueprints',
    () => {
      if (confirm(temporary ? 'Clear the temporary layout in this tab?' :
        'Clear all rooms, connections and imported designs from this browser?')) {
        broken = false
        rooms = demo ? londonStarter() : starter(templates['Personal Assistant'])
        extras = []
        definitions = []
        floor = page = 0
        warn(temporary ? temporaryNote : '')
        commit()
      }
    },
    'warn',
  )
}
function connected(ids, report) {
  const prior = known ? rooms : []
  const proposalData = proposal(ids, ledger, prior)
  const { draft, choices, optional } = proposalData
  const descriptions = new Map(choices.map((c) => [c.source.key, describe(c.source, ledger)]))
  function review() {
    const y = drawer.scrollTop
    open('Rooms & connections')
    add(
      panel,
      'small',
      report.method +
        ' · ' +
        report.jobs +
        ' schedules · ' +
        report.agents +
        ' agents' +
        (report.partial ? ' · partial inventory' : ''),
    )
    add(
      panel,
      'p',
      prior.length
        ? 'Adds to your saved HQ. Existing rooms and mappings stay intact.'
        : 'Check each suggestion. Nothing connects until you approve. Names are clues, not access to accounts.',
    )
    const actions = add(panel, 'div', '', 'tools')
    const apply = button(
      actions,
      'Approve',
      () => {
        if (draft.length + prior.length > 100) return alert('Room limit reached')
        rooms = approve(proposalData, prior)
        commit(rooms[prior.length])
      },
      'gold',
    )
    button(actions, 'Cancel', close)
    function count() {
      const n = choices.filter((c) => c.target).length
      const linked = new Set(choices.map((c) => c.target).filter(Boolean)).size
      apply.textContent =
        'Approve · ' +
        linked +
        ' linked ' +
        (linked === 1 ? 'room' : 'rooms') +
        ' · ' +
        n +
        ' ' +
        (n === 1 ? 'source' : 'sources')
      for (const row of panel.querySelectorAll('[data-proposed]')) {
        const keys = choices.filter((c) => c.target === row.dataset.proposed)
        row.textContent = keys.length
          ? keys.map((c) => c.source.label).join(' · ')
          : 'Unconnected · optional'
      }
      apply.disabled = !draft.length
    }
    const grid = add(panel, 'div', '', 'draft')
    for (const r of draft) {
      const row = add(grid, 'div')
      thumb(row, r.type)
      add(row, 'b', r.name)
      const remove = button(row, '×', () => {
        draft.splice(draft.indexOf(r), 1)
        for (const c of choices) if (c.target === r.key) c.target = ''
        review()
      })
      remove.setAttribute('aria-label', 'Remove ' + r.name)
      add(row, 'small').dataset.proposed = r.key
    }
    function addRoom(type) {
      const r = { ...room(type), sources: [] }
      draft.push(r)
      const key = definition(type).source
      const s = ledger.sources.get(key)
      if (s && !choices.some((c) => c.source.key === key)) {
        choices.push({ source: s, target: '', reason: 'Optional room feed · review coverage' })
        descriptions.set(key, describe(s, ledger))
      }
      review()
    }
    const more = add(panel, 'details')
    add(more, 'summary', 'Optional rooms · no automatic connections')
    for (const id of optional)
      if (!draft.some((r) => r.type === id))
        option(more, '＋ ' + definition(id).name, report.options[id] || definition(id).about, () =>
          addRoom(id),
        )
    const extra = add(panel, 'select')
    extra.setAttribute('aria-label', 'Add a room to proposal')
    add(extra, 'option', '＋ Add another design').value = ''
    for (const d of catalogue)
      if (!draft.some((r) => r.type === d.id)) add(extra, 'option', d.name).value = d.id
    extra.onchange = () => {
      if (extra.value) {
        addRoom(extra.value)
      }
    }
    add(panel, 'h3', 'Source → room')
    add(panel, 'p', 'Choose “Not linked” to skip a source. Broad feeds are off by default.')
    for (const c of choices) {
      const field = add(panel, 'label', descriptions.get(c.source.key), 'mapping')
      const el = add(field, 'select')
      el.dataset.source = c.source.key
      add(el, 'option', 'Not linked').value = ''
      for (const r of draft) add(el, 'option', r.name).value = r.key
      el.value = c.target
      el.onchange = () => {
        c.target = el.value
        count()
      }
      add(field, 'small', c.reason)
    }
    count()
    drawer.scrollTop = y
  }
  review()
}

function preview(name, ids) {
  open(name)
  for (const [i, id] of ids.entries()) {
    const d = definition(id)
    const line = add(panel, 'div', floorName(Math.floor(i / 4)) + ' · ' + d.name, 'record')
    add(line, 'small', d.about)
  }
  if (!ids.length) add(panel, 'p', 'Add your own rooms from the catalogue.')
  button(
    panel,
    'Use layout',
    () => {
      if (
        rooms.length &&
        !confirm('Replace your current rooms and mappings? Imported designs are kept.')
      )
        return
      rooms = starter(ids)
      floor = page = 0
      commit()
      if (!ids.length) catalog()
    },
    'gold',
  )
  button(panel, 'Keep current layout', close)
}
// Recheck the ordinary local snapshot, never the optional inventory or AI endpoint.
// In particular, a stale tab may not link an unavailable or renamed schedule.
async function localSnapshot() {
  if (demo) return showroomSnapshot()
  const response = await fetch('/state', {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(7000),
  })
  if (!response.ok) throw Error('Unavailable')
  const s = await response.json()
  ensureInstance(s, hq)
  if (!Array.isArray(s.jobs) || !Array.isArray(s.runs)) throw Error('Invalid snapshot')
  if (typeof s.ok !== 'boolean') s.time = undefined
  return s
}
async function designReading() {
  try {
    const s = await localSnapshot()
    return collect(s, s.serverTime || Date.now())
  } catch {
    return collect()
  }
}

function design() {
  if (broken) return warn('Saved layout unreadable. Design paused to protect your work.')
  const before = baseline
  const prior = known ? rooms : []
  const previous = { rooms, floor, page, focus, known, welcome: $('welcome').hidden }
  folio({
    dialog: $('folio'),
    demo,
    temporary,
    profile,
    extras: definitions,
    skyline: known ? null : londonStarter(false),
    prior,
    read: designReading,
    manual() { leaveFilm(); plans() },
    add,
    button,
    thumb,
    floorName,
    accept(next) {
      try {
        const value = JSON.stringify({ version: 1, rooms: next, extras })
        restore(JSON.parse(value))
        if (before !== baseline || store.getItem(storage) !== before) return conflict
        store.setItem(storage, value)
        baseline = value
      } catch {
        return 'Could not save this design. Your layout has not been replaced.'
      }
      undo = { before, previous }
      rooms = next
      known = true
      $('welcome').hidden = true
      $('inventory').hidden = demo
      $('accepted').hidden = false
      locate(rooms[prior.length])
      editor()
      // Until the modal closes the editor is inert, including the undo button.
      queueMicrotask(() => $('revert').focus())
    },
  })
}
button($('accepted'), 'Visit my HQ →', () => building(), 'accent')
$('revert').onclick = () => {
  if (!undo) return
  const { before, previous } = undo
  try {
    if (store.getItem(storage) !== baseline) {
      endUndo()
      return warn(conflict)
    }
    if (before === null) store.removeItem(storage)
    else store.setItem(storage, before)
    baseline = before
  } catch {
    return warn('Unable to restore the previous layout. Check browser storage.')
  }
  endUndo()
  ;({ rooms, floor, page, known } = previous)
  $('welcome').hidden = previous.welcome
  $('inventory').hidden = demo || !known
  editor(previous.focus)
  $('design').focus({ preventScroll: true })
}
function inventory() {
  open('One-time inventory')
  add(
    panel,
    'p',
    'Once, read local OpenClaw schedule, agent and eligible skill lists. Compare names on this computer. A skill is a hint, not proof of a connection.',
  )
  if (!demo)
    add(
      panel,
      'p',
      'Optional AI: only counts and candidate room types go to your own loopback Ollama model (HQ_LOCAL_MODEL). No chats, IDs, skill or job names. Falls back to local rules.',
    )
  async function ask(ai) {
    panel.replaceChildren()
    const wait = add(
      panel,
      'p',
      ai ? 'Inspecting locally and arranging rooms…' : 'Inspecting locally…',
    )
    try {
      const res = await fetch(ai ? '/design' : '/discover', {
        method: 'POST',
        headers: { 'X-HQ-Consent': 'once' },
      })
      if (!res.ok) throw Error()
      const result = await res.json()
      agentIds = result.agentIds
      refresh()
      // Discovery can finish before the first cron/status snapshot. Do not bind
      // by array position, or offer to approve a blank inventory in the gap.
      const pending = () => result.jobs > 0 && (!ledger.ok || ledger.jobs.length < result.jobs)
      const until = Date.now() + 30000
      while (pending() && Date.now() < until) {
        if (!drawer.open || !wait.isConnected) return
        wait.textContent = 'Found ' + result.jobs + ' schedules. Waiting for their local IDs…'
        await new Promise((resolve) => setTimeout(resolve, 250))
      }
      if (!drawer.open || !wait.isConnected) return
      if (pending()) {
        wait.textContent =
          'Schedule inventory changed or is incomplete. Try again or choose manually.'
        button(panel, 'Inspect again', inventory)
        button(panel, 'Choose manually', plans)
        return
      }
      connected(result.picks, result)
    } catch {
      wait.textContent = 'Discovery unavailable. Try a starter layout.'
      if (wait.isConnected) button(panel, 'Choose manually', plans)
    }
  }
  button(panel, 'Inspect once · local rules', () => ask(false), 'gold')
  if (!demo) button(panel, 'Inspect once + use local AI', () => ask(true), 'accent')
  button(panel, 'Choose manually instead', plans)
}
function unassigned(target) {
  open('Unassigned sources')
  add(
    panel,
    'p',
    'No direct mapping to a visible room. Whole-schedule views may still include this work.',
  )
  let match
  for (const s of vacant()) {
    const hidden = rooms.some(r => r.hidden && r.sources.includes(s.key))
    const item = option(panel, s.label, (hidden ? 'Linked to a hidden room · ' : '') + describe(s, ledger), () => {
      open('Assign to a room')
      add(panel, 'p', s.label)
      for (const r of visible())
        button(panel, r.name + ' · ' + floorName(r.floor), () => {
          if (!r.sources.includes(s.key)) r.sources.push(s.key)
          commit(r)
        })
      button(panel, 'Create room', () => catalog(s))
    })
    if (target === s.key) match = item
  }
  if (target && !match) add(panel, 'p', 'That source is no longer listed. Check the current reading.', 'warn')
  match?.focus()
}
$('unmapped').onclick = () => unassigned()

function goToRoom(room) {
  if (!visible().includes(room)) return
  if (panorama) panorama.review(room)
  else building(room, false, true)
}
function scheduleEvidence(key) {
  refresh()
  const item = histories(view([key], ledger), ledger, snapshot, readingTime())[0]
  open('Schedule review')
  if (!item) {
    add(panel, 'p', 'This failure is no longer in the current reading. Check the Front desk.')
    return
  }
  const room = attentionRoom(rooms, item.failure)
  add(panel, 'h3', item.name)
  add(panel, 'p', item.status + ' · ' + when(item.latest.at))
  if (room) button(panel, 'Visit ' + room.name, () => {
    close()
    goToRoom(room)
  }, 'gold')
  else button(panel, 'Review unassigned sources', () => unassigned(key))
  if (!broken && visible().length) button(panel, 'Rewind this schedule →', () => {
    close()
    compare.recent(key.slice(4))
  })
  showHistory(panel, [item], { add, when, demo, compare })
}
// Personal HQ only. Review the saved connections, never rebuild from a new plan.
function moveSchedule({ key, original }, from, to, index) {
  refresh()
  const matches = ledger.jobs.filter(j => 'job:' + j.id === key)
  if (broken || !ledger.ok || ledger.jobsPartial || matches.length !== 1 || matches[0].name !== original ||
      !rooms.includes(from) || !rooms.includes(to) || to === from || from.hidden || to.hidden ||
      from.sources.filter(k => k === key).length !== 1 || rooms.some(r => r !== from && r.sources.includes(key)))
    return 'Check the current connections again. Nothing moved.'
  const sources = [...to.sources]
  sources.splice(index ?? sources.length, 0, key)
  const remaining = from.sources.filter(k => k !== key)
  const next = rooms.map(r => r === from ? { ...r, sources: remaining }
    : r === to ? { ...r, sources } : r)
  try {
    const value = JSON.stringify({ version: 1, rooms: next, extras })
    restore(JSON.parse(value))
    if (store.getItem(storage) !== baseline) return conflict
    store.setItem(storage, value)
    baseline = value
  } catch {
    return 'Could not save. Nothing moved.'
  }
  endUndo()
  // Keep the references the live building holds.
  from.sources = remaining
  to.sources = sources
  refresh()
}
function reviewSchedules(entries) {
  open('Review schedules')
  button(panel, 'Back to room choices', showSetup)
  add(panel, 'p', 'Suggestions use schedule titles on this device, not their contents. A move changes only this browser’s layout.')
  if (temporary) add(panel, 'p', temporaryNote)
  const destinations = visible()
  const names = destinations.map((r, i) => (i + 1) + ' · ' + r.name)
  const labels = entries.map(({ title, reason }, i) => (i + 1) + ' · ' + title + ' — ' + reason)
  const choose = select(panel, 'Linked schedule', labels, labels[0], show)
  const detail = add(panel, 'div')
  function show() {
    detail.replaceChildren()
    const { key, title, reason, original } = entries[choose.selectedIndex]
    const linked = rooms.filter(r => r.sources.includes(key))
    const from = linked[0]
    add(detail, 'h3', title).style.overflowWrap = 'anywhere'
    add(detail, 'p', reason)
    if (linked.length !== 1 || from.sources.filter(k => k === key).length !== 1) {
      add(detail, 'p', 'Shared connection. Use Edit HQ to change individual links, including hidden rooms.')
      return
    }
    const current = names[destinations.indexOf(from)]
    add(detail, 'p', 'Currently in ' + current)
    if (names.length < 2) return
    const target = select(detail, 'Move to room', names, current, () => {
      move.disabled = target.value === current
    })
    const result = add(detail, 'p')
    result.setAttribute('role', 'status')
    const move = button(detail, 'Move schedule', () => {
      const error = moveSchedule({ key, original }, from, destinations[target.selectedIndex])
      if (error) {
        result.textContent = error
        return
      }
      show()
      choose.focus()
    }, 'gold')
    move.disabled = true
  }
  show()
  choose.focus()
}
function showSetup(resume) {
  refresh()
  open('Why these rooms?')
  if (instanceLabel) add(panel, 'h3', 'OpenClaw · ' + instanceLabel)
  add(panel, 'span', 'Private HQ · ' + visible().length + ' rooms', 'eyebrow')
  if (broken) {
    add(panel, 'p', 'Your saved layout could not be read. It has been left untouched.')
    return
  }
  if (temporary) add(panel, 'p', temporaryNote)
  if (firstVisit.status === 'saved') add(panel, 'p', 'Your saved layout took priority. These are its current connections.')
  else if (firstVisit.status === 'built') add(panel, 'p', 'Grouped by title, not by contents. Your edits take priority.')
  else add(panel, 'p', 'Setup could not verify a full reading. Check your feed and reload to try again.')
  const info = snapshot.personal
  const plan = info && firstVisit.plan(snapshot, ledger)
  const keys = new Set(visible().flatMap(r => r.sources))
  if (ledger.ok && !ledger.jobsPartial) {
    const jobs = new Map()
    for (const j of ledger.jobs) {
      const key = 'job:' + j.id
      jobs.set(key, jobs.has(key) ? null : j)
    }
    const entries = []
    for (const [key, job] of jobs) {
      if (!job || !keys.has(key)) continue
      const match = plan?.suggestions.get(key)
      const clear = match && match.type !== 'automation'
      const reason = clear ? 'Title suggests ' + definition(match.type).name
        : match?.ambiguous ? 'Multiple topics · check room' : match ? 'No clear topic' : 'No suggestion'
      const title = typeof job.name === 'string' && job.name.trim() && !/[<>\p{Cc}\p{Cf}]/u.test(job.name)
        ? job.name.slice(0, 200) : 'Untitled schedule'
      entries.push({ key, title, reason, original: job.name, next: job.next, clear: !!clear })
    }
    add(panel, 'h3', entries.length + ' of ' + ledger.jobs.length + ' schedules linked')
    add(panel, 'p', 'Visible direct links, counted once. Duplicate IDs excluded.')
    if (entries.length) {
      entries.sort((a, b) => a.clear - b.clear)
      const unclear = entries.filter(e => !e.clear).length
      firstVisit.directory({ panel, entries, rooms, plan, add, button, when, floorName,
        move: moveSchedule, reopen: showSetup, resume })
      option(panel, 'Review schedules', (entries.length - unclear) + ' clear title matches · ' +
        unclear + ' to check. Move a link here.', () => reviewSchedules(entries))
    }
  } else add(panel, 'p', 'Full schedule coverage is unknown.')
  if (info) {
    const gh = plan.summary.github
    const tag = gh.status === 'available'
      ? 'GitHub · ' + when(info.github.observed) : 'GitHub · ' + gh.status
    add(panel, 'h3', tag)
    if (gh.status === 'available') {
      add(panel, 'p', 'These totals cover your GitHub account. Two HQs using it show the same work. Count it once.')
      const counts = []
      if (gh.merged7d != null) counts.push(gh.merged7d + ' of your PRs merged in 7 days')
      if (gh.reviewRequests != null) counts.push(gh.reviewRequests + ' open review requests')
      if (gh.merged7d == null) counts.push('Merged PR count unavailable')
      if (gh.reviewRequests == null) counts.push('Review count unavailable')
      add(panel, 'p', counts.join(' · '))
    }
  }
  add(panel, 'h3', 'Room connections')
  for (const r of visible()) {
    const jobs = r.sources.filter(k => k.startsWith('job:'))
    const details = []
    if (jobs.length) {
      const count = jobs.length + (jobs.length === 1 ? ' schedule' : ' schedules')
      details.push(count)
    }
    const sources = r.sources.filter(k => !k.startsWith('job:'))
    const other = new Set(sources.map(k => {
      const reading = ledger.sources.get(k)
      if (!reading?.available) return 'Reading unavailable'
      return k === 'feed:claw-world-github' || k === 'feed:claw-world-reviews'
        ? 'GitHub activity' : reading.label
    }))
    details.push(...other)
    if (!details.length) {
      const suggested = firstVisit.reasons?.get(r.key)?.includes('eligible skill')
      details.push(suggested ? 'Suggested by an eligible skill. Nothing connected.' : 'No connection')
    }
    const d = data(r)
    if (d.incident) details.push('Needs attention')
    option(panel, r.name, details.join(' · '), () => {
      close()
      goToRoom(r)
    })
  }
}
function yesterdayKey(rail) {
  const key = button(rail, 'Yesterday', openYesterday, 'yesterday-key')
  key.setAttribute('aria-haspopup', 'dialog')
  add(key, 'small')
  dayBadge(key, snapshot, readingTime())
}
function openYesterday() {
  refresh()
  const book = dayBook(snapshot, readingTime(), rooms)
  showDay({
    book, panel, add, button, open, unassigned, now: readingTime,
    async visit(room, row, back) {
      close()
      const context = { day: book, row, back }
      if (!panorama) await building()
      const camera = panorama
      if (!camera || !visible().includes(room)) return back()
      const arrived = await camera.review(room, context)
      if (arrived && camera === panorama && !document.querySelector('dialog[open]')) {
        refresh()
        activity(room, context)
      }
    },
  })
}
function checkWindow() {
  refresh()
  open('While I’m away')
  updateAway = awayPanel({
    panel, add, button, demo,
    read: () => ({ ledger, state: snapshot, now: readingTime() }),
    rooms: key => visible().find(r => r.sources.includes(key)) ||
      visible().find(r => r.sources.includes('planner')),
    visit: r => { close(); goToRoom(r) },
    image: (row, r) => thumb(row, definition(r.type, definitions).design),
  })
}
$('away').onclick = checkWindow
function findHere() {
  if (document.querySelector('dialog[open]') || root.matches('.on-rounds,.still') ||
      document.body.classList.contains('quiet')) return
  refresh()
  const alert = priority()
  const actions = []
  if (alert && !alert.room && !handover(ledger).first.keys.includes('faults'))
    actions.push([alert.label, 'Front desk · No visible room', '!', () => { editor(); $('unmapped').focus() },
      'needs attention', alert.waiting ? 2 : 0])
  if (!broken && visible().length)
    actions.push(['Morning rounds', 'Walk through recent work', '☀', () => building(null, true), 'tour guide'])
  if (!demo) actions.push(['Yesterday', 'Recorded finishes by room', '↶', openYesterday, 'calendar day failures history'])
  actions.push(['Replay last night', 'Review the Night Shift', '☾', () => $('replay').click(), 'overnight history'])
  actions.push(['While I’m away', 'Check starts and finishes during a time away', '◷',
    checkWindow, 'away pickup snow day home.ics calendar next starts out leave'])
  if (!demo && document.documentElement.hasAttribute('data-week'))
    actions.push(['Plan my week', 'Open the private calendar planner in a new tab', '◷',
      () => window.open('/week', '_blank', 'noopener,noreferrer'), 'weekly home work ics pickup schedule'])
  actions.push(['Recent runs', 'Rewind up to 24 hours on the building', '↶',
    () => compare.recent(), 'today schedule rewind daytime history'])
  if (firstVisit.plan) actions.push(['Why these rooms?', 'Private setup and connected schedules', '✧',
    showSetup, 'my setup github room choices coverage'])
  const world = root.querySelector('.voyage-link')
  if (world) actions.push(demo
    ? ['Explore Claw World', 'Visit a city or a neighbour', '◎', () => world.dispatchEvent(new Event('atlas')), 'map atlas globe']
    : ['Handover clock', 'Compare working hours across cities', '◎', () => world.click(), 'world map time zones'])
  if (demo && world) actions.push(['Festival postcard', 'Visit the street and leave a greeting', '✉',
    () => world.dispatchEvent(new Event('festival')), 'neighbour neighbor visit send greetings fireworks crane'])
  const film = root.querySelector('.film-key'), rescue = root.querySelector('.tokyo-key')
  if (film) actions.push(['Watch the film', 'A Night in the City', '▶', () => film.click(), 'video walkthrough'])
  if (rescue) actions.push(['Tokyo rescue', 'Did the file reach the right team?', '↗', () => rescue.click(), 'exercise OpenClaw'])
  actions.push(
    ['Front desk', 'Review work and edit HQ', '▤', () => { editor(); $('find').focus() }, 'building'],
    ['Postcard studio', 'Give a room as a PNG', '✦', () => giftStudio(), 'snow globe gift'],
    ['Room catalogue', 'Add a room or import a postcard PNG', '＋', () => { editor(); catalog() }, 'new blueprint import'],
    ['Arrange rooms', 'Edit or show a hidden room', '☷', () => { editor(); manage() }, 'hidden move floor'],
  )
  if (!broken) actions.push(['Design my HQ', 'Preview a personal layout', '✧', design, 'plan'])
  find({
    rooms, definitions, ledger, data, stateName, priority: alert, actions, vacant: vacant(), add, button,
    caption: (demo ? 'Simulated' : ledger.partial ? 'Private · partial' : 'Private') +
      ' · ' + (ledger.ok ? when(snapshot.time) : 'No fresh reading'),
    enter: goToRoom,
    evidence: scheduleEvidence,
    unassigned(key) {
      refresh()
      editor()
      unassigned(key)
    },
  })
}
if (firstVisit.plan) {
  $('inventory').textContent = 'Inspect available connections'
  const setup = button($('design').parentElement, 'Why these rooms?', showSetup, 'setup-info')
  $('design').before(setup)
  // Use the desktop address slot. Find and the Front desk also work on phones.
  const link = button(root.querySelector('.arrival'), 'Why these rooms?', showSetup, 'setup-info')
  $('address').before(link)
}
$('find').onclick = findHere
document.addEventListener('keydown', event => {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
      document.querySelector('dialog[open]') || event.target.closest('input,textarea,select,[contenteditable]')) return
  if ((event.ctrlKey || event.metaKey) ? event.key.toLowerCase() === 'k' : event.key === '/') {
    event.preventDefault()
    if (!event.repeat) findHere()
  }
})
$('plans').onclick = plans
$('manage').onclick = manage
$('plus').onclick = () => catalog()
$('design').onclick = design
$('welcome').hidden = demo || known || broken
$('begin').onclick = inventory
$('inventory').hidden = demo || !known
$('inventory').onclick = inventory
$('manual').onclick = () => {
  $('welcome').hidden = true
  plans()
}
$('classic').hidden = demo
// The private atlas needs only the observed next instants. Never hand it
// the job list, names, identifiers, recent results or the owner's layout.
export function scheduleClock(includeNext = false) {
  const at = Date.now() + offset
  const available = !demo && ledger.ok && !ledger.jobsPartial && snapshot.ok === true &&
    at - snapshot.time < 75000 && snapshot.time <= at + 5000
  return { at, next: includeNext && available ? snapshot.jobs.map(job => job.next) : null }
}
function refresh() {
  ledger = collect({ ...snapshot, agents: demo ? snapshot.agents : agentIds }, readingTime())
  status()
  const key = root.querySelector('.yesterday-key')
  if (key) dayBadge(key, snapshot, readingTime())
  following?.refresh()
  if (drawer.open) refreshDay(panel, readingTime())
  if (drawer.open) updateAway?.()
  if (drawer.open && activeRoom) paintActivity(activeRoom)
  if (!$('night').open) stage.then((engine) => engine?.update(data))
}
async function readSnapshot(force = false) {
  try {
    if (force || !document.hidden) {
      snapshot = await localSnapshot()
      offset = Number.isSafeInteger(snapshot.serverTime) ? snapshot.serverTime - Date.now() : 0
    }
  } catch {
    snapshot = { offline: true }
  }
  refresh()
}
async function poll() {
  await readSnapshot()
  setTimeout(poll, 6000)
}
function skyline() {
  const canvas = $('sky'),
    w = (canvas.width = canvas.clientWidth * 2),
    h = (canvas.height = canvas.clientHeight * 2),
    c = canvas.getContext('2d')
  let seed = 25
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 260; i++) {
    c.fillStyle = 'rgba(255,232,193,' + rand() * 0.85 + ')'
    c.fillRect(rand() * w, rand() * h * 0.53, 2, 2)
  }
  c.fillStyle = '#fff0c2'
  c.shadowBlur = 56
  c.shadowColor = '#f7b563'
  c.beginPath()
  c.arc(0.88 * w, 0.145 * h, Math.min(h, w) * 0.036, 0, Math.PI * 2)
  c.fill()
  c.shadowBlur = 0
  for (let j = 0; j < 4; j++)
    for (let x = -10; x < w; ) {
      const width = (42 + rand() * 94) * (1 + j * 0.18),
        y = h * (0.21 + rand() * 0.29 + 0.14 * j)
      c.fillStyle = ['#223852', '#172e47', '#122239', '#0a1829'][j]
      c.fillRect(x, y, width, h)
      const edge = width * 0.31
      c.fillStyle = ['#304c65', '#203957', '#182c45', '#12243a'][j]
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(x + edge, y - edge * 0.36)
      c.lineTo(x + width + edge, y - edge * 0.36)
      c.lineTo(x + width, y)
      c.fill()
      c.fillStyle = '#081524'
      c.fillRect(x + width - edge, y, edge, h)
      c.fillStyle = ['#223852', '#172e47', '#122239', '#0a1829'][j]
      c.fillRect(x + width * 0.21, y - 16, width * 0.43, 20)
      if (rand() > 0.7) {
        c.fillRect(x + width * 0.53, y - 78, 3, 80)
        c.fillStyle = '#ff8665'
        c.fillRect(x + width * 0.53, y - 79, 4, 4)
      }
      for (let yy = y + 15; yy < h; yy += 19)
        for (let xx = x + 8; xx < x + width - 12; xx += 14) {
          if (rand() < 0.34) continue
          c.fillStyle = ['#ffc179', '#f7a265', '#70b6d9', '#6898b9'][Math.floor(rand() * 4)]
          c.globalAlpha = rand() ** 3 * 0.72 + 0.065
          c.fillRect(xx, yy, 8, 11)
          c.globalAlpha = 1
        }
      x += width + 3
    }
  const haze = c.createLinearGradient(0, 0, 0, h)
  haze.addColorStop(0, '#06122100')
  haze.addColorStop(0.77, '#06142760')
  haze.addColorStop(1, '#05111ffa')
  c.fillStyle = haze
  c.fillRect(0, 0, w, h)
}
const compare = install({
  demo,
  stage,
  add,
  button,
  rooms: () => rooms,
  extras: () => definitions,
  canRewind: () => !broken && visible().length > 0,
  reading: () => ({ state: snapshot, now: readingTime() }),
  async rewindHQ(reel, partial, back) {
    // The film and the editor can both lead to Night Shift. Keep the same
    // archive and film position when the owner returns to the summary.
    const cinema = document.querySelector('.cinema[open]')
    const editing = root.hidden
    const prior = focus
    cinema?.close()
    if (!panorama) await building()
    const restore = (room, finishes) => {
      if (document.querySelector('dialog[open]')) return
      if (room) {
        back(room)
        refresh()
        if (visible().includes(room)) panorama?.review(room, finishes)
        return
      }
      if (editing) editor(prior)
      if (cinema) {
        cinema.showModal()
        cinema.querySelector('.ki-scene')?.focus({ preventScroll: true })
      }
      back()
    }
    if (!panorama?.rewindHQ(reel, partial, demo, restore)) restore()
  },
  resume: (target) => {
    if (target) leaveFilm()
    if (!root.hidden) {
      // The street uses its own renderer. Release the detached replay
      // room so the next snapshot never repaints it behind the drawer.
      if (!target) {
        stage.then(engine => engine?.stage([]))
        return
      }
      editor(target)
    } else {
      if (target) {
        outside = false
        focus = target
        locate(target)
      }
      render()
    }
    if (target) {
      house.querySelector('.detail button')?.focus({ preventScroll: true })
      $('city').scrollIntoView({ block: 'nearest' })
    }
  },
})
new ResizeObserver(skyline).observe($('city'))
async function openShift() {
  const recentLink = location.hash
  const example = demo && recentLink === '#example'
  if (recentLink === '#recent' || example || recentLink === '#away') {
    const ticket = ++rev
    await readSnapshot(true)
    // A first read after idle can start the sampler and still return an
    // expired snapshot. Give it a moment, but never borrow an old finish.
    if (!demo) for (const ms of [600, 1200]) {
      if (ticket !== rev || snapshot.offline || ledger.ok || location.hash !== recentLink) break
      await new Promise(resolve => setTimeout(resolve, ms))
      if (ticket !== rev || location.hash !== recentLink) return
      await readSnapshot(true)
    }
    if (ticket !== rev || location.hash !== recentLink || document.querySelector('dialog[open]')) return
    if (broken || !visible().length) render()
    else await building()
    if (location.hash === recentLink && !document.querySelector('dialog[open]')) {
      if (recentLink === '#away') checkWindow()
      else if (example) compare.recent('sample' + demoBindings.engineering, true)
      else compare.recent()
    }
    return
  }
  if (location.hash === '#night' || location.hash === '#rewind') {
    if (broken || !visible().length) render()
    else building()
    if (!document.querySelector('dialog[open]')) $('replay').click()
    return readSnapshot(true)
  }
  if (broken || !visible().length) return render()
  const requested = location.hash
  const attention = requested === '#attention'
  const rounds = requested === '#rounds'
  const ticket = ++rev
  await readSnapshot(true)
  // An idle HQ starts sampling on its first read. Give it a short chance
  // to include session activity before freezing a walk or resolving an alert.
  if (!demo && (attention || rounds)) {
    for (const ms of [600, 1200]) {
      if (ticket !== rev || snapshot.offline || (ledger.ok && ledger.sources.get('sessions')?.available)) break
      await new Promise(resolve => setTimeout(resolve, ms))
      if (ticket !== rev) return
      await readSnapshot(true)
    }
  }
  if (ticket !== rev || requested !== location.hash) return
  if (!attention) return building(null, rounds)
  const target = attentionRoom(rooms, handover(ledger).first)
  if (target) return building(target)
  editor()
  warn(ledger.ok
    ? 'No current alert matches a visible room. Check the Front desk.'
    : 'No fresh reading. Check your OpenClaw connection.')
}
if (shiftLink) {
  openShift()
  setTimeout(poll, 6000)
} else {
  if (demo && !known && !broken && location.hash !== '#design') building()
  else render()
  poll()
}
// Only fictional showrooms accept external gift links. An owner can
// compose locally or import the original PNG by hand in the catalogue.
function openGift() {
  if (demo && /^#gift(?:$|\/)/.test(location.hash)) giftStudio(location.hash)
}
openGift()
if (location.hash === '#design') design()
// The full demo supplies streets and the private host supplies a local
// clock. Neither should open above a draft, a comparison or another dialog.
let worldRoute
export function onWorldLink(route) {
  worldRoute = route
  route()
}

function destination(hash) {
  const names = {
    '#shift': 'HQ', '#attention': 'the priority room', '#rounds': 'Morning rounds',
    '#night': 'Night Shift', '#rewind': 'Rewind HQ', '#recent': 'Recent runs', '#away': 'While I’m away',
    '#design': 'Design my HQ', '#world': 'Claw World',
  }
  if (hash === '#example' && demo) return 'the release replay'
  if (hash === '#world' && !worldRoute) return
  if (Object.hasOwn(names, hash)) return names[hash]
  if (demo && /^#gift(?:$|\/)/.test(hash)) return 'Postcard studio'
  if (demo && worldRoute) {
    if (hash === '#neighbours') return 'the neighbourhood festival'
    if (hash === '#tokyo' || hash === '#rescue') return 'Tokyo rescue'
    if (hash === '#my-hq') return 'Set up my own HQ'
  }
}

let pendingLink, cue, hideCue
function clearCue() {
  clearTimeout(hideCue)
  cue?.remove()
  cue = null
}
function afterClose() {
  // Let the view clean up, restore focus or finish opening a nested view.
  setTimeout(deliverLink, 0)
}
function deliverLink() {
  clearCue()
  const link = pendingLink
  pendingLink = null
  if (!link || link.hash !== location.hash) return
  const modal = document.activeElement?.closest('dialog[open]') || document.querySelector('dialog[open]')
  if (modal) {
    pendingLink = link
    // Finder removes its dialog before the deferred close event reaches
    // the document. Listen on the element and recheck the whole stack.
    modal.addEventListener('close', afterClose, { once: true })
    cue = add(modal, 'div', '', 'link-waiting')
    cue.setAttribute('role', 'status')
    cue.textContent = 'Close this view to open ' + link.title + '.'
    hideCue = setTimeout(clearCue, 5500)
    return
  }
  if (link.hash === '#design') design()
  else if (shiftLinks.includes(link.hash)) openShift()
  else openGift()
  worldRoute?.()
}
window.addEventListener('hashchange', event => {
  if (event.newURL !== location.href) return
  const hash = location.hash
  const title = destination(hash)
  pendingLink = title ? { hash, title } : null
  deliverLink()
  if (!title) worldRoute?.()
})

// Small, deliberately decorative street beneath the working cutaway.
function street(single) {
  const el = add(house, 'canvas', '', 'pavement'),
    w = (el.width = 1600),
    h = (el.height = 255)
  const c = el.getContext('2d')
  if (single) {
    el.style.width = '70%'
    el.style.left = '15%'
  }
  const poly = (color, ...points) => {
    c.fillStyle = color
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.closePath()
    c.fill()
  }
  const rect = (col, x, y, w, h) => {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  const night = '#0a1321'
  for (const [y, color] of [
    [22, night],
    [14, '#926339'],
    [9, '#122136'],
    [0, '#3d4b5e'],
  ]) {
    poly(color, [0, y + 76], [800, y], [1600, y + 76], [1490, y + 149], [800, y + 224], [110, y + 149])
  }
  for (let i = 0; i < 2; i++) {
    c.save()
    if (i) {
      c.translate(1600, 0)
      c.scale(-1, 1)
    }
    c.save()
    c.transform(1, 0.105, 0, 1, 113, 32)
    rect(night, 0, 0, 689, 70)
    for (let k = 0; k < 12; k++) {
      const x = 15 + k * 50
      rect('#364456', x, 0, 45, 56)
      for (let j = 0; j < 4; j++)
        rect(['#e29a50', '#294463', '#ffe49a', '#456482'][(k + j + i) % 4], x + 3 + j * 10, 6, 8, 40)
      rect(night, x, 19, 44, 4)
    }
    rect('#c48842', 0, 58, 688, 4)
    rect('#835831', 617, 0, 70, 70)
    for (let j = 0; j < 3; j++) rect('#ffce84', 622 + j * 22, 2, 18, 66)
    c.restore()
    for (let j = 0; j < 4; j++) {
      const x = 112 + j * 184,
        y = 136 + j * 19
      rect(night, x - 6, y - 4, 12, 8)
      rect(night, x - 3, y - 53, 6, 50)
      c.shadowColor = '#ffa835'
      c.shadowBlur = 24
      rect('#ffdd80', x - 6, y - 70, 12, 20)
      c.shadowBlur = 0
      poly(night, [x - 12, y - 70], [x, y - 82], [x + 12, y - 70])
      for (const a of [-62, -42, 37]) {
        rect('#492d28', x + a - 2, y - 17, 5, 19)
        const top = y - 42 - (j % 2) * 20 + a * 0.21
        poly('#16504b', [x + a - 17, y - 14], [x + a, top], [x + a + 17, y - 14])
        poly('#288377', [x + a - 17, y - 14], [x + a, top], [x + a - 4, y - 14])
      }
    }
    c.restore()
  }
}
