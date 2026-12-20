import {
  day,
  atTime,
  peaks,
  readPulse,
  readout,
  sampleDay,
  signs,
  designCode,
  readDesign,
  savedFriends,
} from './living-data.js'
import { makeStreet, samplePlots, simulatedNeighbour } from './living-map.js'

const $ = (id) => document.getElementById(id)
const demo = document.documentElement.hasAttribute('data-sample')
const tour = demo && document.documentElement.hasAttribute('data-tour')
const pad = (n) => String(n).padStart(2, '0')
const time = (ms) => {
  const d = new Date(ms)
  return pad(demo ? d.getUTCHours() : d.getHours()) + ':' + pad(demo ? d.getUTCMinutes() : d.getMinutes())
}
let who = demo ? 'Ant' : 'Pip'
const dialog = $('dialog')
const settingsKey =
  'living-street-v1:' +
  (demo ? 'sample' : 'private') +
  location.host +
  ':' +
  (document.documentElement.dataset.hq || '')
const friendKey = settingsKey + ':friends'
let friends = []
const visitors = []
const design = { alias: who, style: 1, tint: 0, hat: 0, cat: 0 }
try {
  const d = readDesign(localStorage.getItem(settingsKey))
  if (d) Object.assign(design, d)
  who = design.alias
  friends = savedFriends(JSON.parse(localStorage.getItem(friendKey)))
} catch {}
function refreshPlots(preview = false) {
  visitors.length = 0
  for (const [i, n] of samplePlots.entries()) {
    if (!preview && friends[i])
      visitors.push({ ...readDesign(friends[i]), slot: n.slot, copied: true, code: friends[i] })
    else if (demo) visitors.push(n)
  }
}
refreshPlots()
let history = demo ? sampleDay() : { now: Date.now(), samples: [] }
let publicView = false,
  paused = matchMedia('(prefers-reduced-motion: reduce)').matches,
  playing = false
let start = demo ? history.now - day : history.now,
  end = history.now,
  position = demo ? start + 596 * 60000 : end,
  following = !demo
let ticks = 0,
  last = 0,
  owner = 0,
  feedStatus = demo ? 'Fictional city' : 'Connecting',
  lastReceived = null,
  fetching = false
