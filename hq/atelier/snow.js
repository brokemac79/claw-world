// Render a fresh miniature from four public design choices. The live scene,
// display names, floor, sources, activity and room IDs never enter this module.
import { copyRoom } from './visual.js'
import { cardSize, stamp } from './postcard.js'
import { makeRenderer, roomPrint } from './illustrated.js'

let renderer
async function miniature(room) {
  const [{ T, withSeed }, { buildRoom }, { rig }] = await Promise.all([
    import('../loft/kit.js'), import('../loft/room.js'), import('./stage.js'),
    document.fonts.load('bold 28px Space'), document.fonts.load('bold 23px DM'),
  ])
  renderer ??= makeRenderer(T)
  if (!renderer) return roomPrint(document.createElement('canvas'), rig(room, []).id)
  return withSeed(1225, () => capture(room, T, buildRoom, rig))
}
function capture(room, T, buildRoom, rig) {
  const model = buildRoom(renderer.domElement, () => {}, rig(room, []), renderer)
  try {
    const w = 1200, h = 780
    const camera = new T.OrthographicCamera(-7.65, 7.65, 4.97, -4.97, .1, 100)
    camera.position.set(5.35, 10.4, 20.5)
    camera.lookAt(0, 1.94, 0)
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    model.update('disconnected', room.crew, false, false, false, {
      state: 'disconnected', label: 'Postcard', mode: 'disconnected', offline: true,
      signals: {}, jobs: [], staff: [], active: 0, postcard: true,
    })
    model.draw(1250, { w, h }, true, camera)
    const image = document.createElement('canvas')
    image.width = w
    image.height = h
    image.getContext('2d').drawImage(renderer.domElement, 0, 0)
    return image
  } finally {
    model.dispose()
  }
}

