import { claw, neighbourhood, tile, ellipse, line, slab, poly, tree, lamp } from '../../world/client/city.js'
import { circle, clamp, seed, halo } from '../../world/client/atlas.js'
import { publicPlot } from './living-data.js'

export const tones = ['#ff8b5a', '#8bdff8', '#cbadff', '#8df6ce', '#ff96ad']
// Fictional neighbours are an offline illustration only. They don't exist in a private installation.
export const samplePlots = [
  { alias: 'Luna', slot: 1, style: 0, tint: 2, offset: 7 },
  { alias: 'Moss', slot: 2, style: 2, tint: 3, offset: null },
  { alias: 'Kite', slot: 8, style: 2, tint: 4, offset: -5 },
  { alias: 'Echo', slot: 7, style: 0, tint: 1, offset: 4 },
]
export function simulatedNeighbour(n, hour) {
  if (n.copied || n.offset === null) return null
  const local = (hour + n.offset + 24) % 24
  return local < 6 || local > 21 ? 0 : 1
}
// Workers have places in the building. Their positions derive from counts alone.
function workstation(c, x, y, i, t, helper, hat, small) {
  c.save()
  c.translate(x, y)
  if (small) c.scale(0.82, 0.82)
  const f = t * (1.21 + i * 0.18) + i * 4.1,
    accent = helper ? '#75eaff' : '#ffb069'
  c.fillStyle = '#081e31'
  c.beginPath()
  c.roundRect(-16, -23, 32, 24, 4)
  c.fill()
  c.strokeStyle = '#fff0cb'
  c.lineWidth = 0.8
  c.stroke()
  line(c, accent, 1.2, -12, -21, 12, -21)
  halo(c, 0, -9, 21, accent, 0.23 + 0.12 * Math.sin(f))
  slab(c, 0, -1, 17, 2, '#7d5850', '#392c3c', '#8e6d5d')
  const sway = Math.sin(f) * Math.max(0, Math.sin(f * 0.73)) * 3.2
  const dx = x > 0 ? 4 : -4
  claw(
    c,
    dx + sway,
    -2,
    t * (0.56 + i * 0.087) + i * 6.6,
    1.01,
    helper ? '#52dfee' : '#ff5839',
    helper ? i % 3 : hat,
  )
  c.translate(-dx * 1.75, -3)
  c.fillStyle = '#102840'
  c.fillRect(-7, -7, 14, 10)
  c.fillStyle = accent
  c.fillRect(-5, -5, 10, 6)
  c.fillStyle = '#123452'
  c.fillRect(-4, -4, 5 + 2 * Math.sin(f * 2), 1)
  c.fillRect(-4, -2, 3, 1)
  line(c, '#e1bd8d', 1.5, -8, 3, 8, 3)
  c.restore()
}
function cat(c, x, y, t, coat, pet) {
  c.save()
  c.translate(x, y)
  ellipse(c, 0, 1, 11, 3, '#021223aa')
  if (pet > 0) c.translate(0, -Math.abs(Math.sin(pet * 5)) * 4)
  c.lineCap = 'round'
  const col = ['#ffaf4f', '#fdf1cf', '#505c7a'][coat]
  line(c, '#182539', 5, 3, -3, 9, -5, 10 + Math.sin(t * 2) * 2, -11)
  line(c, col, 3, 3, -3, 9, -5, 10 + Math.sin(t * 2) * 2, -11)
  ellipse(c, 1, -3, 6, 4, col)
  c.translate(-3, -9 + Math.sin(t * 2) * 0.6)
  poly(c, col, -6, 0, -6, -7, 0, -2, 6, -7, 6, 0)
  ellipse(c, 0, 0, 6.3, 5, col)
  for (const d of [-1, 1]) circle(c, 2.55 * d, -0.4, 1.1, coat === 2 ? '#ffdf7e' : '#0d1828')
  ellipse(c, 0, 2, 2.1, 1.3, '#fff2cd')
  if (pet > 0) {
    c.translate(0, -13 - (1.6 - pet) * 5)
    poly(c, '#ff5f72', 0, 3, -6, -3, -5, -7, -2, -7, 0, -5, 2, -7, 5, -7, 6, -3)
  }
  c.restore()
}
export function makeStreet(canvas, visitors, select) {
  const c = canvas.getContext('2d', { alpha: false })
  let art,
    width,
    height,
    ratio,
    scale = 1,
    x = 0,
    y = 0,
    focus = 0,
    curX = 0,
    curY = 0,
    curZ = 1,
    targetZ = 1,
    drag,
    targets = [],
    data = [],
    last = '',
    views = []
  let petUntil = 0,
    hover = -1,
    pendingJump = false
  function resize() {
    width = canvas.clientWidth
    height = canvas.clientHeight
    ratio = Math.min(devicePixelRatio, 2)
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function prepare(design) {
    const home = publicPlot({ slot: 0, ...design })
    const pop = [home, ...visitors.map(publicPlot)]
    art = neighbourhood({ key: 0, loc: [0, 51] }, pop)
    for (const p of art.tiles) {
      if (p.kind !== 'park' || p.fair) continue
      const variation = (p.i * 3 + p.j * 2 + 32) % 4
      if (variation === 0) continue
      const ctx = document.createElement('canvas')
      ctx.width = p.art.width
      ctx.height = p.art.height
      const g = ctx.getContext('2d')
      g.drawImage(p.art, 0, 0)
      g.scale(2, 2)
      g.translate(95, 200)
      slab(g, 0, -9, 78, 2, '#1f5051', '#184252', '#236456')
      const random = seed(321 + p.i * 41 + p.j * 19)
      if (variation === 1) {
        for (let j = -2; j < 3; j++)
          for (let k = -1; k <= 1; k++) {
            const a = j * 20,
              b = k * 13
            tree(g, a + b, b * 0.64 - a * 0.22 - 6, 20 + random() * 30)
          }
      } else if (variation === 2) {
        slab(g, 0, -11, 57, 2, '#765352', '#543635', '#c99868')
        for (const side of [-1, 1]) {
          const x = side * 22
          slab(g, x, -18, 20, 10, '#8b5337', '#494152', '#ffd993')
          for (let j = -1; j <= 1; j++) circle(g, x + 7 * j, -18, 3, j ? '#ff6651' : '#fff09a')
          for (const dx of [-16, 16]) line(g, '#ffe3a0', 2, x + dx, -33, x + dx, -17)
          slab(g, x, -36, 23, 3, '#ffe5a0', '#c89369', side === 1 ? '#ee6947' : '#48bdab')
          for (let k = -1; k < 2; k++)
            line(g, '#ffeecc', 4, x + k * 7 - 9, -41 + k * 3.5, x + k * 7 + 9, -32 + k * 3.5)
        }
        lamp(g, 0, 12)
      } else {
        line(g, '#cfaa7a', 8, -41, 11, 40, -28)
        for (const side of [-1, 1]) {
          tree(g, side * 22, -9 + side * 6, 37)
          tree(g, side * 38, -9 + side * 5, 29)
          lamp(g, side * 6, -11 - side * 8)
        }
      }
      p.art = ctx
    }
    views = pop.map((n) => art.tiles.find((p) => p.resident === n))
    for (const p of views) {
      p.stages = []
      for (let i = 0; i < 3; i++) {
        p.stages.push(tile({ ...p, dim: i === 1, dark: i === 0 }, seed(763 + p.i * 31 + p.j * 13)))
      }
    }
    // Town traffic is ambient scenery. Only the named plots have readings.
  }
  const hit = (a, b) =>
    targets.findLast((t) => Math.abs(a - t.x) <= t.w / 2 && Math.abs(b - t.y) <= t.h / 2)?.id ?? -1
  function jump(id, zoom = 1) {
    focus = id
    const p = views[id]
    pendingJump = !p
    x = p?.x || 0
    y = p?.y || 0
    targetZ = zoom
  }
  function magnify(factor) {
    targetZ = clamp(targetZ * factor, 0.59, 2.05)
  }
  const local = (e) => {
    const r = canvas.getBoundingClientRect()
    return [e.clientX - r.x, e.clientY - r.y]
  }
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary) return
    const [a, b] = local(e)
    drag = { a, b, originX: x, originY: y, id: e.pointerId }
    canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove = (e) => {
    const [a, b] = local(e)
    if (!drag) {
      hover = hit(a, b)
      canvas.style.cursor = hover < 0 ? 'grab' : 'pointer'
      return
    }
    if (drag.id !== e.pointerId) return
    if (Math.hypot(a - drag.a, b - drag.b) > 5) drag.moved = true
    if (!drag.moved) return
    canvas.style.cursor = 'grabbing'
    x = clamp(drag.originX - (a - drag.a) / scale, -420, 420)
    y = clamp(drag.originY - (b - drag.b) / scale, -195, 200)
  }
  canvas.onpointercancel = () => (drag = null)
  canvas.onpointerup = (e) => {
    if (!drag || e.pointerId !== drag.id) return
    const id = drag.moved ? -1 : hit(...local(e))
    drag = null
    canvas.style.cursor = 'grab'
    if (id === 100) petUntil = performance.now() + 1600
    else if (id >= 0) select(id)
  }
  canvas.onwheel = (e) => {
    if (e.ctrlKey) return
    e.preventDefault()
    magnify(e.deltaY > 0 ? 0.91 : 1.1)
  }
  function frame({ stamp, reading, publicView, design, still, t, dt, dock, hour }) {
    const key =
      design.alias +
      '-' +
      design.style +
      '-' +
      design.tint +
      '-' +
      visitors.map((v) => v.code || v.alias).join('.')
    if (last !== key) {
      last = key
      prepare(design)
      if (pendingJump) jump(focus, targetZ)
    }
    if (!width || !height) return
    const u = still || drag ? 1 : 1 - Math.exp(-dt * 8)
    curX += (x - curX) * u
    curY += (y - curY) * u
    curZ += (targetZ - curZ) * u
    const safe = height - dock,
      median = Math.max(0, safe * 0.5) + 14
    const base = clamp(Math.min(Math.max(Math.min(width / 305, 1.3), width / 758), safe / 288), 0.72, 1.92)
    scale = curZ * base
    const offset = views[focus]?.levels * 7 || 37
    const camera = {
      x: curX,
      y: curY - offset + (height * 0.51 - median) / scale,
      k: scale / clamp(width / 580, 0.68, 1),
    }
    const X = width * 0.5 - curX * scale,
      Y = height * 0.51 - camera.y * scale
    data = views.map((p, id) => {
      const count = id
        ? simulatedNeighbour(visitors[id - 1], hour)
        : publicView || !reading
          ? null
          : reading.sessions + reading.helpers
      p.art = p.stages[count === null ? 1 : count === 0 ? 0 : id || count > 1 ? 2 : 1]
      return { count, waiting: !id && !publicView && reading && reading.waiting }
    })
    c.setTransform(ratio, 0, 0, ratio, 0, 0)
    art.draw(c, width, height, t, camera, null, views[focus], true, { quiet: true, clean: true, time: stamp })
    targets = []
    for (const [id, p] of views.entries()) {
      const a = X + p.x * scale,
        b = Y + p.y * scale,
        dh = p.levels * 17
      if (a < -145 * scale || a > width + 145 * scale || b < -60 || b - dh * scale > height) continue
      const { count, waiting } = data[id],
        col = tones[p.tint]
      const shine = waiting ? '#ffac62' : count ? '#92ffdf' : '#9ebacf'
      targets.push({ id, x: a, y: b - (dh / 2 + 3) * scale, w: 119 * scale, h: (dh + 55) * scale })
      c.save()
      c.translate(a, b)
      c.scale(scale, scale)
      if (id === focus || hover === id) line(c, id === focus ? '#ffe397' : col, 2.7, -84, -4, 0, 37, 84, -4)
      if (count) {
        for (const side of [-1, 1])
          halo(c, side * 26, -dh * 0.5, 39, col, 0.13 + 0.06 * Math.sin(t * 2 + side))
        // The first ordinary session walks by the door. One station per additional worker.
        const walker = id || reading.sessions > 0
        const seats = id ? 0 : Math.min(count - Number(walker), p.home ? 6 : 4)
        for (let i = seats - 1; i >= 0; i--) {
          const side = i % 2 ? 1 : -1,
            level = Math.floor(i / 2)
          const h = p.home ? 2 - level * 34 : 2 - level * 23
          workstation(
            c,
            side * (p.home ? 33 : 27),
            h,
            i,
            t,
            i + Number(walker) >= reading.sessions,
            design.hat,
            !p.home,
          )
        }
        if (walker) {
          const f = t * 0.66 + id * 2.2
          const xx = waiting ? 0 : Math.sin(f) * 19 + 7 * Math.sin(f * 2.31)
          const yy = 38 - 0.47 * Math.abs(xx) + 2 * Math.sin(f * 3.1)
          halo(c, xx, yy - 7, 22, '#ffbb58', 0.44)
          claw(c, xx, yy, t * (0.65 + 0.15 * Math.sin(f * 0.04)) + id, 1.46, '#ff5839', id ? 2 : design.hat)
        }
      }
      const coat = id ? visitors[id - 1].cat : design.cat
      if (coat < 3) {
        const xx = 52 + Math.cos(t * 0.54) * 3,
          yy = 38 - 0.47 * xx
        cat(
          c,
          xx,
          yy,
          t,
          coat,
          id || petUntil < performance.now() ? 0 : still ? 1.26 : (petUntil - performance.now()) / 1000,
        )
        if (!id)
          targets.push({
            id: 100,
            x: a + xx * scale,
            y: b + (yy - 7) * scale,
            w: Math.max(30, 24 * scale),
            h: Math.max(30, 22 * scale),
          })
      }
      if (!id && reading?.queued && !publicView) {
        for (let i = 0; i < Math.min(3, reading.queued); i++) {
          const xx = -44 - i * 9,
            yy = 36 - 0.47 * Math.abs(xx)
          slab(c, xx, yy - 6, 5, 6, '#386f9e', '#203c72', '#a6e1ff')
          line(c, '#fffada', 1, xx - 2, yy - 7, xx + 2, yy - 5, xx + 2, yy)
        }
      }
      if (waiting) {
        const cy = -dh - 32
        const pulse = still ? 0.75 : 0.57 + 0.43 * Math.sin(t * 4)
        halo(c, 28, cy, 36, '#ff5e2a', pulse)
        circle(c, 28, cy, 5, '#ff683e')
        circle(c, 28, cy, 2.7, '#fff4b7')
        halo(c, 0, 19, 28, '#ff6018', pulse)
      }
      c.restore()
      const name = p.resident.alias + (id === 0 && !publicView && !waiting && count !== null ? ' · You' : '')
      const tag =
        id && visitors[id - 1].copied
          ? 'Saved design'
          : waiting
            ? 'Needs you'
            : count === null
              ? id || publicView
                ? 'Checked in'
                : 'No reading'
              : !id && count > (p.home ? 6 : 4) + Number(reading.sessions > 0)
                ? count + ' active'
                : ''
      const label = tag ? name + ' · ' + tag : name
      const size = width < 570 ? 12 : 14
      c.font = '800 ' + size + 'px DM'
      const w = c.measureText(label).width + 34,
        h = size + 15
      const anchor = b - (dh + (p.home ? 54 : 44)) * scale
      const belowMenu = a - w / 2 < (width < 780 ? 245 : 300)
      const clearance = belowMenu ? (width < 780 ? 65 : 80) : 23
      const top = clamp(anchor - 18, clearance, height - 23)
      if (
        (a - w / 2 < 1 ||
          a + w / 2 > width - 1 ||
          (belowMenu && anchor < clearance - 2) ||
          (a + w / 2 > width - 66 && top < 218) ||
          (Math.abs(a - width * 0.5) < 170 && top < 68 && id !== 0)) &&
        id !== focus
      )
        continue
      c.save()
      c.translate(a, top)
      line(c, '#e4f7ff9e', 1, 0, h * 0.5, 0, Math.max(h * 0.5 + 4, anchor - top + 3))
      c.beginPath()
      c.roundRect(-w / 2, -h / 2, w, h, 9)
      c.fillStyle = id === focus ? '#ffdd9a' : '#071b2df7'
      c.fill()
      c.strokeStyle = id === focus ? '#ffdc8b' : col
      c.lineWidth = 1.2
      c.stroke()
      circle(c, 12 - w / 2, 0, 3.6, id === focus ? '#a44425' : shine)
      c.fillStyle = id === focus ? '#132441' : '#fff4e5'
      c.textBaseline = 'middle'
      c.textAlign = 'center'
      c.fillText(label, 5, 0.5)
      c.restore()
      targets.push({ id, x: a, y: top, w, h })
    }
  }
  return { frame, jump, magnify }
}
