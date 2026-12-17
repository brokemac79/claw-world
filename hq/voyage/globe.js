import { atlas, places, clamp, halo, circle, pill, sun } from '../../world/client/atlas.js'

const dotData = places.map(() => ({ count: 0 }))
const ease = x => x * x * (3 - 2 * x)

// The private clock and fictional journey share only map rendering.
// No access to feeds, accounts, simulated profiles or browser storage here.
export function routeMap(c) {
  const earth = atlas(c)
  return function drawRoute({ w, h, t, view, flight, source, target, time, zoom = 0,
    replaying = false, chapter = 0, sent, envelope, duration = 2850 }) {
    const [lon, lat] = view
    const sky = { sun: sun(time), data: dotData, layer: 0, tint: '#ffcc80', hideLabels: true }
    const short = w < 560
    earth.draw(w, h, t, lon, lat, target.country, zoom, null, short, true, sky)
    const hits = []
    earth.overlay(({ proj, visible }) => {
      for (const p of places) {
        if (!visible(p.loc)) continue
        const [x, y] = proj(p.loc)
        circle(c, x, y, 2.8, '#ffe1a3')
        hits.push({ x, y, key: p.towns[0].key })
      }
      const point = f => {
        const loc = flight(f)
        if (!visible(loc)) return null
        const [x, y] = proj(loc)
        const factor = 1 + Math.sin(f * Math.PI) * Math.min(.22, flight.distance * .13)
        return [w / 2 + (x - w / 2) * factor, h / 2 + (y - h / 2) * factor]
      }
      c.beginPath()
      let start = true
      for (let i = 0; i <= 80; i++) {
        const v = point(i / 80)
        if (!v) { start = true; continue }
        if (start) c.moveTo(...v)
        else c.lineTo(...v)
        start = false
      }
      c.lineWidth = replaying ? 2.5 : 2
      c.strokeStyle = replaying ? '#ffddac99' : '#ffc583'
      if (replaying) c.setLineDash([5, 7])
      c.stroke()
      c.setLineDash([])
      const elapsed = replaying && chapter === 2 ? (performance.now() - sent) / duration : 0
      const position = ease(clamp(elapsed))
      if (replaying && position > 0) {
        c.beginPath()
        let move = true
        for (let i = 0; i <= 80; i++) {
          const p = point(i * position / 80)
          if (!p) { move = true; continue }
          if (move) c.moveTo(...p)
          else c.lineTo(...p)
          move = false
        }
        c.strokeStyle = '#95fbda'
        c.stroke()
      }
      const here = !replaying && point((t * .19) % 1)
      if (here) {
        halo(c, ...here, 17, '#ff8520')
        circle(c, ...here, 4, '#fff3da')
      }
      if (zoom > .18) return
      const labels = []
      for (const town of target === source ? [target] : [target, source]) {
        if (!visible(town.loc)) continue
        const [x, y] = proj(town.loc)
        const hue = town === target ? (position === 1 ? '#81f4d1' : '#ff8565') : '#ffda8b'
        halo(c, x, y, 25, hue)
        circle(c, x, y, 7, '#0c1b26')
        circle(c, x, y, 5, hue)
        const size = short ? 12 : 14
        c.font = 'bold ' + size + 'px DM'
        const pad = c.measureText(town.name).width / 2 + 14
        const xx = clamp(x, pad + 6, w - pad - 6)
        const yy = [y - 34, y + 35, y + 68, y - 68].find(v => v > 18 && v < h - 43 &&
          labels.every(label => Math.abs(label.y - v) > 33 || Math.abs(label.x - xx) > pad + label.pad))
        if (!yy) continue
        c.lineWidth = 1
        c.strokeStyle = hue
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(xx, yy)
        c.stroke()
        pill(c, xx, yy, town.name, town === target ? 'home' : 'hot', size)
        labels.push({ x: xx, y: yy, pad })
        hits.unshift({ x: xx, y: yy, key: town.key, pad })
      }
      if (replaying) envelope(c, point, position, short ? .75 : 1.05, chapter, elapsed)
    })
    return hits
  }
}
