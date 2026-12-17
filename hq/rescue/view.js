import { visit } from '../atelier/london.js'
import { londonStarter } from '../atelier/sample.js'
import { collect, view } from '../atelier/events.js'
import { install } from '../atelier/replay.js'
import { job, snapshot } from './snapshot.js'

const el = (id) => document.getElementById(id)
const rooms = londonStarter()
const target = rooms.find((r) => r.sources.includes('job:' + job))
const project = document.documentElement.dataset.rescue
const add = (parent, tag, text = '', cls = '') => {
  const node = document.createElement(tag)
  node.className = cls
  node.textContent = text
  parent.append(node)
  return node
}
function button(parent, name, fn, cls) {
  const b = add(parent, 'button', name, cls)
  b.onclick = fn
  return b
}
let ledger = collect(),
  building,
  selected,
  hold,
  revision = -1
const stateName = (state) =>
  state === 'pending' && hold ? hold : state[0].toUpperCase() + state.slice(1)
function data(room) {
  const v = view(room.sources, ledger)
  // A completed build is not a completed rescue. Keep run history unchanged.
  const state = room === target && hold ? 'pending' : v.state
  return {
    ...v,
    state,
    mode: state,
    label: stateName(state),
    incident: state === 'error',
    offline: !ledger.ok,
    sun: 0,
    staff: [],
    signals: {},
    headline: v.top?.label,
  }
}
function activity(room) {
  selected = room
  el('room').textContent = room.name + ' · UTC'
  const log = el('log')
  log.replaceChildren()
  add(log, 'p', ledger.ok ? 'Fictional work · newest first' : 'Evidence unavailable')
  for (const e of data(room).events) {
    const row = add(
      log,
      'div',
      new Date(e.at).toISOString().slice(11, 16) + ' · ' + e.label,
      'record',
    )
    const buildOnly = e.state === 'completed' && e.delivery === 'not-delivered'
    add(row, 'small', buildOnly ? 'Build passed · Delivery missing' : stateName(e.state))
  }
  if (!el('records').open) el('records').showModal()
}
el('history').onclick = () => activity(target)
el('dismiss').onclick = () => el('records').close()
function open(room) {
  building?.stop()
  building = visit({
    root: el('panorama'),
    rooms,
    extras: [],
    profile: { name: 'Claw HQ' },
    data,
    stateName,
    activity,
    add,
    button: (p, label, ...args) =>
      ['Edit room', 'Postcard'].includes(label) ? null : button(p, label, ...args),
    initialRoom: room,
    fail() {
      building.stop()
      el('panorama').querySelector('.lighting').hidden = false
      el('panorama').querySelector('.lighting').textContent =
        '3D needs WebGL 2. Release evidence is still available.'
    },
  })
}
const arrival = () => open(location.hash === '#shift' ? null : target)
window.addEventListener('hashchange', arrival)
install({
  demo: true,
  stage: import('../atelier/stage.js'),
  add,
  button,
  rooms: () => rooms,
  extras: () => [],
  resume: (room) => {
    if (room) open(room)
  },
})

function paint(result) {
  ledger = result?.ledger || collect()
  const r = result?.summary.rehearsal
  const passed = r?.build === 'passed'
  hold = r?.pending ? 'Awaiting check' : passed && !r.closed ? 'Delivery missing' : null
  el('build').textContent = r ? (passed ? 'Passed' : 'Failed') : 'Unknown'
  el('delivery').textContent = r ? (r.closed ? 'Received' : 'Not received') : 'Unknown'
  el('build').classList.toggle('ok', passed)
  el('delivery').classList.toggle('ok', !!r?.closed)
  el('attempt').textContent = !r
    ? 'Offline'
    : r.checks
      ? 'Recheck ' + r.checks + ' · Local only'
      : 'Original run'
  el('verdict').textContent = !r
    ? 'Evidence unavailable'
    : r.pending
      ? 'Edit awaiting check'
      : r.closed
        ? 'Verified locally'
        : passed
          ? 'Delivery missing'
          : r.checks
            ? 'Check failed'
            : 'Build stopped'
  el('guide').textContent = !r
    ? 'Check the rehearsal server and reopen the link from the brief.'
    : r.pending
      ? 'Showing the last checked result. Ask OpenClaw to run the independent check.'
      : r.closed
        ? 'The missing rollback line was restored. Build and Tokyo copy match the approved bytes.'
        : passed
          ? 'The build passed, but there is no local Tokyo receipt. Check the destination.'
          : r.checks
            ? 'The new file still differs from the approved release. Check the lines and their order.'
            : 'The file did not match the approved release. OpenClaw can inspect the missing line locally.'
  el('digest').textContent = r?.closed ? 'SHA-256 · ' + result.receiptSHA256.slice(0, 12) + '…' : ''
  building?.sync()
  if (el('records').open) activity(selected)
}
async function poll() {
  try {
    const res = await fetch('/rescue', {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(4000),
    })
    if (!res.ok) throw Error()
    const data = snapshot(await res.json(), project)
    const next = data.summary.rehearsal.revision
    if (next < revision) throw Error()
    if (!ledger.ok || next !== revision) paint(data)
    revision = next
  } catch {
    paint(null)
  }
  setTimeout(poll, 2000)
}
await poll()
arrival()
