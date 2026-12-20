import { definition } from './catalogue.js'
// A cutaway is for work. This elevation is the same set of room instances
// seen from the pavement. No thumbnails with baked-in sample statuses.
export const lamps = {
  running: '#69f6dc',
  completed: '#abd4ee',
  error: '#ff7657',
  pending: '#ffca58',
  idle: '#e5bc88',
  unavailable: '#9da8b6',
  disconnected: '#72859b',
}
export const finishes = { Copper: '#e9ac68', Silver: '#accde5', Jade: '#74c6ae' }
export function storeys(rooms) {
  const out = []
  for (const floor of [...new Set(rooms.map((r) => r.floor))].sort((a, b) => b - a)) {
    const row = rooms.filter((r) => r.floor === floor)
    for (let i = 0; i < row.length; i += 4) out.push({ floor, wing: i / 4, row: row.slice(i, i + 4) })
  }
  return out
}
export function daylight(mode, hour = new Date().getHours()) {
  return mode === 'Day' || (mode === 'Local' && hour >= 7 && hour < 18)
}
// Drawing and hit testing share design coordinates, even when the backing
// store is capped for tall buildings or the browser scales the whole street.
const top = 214,
  rise = 148,
  width = 1280,
  inset = 90
export const streetHeight = (n) => top + n * rise + 268
export function levelAt(x, y, count) {
  const dx = Math.abs(x - width / 2)
  if (dx > 466) return -1
  const i = Math.floor((y - top + Math.max(0, dx - 30) * 0.21) / rise)
  return i >= 0 && i < count ? i : -1
}
export function elevation(canvas, rows, profile, get, stateName, art, extras, span = width,
  alarm = rows.some(({ row }) => row.some(r => get(r).state === 'error'))) {
  const height = streetHeight(rows.length)
  const scale = Math.min(2, Math.sqrt(5_000_000 / (span * height)), 8192 / height)
  canvas.width = Math.floor(span * scale)
  canvas.height = Math.floor(height * scale)
  const c = canvas.getContext('2d')
  c.scale(canvas.width / span, canvas.height / height)
  c.translate(inset + (span - width) / 2, 0)
  const copper = finishes[profile.finish] || finishes.Copper,
    light = daylight(profile.light)
  const night = '#08131e',
    gold = '#ffcf84',
    slate = light ? '#435b70' : '#243549'
  const winter = profile.light === 'Winter'
  const base = top + rise * rows.length
  function box(x, y, w, h, col) {
    c.fillStyle = col
    c.fillRect(x, y, w, h)
  }
  function path(col, ...points) {
    c.fillStyle = col
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.closePath()
    c.fill()
  }
  function oval(x, y, a, b, col, turn = 0) {
    c.beginPath()
    c.fillStyle = col
    c.ellipse(x, y, a, b, turn, 0, Math.PI * 2)
    c.fill()
  }
  function shine(x, y, r, col) {
    const grad = c.createRadialGradient(x, y, 0, x, y, r)
    grad.addColorStop(0, col + '88')
    grad.addColorStop(1, col + '00')
    oval(x, y, r, r, grad)
  }
  function label(x, y, text, size, width, col = gold) {
    c.font = 'bold ' + size + 'px Space, sans-serif'
    c.textAlign = 'center'
    c.fillStyle = col
    c.fillText(text, x, y, width)
  }
  function wash(x, y, w, h, col) {
    c.save()
    c.translate(x, y)
    c.scale(1, h / w)
    shine(0, 0, w, col)
    c.restore()
  }
  function gradient(y, h, ...colors) {
    const g = c.createLinearGradient(0, y, 0, y + h)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    return g
  }
  // The street turns around a raised, tiled island. Use the same slope for
  // both rails and for the tram's CSS translation.
  const road = span / 2
  for (const side of [-1, 1]) {
    c.save()
    c.transform(side, -0.234, 0, 1, 550, base)
    box(0, -42, road, 310, '#091627')
    path('#172a37', [0, 248], [road, 248], [road, 268 + road * .234], [0, 268])
    path('#0c1a26', [33, 258], [road, 258], [road, 263], [33, 263])
    box(0, 135, road, 110, gradient(135, 110, '#080e19', '#172338', '#101723'))
    for (const y of [154, 159, 242, 247]) box(0, y, road, 2, y === 159 ? copper : '#566079')
    if (side < 0) {
      for (const y of [187, 218]) {
        box(0, y, road, 5, '#050f1a')
        box(0, y, road, 1.6, '#97a6b8')
      }
    } else {
      for (let x = 0; x < road; x += 56) box(x, 200, 30, 3, '#747989')
    }
    for (let i = 0; i < 9; i++) box(35, 166 + i * 8, 48, 4, '#cac4ad')
    box(0, 0, road, 148, gradient(0, 148, '#0b1321', light ? '#838a95' : '#37455b'))
    box(0, 148, road, 6, slate)
    for (let i = 0; i < road / 24; i++) {
      const x = i * 24
      box(x, 87, 1, 62, '#1f2c42')
      box(x, 145, 22, 3, '#88909c')
    }
    for (let y = 102; y < 145; y += 16) box(0, y, road, 1, '#1f2c42')
    box(0, 86, 470, 17, gradient(86, 17, '#010914', '#03091800'))
    // Wooden benches with feet, backs and a brass lip.
    for (const x of [200, 350]) {
      for (const dx of [4, 48]) box(x + dx, 105, 4, 18, night)
      box(x, 100, 57, 9, '#903f24')
      box(x, 101, 57, 2, '#f5a653')
      box(x, 113, 57, 5, '#8f4d2a')
      box(x, 111, 57, 3, copper)
    }
    // A parked cab on the far side, with pools of reflected light.
    if (side === 1) {
      wash(190, 206, 65, 16, '#ffbd56')
      oval(280, 203, 70, 12, '#050e17')
      for (const x of [248, 310]) {
        oval(x, 200, 11, 11, night)
        oval(x, 200, 6, 6, '#67778d')
      }
      box(229, 178, 108, 21, '#bf5925')
      box(229, 178, 108, 12, '#ffa53b')
      path('#ffb33c', [243, 179], [259, 158], [305, 158], [320, 179])
      path('#284562', [250, 178], [261, 162], [274, 162], [274, 178])
      box(278, 162, 23, 16, slate)
      box(274, 152, 15, 6, gold)
      box(330, 182, 7, 8, '#ff4936')
      box(229, 183, 8, 7, '#fff6cb')
      shine(229, 186, 26, gold)
    }
    c.restore()
  }
  // Stepped roof, copper coping and a lit service deck.
  for (const [dy, color] of [
    [12, night],
    [7, copper],
    [4, night],
    [0, winter ? '#b2cfe6' : slate],
  ])
    path(color, [75, top - 95 + dy], [550, top - 193 + dy], [1025, top - 95 + dy], [550, top + 4 + dy])
  for (const side of [-1, 1]) {
    c.save()
    c.transform(side, -0.21, 0, 1, 550, top)
    box(0, -11, 470, 6, night)
    box(0, -12, 470, 2, copper)
    for (let x = 0; x < 455; x += 38) box(x, -35, 3, 26, '#101d28')
    box(0, -34, 457, 3, '#9b7148')
    if (winter) {
      box(0, -38, 457, 4, '#e6f5ff')
      for (let j = 0; j < 20; j++) {
        const x = 15 + j * 22
        const dot = j % 2 ? gold : '#84edcc'
        oval(x, -28, 4, 5, dot)
        shine(x, -28, 13, dot)
      }
    }
    for (let x = 40; x < 455; x += 76) {
      box(x, -11, 6, 4, gold)
      shine(x + 3, -9, 14, gold)
    }
    c.restore()
  }
  for (const x of [587, 674]) {
    path('#142234', [x, 68], [x + 76, 68], [x + 90, 76], [x + 90, 108], [x, 108])
    box(x, 67, 76, 36, '#0d1825')
    for (let i = 0; i < 5; i++) box(x + 4, 72 + i * 6, 68, 2, '#60768f')
    for (const dx of [19, 54]) {
      oval(x + dx, 66, 18, 7, copper)
      oval(x + dx, 66, 16, 6, night)
      oval(x + dx, 66, 9, 4, '#435065')
    }
  }
  for (const x of [370, 779]) {
    box(x, 14, 3, 92, copper)
    for (let i = 0; i < 4; i++) box(x - 7 - i * 2, 38 + i * 9, 17 + i * 4, 3, night)
    shine(x, 14, 20, '#ff553d')
    oval(x, 14, 4, 4, '#ff7754')
  }
  // West observatory.
  oval(275, 112, 77, 14, night)
  box(260, 64, 16, 48, '#121c2b')
  c.save()
  c.translate(266, 72)
  c.rotate(0.48)
  oval(0, 6, 69, 29, night)
  oval(0, 0, 69, 27, copper)
  oval(0, -2, 67, 25, gradient(-26, 46, '#394c6a', '#accce0', '#516077'))
  for (const x of [-55, 0, 55]) path(night, [x, 1], [2, -53], [0, -53], [x - 3, 1])
  oval(0, -53, 7, 5, gold)
  c.restore()
  // East water tower: rounded wooden tank on a steel trestle.
  for (const x of [813, 872]) box(x, 71, 7, 49, night)
  path(night, [813, 77], [819, 77], [878, 120], [870, 120])
  path(night, [870, 77], [878, 77], [819, 120], [812, 120])
  oval(846, 91, 47, 12, night)
  box(799, 37, 94, 53, '#693c2c')
  for (let i = 0; i < 13; i++)
    box(801 + i * 7, 38, 5, 52, i < 5 ? '#ce7a3e' : i < 9 ? '#914823' : '#452d2d')
  for (const y of [45, 76]) {
    oval(846, y, 47, 10, '#132131')
    oval(846, y - 4, 47, 10, '#854827')
  }
  path('#172836', [791, 37], [846, 6], [901, 37])
  path('#385371', [791, 37], [846, 6], [830, 37])
  box(794, 36, 104, 3, copper)
  if (winter) path('#dfefff', [802, 31], [846, 4], [889, 31])
  function tree(x, y, size, amber = false) {
    oval(x + 4, y, size * 0.32, size * 0.085, '#050c19b0')
    box(x - 4, y - 27, 8, 27, '#4a2c25')
    for (let j = 0; j < 3; j++) {
      const h = y - 12 - size * j * 0.21,
        b = size * (0.28 - j * 0.04)
      path(amber ? '#702f26' : '#0c3737', [x - b, h], [x, h - size * 0.63], [x + b, h])
      path(
        amber ? '#c37839' : light ? '#45997d' : '#24796a',
        [x - b, h],
        [x, h - size * 0.63],
        [x + 0.2 * b, h],
      )
      path(amber ? '#f5b84e' : '#52ab85', [x - b, h], [x, h - size * 0.63], [x - b * 0.6, h])
      if (winter) path('#daedfa', [x - b * .86, h - size * .12], [x, h - size * .67], [x + b * .86, h - size * .12])
    }
  }
  for (const side of [-1, 1]) {
    tree(550 + side * 451, base - 108, 81)
    // two facades recede from a central glass lift
    c.save()
    c.transform(1, side === 1 ? -0.21 : 0.21, 0, 1, side === 1 ? 580 : 84, side === 1 ? top : top - 92)
    for (const [k, { row }] of rows.entries()) {
      const y = k * 148
      box(0, y, 436, 148, night)
      for (const dy of [0, 5, 139]) box(-5, y + dy, 446, dy === 5 ? 2 : 4, copper)
      for (const x of [0, 215, 430]) {
        box(x, y + 9, 7, 127, slate)
        box(x + 2, y + 9, 1, 127, copper)
        for (const h of [32, 103]) box(x + 1, y + h, 5, 6, gold)
      }
      for (let i = 0; i < 2; i++) {
        const r = row[(side === 1 ? 2 : 0) + i]
        const state = r ? get(r).state : 'disconnected',
          col = lamps[state]
        const x = i * 215 + 13
        const lit = r && !['disconnected', 'unavailable'].includes(state)
        box(x - 2, y + 9, 200, 126, gradient(y, 135, '#885129', '#241d22', '#5f4128'))
        box(x, y + 11, 196, 121, night)
        if (r) {
          // An unlabelled, empty-data render of the design, not a screenshot
          // of this room. Only the dynamically painted plaque conveys status.
          const design = definition(definition(r.type, extras).design)
          c.save()
          c.beginPath()
          c.rect(x + 2, y + 13, 192, 85)
          c.clip()
          box(x, y + 12, 196, 86, gradient(y + 12, 86, '#211d23', '#ce8548', '#3a221c'))
          if (art)
            c.drawImage(
              art,
              (design.i % 6) * 320 + 16,
              Math.floor(design.i / 6) * 208 + 28,
              288,
              148,
              x,
              y + 10,
              196,
              96,
            )
          for (const dx of [12, 178]) {
            wash(x + dx, y + 22, 44, 61, '#ffac49')
            box(x + dx - 4, y + 14, 8, 4, '#fff4b4')
          }
          path('#cceaff13', [x + 22, y + 12], [x + 40, y + 12], [x + 7, y + 98], [x - 11, y + 98])
          if (!lit) box(x, y + 12, 196, 86, '#0e2239a6')
          c.restore()
          for (const dx of [1, 191]) box(x + dx, y + 12, 4, 85, '#b9824a')
          box(x, y + 96, 196, 3, copper)
          box(x, y + 99, 196, 34, '#091622')
          label(x + 98, y + 122, r.name, 20, 187, '#ffedca')
          box(x, y + 132, 196, 3, col)
          const badge = ['pending', 'running', 'error'].includes(state)
          const bx = x + 169,
            by = y + 37
          if (badge) {
            shine(bx, by, 34, col)
            oval(bx, by, 19, 19, night)
            oval(bx, by, 17, 17, col)
            label(bx, by + 8, { pending: '?', running: '▶', error: '!' }[state], 23, 26, night)
          }
          // Quiet view has no directory; keep the state in words here too.
          c.font = 'bold 13px Space, sans-serif'
          const text = (get(r).caption || stateName(state)).toUpperCase()
          const w = Math.min(174, Math.ceil(c.measureText(text).width) + 18)
          box(x + 5, y + 76, w, 20, '#06111df5')
          label(x + 5 + w / 2, y + 91, text, 13, w - 8, col)
        } else {
          box(x + 3, y + 14, 190, 115, slate)
          for (let n = 0; n < 10; n++) box(x + 3, y + 16 + 11 * n, 190, 4, night)
        }
      }
    }
    const y = 148 * rows.length
    box(0, y, 436, 90, night)
    for (let i = 0; i < 15; i++) {
      const x = i * 29 + 4
      box(
        x,
        y + 11,
        22,
        62,
        i % 3
          ? gradient(y + 11, 62, slate, '#425675', '#172835')
          : gradient(y + 11, 62, '#93502a', gold, '#d79052'),
      )
      box(x + 10, y + 11, 2, 62, night)
      box(x, y + 54, 22, 3, night)
      if (i % 3 === 0) wash(x + 11, y + 70, 42, 22, '#ef9745')
      box(i * 29 + 4, y + 25, 22, 5, night)
    }
    box(0, y + 80, 436, 5, copper)
    c.restore()
  }
  box(515, top, 70, base - top + 60, night)
  for (let i = 0; i < rows.length; i++) {
    const y = top + 148 * i
    box(520, y, 60, 140, copper)
    box(523, y + 3, 54, 134, slate)
    box(526, y + 12, 48, 112, night)
    label(
      550,
      y + 76,
      (['B', 'G', '1', 'R'][rows[i].floor + 1] || String(rows[i].floor)) +
        (rows[i].floor === rows[i - 1]?.floor || rows[i].floor === rows[i + 1]?.floor ? '·' + (rows[i].wing + 1) : ''),
      26,
      47,
    )
  }
  // Lower edge y=139; even the nearest top-floor bay begins below y=189.
  for (const x of [442, 651]) {
    box(x, 123, 8, 54, night)
    box(x, 123, 2, 54, copper)
  }
  if (winter) box(383, 68, 334, 7, '#e6f2ff')
  box(385, 74, 330, 65, night)
  box(389, 78, 322, 57, copper)
  box(392, 81, 316, 51, '#130f11')
  for (const x of [402, 698]) for (const y of [89, 123]) oval(x, y, 2, 2, gold)
  c.shadowBlur = 14
  c.shadowColor = '#ff974680'
  label(550, 117, profile.name.toUpperCase(), 34, 273, '#ffdf9c')
  c.shadowBlur = 0
  // Entrance canopy, warm doors and the resident on the front step
  box(479, base - 2, 142, 96, night)
  box(480, base + 3, 140, 5, copper)
  for (let i = 0; i < 4; i++) {
    const x = 488 + i * 32
    box(x, base + 12, 28, 73, gradient(base + 12, 73, '#c17239', '#ffecaf', '#b95924'))
    box(x, base + 23, 28, 3, night)
    box(x + 3, base + 27, 2, 50, '#fff5b9')
  }
  path('#35516b', [479, base + 2], [621, base + 2], [641, base + 16], [459, base + 16])
  box(459, base + 16, 182, 9, night)
  box(459, base + 16, 182, 2, copper)
  for (let i = 0; i < 12; i++) box(469 + i * 14, base + 20, 6, 3, '#fff7c5')
  if (alarm) {
    // Steady illustrated counterpart of the canopy lamp.
    box(461, base + 18, 178, 5, '#ff4823')
    shine(550, base, 74, '#ff4219')
    box(528, base + 7, 44, 9, night)
    oval(550, base - 7, 17, 17, '#ff431a')
    box(533, base - 7, 34, 14, '#ff431a')
    box(533, base, 34, 4, gold)
    oval(544, base - 13, 4, 6, '#fff3ad')
  }
  for (const x of [468, 627]) {
    box(x, base + 25, 6, 62, night)
    box(x, base + 25, 2, 62, copper)
    shine(x, base + 25, 26, gold)
  }
  for (let i = 0; i < 4; i++)
    box(470 - i * 9, base + 88 + i * 8, 160 + i * 18, 7, i % 2 ? slate : '#537184')
  shine(550, base + 44, 94, gold)
  for (const side of [-1, 1]) {
    for (let j = 0; 478 + 29 * j < road + 12; j++)
      tree(550 + side * (478 + 29 * j), base + 22 - 7 * j, 72 + (j % 3) * 27, j % 7 === 2)
    for (let j = 0; 326 + 43 * j < road + 12; j++)
      tree(550 + side * (326 + 43 * j), base + 260 - j * 10, 47 + (j % 4) * 12, j % 4 === 1)
    for (let j = 0; 168 + j * 132 < road; j++) {
      const x = 550 + side * (168 + j * 132),
        y = base + 103 - j * 31
      wash(x, y, 78, 21, '#ffad53')
      oval(x, y, 15, 5, night)
      box(x - 3, y - 83, 6, 83, night)
      box(x - 9, y - 85, 18, 24, night)
      box(x - 6, y - 85, 12, 21, '#fff6c8')
      box(x - 1, y - 85, 2, 21, '#bf7d42')
      path(night, [x - 13, y - 85], [x, y - 99], [x + 13, y - 85])
      shine(x, y - 76, 41, '#ffbd5a')
      if (j !== 0) tree(x - 48 * side, y + 4, 48 + j * 11)
    }
  }
  c.save()
  c.translate(550, base + 84)
  oval(0, 37, 39, 7, '#101a29')
  if (profile.resident === 'Robot') {
    box(-21, -1, 42, 29, '#36526c')
    box(-16, 5, 32, 11, '#98cfdd')
    box(-3, -52, 6, 21, night)
    shine(0, -53, 20, '#76ffed')
    oval(0, -53, 6, 6, '#8affe2')
    for (const side of [-1, 1]) {
      box(side * 14 - 10, 26, 20, 10, '#142336')
      box(side * 29 - 6, -5, 12, 24, '#91aebe')
      box(side * 32 - 5, -25, 10, 16, copper)
    }
    box(-30, -36, 60, 38, '#c9edef')
    box(-25, -29, 50, 23, night)
    for (const side of [-1, 1]) box(side * 10 - 4, -23, 8, 12, '#71ffe0')
  } else {
    const ant = profile.resident === 'Ant'
    const shell = ant ? '#78342b' : '#ed4028'
    for (const side of [-1, 1]) {
      oval(13 * side, 29, 13, 9, night)
      if (ant) {
        for (let i = 0; i < 3; i++) oval(24 * side, 3 + i * 9, 17, 4, night, side * (0.47 * i - 0.54))
        path(night, [10 * side, -27], [30 * side, -49], [33 * side, -48], [14 * side, -25])
        oval(32 * side, -48, 5, 6, shell)
      } else {
        oval(32 * side, 6, 14, 18, shell, side * 0.45)
        path(night, [28 * side, -15], [38 * side, -12], [32 * side, -2])
        box(13 * side - 2, -42, 4, 20, night)
        oval(13 * side, -43, 5, 5, shell)
      }
    }
    oval(0, 14, ant ? 15 : 22, 18, ant ? '#312428' : '#195157')
    oval(0, -10, ant ? 26 : 31, 26, night)
    oval(0, -11, ant ? 24 : 29, 24, shell)
    for (const side of [-1, 1]) {
      oval(side * 10, -10, 6, 8, night)
      oval(side * 10 + 2, -13, 2, 2, '#ffffff')
    }
    box(-20, 8, 40, 6, copper)
  }
  c.restore()
}

