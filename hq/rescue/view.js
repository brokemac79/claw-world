import { visit } from '../atelier/london.js'
import { londonStarter } from '../atelier/sample.js'
import { collect, view } from '../atelier/events.js'
import { install } from '../atelier/replay.js'
import { job, snapshot } from './snapshot.js'
import { offerSetup } from '../voyage/invite.js'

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
  receipt,
  routeMap,
  hold,
  previous,
  flightRoot,
  unavailable = false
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
  add(log, 'p', ledger.ok ? 'Fictional work · newest first' : 'Evidence unavailable · Retrying automatically')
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

// Built from this case's checked results, including unsuccessful attempts.
// Neither the rehearsal handle nor its local paths cross into the map.
function receiptPanel(root, { frame, visit }) {
  flightRoot = root
  function start() {
    root.replaceChildren()
    add(root, 'div', 'Fictional delivery · UTC', 'tk-over')
    add(root, 'h2', 'The Tokyo receipt')
    add(root, 'p', 'Every check from this rehearsal. Pick a time to replay the result.')
    const steps = add(root, 'div', '', 'flight-steps')
    const label = add(root, 'div', '', 'flight-label')
    const hash = add(root, 'code', '', 'flight-sha')
    const note = add(root, 'p', '', 'vw-note')
    note.setAttribute('aria-live', 'polite')
    const home = button(root, 'Return to HQ', visit, 'vw-hot')
    const next = offerSetup(root)
    for (const [n, e] of receipt.rows.entries()) {
      const time = new Date(e.at).toISOString().slice(11, 16)
      const stage = e.state === 'error' ? 0 : e.delivery === 'delivered' ? 2 : 1
      const line = button(steps, '', () => {
        for (const b of steps.children) b.setAttribute('aria-pressed', String(b === line))
        label.textContent = ['No dispatch', 'Delivery missing', 'Approved · Built · Received'][stage]
        hash.textContent = stage === 2 ? receipt.hash : ''
        next.hidden = stage !== 2
        note.textContent = [
          'The file failed the build check. There was no Tokyo receipt at this point.',
          'The build passed. This check could not confirm a matching file in the local Tokyo inbox.',
          'All three SHA-256 values matched. The Tokyo inbox is a local file. No external delivery.',
        ][stage]
        frame(stage, e.at, time)
      })
      add(line, 'span', time)
      add(line, 'strong', ['Build failed', 'Passed · No receipt', 'Received locally'][stage])
      if (n === receipt.rows.length - 1) {
        line.click()
        steps.scrollTop = steps.scrollHeight
      }
    }
    home.focus({ preventScroll: true })
  }
  return { start, back: () => false }
}
el('flight').onclick = async () => {
  try {
    const { createVoyage } = await import('../voyage/voyage.js')
    if (!receipt) return
    routeMap ??= createVoyage(el('flight'), receiptPanel)
    routeMap.open()
  } catch {
    el('flight').textContent = 'Retry the map'
  }
}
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
  // Only the original incident and this case's checks belong on the map.
  // Earlier successful training runs are still available in Activity.
  receipt = r?.closed ? {
    hash: result.receiptSHA256,
    rows: data(target).events.filter(e => e.id.startsWith('run:')).slice(0, r.checks + 1).reverse(),
  } : null
  el('flight').hidden = !receipt
  if (!receipt) {
    routeMap?.close()
    flightRoot?.replaceChildren()
  }
  hold = r?.pending ? 'Awaiting check' : passed && !r.closed ? 'Delivery missing' : null
  el('build').textContent = r ? (passed ? 'Passed' : 'Failed') : 'Unknown'
  el('delivery').textContent = r ? (r.closed ? 'Received' : 'Not received') : 'Unknown'
  el('build').classList.toggle('ok', passed)
  el('delivery').classList.toggle('ok', !!r?.closed)
  el('attempt').textContent = !r
    ? 'Retrying automatically'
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
    ? 'Keep this page open. It will check the local evidence again without repeating the build or delivery.'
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
  else if (!result) el('log').replaceChildren()
}
async function poll() {
  try {
    const res = await fetch('/rescue', {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(4000),
    })
    if (res.status !== 200) throw Error()
    const report = await res.json()
    const data = snapshot(report, project, previous)
    if (unavailable || report.revision !== previous?.revision) paint(data)
    previous = report
    unavailable = false
  } catch {
    // Retain the last accepted checks for validation only. Clear proof once,
    // including the open map, without repeatedly announcing the same outage.
    if (!unavailable) paint(null)
    unavailable = true
  }
  setTimeout(poll, 2000)
}
await poll()
arrival()