function paint(c, image, name) {
  let seed = 16
  const rand = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
  const tau = Math.PI * 2
  const glow = (x, y, r, col) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, col + 'a8')
    g.addColorStop(.24, col + '50')
    g.addColorStop(1, col + '00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function disc(x, y, r, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    c.fill()
  }
  function star(x, y, r, col) {
    c.fillStyle = col
    c.beginPath()
    for (let n = 0; n < 8; ++n) {
      const a = n * tau / 8, l = n % 2 ? .25 * r : r
      c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * 1.2)
    }
    c.fill()
  }
  function gradient(y, end, colors) {
    const g = c.createLinearGradient(0, y, 0, end)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    return g
  }
  function bar(x, y, w, h, r, fill, border, width = 2) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fillStyle = fill
    c.fill()
    if (border) {
      c.lineWidth = width
      c.strokeStyle = border
      c.stroke()
    }
  }
  function caption(str, y, font, tint, spacing, width) {
    c.font = font
    c.letterSpacing = spacing + 'px'
    c.fillStyle = tint
    c.textAlign = 'center'
    c.fillText(str, 600, y, width)
    c.letterSpacing = '0px'
  }
  function tree(x, y, h, shade) {
    c.fillStyle = '#101927'
    c.fillRect(x - h / 32, y - h / 3, h / 16, h / 3)
    for (let j = 0; j < 4; ++j) {
      const b = y - h * (.09 + j * .18), w = h * (.24 - j * .044)
      for (const k of [-1, 1]) {
        c.fillStyle = k === 1 ? '#082432' : shade
        c.beginPath()
        c.moveTo(x, b - h * .38)
        c.lineTo(x + k * w, b)
        c.lineTo(x, b - .058 * h)
        c.fill()
        c.beginPath()
        c.moveTo(x, b - h * .38)
        c.lineTo(x + k * w * .64, b - h * .14)
        c.lineTo(x, b - .18 * h)
        c.fillStyle = k === 1 ? '#56849b' : '#b2daea'
        c.fill()
      }
      if (rand() > .4) {
        const left = x + (rand() - .5) * w * 1.25
        glow(left, b - h * .075, 15, '#ffad48')
        disc(left, b - h * .075, 2.1, '#ffedb1')
      }
    }
  }

  c.fillStyle = gradient(0, 1200, ['#050e22', '#103154', '#194663', '#051a2f', '#060d1f'])
  c.fillRect(0, 0, 1200, 1200)
  glow(600, 480, 720, '#2a90ae')
  for (let n = 0; n < 620; ++n) {
    const x = rand() * 1200, y = rand() * 800
    if (y < 161 && Math.abs(x - 600) < 335) continue
    if (n % 13) disc(x, y, .6 + rand() * 1.65, '#d8f1ff9d')
    else star(x, y, rand() * 6 + 3, '#ffdfa4')
  }
  for (let k = 0; k < 3; ++k) {
    for (let x = -8; x < 1200;) {
      const width = 34 + 49 * rand(), y = 474 + k * 153 + 237 * rand()
      c.fillStyle = ['#173556', '#102744', '#0a192e'][k]
      c.fillRect(x, y, width, 1060 - y)
      c.fillRect(x + width * .23, y - 16, width * .54, 16)
      c.fillRect(x + width * .49, y - 36, 2, 24)
      for (let xx = x + 5; xx < x + width - 7; xx += 11) {
        for (let yy = y + 10; yy < 1012; yy += 15) {
          c.fillStyle = rand() > .84 ? '#ffcc88c9' : '#529cce41'
          c.fillRect(xx, yy, 6, 7)
        }
      }
      x += width + 2
    }
  }
  for (let x = 5; x < 1220; x += 37) tree(x, 1065, 104 + rand() * 203, '#185267')
  c.fillStyle = gradient(977, 1190, ['#06122800', '#051125', '#050e20'])
  c.fillRect(0, 977, 1200, 223)
  caption('CLAW WORLD', 75, 'bold 27px Space', '#ffce89', 7, 570)
  caption('Wish you were here', 145, 'italic 65px Georgia, serif', '#fff1d7', 0, 930)

  // Light refracts at the edge of the glass. Keep type out of the sphere.
  const radius = 414, cy = 594
  c.save()
  c.beginPath()
  c.arc(600, cy, radius, 0, tau)
  c.clip()
  c.fillStyle = gradient(175, 932, ['#071b38', '#154364', '#3c849a', '#fcb681'])
  c.fillRect(145, 170, 910, 840)
  glow(600, 725, 444, '#ffc17e')
  glow(711, 291, 103, '#ffc274')
  disc(711, 291, 29, '#fff0c1')
  for (let n = 0; n < 240; ++n) {
    const x = 180 + rand() * 840, y = 183 + rand() * 575
    disc(x, y, 1 + rand() * 2.5, '#e9f8ff9a')
    if (n % 18 === 1) star(x, y, 7, '#fff5c9')
  }
  for (let x = 165; x < 1050; x += 42) tree(x, 775, 196 + rand() * 155, '#205568')
  c.fillStyle = gradient(735, 971, ['#d3eafa', '#709bbc', '#376d93'])
  c.beginPath()
  c.ellipse(600, 906, 549, 178, 0, 0, tau)
  c.fill()
  c.fillStyle = '#10203b80'
  c.beginPath()
  c.ellipse(600, 787, 293, 58, 0, 0, tau)
  c.fill()
  c.drawImage(image, 174, 306, 852, 554)
  for (const side of [-1, 1]) {
    tree(600 + side * 311, 823, 156, '#176477')
    tree(600 + side * 264, 871, 126, '#286f7c')
    tree(600 + side * 235, 902, 80, '#195363')
  }
  for (let i = 0; i < 82; ++i) {
    const x = 180 + rand() * 840, y = 184 + rand() * 716
    if (Math.abs(x - 600) < 221 && y > 384 && y < 750) continue
    disc(x, y, 1.5 + rand() * 3, '#e8f7ffbf')
  }
  const glass = c.createRadialGradient(600, cy, 275, 600, cy, radius)
  for (const [p, shade] of [[0,'#70eaff00'],[.64,'#88e4ff25'],[.92,'#d7fbff73'],[1,'#399ac2bd']])
    glass.addColorStop(p, shade)
  disc(600, cy, radius, glass)
  c.restore()
  c.lineCap = 'round'
  for (const [r, start, end, width, col] of [
    [414, 0, tau, 4, '#ccf4ffd4'], [407, 0, tau, 2, '#99cbe8a8'],
    [382, 3.75, 4.22, 14, '#ffffff70'], [381, 4.30, 4.49, 7, '#ffffff96'],
    [394, 5.44, 6.11, 5, '#cdefff84'], [398, 2.94, 3.42, 8, '#cdefff60'],
  ]) {
    c.beginPath()
    c.arc(600, cy, r, start, end)
    c.strokeStyle = col
    c.lineWidth = width
    c.stroke()
  }
  const brass = gradient(905, 1060, ['#ffe09a', '#925329', '#ffc36e', '#81451d'])
  bar(314, 904, 572, 148, 40, gradient(902, 1060, ['#9c5739', '#3e1821', '#8b4830']), '#c48444', 4)
  bar(309, 900, 582, 22, 11, brass, '#ffe7ad')
  bar(284, 1036, 632, 26, 12, brass, '#eaa461')
  bar(346, 935, 508, 88, 14, '#071725', '#f4bd73', 3)
  for (const x of [370, 830]) disc(x, 979, 5, '#ffc478')
  caption(name, 992, 'bold 42px Space', '#ffdda6', 0, 417)
  caption('OPEN THIS PNG IN CLAW WORLD', 1126, 'bold 23px DM', '#d1e6ee', 3, 980)
  for (const x of [225, 975]) star(x, 1117, 11, '#ffd78d')
  bar(23, 23, 1154, 1154, 46, '#ffffff00', '#f7c17a8c', 2)
  bar(32, 32, 1136, 1136, 39, '#ffffff00', '#f7c17a44', 1)
}

export async function postcard(choices) {
  const room = copyRoom(choices)
  const image = await miniature(room)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = cardSize
  canvas.setAttribute('aria-label', 'Snow globe with a miniature ' + room.name + ' room')
  canvas.setAttribute('role', 'img')
  paint(canvas.getContext('2d'), image, room.name)
  const raw = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  const bytes = stamp(new Uint8Array(await raw.arrayBuffer()), choices)
  return { canvas, png: new Blob([bytes], { type: 'image/png' }), illustrated: !renderer }
}