const scr = $('scrub')
const map = makeStreet($('city'), visitors, showHouse)
const visibleTime = () => (publicView ? Date.UTC(2026, 11, 19, 12) : position)
const hour = () => new Date(visibleTime()).getUTCHours() + new Date(visibleTime()).getUTCMinutes() / 60
const current = () => (publicView ? null : atTime(history.samples, position))
function expire() {
  if (demo || lastReceived === null || !history.samples.length) return
  const now = history.now + Math.max(0, performance.now() - lastReceived)
  if (now - end < 1000) return
  end = now
  if (history.samples[0]?.at <= now - day) {
    history.samples = history.samples.filter((s) => s.at > now - day)
    start = history.samples[0]?.at ?? end
    position = Math.max(start, position)
    moments()
  }
  if (following) {
    position = end
    update()
  }
}
const drawSettings = () => {
  const b = $('still')
  b.textContent = paused ? '▷' : 'Ⅱ'
  b.title = paused ? 'Resume street motion' : 'Pause street motion'
  b.setAttribute('aria-label', b.title)
}
const home = () => {
  owner = 0
  map.jump(0)
  update()
}
$('back').hidden = demo && !tour
if (tour) {
  $('back').href = 'Claw-World-Start-Here.html'
  $('back').textContent = 'Start Here'
}
$('center').onclick = home
$('plus').onclick = () => map.magnify(1.2)
$('minus').onclick = () => map.magnify(0.82)
$('still').onclick = () => {
  paused = !paused
  drawSettings()
}
$('close').onclick = () => dialog.close()
dialog.onclose = () => {
  dialog.classList.remove('custom')
  if (owner !== 0) home()
}
function popup(eyebrow, title, content) {
  $('body').innerHTML =
    '<div class="eyebrow">' + eyebrow + '</div><h2 id="heading">' + title + '</h2>' + content
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
function row(id, label, small) {
  return (
    '<button class="row" data-plot="' + id + '"><i></i>' + label + '<small>' + small + ' ›</small></button>'
  )
}
function listing(i) {
  if (!i) return publicView ? 'Presence only' : readout(current())
  const n = visitors[i - 1],
    count = simulatedNeighbour(n, hour())
  if (n.copied) return 'Saved design'
  return count === null ? 'Presence only' : count ? 'Busy' : 'Quiet'
}
$('street').onclick = () => {
  stop()
  popup(
    publicView ? 'Visitor preview' : demo ? 'Sample city' : 'Private view',
    'My street',
    row(0, who, listing(0)) +
      visitors.map((n, i) => row(i + 1, n.alias, listing(i + 1))).join('') +
      '<p>' +
      (demo ? 'Neighbours without a saved design are fictional. ' : '') +
      'Saved designs are static copies. No check-ins or activity come with them.</p>' +
      (publicView ? '' : '<button id="exchange" class="primary">Swap building designs</button>'),
  )
  if (!publicView) $('exchange').onclick = exchange
  for (const b of $('body').querySelectorAll('[data-plot]')) b.onclick = () => showHouse(+b.dataset.plot)
}
function showHouse(id) {
  if (id > 0 && !visitors[id - 1]) return
  owner = id
  map.jump(id, 1.37)
  stop()
  const n = visitors[id - 1],
    label = id ? n.alias : who
  if (n?.copied) {
    popup(
      'Saved design',
      label,
      '<p>Someone made this building. The code only contains their design. It doesn’t connect to their OpenClaw.</p><button class="primary" id="visit">Look around here</button>' +
        (publicView ? '' : '<button class="row" id="forget">Remove this copy</button>'),
    )
    if (!publicView)
      $('forget').onclick = () => {
        friends.splice(id - 1, 1)
        saveStreet()
        home()
        dialog.close()
      }
  } else if (id || publicView) {
    const privatePlot = !id || n.offset === null
    popup(
      id ? 'Fictional neighbour' : 'Visitor preview',
      label,
      '<p><b>' +
        listing(id) +
        '</b></p><p>' +
        (privatePlot
          ? 'A visitor gets the building design and a check-in. The windows stay the same whether there are no sessions or ten.'
          : 'This neighbour opted to show a rough activity level in the sample. No task descriptions are visible.') +
        '</p><button class="primary" id="visit">Look around here</button>',
    )
  } else {
    const r = current()
    popup(
      demo ? 'Owner view · fictional day' : 'Only on this computer',
      label + ' · ' + time(position),
      '<p><b>' +
        readout(r) +
        '</b></p><p>' +
        (r
          ? 'Red Claws stand for active sessions. Blue Claws are helpers. The tower has six desks and the smaller buildings have four. The totals include everyone. A beacon means a permission decision is waiting.'
          : 'We have no fresh sample for this time. The street can’t infer what happened.') +
        '</p><p>' +
        (demo
          ? 'This HQ has no scheduled jobs and no GitHub connection. Everything on this plot comes from chat sessions and the helpers they brought in.'
          : 'HQ samples activity while watched. A short run between readings can be missed. Only counts appear on the street.') +
        '</p>' +
        (demo ? '' : '<a class="primary" href="/atelier">Inside my HQ →</a>') +
        '<button id="visit" class="row">Focus on my building</button>',
    )
  }
  $('visit').onclick = () => {
    owner = 0
    dialog.close()
  }
}
$('owner').onclick = () => showHouse(0)
$('help').onclick = () => {
  popup(
    'Claw World',
    'How the street works',
    '<p>' +
      (demo
        ? 'Watch a fictional day in your HQ. Try <b>Just chatting</b>, then <b>Five helpers</b>. This example has zero automations and no GitHub connection.'
        : 'HQ counts active sessions and helpers when you’re watching. It keeps up to a day of readings in memory. Restarting HQ clears them. Nothing is sent to the community.') +
      '</p><p>Red Claws represent active sessions. Blue Claws are helpers at desks. A parcel means something is queued. Gold marks a permission request. Cars and boats are scenery.</p><p>Drag the map to explore. Tap a named building to visit, or give the cat a stroke. Drag through time to rewind. Each bar shows a moment in that interval. A gap means no reading.</p><p><b>Visitor view</b> previews a presence-only building. It publishes nothing. Use it here to see what stays private.</p>',
  )
}
function saveLook() {
  try {
    localStorage.setItem(settingsKey, designCode(design))
  } catch {
    $('saved').textContent = 'Changes last until this page closes.'
  }
}
function saveStreet() {
  refreshPlots()
  try {
    localStorage.setItem(friendKey, JSON.stringify(friends))
  } catch {
    feedStatus = 'Saved in this tab only'
  }
}
function exchange() {
  stop()
  const code = designCode(design)
  popup(
    'Offline · design only',
    'Swap buildings',
    '<p>Give a friend this code to put a copy of your HQ on their street. It contains the sign, roof, colour, hat and cat. No check-ins, activity or account details.</p><div class="code"><code>' +
      code +
      '</code><button id="copy">Copy code</button></div><button class="row" id="change">Customise my HQ</button><hr>' +
      (friends.length === 4
        ? '<p>All four spots are taken. Select a saved building in My street to remove it.</p>'
        : '<label for="friend">Have a friend’s code?</label><div class="code"><input maxlength="24" spellcheck="false" autocomplete="off" id="friend" placeholder="CW-NOVA-2121"><button class="primary" id="add">Add to street</button></div>') +
      '<p id="message" role="status">Saved on this browser only. You can remove a copy at any time.</p>',
  )
  $('change').onclick = () => {
    home()
    customise()
  }
  $('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(code)
      $('message').textContent = 'Copied. No message was sent.'
    } catch {
      $('message').textContent = 'Select the code above to copy it manually.'
    }
  }
  if (!$('add')) return
  $('friend').onkeydown = (e) => {
    if (e.key === 'Enter') $('add').click()
  }
  $('add').onclick = () => {
    const next = readDesign($('friend').value)
    if (!next) {
      $('message').textContent = 'That code isn’t recognised. Check the sign and the four digits.'
      return
    }
    const value = designCode(next)
    if (value === code || friends.includes(value)) {
      $('message').textContent = 'That building is already here.'
      return
    }
    if (friends.length === 4) return
    friends.push(value)
    saveStreet()
    dialog.close()
    home()
    map.jump(friends.length, 1.08)
  }
}
$('swap').onclick = exchange
function customise() {
  const sets = [
    ['style', 'Rooftop', ['Observatory', 'Antenna', 'Garden']],
    ['tint', 'Building', ['Copper', 'Ice', 'Orchid', 'Lagoon', 'Rose']],
    ['hat', 'Your Claw', ['Cap', 'Hard hat', 'Headphones']],
    ['cat', 'Street cat', ['Ginger', 'Cream', 'Smoky', 'None']],
  ]
  popup(
    'Your street',
    'Make it yours',
    '<label for="alias">Building sign </label><select id="alias">' +
      signs.map((s) => '<option ' + (s === design.alias ? 'selected' : '') + '>' + s + '</option>').join('') +
      '</select>' +
      sets
        .map(
          ([k, label, options]) =>
            '<p>' +
            label +
            '</p><div class="set">' +
            options
              .map(
                (text, i) =>
                  '<button aria-pressed="' +
                  (design[k] === i) +
                  '" data-k="' +
                  k +
                  '" data-i="' +
                  i +
                  '">' +
                  text +
                  '</button>',
              )
              .join('') +
            '</div>',
        )
        .join('') +
      '<p id="saved">Only this browser remembers your look.</p><button class="primary" id="done">Back to the street</button>',
  )
  dialog.classList.add('custom')
  $('alias').onchange = () => {
    if (!signs.includes($('alias').value)) return
    design.alias = who = $('alias').value
    saveLook()
    update()
  }
  for (const b of $('body').querySelectorAll('[data-k]'))
    b.onclick = () => {
      design[b.dataset.k] = +b.dataset.i
      for (const sibling of b.parentElement.children) sibling.setAttribute('aria-pressed', sibling === b)
      saveLook()
    }
  $('done').onclick = () => {
    update()
    dialog.close()
  }
}
$('design').onclick = () => {
  home()
  customise()
}
function graph() {
  if (publicView) return
  const bar = $('chart'),
    w = bar.clientWidth,
    h = bar.clientHeight
  if (!w || !h) return
  const c = bar.getContext('2d'),
    ratio = Math.min(2, devicePixelRatio)
  bar.width = w * ratio
  bar.height = h * ratio
  c.scale(ratio, ratio)
  const cols = Math.max(1, Math.floor(w / 4)),
    bars = peaks(history.samples, start, end, cols)
  const size = w / cols
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]
    c.fillStyle = !b
      ? '#283648'
      : b.waiting
        ? '#ffb751'
        : b.active
          ? '#78eac6'
          : b.queued
            ? '#93c2ff'
            : '#6688a1'
    const height = !b ? 1 : Math.min(h - 4, 5 + Math.sqrt(b.active) * 13)
    c.fillRect(i * size, (h - height) / 2, size - 1, height)
  }
}
new ResizeObserver(graph).observe($('chart'))
function update() {
  const r = current()
  for (const item of $('moments').querySelectorAll('button'))
    item.setAttribute('aria-pressed', +item.dataset.at === position)
  $('clock').textContent = publicView ? '' : time(position)
  $('name').textContent = who
  $('state').textContent = publicView ? 'Presence only' : readout(r)
  $('state').classList.toggle('alert', !!r?.waiting)
  $('caption').textContent =
    !demo || publicView || !r
      ? ''
      : r.waiting
        ? who + ' needs permission to continue. Watch the roof beacon.'
        : r.queued
          ? 'Another message is queued at the front door.'
          : r.helpers
            ? 'Your chat is downstairs. The blue Claws are helping upstairs.'
            : r.sessions
              ? 'You sent ' + who + ' a message. Your chat wakes up HQ.'
              : who +
                (design.cat < 3
                  ? ' is resting. Try giving the street cat a stroke.'
                  : ' is resting. The office lights are out.')
  $('source').textContent = publicView ? 'Visitor preview' : feedStatus
  $('mode').textContent = demo ? 'Living street · Sample day' : 'Private street'
  $('now').setAttribute('aria-pressed', following)
  scr.max = Math.max(1, end - start)
  scr.value = Math.max(0, position - start)
  scr.setAttribute('aria-valuetext', time(position) + ' ' + readout(r))
}
function stop() {
  playing = false
  $('play').setAttribute('aria-label', 'Play replay')
  $('play').innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 4v16l13-8Z" fill="currentColor"/></svg>'
}
function seek(at, live = false) {
  stop()
  following = live
  position = Math.min(end, Math.max(start, at))
  update()
}
$('now').textContent = demo ? 'End' : 'Latest'
$('now').onclick = () => seek(end, true)
scr.onkeydown = (e) => {
  if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return
  e.preventDefault()
  seek(position + (['ArrowLeft', 'ArrowDown'].includes(e.key) ? -1 : 1) * (demo ? 60000 : 10000))
}
scr.oninput = () => seek(start + Number(scr.value))
$('play').onclick = () => {
  if (playing) return stop()
  if (position >= end - 1000) position = start
  following = false
  playing = true
  $('play').textContent = 'Ⅱ'
  $('play').setAttribute('aria-label', 'Pause replay')
}
$('public').onclick = () => {
  publicView = !publicView
  refreshPlots(publicView)
  stop()
  home()
  $('public').setAttribute('aria-pressed', publicView)
  $('visitorLabel').textContent = publicView ? 'Owner view' : 'Visitor view'
  $('design').hidden = $('swap').hidden = publicView
  $('back').hidden = publicView || (demo && !tour)
  $('timeline').hidden = publicView
  $('privateNote').hidden = !publicView
  $('privateNote').textContent =
    'Only a check-in and your chosen design. No sessions, alerts or history. Nothing is published.'
  if (!publicView) {
    graph()
    update()
  }
}
function moments() {
  const el = $('moments')
  const focus = Array.from(el.children).indexOf(document.activeElement)
  el.replaceChildren()
  function add(label, stamp) {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = () => {
      home()
      seek(stamp)
    }
    b.dataset.at = stamp
    el.append(b)
  }
  if (demo) {
    for (const [label, m] of [
      ['Just chatting', 480],
      ['Five helpers', 596],
      ['Needs you', 615],
      ['Resting', 692],
    ])
      add(label, start + m * 60000)
  } else {
    const list = history.samples
    const rs = [
      ['Active', (r) => r.sessions],
      ['Helpers', (r) => r.helpers],
      ['Permission', (r) => r.waiting],
      ['Queue', (r) => r.queued],
    ]
    for (const [label, f] of rs) {
      const found = list.findLast((p) => !p.unknown && f(p))
      if (found) add(label + ' · ' + time(found.at), found.at)
    }
    if (!el.childElementCount)
      el.innerHTML = '<span>Only observed moments appear here. History clears when HQ stops.</span>'
  }
  update()
  $('play').disabled = scr.disabled = end - start < 1000
  if (focus >= 0) el.children[focus]?.focus({ preventScroll: true })
  graph()
}
async function poll() {
  if (demo || fetching || document.hidden) return
  fetching = true
  try {
    const resp = await fetch('/pulse', {
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(7500),
    })
    if (!resp.ok) throw Error('Unavailable')
    history = readPulse(await resp.json())
    end = history.now
    start = history.samples[0]?.at ?? end
    lastReceived = performance.now()
    feedStatus = history.samples.length ? 'Local · sampled' : 'Waiting for HQ'
  } catch {
    feedStatus = 'Feed unavailable'
    if (lastReceived === null) {
      history = { samples: [], now: Date.now() }
      lastReceived = performance.now()
    }
    end = history.now + Math.max(0, performance.now() - lastReceived)
    start = history.samples[0]?.at ?? end
  }
  if (following) position = end
  else position = Math.min(end, Math.max(position, start))
  fetching = false
  update()
  moments()
}
function tick(ms) {
  requestAnimationFrame(tick)
  if (document.hidden || ms - last < 32) return
  const dt = Math.min(0.12, (ms - last) / 1000)
  last = ms
  if (!paused) ticks += dt
  expire()
  if (playing && !dialog.open) {
    position += Math.max(1000, (end - start) / 52) * dt
    if (position >= end) seek(end, true)
    else update()
  }
  map.frame({
    stamp: visibleTime(),
    reading: current(),
    publicView,
    design,
    still: paused,
    t: ticks,
    dt,
    dock: $('dock').offsetHeight + 24,
    hour: hour(),
  })
}
if (!demo) {
  poll()
  setInterval(poll, 5500)
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      expire()
      poll()
    }
  })
}
drawSettings()
update()
moments()
requestAnimationFrame(tick)
