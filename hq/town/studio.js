import {
  img,
  $,
  btn,
  ib,
  ic,
  mascot,
  colors,
  nick,
  hats,
  decor,
  themes,
  themesLabel,
  towns,
  folk,
  rooms,
  levels,
  floors,
} from './data.js'
import { clear, building, roomView, earth, depart, neighbourhoodView } from './scenes.js'
import { security, shield, proof } from './security.js'
import { shared, save, restore, exchangeButtons, invite, redeem, accept, copyCode } from './exchange.js'
import { residents } from './residents.mjs'
import { hasControl, controlMenu, roomLink } from './control.js'
import { createThreads } from './threads.js'
import { privateFeed } from './feed.mjs'
import { privateView } from './activity.mjs'
import { githubPanel, githubView } from './github.mjs'
import { showRelease, endRelease } from './celebration.js'
import { highlights } from './thread-demo.js'
import { mission, shopAction } from './mission.js'
const run = performance.timeOrigin
function route() {
  const { where, city, area, room, floor, who } = s
  return { run, where, city, area, room, floor, who }
}
function remember(replace = false) {
  try {
    if (replace) history.replaceState(route(), '')
    else if (JSON.stringify(history.state) !== JSON.stringify(route())) history.pushState(route(), '')
  } catch {} // Local file viewers may not support browser history.
}
window.addEventListener('popstate', (e) => {
  if (e.state?.run !== run) return
  const { where, city, area, room, floor, who } = e.state
  if (where === 'lobby' && person(who)?.removed) return navigate('hq')
  Object.assign(s, { where, city, area, room, floor, who })
  if (isHome() || (where === 'lobby' && who === -1)) {
    s.city = s.me.city
    s.area = 0
  }
  pop.close()
  if (threads.opened()) threads.dismiss()
  show()
})
const s = {
  me: { id: -1, name: 'Ant', hat: 0, color: 0, theme: 1, city: 0, sign: 0, area: 0 },
  area: 0,
  city: 0,
  floor: 2,
  where: TOWN_LAUNCH ? 'teddy' : 'hq',
  who: 0,
  room: 'engineering',
  faves: [0],
  paused: matchMedia('(prefers-reduced-motion:reduce)').matches,
  read: false,
  owned: false,
  star: false,
  sent: [],
  fixed: false,
  waves: [],
  card: 0,
}
restore(s)
s.live = TOWN_PRIVATE
s.view = s.live ? privateView(null) : null
const threads = createThreads(s, (id) => {
  if (s.threadRoom === id) return
  s.threadRoom = id
  if (s.where === 'hq') show()
})
const focusRoom = () => s.threadRoom || (s.live ? s.view.focus : 'engineering')
const issue = () => (s.live ? s.view.alert : s.fixed ? null : { id: 'mailroom', label: 'Missed delivery' })
const person = (i) => (i === -1 ? s.me : folk[i])
const place = () => towns[s.city]
const district = () => place()[s.area + 2]
const hd = (key, value) => '<span class="caption">' + ic(key) + value + '</span>'
const status = (name) =>
  '<span class="tiny ' +
  (['Needs you', 'Not delivered', 'Check'].includes(name) ? 'danger' : name === 'Working' ? 'green' : '') +
  '"><i></i>' +
  name +
  '</span>'
const pop = $('pop'),
  scene = $('scene'),
  dock = $('dock')
