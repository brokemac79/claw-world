import { img, $, ic, btn, ib, mascot, colors, towns, rooms, levels, floors, faces, folk } from './data.js'
import { atlas, clamp, seed, halo, circle } from 'cw/world/client/atlas.js'
import { neighbourhood, claw, tree, line } from 'cw/world/client/city.js'
import { printedStreet } from 'cw/hq/atelier/winter-print.js'
import { T } from 'cw/hq/loft/kit.js'
import { ground, evidence } from 'cw/hq/loft/rooms.js'
import { annex } from 'cw/hq/loft/wings.js'
import { buildRoom } from 'cw/hq/loft/room.js'
import { toyShop } from './toyshop.js'
export function shopView(s, step) {
  const canvas = $('shopArt').querySelector('canvas')
  const dispose = toyShop(
    canvas,
    (draw) => loop(s, draw),
    step,
    () => s.paused,
  )
  if (dispose) cleanup = dispose
  else canvas.parentElement.classList.add('flatShop')
}
const preload = (k) => {
  const im = new Image()
  im.src = img[k]
  return im
}
const plate = preload('plate'),
  sheet = preload('sheet')
const ready = Promise.all([plate.decode(), sheet.decode(), document.fonts.ready])
let cleanup = () => {},
  token = 0
export const clear = () => {
  token++
  cleanup()
  cleanup = () => {}
}
function loop(s, draw, rate = 30) {
  let id = token,
    last = 0,
    t = 0
  const play = (ms) => {
    if (id !== token) return
    requestAnimationFrame(play)
    if (document.hidden || ms - last < 1000 / rate) return
    if (!s.paused && !$('pop').open) t += Math.min(100, ms - last) / 1000
    last = ms
    draw(t)
  }
  requestAnimationFrame(play)
}
function surface(el) {
  const c = el.getContext('2d', { alpha: false })
  return (cb) => {
    const d = Math.min(devicePixelRatio, 1.8),
      w = el.clientWidth,
      h = el.clientHeight
    if (!w || !h) return
    if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
      el.width = Math.round(w * d)
      el.height = Math.round(h * d)
    }
    c.setTransform(d, 0, 0, d, 0, 0)
    return cb(c, w, h, d)
  }
}
function drag(el, move, click) {
  let initial, old, moved
  el.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    initial = old = [e.clientX, e.clientY]
    moved = false
    el.setPointerCapture(e.pointerId)
  }
  el.onpointermove = (e) => {
    if (!old || !e.isPrimary) return
    if (Math.hypot(e.clientX - initial[0], e.clientY - initial[1]) > 4) moved = true
    if (moved) {
      move(e.clientX - old[0], e.clientY - old[1])
      old = [e.clientX, e.clientY]
    }
  }
  el.onpointerup = (e) => {
    if (!moved && old) click?.(e.offsetX, e.offsetY)
    old = null
  }
  el.onpointercancel = () => (old = null)
}
export function building(s) {
  const scene = $('house'),
    under = $('under'),
    entries = new Map()
  for (const id of Object.keys(rooms)) {
    const tile = $('bay-' + id)
    entries.set(id, { c: { design: id, id }, tile })
  }
  const art = printedStreet(plate, sheet, { faces, letters: ['', 'G', '1', 'R'] }, entries, scene, {
    name: '',
  })
  const id = token
  let w,
    h,
    scale,
    centre,
    zoom = 1,
    pan = 0
  function arrange() {
    if (token !== id) return
    const W = scene.clientWidth,
      H = scene.clientHeight
    if (!W || !H) return
    scale = Math.min(W / 92, H / 57) * zoom
    w = Math.max(W, scale * 93)
    h = Math.max(H, scale * 59)
    centre = (W - w) / 2 + pan
    const top = (H - h) / 2
    Object.assign($('frame').style, {
      width: w + 'px',
      height: h + 'px',
      top: top + 'px',
      left: centre + 'px',
    })
    $('frame').style.setProperty('--unit', scale + 'px')
    const d = Math.min(2, devicePixelRatio + 0.35)
    under.width = w * d
    under.height = h * d
    const c = under.getContext('2d')
    c.setTransform(d, 0, 0, d, 0, 0)
    art.arrange(w, h)
    art.paint(c, w, h, false)
    const bright = ['#ffe198', '#90f5e0', '#ff9b81'][s.me.sign]
    const signY = h / 2 - 11.4 * scale
    c.save()
    c.translate(w / 2, signY)
    c.scale(scale / 10, scale / 10)

    c.shadowColor = bright
    c.shadowBlur = 6
    c.fillStyle = bright
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 30px Space'
    c.fillText(s.me.name.toUpperCase() + ' HQ', 25, 2, 151)
    c.restore()
    for (const [k, e] of entries) {
      const a = e.tile.style
      a.fontSize = Math.min(14, Math.max(8, scale * 1.03)) + 'px'
    }
    const bay = (k) => entries.get(k).tile.getBoundingClientRect()
    const root = $('frame').getBoundingClientRect()
    for (const [marker, k] of [
      ['where', s.threadRoom ?? s.view?.focus ?? 'engineering'],
      ['issue', s.view?.alert?.id ?? 'mailroom'],
    ]) {
      const tip = $(marker)
      if (!tip) continue
      const r = bay(k)
      tip.style.left = r.x - root.x + r.width * 0.5 + 'px'
      tip.style.top = r.y - root.y + r.height * 0.23 + 'px'
    }
    const ornament = $('ornament')
    if (ornament) {
      ornament.style.left = w / 2 + scale * 6.35 + 'px'
      ornament.style.top = Math.max(signY - 9.9 * scale, (h - H) * 0.5 + 28) + 'px'
    }
    scene.classList.add('loaded')
  }
  let loaded = false
  ready.then(() => {
    if (token !== id) return
    loaded = true
    arrange()
  })
  const obs = new ResizeObserver(() => {
    if (loaded) arrange()
  })
  obs.observe(scene)
  const zoomTo = (z) => {
    zoom = clamp(z, 1, 1.6)
    pan = 0
    arrange()
  }
  $('near').onclick = () => zoomTo(zoom + 0.22)
  $('far').onclick = () => zoomTo(zoom - 0.22)
  drag(under, (dx) => {
    pan = clamp(pan + dx, -(w - scene.clientWidth) / 2, (w - scene.clientWidth) / 2)
    $('frame').style.left = (scene.clientWidth - w) / 2 + pan + 'px'
  })
  const rnd = seed(823)
  $('air').innerHTML = Array.from(
    { length: 64 },
    () =>
      '<i style="left:' +
      rnd() * 100 +
      '%;--z:' +
      (rnd() * 2 + 1) +
      'px;animation-duration:' +
      (rnd() * 10 + 8) +
      's;animation-delay:-' +
      rnd() * 20 +
      's"></i>',
  ).join('')
  cleanup = () => {
    obs.disconnect()
    art.dispose()
  }
}
const cfg = [...ground, ...annex]
let renderer,
  can,
  no3d = false
