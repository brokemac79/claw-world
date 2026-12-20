// The illustrated renderer shares the ordinary deck, controls, alert routing
// and reading. Its artwork contains no simulated room names or activity.
import { printedStreet } from './winter-print.js'
import { definition, catalogue } from './catalogue.js'
import { daylight, elevation, lamps, storeys, streetHeight } from './house.js'

let sheet, winter, limited = false
export async function winterStreet() {
  return winter ??= load('/atelier/winter.webp').catch(() => null)
}

// A single sheet of neutral renders supplies the windows and replay cues.
// The caller owns the name, status and interaction for the actual instance.
export function miniature(pic, id) {
  const { i } = definition(id)
  const rows = Math.ceil(catalogue.length / 6)
  pic.setAttribute('aria-hidden', 'true')
  pic.style.backgroundSize = '600% ' + rows * 100 + '%'
  pic.style.backgroundPosition = (i % 6) * 20 + '% ' + (Math.floor(i / 6) / (rows - 1)) * 100 + '%'
}

export function makeRenderer(T, canvas = document.createElement('canvas'), options = {}) {
  if (limited) return null
  const attributes = { alpha: true, antialias: true, ...options }
  const context = canvas.getContext('webgl2', attributes)
  if (!context) {
    limited = true
    return null
  }
  return new T.WebGLRenderer({ canvas, context, ...attributes })
}

function load(path) {
  const image = new Image()
  image.src = document.documentElement.hasAttribute('data-offline') ? window.showroomArt[path] : path
  return image.decode().then(() => image)
}
export function illustrations() {
  return sheet ??= load('/atelier/windows.webp')
}
function detail(id) {
  if (!catalogue.some(d => d.id === id)) throw Error('Unknown illustration')
  return load('/atelier/thumbs/' + id + '.webp').catch(illustrations)
}

function drawRoom(c, art, id, x, y, w, h) {
  const i = definition(id).i
  const size = Math.min(w / 320, h / 208)
  const dest = [x + w / 2 - 160 * size, y + h / 2 - 104 * size, 320 * size, 208 * size]
  if (art.width === 1920) c.drawImage(art, i % 6 * 320, Math.floor(i / 6) * 208, 320, 208, ...dest)
  else c.drawImage(art, ...dest)
}
export async function roomPrint(out, id) {
  const art = await detail(id)
  out.width = 720
  out.height = 468
  drawRoom(out.getContext('2d'), art, id, 0, 0, 720, 468)
  out.classList.add('lit', 'illustration')
  return out
}

function skyline(c, w, h, day) {
  let seed = 73
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296
  const sky = c.createLinearGradient(0, 0, 0, h)
  for (const [at, color] of [
    [0, day ? '#72b3d0' : '#071327'], [.53, day ? '#ffdeb8' : '#284661'], [1, '#071322'],
  ]) sky.addColorStop(at, color)
  c.fillStyle = sky
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#fff5d4'
  if (!day) {
    for (let n = 0; n < 180; n++) c.fillRect(random() * w, random() * h * .47, 1.25, 1.25)
  }
  c.save()
  c.shadowColor = '#ffdc9a'
  c.shadowBlur = 38
  c.beginPath()
  c.arc(.86 * w, h * .16, Math.min(w, h) * .046, 0, 2 * Math.PI)
  c.fill()
  c.restore()
  const u = Math.max(.65, Math.min(w / 720, h / 540))
  for (const [n, tint] of ['#273e55', '#192d42', '#0d1c2f'].entries()) {
    for (let x = -22; x < w;) {
      const width = (46 + 72 * random()) * u
      const y = h * (.19 + .15 * n + .29 * random())
      c.fillStyle = tint
      c.fillRect(x, y, width, h - y)
      c.fillRect(x + width * .15, y - 16 * u, width * .58, 16 * u)
      c.fillStyle = '#070e1d66'
      c.fillRect(x + .65 * width, y, .35 * width, h - y)
      for (let i = x + 6 * u; i < x + width - 8 * u; i += 9 * u) {
        for (let j = y + 8 * u; j < .89 * h; j += 12 * u) {
          c.fillStyle = random() < .12 ? '#ffda915e' : random() < .6 ? '#558bb046' : '#04122055'
          c.fillRect(i, j, 5 * u, 6 * u)
        }
      }
      x += width + random() * 13 * u
    }
  }
  const fog = c.createLinearGradient(0, h * .54, 0, h)
  fog.addColorStop(0, '#06122000')
  fog.addColorStop(1, '#060f1f')
  c.fillStyle = fog
  c.fillRect(0, 0, w, h)
}