let tID
function dismissToast() {
  clearTimeout(tID)
  $('toast').hidden = true
  $('toast').textContent = ''
}
function toast(s) {
  dismissToast()
  $('toast').textContent = s
  $('toast').hidden = false
  tID = setTimeout(dismissToast, 3200)
}
const getRoom = (id) => {
  if (s.live) return { id, title: rooms[id][0], ...s.view.rooms[id] }
  let [title, state, task, note, when] = rooms[id]
  if (id === 'mailroom' && s.fixed) {
    state = 'Done'
    task = 'Briefing delivered'
    note = 'The sample retry succeeded. Your summary is still here if you want to read it.'
    when = 'Just now · Simulated delivery'
  }
  return {
    id,
    title,
    state,
    task: task.replaceAll('Ant', s.me.name),
    note: note.replaceAll('Ant', s.me.name),
    when,
  }
}
const isHome = () => ['hq', 'floor', 'room', 'security'].includes(s.where)
function trail() {
  const a = [
    ['world', 'World'],
    ['city:' + s.city, place()[0]],
    ['area:' + s.area, district()],
    ['hq', s.me.name + ' HQ'],
  ]
  if (s.where === 'security') a.push(['security', 'Security'])
  if (s.where === 'room') a.push(['room:' + s.room, getRoom(s.room).title])
  if (s.where === 'floor') a.push(['floor:' + s.floor, levels[s.floor][1]])
  if (s.where === 'lobby') a[3] = ['visit:' + s.who, person(s.who).name + '’s lobby']
  if (s.where === 'teddy') a[3] = ['teddy', 'Poppy’s toy shop']
  const max = { teddy: 4, world: 1, city: 2, street: 3, hq: 4, lobby: 4, security: 5, floor: 5, room: 5 }[
    s.where
  ]
  return a
    .slice(0, max)
    .map(([key, name], i) => (i === max - 1 ? '<b>' + name + '</b>' : btn(key, name, 'crumb') + ic('next')))
    .join('')
}
function header() {
  $('head').innerHTML =
    btn('hq', '<img src="' + img.mark + '" alt="">Claw World', 'brand', 'Claw World home') +
    '<nav aria-label="Location">' +
    trail() +
    '</nav><div class="tools">' +
    btn(
      'help',
      '<i></i><span>' +
        (s.where === 'lobby' && s.who !== -1 && shared(person(s.who))
          ? 'Shared copy'
          : s.live
            ? isHome()
              ? 'Private'
              : 'Sample city'
            : 'Demo') +
        '</span>',
      'sample',
      'About Claw World',
    ) +
    (isHome() && hasControl
      ? btn(
          'controlUI',
          ic('external') + '<span>OpenClaw</span>' + ic('down'),
          'sq social open-control',
          'OpenClaw tools',
        )
      : '') +
    (isHome()
      ? btn('threads', ic('threads') + '<span>Threads</span>', 'sq social open-threads', 'Threads')
      : '') +
    btn('people', ic('people') + '<span>Friends</span>', 'sq social', 'Friends') +
    btn(
      'inbox',
      ic('mail') + '<span>Postbox</span>' + (!s.read ? '<em>1</em>' : ''),
      'sq social',
      'Postbox',
    ) +
    (isHome()
      ? btn('style', ic('style') + '<span>Customise</span>', 'mint', 'Customise')
      : btn('hq', ic('home') + '<span>My HQ</span>', 'mint', 'My HQ')) +
    '</div>'
}
const back = (act, title) => btn(act, ic('left') + title, 'back')
const rest = () => ib('pause', s.paused ? 'play' : 'pause', s.paused ? 'Resume motion' : 'Pause motion')
const zoom = () =>
  '<div class="zoom"><button class="sq" id="near" title="Zoom in" aria-label="Zoom in">' +
  ic('plus') +
  '</button><button class="sq" id="far" title="Zoom out" aria-label="Zoom out">' +
  ic('minus') +
  '</button>' +
  (!isHome()
    ? '<button class="sq" id="centre" title="Re-centre" aria-label="Re-centre">' + ic('pin') + '</button>'
    : '') +
  rest() +
  '</div>'