// A single small transparent sprite. Movement never repaints the building.
export function tram(el) {
  el.width = 406
  el.height = 252
  const c = el.getContext('2d')
  c.transform(2, 0.468, 0, 2, 20, 0)
  function rect(x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  const ink = '#0a1221'
  rect(0, 69, 167, 10, '#050d19b0')
  for (const x of [13, 30, 123, 140]) rect(x, 63, 11, 12, ink)
  rect(1, 17, 155, 51, '#982f23')
  rect(0, 18, 156, 32, '#efb65c')
  rect(3, 50, 150, 14, '#d84827')
  rect(139, 18, 20, 48, '#8b281d')
  rect(144, 23, 12, 22, '#34516a')
  for (let i = 0; i < 8; i++) {
    rect(5 + 17 * i, 23, 14, 22, ink)
    rect(6 + 17 * i, 25, 12, 18, i === 5 ? '#629ba7' : '#ffdf93')
    rect(6 + 17 * i, 30, 12, 2, '#825833')
  }
  rect(50, 23, 21, 42, ink)
  for (const x of [52, 62]) rect(x, 25, 7, 34, '#ffb958')
  rect(-2, 13, 163, 7, ink)
  rect(15, 9, 121, 5, '#a7bfd1')
  rect(35, 4, 30, 6, ink)
  rect(119, 54, 16, 8, '#ffd074')
  c.shadowColor = '#ffb03a'
  c.shadowBlur = 20
  rect(151, 52, 9, 9, '#fffadb')
}