export function illustratedCity(art, entries, profile, extras, stateName, refresh, plate, wing, vista) {
  const printCity = plate && printedStreet(plate, art, wing, entries, vista, profile)
  const rooms = [...entries.values()].map(e => e.r)
  const rows = storeys(rooms)
  const height = streetHeight(rows.length)
  const house = document.createElement('canvas')
  const get = room => {
    const { tile, label } = entries.get(room.key)
    return { state: tile.dataset.state, caption: label.textContent }
  }
  let bounds, sig, selected, print

  function frame(w, h) {
    if (printCity) return printCity.arrange(w, h)
    const scale = Math.min(w / 1060, h / (height + 10))
    const x = (w - 1280 * scale) / 2, y = (h - height * scale) / 2
    bounds = { x, y, scale }
    for (const [i, { row }] of rows.entries()) {
      for (const [j, room] of row.entries()) {
        const left = j < 2
        const offset = 187 + (j % 2) * 215 + (left ? 0 : 496)
        const rise = (left ? offset - 174 : 670 - offset) * .21
        const item = entries.get(room.key)
        Object.assign(item.tile.style, {
          width: 196 * scale + 'px',
          height: 128 * scale + 'px',
          left: x + offset * scale + 'px',
          top: y + (224 + 148 * i + (left ? -92 : 0) + rise) * scale + 'px',
          transform: 'skewY(' + (left ? 11.86 : -11.86) + 'deg)',
        })
      }
    }
  }
  function paint(view, w, h) {
    const c = view.canvas.getContext('2d')
    c.setTransform(view.canvas.width / w, 0, 0, view.canvas.height / h, 0, 0)
    c.clearRect(0, 0, w, h)
    if (!view.deck) {
      const day = daylight(profile.light)
      if (printCity) return printCity.paint(c, w, h, view.alarm)
      skyline(c, w, h, day)
      const { y, scale } = bounds
      const span = Math.min(4096, Math.max(1280, Math.ceil(w / scale)))
      const stamp = [day, span, view.alarm, ...rooms.flatMap(r => [get(r).state, get(r).caption])].join(':')
      if (stamp !== sig) {
        elevation(house, rows, profile, get, stateName, art, extras, span, view.alarm)
        sig = stamp
      }
      c.drawImage(house, (w - span * scale) / 2, y, span * scale, height * scale)
      const low = y + height * scale
      const verge = c.createLinearGradient(0, low, 0, h)
      verge.addColorStop(0, '#172a37')
      verge.addColorStop(1, '#06101e')
      c.fillStyle = verge
      c.fillRect(0, low - 1, w, h - low + 1)
      return
    }
    for (const { c: tile, r } of view.layout) {
      const room = entries.get(tile.id).r
      const hue = lamps[get(room).state] || '#759cbf'
      const y = h - r.y - r.h
      const size = Math.min(r.w, r.h * 1.54, 740)
      const cx = r.x + r.w / 2, cy = y + r.h / 2
      const glow = c.createRadialGradient(cx, cy, 0, cx, cy, size / 2)
      glow.addColorStop(0, hue + '57')
      glow.addColorStop(1, hue + '00')
      c.fillStyle = glow
      c.fillRect(r.x, y, r.w, r.h)
      if (view.pick && selected !== tile.design) {
        selected = tile.design
        print = null
        detail(selected).then(image => {
          if (selected !== tile.design) return
          print = image
          refresh()
        })
      }
      drawRoom(c, view.pick && print ? print : art, tile.design, cx - size / 2, y, size, r.h)
    }
  }
  return { frame, paint, dispose() { printCity?.dispose(); selected = print = null; house.width = house.height = 0 } }
}
