// The illustrated winter view uses a neutral print of the real, empty 3D
// street (scripts/winter-street.mjs). No room, status or name is baked in.
// The camera faces the corner at 45 degrees, pitch .315. Measurements are
// in the same units as loft/night.js, centred on (-28, 11.9, -28).
import { definition } from './catalogue.js'
import { paintHorizon } from '../loft/night.js'

const slope = Math.sin(.315), lift = Math.cos(.315)
const diagonal = Math.SQRT1_2, centre = 56 * diagonal
const projected = (height, depth) => (11.9 - height) * lift + depth * slope

export function printedStreet(plate, sheet, wing, entries, frame, profile) {
  let scale, mid, horizon, bays, sky
  function arrange(width, height) {
    scale = Math.min(width / 93, height / 59)
    mid = width / 2
    horizon = height / 2
    bays = []
    frame.classList.add('winter-print')
    for (const [level, faces] of wing.faces.entries()) {
      for (const [side, slots] of faces.entries()) {
        for (const [j, key] of slots.entries()) {
          if (!key) continue
          const item = entries.get(key)
          const edge = 6 + 13 * (side ? j : slots.length - j)
          const skew = side ? -slope : slope
          const x = mid + (side ? 1 : -1) * edge * diagonal * scale
          const y = horizon + projected(7.55 + 7.8 * level, centre - edge * diagonal) * scale
          const w = 13 * diagonal * scale, h = 6.62 * lift * scale
          bays.push({ x, y, skew, w, h, i: definition(item.c.design).i })
          Object.assign(item.tile.style, {
            left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px',
            transform: 'skewY(' + Math.atan(skew) + 'rad)',
          })
        }
      }
    }
    frame.style.setProperty('--beacon-y', horizon + projected(6.88, centre - 3.73 + 5.6) * scale + 'px')
    frame.style.setProperty('--beacon-size', 2.3 * scale + 'px')
  }
  function paint(c, width, height, alarm) {
    frame.classList.toggle('winter-alarm', !!alarm)
    const left = mid - scale * 88, top = horizon - scale * 48
    // The panorama extends well beyond a normal viewport. Fade the edges
    // into the skyline on an unusually tall or wide display.
    c.save()
    const w = 176 * scale, h = 96 * scale
    c.drawImage(plate, left, top, w, h)
    if (top > 0 || left > 0) {
      c.fillStyle = '#091629'
      if (left > 0) {
        c.fillRect(0, 0, left, height)
        c.fillRect(width - left, 0, left, height)
      }
      if (top > 0) {
        c.fillRect(0, height - top, width, top)
        c.fillStyle = '#203550'
        c.fillRect(0, 0, width, top)
      }
      for (const [x, y, dx, dy, col] of [
        [left, top, 0, 1, '#203550'], [left, top + h, 0, -1, '#091629'],
        [left, top, 1, 0, '#091629'], [left + w, top, -1, 0, '#091629'],
      ]) {
        if (dy ? top <= 0 : left <= 0) continue
        const edge = scale * 14
        const grad = c.createLinearGradient(x, y, x + dx * edge, y + dy * edge)
        grad.addColorStop(0, col)
        grad.addColorStop(1, col + '00')
        c.fillStyle = grad
        c.fillRect(dx > 0 ? 0 : dx < 0 ? x - edge : left,
          dy > 0 ? 0 : dy < 0 ? y - edge : top, dx ? left + edge : w, dy ? top + edge : h)
      }
    }
    if (top > 0 && width / height < .8) {
      const shallow = width / height > .57
      if (!sky || sky.shallow !== shallow) {
        sky = document.createElement('canvas')
        sky.width = 1280
        sky.height = 640
        sky.shallow = shallow
        paintHorizon(sky.getContext('2d'), sky.width, sky.height, shallow ? 251 : 151)
      }
      // Let the river meet the rooftops even on a very tall phone.
      const skyHeight = Math.min(height * .38, top + 13 * scale)
      const skyWidth = Math.max(width, 2 * skyHeight)
      const drawn = sky.height * (2 * skyHeight / skyWidth)
      c.drawImage(sky, 0, (sky.height - drawn) / 2, sky.width, drawn,
        (width - skyWidth) / 2, 0, skyWidth, skyHeight)
    }
    for (const {x, y, w, h, skew, i} of bays) {
      c.save()
      c.transform(w / 320, skew * w / 320, 0, h / 208, x, y)
      c.fillStyle = '#070f1d'
      c.fillRect(6, 1, 308, 208)
      // Crop the neutral thumbnail to the opening. The street already
      // supplies the outer pillars, plinth and sign for each room.
      c.drawImage(sheet, i % 6 * 320 + 38, Math.floor(i / 6) * 208 + 24, 246, 142, 9, 4, 302, 188)
      c.restore()
    }
    c.translate(mid, horizon)
    c.scale(scale / 100, scale / 100)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 325px Space, sans-serif'
    c.fillStyle = '#ffdfa0'
    c.fillText(profile.name.toUpperCase(), 250, 100 * projected(35.2, centre - 3.73 - 1.03), 1580)
    for (let i = 1; i < 4; i++) {
      const code = wing.letters[i]
      if (!code) continue
      const y = 100 * projected(7.8 * i + 4, centre - 3.73 + 1.85)
      c.fillStyle = '#dfa15a'
      c.fillRect(-185, y - 172, 370, 344)
      c.fillStyle = '#071423'
      c.fillRect(-171, y - 158, 342, 316)
      c.fillStyle = '#baffee'
      c.font = 'bold 224px Space, sans-serif'
      c.fillText(code, 0, y, 310)
    }
    c.restore()
  }
  return {
    arrange, paint,
    dispose() {
      sky = null
      frame.classList.remove('winter-print', 'winter-alarm')
      for (const name of ['--beacon-y', '--beacon-size']) frame.style.removeProperty(name)
    },
  }
}