export function roomView(s, which) {
  const id = token
  let room,
    angle = 0.16,
    tilt = 0.4,
    zoom = 1,
    changed = true,
    prevT = -1
  const box = $('model')
  const config = cfg.find((k) => k.id === which)
  if (no3d) return
  function pose() {
    if (!room || !box.clientHeight) return
    room.inspect(angle, tilt, zoom, 0, 0, box.clientWidth / box.clientHeight)
    changed = true
  }
  const fallback = () => {
    no3d = true
    can?.remove()
    box.classList.remove('active')
    $('orbit').hidden = true
  }
  cleanup = () => {
    can?.remove()
    if (room) room.dispose()
  }
  document.fonts.ready.then(() => {
    if (id !== token) return
    try {
      if (!renderer) {
        can = document.createElement('canvas')
        const context = can.getContext('webgl2', { antialias: true, alpha: true })
        if (!context) {
          fallback()
          return
        }
        renderer = new T.WebGLRenderer({ canvas: can, context, alpha: true, antialias: true })
        renderer.shadowMap.enabled = true
        renderer.shadowMap.type = T.PCFShadowMap
        renderer.setClearColor(0x000000, 0)
      }
      box.append(can)
      room = buildRoom(can, null, config, renderer)
      const reading = s.view?.rooms[which]
      const a = reading ? reading.mode === 'running' : which === 'agents' || which === 'engineering'
      const mode = reading
        ? reading.mode
        : which === 'mailroom' && !s.fixed
          ? 'not-delivered'
          : a
            ? 'running'
            : which === 'mailroom'
              ? 'delivered'
              : 'idle'
      const snapshot = s.live
        ? (s.modelState ?? { ok: false, signals: {}, jobs: [], runs: [] })
        : {
            ok: true,
            signals: {},
            activity: { sessions: 1, helpers: 2, staff: [], queued: 0 },
            jobs: [],
            runs: [],
            host: { ram: 47, load: 0.22 },
          }
      const data = evidence(config, snapshot, s.live && !s.view.fresh)
      data.active = reading ? reading.active : a ? 3 : 0
      data.status = mode
      data.label = rooms[which][1]
      if (which === 'mailroom') data.label = s.fixed ? 'Delivered' : 'Needs you'
      if (reading) data.label = reading.state
      room.update(mode, 'Claw', true, a, false, data)
      let w = 0,
        h = 0
      drag(can, (x, y) => {
        angle = clamp(angle - x * 0.007, -0.87, 0.87)
        tilt = clamp(tilt + y * 0.006, 0.17, 0.93)
        pose()
      })
      $('zoomRoom').onclick = () => {
        zoom = zoom > 1 ? 1 : 1.36
        $('zoomRoom').innerHTML = ic(zoom > 1 ? 'minus' : 'plus')
        pose()
      }
      $('resetRoom').onclick = () => {
        zoom = 1
        angle = 0.16
        tilt = 0.4
        $('zoomRoom').innerHTML = ic('plus')
        pose()
      }
      loop(
        s,
        (t) => {
          if (no3d) return
          try {
            if (box.clientWidth !== w || box.clientHeight !== h) {
              w = box.clientWidth
              h = box.clientHeight
              renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6))
              renderer.setSize(w, h, false)
              pose()
            }
            if (!w || !h || (prevT === t && !changed)) return
            room.draw(1e5 + t * 1000, { w, h }, changed)
            if (!box.classList.contains('active')) {
              box.classList.add('active')
              $('orbit').hidden = false
            }
            changed = false
            prevT = t
          } catch {
            fallback()
          }
        },
        25,
      )
    } catch {
      fallback()
    }
  })
}
export function earth(s) {
  const el = $('map'),
    paint = surface(el),
    world = atlas(el.getContext('2d'), true)
  let lon = -25,
    lat = 24,
    last = ''
  const dots = towns.map((a, i) => $('pin' + i))
  drag(el, (dx, dy) => {
    lon -= dx * 0.28
    lat = clamp(lat + dy * 0.22, -65, 75)
  })
  loop(
    s,
    (t) =>
      paint((c, w, h) => {
        let key = [w, h, lon, lat].join()
        if (last === key) return
        last = key
        world.draw(w, h, t, lon, lat, 0, 0, null, false, true)
        world.overlay(({ proj, visible }) => {
          const used = []
          for (const [i, a] of towns.entries()) {
            const [x, y] = proj(a[1]),
              v = visible(a[1], 1.5)
            const pin = dots[i]
            pin.hidden = !v
            if (!v) continue
            const dx = i === 1 || i === 3 ? -1 : 1
            const pw = pin.offsetWidth
            let left = clamp(x + (dx < 0 ? -pw - 14 : 14), 7, w - pw - 7),
              top = clamp(y - 18, 9, h - 49)
            if (used.some((b) => Math.abs(top - b.top) < 40 && Math.abs(left - b.left) < pw + 8))
              top = clamp(top + 44, 0, h - 39)
            used.push({ left, top })
            pin.style.left = left + 'px'
            pin.style.top = top + 'px'
            const col = s.me.city === i ? '#ffbe63' : '#82f5d6'
            line(c, col, 1, x, y, left + pw / 2, top + 18)
            halo(c, x, y, 30, col, 0.7)
            circle(c, x, y, 5, col)
            circle(c, x, y, 9, col, 1)
          }
        })
      }),
    25,
  )
}
import { residents as streetResidents } from './residents.mjs'
export function neighbourhoodView(s, overview, visit) {
  const el = $('map'),
    paint = surface(el)
  const ci = s.city,
    area = s.area
  const list = streetResidents(folk, ci, area)
  const mine = s.me.city === ci && area === 0
  const plots = overview
    ? [0, 1, 2].map((a, i) => ({
        alias: towns[ci][a + 2],
        name: towns[ci][a + 2],
        slot: [0, 8, 7][i],
        idx: i,
        style: [1, 0, 2][i],
        tint: ([0, 2, 3][i] + ci) % 5,
      }))
    : [...(mine ? [s.me] : []), ...list].map((p, i) => ({
        alias: p.name + ' HQ',
        slot: [0, 1, 2, 8, 7][i],
        idx: p.id,
        p,
        style: p.id === -1 ? 1 : i > 2 ? 1 : [0, 2, 1, 0][p.id % 4],
        tint: p.id === -1 || p.code ? [0, 3, 4][p.sign] : ([4, 3, 2, 1][p.id % 4] + ci + area) % 5,
      }))
  const residents = plots.map((r) => ({ ...r, state: 'online', online: false }))
  const art = neighbourhood({ key: ci * 17 + area, loc: towns[ci][1] }, residents)
  const sites = residents.map((q) => art.tiles.find((x) => x.resident === q))
  const tags = sites
    .map(({ resident: r }) =>
      btn(
        (overview ? 'area:' : 'visit:') + r.idx,
        (overview ? ic('pin') : mascot(r.p, 33)) +
          '<span>' +
          r.alias +
          '<small>' +
          (overview
            ? r.idx === 0 && ci === s.me.city
              ? 'Your neighbourhood'
              : '4 neighbours'
            : r.idx === -1
              ? 'Home'
              : r.p.code
                ? 'Shared copy'
                : s.faves.includes(r.idx)
                  ? 'Friend'
                  : 'Visit lobby') +
          '</small></span>' +
          ic('next'),
        'floatLabel ' + (r.idx === -1 || (overview && !r.idx && ci === s.me.city) ? 'yours' : ''),
      ),
    )
    .join('')
  $('tags').innerHTML = tags
  const labels = [...$('tags').children]
  let z = 1,
    x = 0,
    y = 0,
    scale = 1,
    hits = [],
    selected = 0
  const centre = () => {
    x = 0
    y = 0
    z = 1
    selected = 0
  }
  const jump = (n) => {
    const p = sites[n]
    x = p.x
    y = p.y
    selected = n
  }
  $('near').onclick = () => (z = Math.min(z * 1.2, 1.95))
  $('far').onclick = () => (z = Math.max(z / 1.2, 0.66))
  $('centre').onclick = centre
  if ($('prevPlot')) {
    $('prevPlot').onclick = () => jump((selected + sites.length - 1) % sites.length)
    $('nextPlot').onclick = () => jump((selected + 1) % sites.length)
  }
  drag(
    el,
    (dx, dy) => {
      x = clamp(x - dx / scale, -400, 400)
      y = clamp(y - dy / scale, -130, 190)
    },
    (a, b) => {
      const hit = hits.find((v) => v.p.resident && Math.abs(v.x - a) < v.w / 2 && Math.abs(v.y - b) < v.h / 2)
      if (hit) visit((overview ? 'area:' : 'visit:') + hit.p.resident.idx)
    },
  )
  el.onwheel = (e) => {
    if (e.ctrlKey) return
    e.preventDefault()
    z = clamp(z * (e.deltaY > 0 ? 0.93 : 1.07), 0.66, 1.95)
  }
  loop(
    s,
    (t) =>
      paint((c, w, h, d) => {
        const narrow = w < 700
        const unit = overview ? Math.min(w / 1230, h / 684) : Math.min(w / 944, h / 390)
        scale =
          z *
          clamp(
            unit,
            overview ? (narrow ? 0.79 : 0.68) : narrow ? Math.min(1.55, h / 324) : 0.99,
            overview ? 1.12 : 1.95,
          )
        const cy = y - (overview ? 32 : 73)
        const camera = { x, y: cy, k: scale / clamp(w / 580, 0.68, 1) }
        hits = art.draw(c, w, h, t, camera, null, null, true, {
          quiet: true,
          clean: true,
          time: Date.UTC(2026, 11, 23, 1),
        })
        const X = w * 0.5 - x * scale,
          Y = h * 0.51 - cy * scale
        const prev = []
        const title = $('scene').querySelector('.placeTitle')
        const titleY = title.offsetTop + title.offsetHeight + 7
        sites.forEach((p, i) => {
          const r = p.resident,
            tag = labels[i]
          const left = X + p.x * scale,
            base = Y + p.y * scale
          const tx = left - tag.offsetWidth * 0.5,
            ty = base - (p.levels * 17 + 52) * scale - tag.offsetHeight
          const coversTitle =
            title.offsetWidth &&
            Math.abs(left - w / 2) < (title.offsetWidth + tag.offsetWidth) / 2 &&
            ty < titleY
          tag.style.left = tx + 'px'
          tag.style.top = Math.max(12, ty) + 'px'
          tag.style.visibility =
            coversTitle ||
            tx < -6 ||
            tx + tag.offsetWidth > w + 6 ||
            ty < -55 ||
            ty > h - 36 ||
            prev.some((q) => Math.abs(tx - q[0]) < tag.offsetWidth + 5 && Math.abs(ty - q[1]) < 55)
              ? 'hidden'
              : 'visible'
          if (tag.style.visibility === 'visible') prev.push([tx, ty])
          c.save()
          c.translate(left, base)
          c.scale(scale, scale)
          if (!overview) {
            const a = t * (0.57 + 0.107 * i) + p.phase,
              xx = Math.sin(a) * 30 + 3 * Math.cos(a * 3.35),
              yy = 37 - 0.48 * Math.abs(xx) + 2 * Math.cos(a * 1.33)
            claw(c, xx, yy, t * 0.65 + p.phase, 1.58, colors[r.p.color], r.p.hat % 3)
            if (r.idx === -1 ? s.star : r.p.star) drawStar(c, 24, -p.levels * 17 - 34, t)
          } else {
            for (let n = 0; n < 5; n++) {
              const a = t * 0.5 + i * 3 + n * 2
              circle(c, Math.cos(a * 1.4) * 32, 35 - Math.abs(Math.cos(a * 1.4)) * 15, 2.4, '#ffbb74')
            }
          }
          c.restore()
        })
      }),
    24,
  )
}
function drawStar(c, x, y, t) {
  halo(c, x, y, 30, '#ffbc43', 0.75 + 0.15 * Math.sin(t * 2))
  c.fillStyle = '#fff3a4'
  c.beginPath()
  for (let k = 0; k < 10; k++) {
    const a = (k * Math.PI) / 5,
      r = k % 2 ? 5 : 11
    c.lineTo(x + Math.sin(a) * r, y - Math.cos(a) * r)
  }
  c.closePath()
  c.fill()
}