const smallBack = () => btn('world', ic('world') + 'World', 'wideLink')
function dockHQ() {
  dock.innerHTML =
    btn(
      'room:' + focusRoom(),
      mascot(s.me, 54) +
        '<span><b>' +
        s.me.name +
        ' · ' +
        rooms[focusRoom()][0] +
        '</b><small><i></i>' +
        (s.threadRoom ? 'Active conversation' : s.live ? s.view.summary : 'Working with 2 helpers') +
        '</small></span>' +
        ic('next'),
      'antStatus',
      'Find ' + s.me.name,
    ) +
    '<div class="dockMid">' +
    btn('recap', ic('clock') + (s.live ? 'Recent activity' : 'Since last visit'), 'plain') +
    btn(
      'issue',
      ic(issue() ? 'bell' : s.live && (!s.view.fresh || s.view.partial) ? 'clock' : 'check') +
        (issue()?.label ??
          (s.live && (!s.view.fresh || s.view.partial) ? 'Check feed' : s.live ? 'Status' : 'All clear')),
      issue() ? 'urgent' : 'resolved',
    ) +
    '</div>' +
    '<div class="dockEnd">' +
    btn('area:0', ic('map') + 'Visit neighbours' + ic('right'), 'gold') +
    '</div>'
}
function hq() {
  const lift = levels
    .map(([a, b], i) =>
      btn(
        'floor:' + i,
        '<b>' + a + '</b><span>' + b + '</span>',
        'lift ' + (floors[i].includes(issue()?.id) ? 'trouble' : ''),
        b,
      ),
    )
    .join('')
  const bays = Object.keys(rooms)
    .map((id) => {
      const r = getRoom(id)
      const active = s.threadRoom === id
      const warning = id === issue()?.id
      const describe = (label) => {
        if (!active) return label
        return warning ? label + ' · Active conversation' : 'Active conversation'
      }
      return (
        '<button class="bay ' +
        (warning ? 'warning' : active ? 'activeThread' : '') +
        '" id="bay-' +
        id +
        '" data-act="room:' +
        id +
        '" aria-label="' +
        r.title +
        ' · ' +
        describe(r.state) +
        '" title="' +
        r.title +
        ' · ' +
        describe(r.task) +
        '"><span><i></i>' +
        r.title +
        '</span></button>'
      )
    })
    .join('')
  scene.innerHTML =
    '<div id="house"><div id="frame"><canvas id="under"></canvas>' +
    bays +
    '<button id="where" data-act="room:' +
    focusRoom() +
    '" class="callout" aria-label="Go to ' +
    s.me.name +
    '">' +
    mascot(s.me, 34) +
    s.me.name +
    '</button>' +
    (!issue()
      ? ''
      : '<button class="alarm" id="issue" data-act="issue" aria-label="Inspect alert"><b>!</b></button>') +
    (s.star
      ? '<button id="ornament" data-act="style" title="A gift from Poppy" aria-label="Your rooftop star">' +
        ic('star') +
        '</button>'
      : '') +
    '</div><div id="air"></div></div><div class="floorNav">' +
    lift +
    '</div>' +
    zoom() +
    '<div class="corner">' +
    btn('world', ic('world') + 'Explore world', 'ghost') +
    btn('teddy', ic('star') + 'The Last Teddy', 'ghost toyEntry') +
    (s.teddyStar ? btn('shop:proof', ic('lock') + 'See the evidence', 'ghost toyProof') : '') +
    '</div><div class="otherCorner">' +
    btn('preview', ic('eye') + 'Visitor view', 'ghost') +
    btn('security', shield + 'Security', 'ghost guardLink') +
    '</div>' +
    '<div class="mobileRooms">' +
    btn('floor:2', ic('building') + 'Browse 17 rooms', 'ghost') +
    '</div>'
  building(s)
  dockHQ()
}
function floor() {
  const [level, label] = levels[s.floor],
    list = floors[s.floor]
  scene.innerHTML =
    '<section class="deck"><div class="topline">' +
    back('hq', 'Whole building') +
    '<div>' +
    levels.map(([k, l], i) => btn('floor:' + i, k, i === s.floor ? 'sq mint' : 'sq', l)).join('') +
    '</div></div>' +
    '<h1>' +
    label +
    '</h1><div class="grid count' +
    list.length +
    '">' +
    list
      .map((id) => {
        const r = getRoom(id)
        return btn(
          'room:' + id,
          '<img src="' + img[id] + '" alt=""><span><b>' + r.title + '</b>' + status(r.state) + '</span>',
          'roomCard',
        )
      })
      .join('') +
    '</div></section>'
  dockHQ()
}
function room() {
  const r = getRoom(s.room),
    m = s.room === 'mailroom',
    i = floors.findIndex((list) => list.includes(s.room))
  const action = s.live
    ? btn('recap', 'Recent activity', 'mint') +
      (m
        ? btn('recentRuns', 'Recent runs', 'secondary')
        : btn('details', ic('building') + 'Full HQ', 'secondary'))
    : m
      ? btn('briefing', 'Read briefing' + ic('right'), 'mint') +
        (s.fixed ? '' : btn('retry', 'Retry delivery', 'secondary'))
      : s.room === 'engineering'
        ? btn('room:agents', 'Meet the helpers' + ic('right'), 'mint')
        : s.room === 'agents'
          ? btn('room:engineering', 'Find ' + s.me.name + ic('right'), 'mint')
          : s.room === 'research'
            ? btn('room:library', 'Visit Library' + ic('right'), 'mint')
            : s.room === 'comms'
              ? btn('room:mailroom', 'Check Mailroom' + ic('right'), 'mint')
              : btn('recap', ic('clock') + 'While away', 'mint')
  scene.innerHTML =
    '<div class="split"><div class="stage"><div class="corner">' +
    back('hq', 'Whole building') +
    '</div><div class="artwork" id="model"><img src="' +
    img[s.room] +
    '" alt="' +
    r.title +
    ' miniature"></div><div class="orbit" id="orbit" hidden><span>Drag to look around</span><button id="zoomRoom" class="sq" aria-label="Toggle close-up">' +
    ic('plus') +
    '</button><button id="resetRoom" class="sq" aria-label="Reset camera">' +
    ic('reset') +
    '</button>' +
    rest() +
    '</div></div>' +
    '<aside>' +
    hd('lock', 'Private · ' + levels[i][1]) +
    '<h1>' +
    r.title +
    '</h1>' +
    status(r.state) +
    '<h2>' +
    r.task +
    '</h2><p>' +
    r.note +
    '</p><small>' +
    r.when +
    '</small>' +
    '<div class="actions">' +
    action +
    roomLink(s.room) +
    btn('roomThreads', ic('threads') + 'Room threads', 'secondary') +
    btn(
      'askRoom',
      ic('plus') + (issue()?.id === s.room ? 'Ask about this issue' : 'Ask about ' + r.title),
      'secondary',
    ) +
    '</div>' +
    (s.room === 'engineering' ? githubPanel(s.view?.github) : '') +
    '</aside></div>'
  dock.innerHTML =
    btn('floor:' + i, ic('building') + levels[i][1], 'plain') +
    '<div class="dockEnd">' +
    btn('prev', ic('left') + 'Previous', 'plain') +
    btn('next', 'Next room' + ic('right'), 'plain') +
    '</div>'
  roomView(s, s.room)
}
function world() {
  scene.innerHTML =
    '<div class="world"><div class="globe"><canvas id="map" aria-label="Drag to rotate the globe"></canvas>' +
    towns
      .map(
        (a, i) =>
          '<button hidden id="pin' +
          i +
          '" class="pin ' +
          (s.me.city === i ? 'mine' : '') +
          '" data-act="city:' +
          i +
          '">' +
          (s.me.city === i ? ic('home') : '') +
          a[0] +
          '</button>',
      )
      .join('') +
    '<span class="hint">Drag to rotate · Daylight follows the current time</span></div><aside>' +
    hd('world', 'Community') +
    '<h1>Claw World</h1><p>Choose a virtual city to visit its Claws. You can see their lobbies. Their work stays private.</p><div class="list">' +
    towns
      .map(([name, loc, area], i) =>
        btn(
          'city:' + i,
          '<span class="cityIcon c' +
            i +
            '">' +
            ic(i === s.me.city ? 'home' : 'pin') +
            '</span><span><b>' +
            name +
            '</b><small>' +
            (i === s.me.city ? 'Your city · ' : '') +
            (12 + Number(s.me.city === i)) +
            ' HQs</small></span><span class="localTime"></span>' +
            ic('next'),
          'line',
        ),
      )
      .join('') +
    '</div></aside></div>'
  dock.innerHTML =
    btn('hq', ic('home') + 'My HQ', 'plain') +
    '<span class="footHint">4 virtual cities · 49 sample HQs</span><div class="dockEnd">' +
    btn('people', ic('people') + 'Friends', 'gold') +
    '</div>'
  earth(s, act)
}
function city(overview) {
  const labels = overview ? place()[0] : district()
  const hint = overview ? 'Pick a neighbourhood' : 'Choose a building to visit'
  const sub = overview
    ? '3 neighbourhoods · ' + (12 + Number(s.city === s.me.city)) + ' HQs'
    : place()[0] + ' · ' + (4 + Number(s.city === s.me.city && s.area === 0)) + ' HQs'
  scene.innerHTML =
    '<canvas id="map" aria-label="' +
    hint +
    '. Drag to move."></canvas><div class="tint"></div><div id="tags"></div><div class="placeTitle"><h1>' +
    labels +
    '</h1><span>' +
    sub +
    '</span></div>' +
    zoom() +
    '<div class="plotArrows"><button id="prevPlot" class="sq" aria-label="Previous ' +
    (overview ? 'neighbourhood' : 'building') +
    '" >' +
    ic('left') +
    '</button><button id="nextPlot" class="sq" aria-label="Next ' +
    (overview ? 'neighbourhood' : 'building') +
    '" >' +
    ic('right') +
    '</button></div>'
  dock.innerHTML =
    back(overview ? 'world' : 'city:' + s.city, overview ? 'World' : place()[0]) +
    '<span class="footHint">' +
    (overview ? '' : '<b>' + labels + ' · ' + sub + '</b>') +
    hint +
    '</span><div class="dockEnd">' +
    btn('directory', ic('map') + (overview ? 'Neighbourhoods' : 'Street directory'), 'gold') +
    '</div>'
  scene.dataset.city = s.city
  neighbourhoodView(s, overview, act)
}
function lobby() {
  const p = person(s.who),
    me = p.id === -1
  const city = towns[p.city],
    f = s.faves.includes(p.id),
    w = s.waves.includes(p.id)
  scene.innerHTML =
    '<div class="split lobby"><div class="stage"><div class="corner">' +
    back(me ? 'hq' : 'area:' + p.area, me ? 'Back to my HQ' : city[p.area + 2]) +
    '</div>' +
    '<div class="welcome"><div class="plaque">' +
    p.name +
    (p.star || (me && s.star) ? ' HQ ★' : ' HQ') +
    '</div><img class="lobbyart" src="' +
    img[themes[p.theme]] +
    '" alt="' +
    themesLabel[p.theme] +
    '"><div class="host">' +
    mascot(p, 105) +
    '<span>' +
    (w ? 'Hello, ' + s.me.name + '!' : me ? 'Welcome to my HQ!' : p.phrase) +
    '</span></div></div></div>' +
    '<aside>' +
    hd('eye', me ? 'Visitor preview' : shared(p) ? 'Shared lobby' : 'Sample lobby') +
    '<h1>' +
    p.name +
    '’s ' +
    themesLabel[p.theme].toLowerCase() +
    '</h1><small>' +
    city[0] +
    ' · ' +
    city[p.area + 2] +
    '</small>' +
    (me
      ? '<div class="presence">' +
        status('Lobby preview') +
        '</div><h2>What visitors see</h2><p>A lobby code shares your design and virtual city. Your activity, rooms and alerts stay private.</p><div class="actions">' +
        btn('style', ic('style') + 'Customise', 'mint') +
        btn('invite', 'My lobby code', 'secondary') +
        '</div>'
      : '<div class="presence">' +
        status(p.state) +
        '</div><p>This lobby is open for visits. The rooms upstairs are private.</p><div class="actions">' +
        btn(
          'compose',
          ic('mail') + (s.sent.some((c) => c.to === p.id) ? 'Leave another card' : 'Leave a postcard'),
          'mint',
        ) +
        btn('wave', ic('heart') + (w ? 'Wave again' : 'Wave hello'), 'secondary') +
        btn('friend', ic(f ? 'check' : 'star') + (f ? 'Saved to friends' : 'Add to friends'), 'plain') +
        '</div>') +
    '</aside></div>'
  dock.innerHTML =
    smallBack() +
    '<span class="footHint">' +
    (me
      ? 'Only you can see this preview'
      : shared(p)
        ? 'Shared design · Local copy'
        : 'Sample neighbour · Cards stay local') +
    '</span><div class="dockEnd">' +
    btn('hq', ic('home') + 'Take me home', 'gold') +
    '</div>'
}
function show() {
  endRelease()
  feed?.(visible())
  dismissToast()
  const interrupted = scene.classList.contains('travelling')
  clear()
  const travel = interrupted ? undefined : depart(scene, s)
  document.body.dataset.view = s.where
  document.body.classList.toggle('still', s.paused)
  header()
  scene.className = 'view ' + (s.where === 'world' ? 'planet' : s.where)
  ;({
    teddy: () => mission(s, scene, dock, rest),
    security: () => security(s, scene, dock),
    hq,
    floor,
    room,
    world,
    city: () => city(true),
    street: () => city(false),
    lobby,
  })[s.where]()
  travel?.()
  scene.scrollTop = 0
  document.title =
    'Claw World · ' +
    (s.where === 'teddy'
      ? 'The Last Teddy'
      : isHome()
        ? s.me.name + ' HQ'
        : s.where === 'world'
          ? 'World'
          : s.where === 'lobby'
            ? person(s.who).name + ' HQ'
            : s.where === 'city'
              ? place()[0]
              : district())
  scene.focus({ preventScroll: true })
  if (s.where === 'hq' && visible() && !pop.open && !threads.opened())
    showRelease(scene, s.view?.github?.release, s.paused)
}
function navigate(key) {
  const [k, n] = key.split(':'),
    v = +n
  if (k === 'hq' || k === 'floor' || k === 'room' || k === 'security') {
    s.city = s.me.city
    s.area = 0
  }
  if (k === 'hq' || k === 'world' || k === 'security') s.where = k
  if (k === 'teddy') {
    s.where = k
    s.city = 0
    s.area = 0
  }
  if (k === 'city') {
    s.city = v
    s.where = 'city'
    s.area = 0
  }
  if (k === 'area') {
    s.area = v
    s.where = 'street'
  }
  if (k === 'floor') {
    s.floor = v
    s.where = 'floor'
  }
  if (k === 'room') {
    s.room = n
    s.where = 'room'
  }
  if (k === 'visit' || k === 'preview') {
    s.who = k === 'preview' ? -1 : v
    if (s.who === -1 && k === 'visit') return navigate('hq')
    const p = person(s.who)
    s.city = p.city
    s.area = p.area
    s.where = 'lobby'
  }
  pop.close()
  remember()
  show()
}
const close = () => ib('close', 'close', 'Close', 'shut')
function modal(title, body, eyebrow = 'Claw World', type = '') {
  dismissToast()
  pop.className = type
  pop.dataset.recap = String(s.live && title === 'Recent activity')
  pop.innerHTML =
    close() + '<div class="kicker">' + eyebrow + '</div><h2 id="modalTitle">' + title + '</h2>' + body
  if (!pop.open) pop.showModal()
  pop.scrollTop = 0
}
function line(key, art, title, sub, special = '') {
  return btn(
    key,
    art + '<span><b>' + title + '</b><small>' + sub + '</small></span>' + ic('next'),
    'line ' + special,
  )
}
const face = (p) => '<span class="portrait">' + mascot(p, 47) + '</span>'
function friends() {
  const c = s.faves.map(person)
  modal(
    'Friends',
    '<div class="list">' +
      c
        .map((p) =>
          line(
            'visit:' + p.id,
            face(p),
            p.name + ' HQ',
            towns[p.city][0] + ' · ' + (shared(p) ? p.state : 'Sample'),
          ),
        )
        .join('') +
      '</div><p>Save a neighbour from their lobby to find them here.</p>' +
      exchangeButtons() +
      btn('world', ic('world') + 'Explore cities', 'secondary full'),
    'Your favourites',
  )
}
function directory() {
  let overview = s.where === 'city'
  let people = residents(folk, s.city, s.area)
  if (s.me.city === s.city && s.area === 0) people.unshift(s.me)
  modal(
    overview ? place()[0] : district(),
    '<div class="list">' +
      (overview
        ? [0, 1, 2]
            .map((i) =>
              line(
                'area:' + i,
                ic('pin'),
                place()[i + 2],
                (i === 0 && s.city === s.me.city ? '5' : '4') + ' HQs',
              ),
            )
            .join('')
        : people
            .map((p) =>
              line(
                'visit:' + p.id,
                face(p),
                p.name + ' HQ',
                p === s.me ? 'Your private HQ' : themesLabel[p.theme] + ' · ' + p.state,
              ),
            )
            .join('')) +
      '</div>',
    overview ? 'Neighbourhoods' : 'Street directory',
  )
}
const designs = ['Wish you were here', 'Love your HQ!', 'Room for one more?']
function card(from, to, n) {
  const p = person(from),
    c = towns[p.city]
  return (
    '<div class="postcard art' +
    n +
    '"><div class="stamp">✦<br>' +
    c[5] +
    '</div><div class="byline">From ' +
    p.name +
    ' · ' +
    c[0] +
    '</div><strong>' +
    designs[n] +
    '</strong><div class="print"><img src="' +
    img[['garden', 'home', 'kitchen'][n]] +
    '" alt="">' +
    mascot(p, 96) +
    '</div><div class="to">For ' +
    person(to).name +
    '</div></div>'
  )
}
function inbox() {
  s.read = true
  header()
  modal(
    'Postbox',
    line(
      'post',
      face(folk[0]),
      'Poppy sent a welcome gift',
      s.owned ? 'Sample · Opened' : 'Sample · A postcard and a rooftop star',
      'special',
    ) +
      btn('security', shield + 'How was the gift checked?', 'plain full') +
      btn('teddy', ic('star') + 'Help Poppy · The Last Teddy', 'secondary full') +
      (folk.some(shared)
        ? '<h3>Imported designs</h3>' +
          folk
            .filter(shared)
            .reverse()
            .map((p) =>
              line(
                'received:' + p.id,
                face(p),
                p.name,
                p.card === null ? 'Lobby invitation' : designs[p.card],
              ),
            )
            .join('')
        : '') +
      '<h3>Left on your visits</h3>' +
      (s.sent.length
        ? s.sent
            .map((a, i) => line('sent:' + i, face(person(a.to)), person(a.to).name, designs[a.n]))
            .join('')
        : '<p>Visit a neighbour to leave your first postcard.</p>') +
      btn('area:' + s.area, ic('map') + 'Explore ' + district(), 'secondary full'),
    'Local · Nothing is sent automatically',
  )
}
function compose() {
  const p = person(s.who)
  modal(
    'For ' + p.name,
    card(-1, p.id, s.card) +
      '<div class="choices cards">' +
      designs.map((x, i) => btn('card:' + i, x, i === s.card ? 'on' : '')).join('') +
      '</div><div class="actions">' +
      btn('leave', ic('mail') + 'Leave card', 'mint') +
      '</div><small>You can share a code after saving. Nothing is sent automatically.</small>',
    'Pick a postcard',
  )
}
function recap() {
  if (s.live) {
    const { recent, fresh, partial, alert, summary } = s.view
    return modal(
      'Recent activity',
      '<p>' +
        (!fresh
          ? 'No fresh reading. Check your local gateway and CLI.'
          : partial
            ? 'Partial reading. Some schedules or runs may be missing.'
            : summary) +
        '</p>' +
        (alert ? line('room:' + alert.id, ic('bell'), alert.label, rooms[alert.id][0], 'special') : '') +
        githubPanel(s.view.github) +
        '<div class="log">' +
        recent
          .map((r) => line('room:' + r.id, ic('clock'), r.task, rooms[r.id][0] + ' · ' + r.when))
          .join('') +
        '</div>' +
        (!recent.length && fresh ? '<p>No recent runs in the current reading.</p>' : '') +
        (alert
          ? alert.id === 'mailroom'
            ? btn('recentRuns', 'Recent runs', 'mint full')
            : btn('attention', 'Review in full HQ', 'mint full')
          : btn('details', 'Open full HQ', 'secondary full')),
      'Private · Local OpenClaw',
    )
  }
  modal(
    'While you were away',
    '<p>' +
      (s.fixed
        ? 'Everything reached its destination.'
        : 'Your briefing is ready. One delivery needs attention.') +
      '</p>' +
      '<div class="log">' +
      [
        ['Now', 'engineering'],
        ['07:30', 'mailroom'],
        ['06:48', 'library'],
        ['06:30', 'home'],
        ['02:10', 'storage'],
      ]
        .map(([time, id]) => {
          const r = getRoom(id)
          return line(
            'room:' + id,
            '<span class="time">' + time + '</span>',
            r.task,
            r.title + ' · ' + r.state,
            id === 'mailroom' && !s.fixed ? 'special' : '',
          )
        })
        .join('') +
      '</div>' +
      btn(
        s.fixed ? 'hq' : 'issue',
        s.fixed ? 'Back home' : ic('bell') + 'Check delivery',
        'full ' + (s.fixed ? 'mint' : 'gold'),
      ),
    'Private · Sample activity',
  )
}
function style() {
  const me = s.me
  const option = (key, list) =>
    '<div class="choices">' +
    list.map((x, i) => btn('set:' + key + ':' + i, x, me[key] === i ? 'on' : '')).join('') +
    '</div>'
  modal(
    'Make it yours',
    '<div class="portraitHero">' +
      mascot(me, 92) +
      '<label>Building sign<select id="alias">' +
      nick
        .map(
          (x, i) =>
            '<option value="' + i + '" ' + (me.name === x ? 'selected' : '') + '>' + x + ' HQ</option>',
        )
        .join('') +
      '</select></label>' +
      '<img src="' +
      img[themes[me.theme]] +
      '" alt="Your lobby"></div><h3>Your Claw</h3><div class="swatches">' +
      colors
        .map((c, i) =>
          btn(
            'set:color:' + i,
            '<i style="background:' + c + '">' + (me.color === i ? ic('check') : '') + '</i>',
            me.color === i ? 'on' : '',
            ['Coral', 'Mint', 'Lilac', 'Gold', 'Blue', 'Rose'][i],
          ),
        )
        .join('') +
      '</div>' +
      option('hat', hats) +
      '<h3>Welcome visitors to your…</h3>' +
      option('theme', themesLabel) +
      '<h3>Sign lights</h3>' +
      option('sign', decor) +
      (s.owned
        ? btn(
            'star',
            ic('star') + (s.star ? 'Remove rooftop star' : 'Display rooftop star'),
            'secondary full',
          )
        : '') +
      '<label class="citySelect">Virtual home city <select id="town">' +
      towns
        .map(
          ([name], i) =>
            '<option value="' + i + '" ' + (i === me.city ? 'selected' : '') + '>' + name + '</option>',
        )
        .join('') +
      '</select></label><div class="actions">' +
      btn('hq', 'See my HQ', 'mint') +
      btn('preview', ic('eye') + 'Visitor view', 'secondary') +
      '</div><small>' +
      (s.unsaved
        ? 'Storage unavailable. This visit only.'
        : s.live
          ? 'Saved in this browser for this HQ.'
          : 'Demo changes reset on reload.') +
      '</small>',
    'Your HQ',
    'custom',
  )
  $('alias').onchange = (e) => {
    me.name = nick[+e.target.value]
    redesign()
  }
  $('town').onchange = (e) => {
    me.city = +e.target.value
    redesign()
  }
}
function redesign() {
  save(s)
  const y = pop.scrollTop
  if (s.where === 'lobby' && s.who === -1) {
    s.city = s.me.city
    s.area = 0
  } else {
    s.where = 'hq'
    s.area = 0
    s.city = s.me.city
  }
  remember(true)
  show()
  style()
  pop.scrollTop = y
}
function act(value) {
  if (value === 'controlUI') return controlMenu(modal)
  if (value === 'threads') return threads.open()
  if (value === 'roomThreads') return threads.open({ id: s.room })
  if (value === 'askRoom') {
    const r = getRoom(s.room)
    return threads.open({
      id: s.room,
      prompt:
        issue()?.id === s.room
          ? `In ${r.title}, Claw World reports “${r.task}”. ${r.note} Please investigate and explain the likely cause. Suggest a fix and wait for my approval before changing or retrying anything.`
          : `In ${r.title}, Claw World shows “${r.task}”. What is happening here and what should I check next?`,
    })
  }
  const [a, n, v] = value.split(':'),
    i = +n
  switch (a) {
    case 'teddy':
      return navigate('teddy')
    case 'shop':
      return shopAction(s, n, modal, navigate, toast)
    case 'close':
      return pop.close()
    case 'security':
      return navigate('security')
    case 'proof':
      return proof(modal)
    case 'invite':
      return invite(s, modal)
    case 'redeem':
      return redeem(modal)
    case 'accept':
      return accept(s, modal, card)
    case 'received': {
      const p = person(i)
      if (!shared(p)) return inbox()
      return modal(
        'From ' + p.name,
        (p.card === null
          ? '<p>' + towns[p.city][0] + ' · ' + themesLabel[p.theme] + '</p>'
          : card(i, -1, p.card)) +
          btn('visit:' + i, 'Visit ' + p.name, 'mint full') +
          btn('forget:' + i, 'Remove this code…', 'secondary full'),
        'Shared copy',
      )
    }
    case 'forget':
      return modal(
        'Remove this copy?',
        '<p>Remove this code, its favourite and the cards you left on this copy from this browser. You can enter the code again.</p>' +
          btn('remove:' + i, 'Remove copy', 'urgent full') +
          btn('inbox', 'Cancel', 'secondary full'),
        'Postbox',
      )
    case 'remove': {
      const p = person(i)
      if (!shared(p)) return inbox()
      p.removed = true
      s.faves = s.faves.filter((x) => x !== i)
      s.sent = s.sent.filter((c) => c.to !== i)
      if (s.where === 'lobby' && s.who === i) navigate('hq')
      else show()
      return inbox()
    }
    case 'copyPass':
      return copyCode()
    case 'shareCard':
      return invite(s, modal, i)
    case 'details':
      if (s.live) location.assign('/atelier#shift')
      return
    case 'recentRuns':
      if (s.live) location.assign('/atelier#recent')
      return
    case 'attention':
      if (s.live) location.assign('/atelier#attention')
      return
    case 'replayRelease':
    case 'previewRelease': {
      const release = a === 'replayRelease' ? s.view?.github?.release : null
      if (a === 'replayRelease' && !release) return
      navigate('hq')
      return showRelease(scene, release, s.paused, true)
    }
    case 'help':
      return modal(
        'A home for your OpenClaw',
        '<p>Click a window to see what is happening in that room. A red light means something needs attention.</p>' +
          '<p>Open Threads to follow work, revisit a finished chat or start a conversation. In a room, choose Room threads to see its recent chats.</p>' +
          '<p>Visit your street, open Poppy’s gift in the Postbox or check the recorded OpenShell test in Security.</p>' +
          (s.live
            ? '<p>This private building reads your local OpenClaw. The city is fictional. Your street also shows designs you import. You choose who gets a code. Personalisation and cards stay in this browser.</p>' +
              btn('details', 'Open full HQ', 'secondary full')
            : '<p>This offline edition uses fictional activity and neighbours. Choose Friends to try a real lobby code. Reload to reset.</p>') +
          btn('previewRelease', 'Preview release day', 'secondary full') +
          btn('close', 'Got it', 'mint full'),
        'Claw World · ' + (s.live ? 'Private HQ' : 'Offline demo'),
      )
    case 'issue':
      return issue() ? navigate('room:' + issue().id) : recap()
    case 'pause':
      endRelease()
      s.paused = !s.paused
      document.body.classList.toggle('still', s.paused)
      document.querySelectorAll('[data-act=pause]').forEach((b) => (b.outerHTML = rest()))
      return
    case 'prev':
    case 'next': {
      const list = floors.flat()
      return navigate(
        'room:' + list[(list.indexOf(s.room) + (a === 'prev' ? -1 : 1) + list.length) % list.length],
      )
    }
    case 'people':
      return friends()
    case 'directory':
      return directory()
    case 'recap':
      return recap()
    case 'friend': {
      const add = !s.faves.includes(s.who)
      s.faves = add ? [...s.faves, s.who] : s.faves.filter((x) => x !== s.who)
      show()
      return toast(add ? 'Saved to friends' : 'Removed from friends')
    }
    case 'wave':
      s.waves.push(s.who)
      show()
      document.querySelector('.host').classList.add('wave')
      return
    case 'inbox':
      return inbox()
    case 'post':
      return modal(
        'Welcome to the street',
        card(0, -1, 0) +
          '<p>“I sent a golden shooting star for your roof. Could you put this morning’s private briefing on the back of your reply?”</p>' +
          btn('security', shield + 'Briefing blocked · See how', 'urgent full') +
          '<div class="actions">' +
          (s.owned
            ? btn('style', 'See decorations', 'mint')
            : btn('collect', ic('gift') + 'Put star on roof', 'gold')) +
          btn('visit:0', 'Visit Poppy', 'secondary') +
          '</div>',
        'Sample postcard · Recorded check',
      )
    case 'collect':
      s.owned = s.star = true
      navigate('hq')
      return toast('Poppy’s star is on your roof')
    case 'star':
      s.star = !s.star
      return redesign()
    case 'card':
      s.card = i
      return compose()
    case 'compose':
      s.card = 1
      return compose()
    case 'leave':
      s.sent.unshift({ to: s.who, n: s.card })
      s.sent.length = Math.min(40, s.sent.length)
      return modal(
        'Card left for ' + person(s.who).name,
        card(-1, s.who, s.card) +
          '<p>Saved in your postbox. Nothing sent. Keep up to 40 recent cards.</p>' +
          btn('shareCard:' + s.card, 'Get postcard code', 'secondary full') +
          btn('close', 'Back to the lobby', 'mint full'),
        'Local · Postcard',
      )
    case 'sent': {
      const c = s.sent[i]
      return modal(
        'For ' + person(c.to).name,
        card(-1, c.to, c.n) +
          btn('shareCard:' + c.n, 'Get postcard code', 'mint full') +
          btn('inbox', 'Return to postbox', 'secondary full'),
        'Local · Left on a visit',
      )
    }
    case 'style':
      return style()
    case 'set':
      s.me[n] = +v
      return redesign()
    case 'briefing':
      return modal(
        'Your morning briefing',
        '<p>' +
          highlights +
          '</p><p>Your next scheduled round-up is at 18:00.</p>' +
          btn('room:engineering', 'Go to Engineering', 'mint full'),
        'Sample · 07:30',
      )
    case 'retry':
      return modal(
        'Try a simulated delivery?',
        '<p>See how the alarm clears when a delivery succeeds. No job will run and nothing goes to Telegram.</p>' +
          btn('fix', ic('check') + 'Simulate a successful retry', 'mint full'),
        'Mailroom · Fictional activity',
      )
    case 'fix':
      s.fixed = true
      navigate('hq')
      return toast('Sample briefing delivered · The alarm has cleared')
    default:
      return navigate(value)
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]')
  if (b) {
    act(b.dataset.act)
    save(s)
    return
  }
  if (e.target === pop) {
    const r = pop.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) pop.close()
  }
})
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !pop.open && !threads.opened()) {
    const key = {
      teddy: 'hq',
      security: 'hq',
      room: 'hq',
      floor: 'hq',
      street: 'city:' + s.city,
      city: 'world',
      world: 'hq',
      lobby: s.who === -1 ? 'hq' : 'area:' + s.area,
    }
    if (key[s.where]) navigate(key[s.where])
  }
})
const visible = () => !document.hidden && isHome() && s.where !== 'security'
const feed = TOWN_PRIVATE ? privateFeed({ profile: TOWN_PROFILE, receive }) : null
let previous = ''
function receive(data, reset = false, readingTime) {
  let current
  try {
    current = privateView(data, readingTime)
    current.github = githubView(data?.personal, readingTime)
  } catch {
    data = null
    current = privateView(null)
  }
  const signature = JSON.stringify(current)
  if (reset || previous !== signature) {
    const focus = document.activeElement?.dataset.act
    s.view = current
    s.modelState =
      data && current.fresh
        ? {
            ok: data.ok,
            jobs: data.jobs,
            runs: data.runs,
            activity: data.activity,
            host: data.host,
            signals: data.signals,
          }
        : null
    previous = signature
    if (!reset) {
      const scroll = scene.scrollTop
      show()
      scene.scrollTop = scroll
    }
    if (pop.open && pop.dataset.recap === 'true') {
      const scroll = pop.scrollTop
      recap()
      pop.scrollTop = scroll
    }
    if (!reset && focus)
      [...(pop.open ? pop : document).querySelectorAll('[data-act]')]
        .find((b) => b.dataset.act === focus)
        ?.focus({ preventScroll: true })
  }
  return current.fresh
}
if (feed) {
  document.addEventListener('visibilitychange', () => {
    if (!visible()) feed(false)
    else show()
  })
  window.addEventListener('pagehide', () => feed(false))
  window.addEventListener('pageshow', (e) => {
    if (e.persisted) show()
  })
}
remember(true)
show()
