import { T } from '../loft/kit.js'
import { stageDisplay } from '../loft/fittings.js'
import { schedule } from '../../snow-day/plan.mjs'

const ease = t => .5 - .5 * Math.cos(Math.PI * Math.max(0, Math.min(1, t)))
const px = n => n.toFixed(1) + 'px'

// Two moving, scissored cameras in the original WebGL canvas. Keep the room
// geometry, clocks, animation rigs and GPU resources owned by the street.
export function cutaway({ layer, view, entries, pair, add, freight = false }) {
  const rooms = pair.map((room, index) => {
    const tag = add(layer, 'div', '', 'frost-tag')
    add(tag, 'b', index ? 'Engineering' : freight ? 'Library' : 'Home')
    const glow = add(layer, 'div', '', 'frost-glow')
    const info = add(tag, 'span')
    glow.classList.toggle('ice', !!index)
    tag.classList.toggle('ice', !!index)
    return { room, tag, glow, info, camera: new T.OrthographicCamera(-8, 8, 5, -5, .1, 100) }
  })
  const route = add(layer, 'div', '', 'frost-route')
  const packet = add(layer, 'div', '', 'frost-packet')
  add(packet, 'i')
  const ticket = add(packet, 'b')
  const seal = add(layer, 'div', '', 'frost-seal')
  let story, stop, plan, changed

  function set(data, name, home, work) {
    story = data
    stop = name
    changed = true
    plan = data.decision === 'conflict' ? null : schedule(data.walk)
    rooms[0].info.textContent = home
    rooms[1].info.textContent = work
    route.hidden = packet.hidden = name !== 'Handoff'
    ticket.textContent = packet.hidden ? '' : 'BUSY  ' + plan.busy.start + '–' + plan.busy.end
    seal.hidden = name !== 'Decision'
    seal.textContent = { pending: '?', declined: '×', approved: '✓', conflict: '!' }[data.decision]
    return ticket.textContent
  }

  // Keep the comparison in the Work folder. No Home handoff or day plan.
  function dispatch(source, target, complete) {
    route.hidden = packet.hidden = seal.hidden = true
    rooms[0].info.textContent = 'Work folder'
    rooms[1].info.textContent = 'Work model'
    story = { displays: [source, target], complete }
    changed = true
  }

  function direct(index, room) {
    if (freight) {
      const working = index === Number(story.complete)
      room.update(working ? 'running' : 'idle', rooms[index].room.crew, false, working, false, {
        jobs: [], staff: [], active: Number(working), replaying: true, sun: working ? .95 : .45,
        signals: { lights: { on: true } }, [stageDisplay]: story.displays[index],
      })
      return
    }
    const done = stop === 'Decision'
    const approved = done && story.decision === 'approved'
    const working = index ? stop === 'Engineering' : stop === 'Home'
    const time = plan && (done && story.decision === 'declined' ? plan.before : plan.after)
    const home = !plan ? ['PICKUP', 'ASK FIRST'] : approved ? ['HOME BY', plan.busy.end] : ['PICKUP', plan.pickup]
    const work = !plan || stop === 'Home' ? ['STANDBY'] : stop === 'Handoff' ? ['BUSY ONLY'] : [time.start + '–' + time.end]
    room.update(working ? 'running' : 'idle', rooms[index].room.crew, false, working, false, {
      jobs: [], staff: [], active: Number(working), replaying: true, sun: working || approved ? .85 : 0,
      signals: { lights: { on: approved || working } }, [stageDisplay]: index ? work : home,
    })
  }

  function draw(ms, progress, dirty, tick, still) {
    const { renderer, canvas, bank } = view
    const w = canvas.clientWidth, h = canvas.clientHeight
    const vertical = !freight && w < h * 1.25
    const relay = freight || stop === 'Handoff'
    const arrive = ease((progress - .1) / .8)
    const focus = stop === 'Home' ? -1 : stop === 'Engineering' ? 1 : 0
    const push = still ? 1 : ease(progress * 3.5) * ease((1 - progress) * 3.5)
    const bias = focus * push * (vertical ? .09 : .135)
    const split = (.5 - bias) * (vertical ? h : w)
    const rail = freight ? Math.min(h * .26, w * .085, 116) : 0
    const label = freight ? Math.min(34, h * .16) : Math.min(58, Math.max(34, h * .12))
    const gap = vertical && (relay || stop === 'Decision') ? Math.min(64, h * .13) : 0
    const layout = []
    // During the crossing only the courier and the lights move. Keep the
    // GPU composite until a resize, seek or next camera cue.
    const paint = !relay || changed || dirty
    if (renderer && paint) {
      renderer.setScissorTest(false)
      renderer.clear()
      renderer.setScissorTest(true)
    }
    for (const [j, item] of rooms.entries()) {
      const { room, tag, glow, camera } = item
      const left = !vertical && j ? split : 0
      const top = vertical && j ? split + gap / 2 : 0
      const width = vertical ? w : j ? w - split : split
      const height = vertical ? (j ? h - split : split) - gap / 2 : h - rail
      const cx = left + width / 2, cy = top + (height - label) / 2 + (freight ? label : 0)
      const size = Math.min(width, (height - label) * 1.58)
      const active = focus ? j === Number(focus > 0) : !relay || j === Number(arrive >= .5)
      const lit = freight ? j === Number(story.complete) : active && (!!plan || !j)
      const x = px(cx), y = px(cy)
      glow.style.width = px(size)
      glow.style.transform = 'translate(' + x + ',' + y + ') translate(-50%, -50%)'
      glow.style.opacity = lit ? '1' : '.15'
      tag.style.maxWidth = px(width - 4)
      tag.style.transform = 'translate(' + x + ',' + px(freight ? Math.max(0, cy - size / 3.2 - label) : cy + size / 3.3) + ') translateX(-50%)'
      tag.classList.toggle('lit', !!lit)
      if (!paint) continue
      const r = { x: left, y: freight ? rail : h - top - height + label, w: width, h: Math.max(1, height - label) }
      if (!renderer) {
        layout.push({ c: entries.get(room.key).c, r })
        continue
      }
      const model = bank.get(room.key)
      if (!model) continue
      if (changed) direct(j, model)
      const aspect = r.w / r.h
      const half = Math.max(4.85, 7.5 / aspect) / (1 + (focus && active ? .085 * push : 0))
      const yaw = (j ? -.11 : -.16) + (still || relay ? 0 : .22 * (progress - .5) * Math.sin(Math.PI * progress))
      const tilt = j ? .48 - .03 * push : .4 - (active && focus ? .085 * push : 0)
      Object.assign(camera, { left: -half * aspect, right: half * aspect, top: half, bottom: -half })
      camera.position.setFromSphericalCoords(23, Math.PI / 2 - tilt, yaw)
      camera.position.y += 1.94
      camera.lookAt(0, 1.94, 0)
      camera.updateProjectionMatrix()
      renderer.setViewport(r.x, r.y, r.w, r.h)
      renderer.setScissor(r.x, r.y, r.w, r.h)
      model.draw(ms, r, changed || dirty || (tick + j) % 3 === 0, camera)
    }
    changed = false
    seal.style.top = vertical ? '50%' : '46%'
    if (!renderer && paint) view.city.paint({ canvas, layout, deck: true }, w, h)
    if (relay && !freight) {
      const t = still ? .5 : arrive
      const travel = (vertical ? h : w) * .42
      const ax = w / 2, ay = vertical ? h / 2 : (h - label) * .55
      const x = ax + (vertical ? 0 : (t - .5) * travel)
      const y = ay + (vertical ? (t - .5) * travel : -Math.sin(t * Math.PI) * Math.min(42, h * .09))
      route.style.width = px(travel)
      route.classList.toggle('vertical', vertical)
      route.style.transform = 'translate(' + px(ax) + ',' + px(ay) + ') translateX(-50%) rotate(' + (vertical ? 90 : 0) + 'deg)'
      packet.style.transform = 'translate(' + px(x) + ',' + px(y) + ') translate(-50%, -50%)'
    }
  }
  return { draw, set, dispatch }
}
