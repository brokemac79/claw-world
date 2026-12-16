import { catalogue, room, restore, crew, furniture, themes } from './catalogue.js'
import { project, copyRoom, visual } from './visual.js'

const $ = (id) => document.getElementById(id)
const owner = /^#owner=([a-f0-9]{48})$/.exec(location.hash)?.[1]
if (location.hash) history.replaceState(null, '', location.pathname)
const panel = $('exhibit')
function add(tag, text, cls = '') {
  const el = document.createElement(tag)
  el.textContent = text
  el.className = cls
  panel.append(el)
  return el
}
function action(name, f, cls = '') {
  const el = add('button', name, cls)
  el.onclick = async () => {
    el.disabled = true
    try {
      await f()
    } catch {
      $('message').textContent = 'Could not complete the action. Check this local session.'
    } finally {
      el.disabled = false
    }
  }
  return el
}
async function api(method = 'GET', value) {
  const opts =
    method === 'GET'
      ? { cache: 'no-store' }
      : {
          method,
          headers: { 'X-Exhibit-Owner': owner, 'Content-Type': 'application/json' },
          body: JSON.stringify(value),
        }
  const res = await fetch('/exhibit', opts)
  if (!res.ok) throw Error()
  return res.json()
}
let revision = 0
async function show(blueprint) {
  const v = ++revision
  const copy = copyRoom(blueprint)
  $('display').hidden = false
  $('legend').textContent = [copy.name, copy.theme, copy.furniture, copy.crew].join(' · ')
  const { stage } = await import('./stage.js')
  if (v !== revision) return
  const out = document.querySelector('canvas')
  await stage([{ out, r: copy, focus: true }], [], () => ({
    state: 'disconnected',
    label: 'Exhibit',
    mode: 'disconnected',
    signals: {},
    jobs: [],
    staff: [],
    offline: true,
    active: 0,
  }))
}
function author() {
  $('role').textContent = 'Owner · visitor preview'
  $('title').textContent = 'Curate one room'
  add(
    'p',
    'Only the four choices below are shown. No personal names, connections, activity or account details.',
  )
  const fields = {}
  function select(key, label, options, initial) {
    const el = document.createElement('select')
    const field = add('label', label)
    field.append(el)
    for (const [value, name] of options) el.add(new Option(name, value))
    el.value = initial
    el.onchange = preview
    fields[key] = el
  }
  select(
    'design',
    'Design',
    catalogue.map((d) => [d.id, d.name]),
    'recording',
  )
  for (const [key, label, list, initial] of [
    ['theme', 'Finish', themes, 'Bordeaux'],
    ['furniture', 'Furniture', furniture, 'Record player'],
    ['crew', 'Crew', crew, 'Claw'],
  ])
    select(
      key,
      label,
      list.map((v) => [v, v]),
      initial,
    )
  const make = () =>
    visual({
      kind: 'visual',
      version: 1,
      ...Object.fromEntries(Object.entries(fields).map(([k, el]) => [k, el.value])),
    })
  function preview() {
    $('message').textContent = 'Draft only · not yet shown to visitors.'
    show(make())
  }
  preview()
  action('Choose a showroom room', () => {
    const raw = localStorage.getItem('atelier:sample:v1')
    const data = raw ? restore(JSON.parse(raw)) : { rooms: [room('post')], definitions: [] }
    const options = add('div', '')
    for (const r of data.rooms.filter((r) => !r.hidden)) {
      const el = document.createElement('button')
      el.textContent = r.name
      options.append(el)
      el.onclick = () => {
        const safe = project(r, data.definitions)
        for (const [key, input] of Object.entries(fields)) input.value = safe[key]
        options.remove()
        preview()
      }
    }
  })
  action(
    'Show in sample lobby',
    async () => {
      await api('PUT', make())
      $('message').textContent = 'On display for this local session. Changes require a new confirmation.'
    },
    'gold',
  )
  action('Withdraw exhibit', async () => {
    await api('DELETE')
    $('message').textContent =
      'Withdrawn. New visits no longer see this room. Existing copies are unaffected.'
  })
  const link = add('a', 'Open visitor view ↗')
  link.href = '/open-house'
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
}
async function visit() {
  panel.replaceChildren()
  $('message').textContent = ''
  $('display').hidden = true
  $('legend').textContent = 'Reception only'
  $('title').textContent = 'Visiting the lobby'
  const data = await api()
  if (!data) {
    $('title').textContent = 'No room on display'
    add('p', 'The owner has not shared a room. Private rooms are never visible here.')
    return
  }
  const x = visual(data)
  $('title').textContent = copyRoom(x).name
  add(
    'p',
    'A decorative model, not a live room. Drag to look around. Take a copy and choose your own connections.',
  )
  await show(x)
  action('Review disconnected copy', async () => {
    if (JSON.stringify(await api()) !== JSON.stringify(x)) return visit()
    panel.replaceChildren()
    add('p', 'This copy starts with no sources. No scripts, IDs, private labels or live information.')
    const json = add('textarea', '')
    json.readOnly = true
    json.rows = 7
    json.value = JSON.stringify(x, null, 2)
    json.setAttribute('aria-label', 'Visual blueprint')
    action(
      'Copy blueprint',
      async () => {
        try {
          await navigator.clipboard.writeText(json.value)
          $('message').textContent = 'Copied. Paste into ＋ Room → Import blueprint.'
        } catch {
          json.select()
          $('message').textContent =
            'Copy the selected JSON, then paste into ＋ Room → Import blueprint.'
        }
      },
      'accent',
    )
    action(
      'Add to my showroom',
      async () => {
        if (JSON.stringify(await api()) !== JSON.stringify(x)) return visit()
        const raw = localStorage.getItem('atelier:sample:v1')
        const { rooms, extras } = raw ? restore(JSON.parse(raw)) : { rooms: [], extras: [] }
        if (rooms.length >= 100) throw Error()
        rooms.unshift(copyRoom(x, 0))
        localStorage.setItem('atelier:sample:v1', JSON.stringify({ version: 1, rooms, extras }))
        location.href = '/'
      },
      'gold',
    )
    add(
      'p',
      'For private import: ＋ Room → Import blueprint. The private app never contacts this lobby.',
    )
  })
}
if (owner) author()
else visit().catch(() => ($('message').textContent = 'Lobby unavailable.'))
