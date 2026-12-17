import { T } from '../loft/kit.js'
import { createRoom } from '../loft/room.js'
import { ground } from '../loft/rooms.js'
import { annex } from '../loft/wings.js'
import { workshop, decorate } from './workshop.js'
import { definition } from './catalogue.js'
import { makeRenderer, roomPrint } from './illustrated.js'

const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let renderer,
  items = [],
  revision = 0,
  dirty = true
export function rig(r, extra) {
  const { design: id } = definition(r.type, extra),
    d = definition(id)
  const old = [...ground, ...annex].find((c) => c.id === id)
  return {
    ...(old || {
      id,
      workshop,
      i: d.i,
      number: String(d.i + 1),
      seat: [-3.5, 0.59, -1.85],
      hero: [2.3, 2, 0.1],
      accent: [0xff9558, 0x8affdb, 0x6bc5ff, 0xffafcb, 0xffcf5f][d.i % 5],
    }),
    name: r.name,
    theme: r.theme,
    furniture: r.furniture,
    decorate,
    wall: { Lagoon: 0x116769, Bordeaux: 0x853748, Midnight: 0x323669, Honey: 0x955328 }[r.theme],
  }
}
// Detect expensive GPU readback without inspecting device or driver identity.
export let slowProjection = false
export function noteProjectionCost(ms) {
  if (ms > 300) slowProjection = true
}
function paint(item, ms) {
  const { out, room, data, focus } = item
  if (!data || !out.isConnected || !out.clientWidth) return
  const w = Math.min(
      focus ? 1024 : 720,
      Math.ceil(out.clientWidth * Math.min(2, devicePixelRatio * 1.26)),
    ),
    h = Math.round(w * 0.65)
  if (w !== out.width) {
    out.width = w
    out.height = h
  }
  const before = performance.now()
  renderer.setSize(w, h, false)
  room.draw(ms, { w, h }, item.shadow, direction(item))
  item.shadow = false
  item.width = out.clientWidth
  const ctx = out.getContext('2d')
  ctx.clearRect(0, 0, w, h)
  ctx.drawImage(renderer.domElement, 0, 0)
  noteProjectionCost(performance.now() - before)
  out.classList.add('lit')
}
function direction(item) {
  if (!item.focus) return null
  const a = item.angle,
    e = 0.375,
    z = item.zoom,
    h = 5.06 / z
  const cam = (item.camera ??= new T.OrthographicCamera(-8, 8, 5, -5, 0.1, 100))
  Object.assign(cam, { left: -h / 0.65, right: h / 0.65, top: h, bottom: -h })
  cam.position.set(
    23 * Math.sin(a) * Math.cos(e),
    1.94 + 23 * Math.sin(e),
    23 * Math.cos(a) * Math.cos(e),
  )
  cam.lookAt(0, 1.94, 0)
  cam.updateProjectionMatrix()
  return cam
}
export function update(get) {
  for (const it of items) {
    const { r, room, config } = it
    const data = get(r)
    const stamp = data.top?.id + ':' + data.state
    const signature = JSON.stringify([
      stamp,
      data.sun,
      data.active,
      data.detail,
      data.headline,
      data.jobs,
      data.staff,
      data.host,
    ])
    if (it.signature === signature) continue
    it.signature = signature
    const play =
      !!it.stamp && it.stamp !== stamp && data.state === 'completed' && Date.now() - data.top.at < 60000
    const mode = config.id === 'mailroom' ? data.top?.delivery || 'idle' : data.state
    room.update(mode, r.crew, play, !!data.active, false, data)
    it.stamp = stamp
    it.data = data
    it.shadow = true
    dirty = true
  }
}
let last = 0
function loop(ms) {
  requestAnimationFrame(loop)
  if (
    document.hidden ||
    !items.length ||
    (!dirty && (reduced.matches || ms - last < (items.length === 1 ? 56 : 145)))
  )
    return
  for (const item of items)
    if (!reduced.matches || item.shadow || item.focus || item.width !== item.out.clientWidth)
      paint(item, ms)
  last = ms
  dirty = false
}
requestAnimationFrame(loop)
window.addEventListener('resize', () => {
  dirty = true
})
export async function stage(list, extra, get) {
  const v = ++revision
  items.forEach((i) => i.room.dispose())
  items = []
  if (!list.length) return
  renderer ??= makeRenderer(T)
  if (!renderer) {
    await Promise.all(list.map(({ r, out }) => roomPrint(out, rig(r, extra).id)))
    return
  }
  for (const item of list) {
    const config = rig(item.r, extra)
    const room = await createRoom(renderer.domElement, () => {}, config, renderer)
    if (revision !== v) {
      room.dispose()
      return
    }
    const i = { ...item, room, config, angle: 0.24, zoom: 1 }
    if (i.focus) {
      let anchor
      i.out.onpointerdown = (e) => {
        anchor = e.clientX
        i.out.setPointerCapture(e.pointerId)
      }
      i.out.onpointermove = (e) => {
        if (i.out.hasPointerCapture(e.pointerId)) {
          i.angle = Math.max(-1.18, Math.min(1.18, i.angle + (anchor - e.clientX) * 0.007))
          anchor = e.clientX
          dirty = true
        }
      }
      i.out.ondblclick = () => {
        i.angle = 0.24
        i.zoom = 1
        dirty = true
      }
    } else room.tilt(item.side === 0 ? -0.15 : 0.15)
    items.push(i)
    update(get)
    dirty = true
    await new Promise(requestAnimationFrame)
  }
}
// Repaint the active projection on a seek, even when an unchanged cue is paused.
export function repaint() {
  dirty = true
}
export function zoom(d) {
  if (!items[0]) return
  items[0].zoom = Math.max(0.86, Math.min(1.8, items[0].zoom + d))
  dirty = true
}
