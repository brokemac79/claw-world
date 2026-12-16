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
export function elevation(canvas, rows, profile, get, stateName) {
  const height = 402 + rows.length * 148
  canvas.width = 2200
  canvas.height = height * 2
  const c = canvas.getContext('2d')
  c.scale(2, 2)
  const copper = finishes[profile.finish] || finishes.Copper,
    light = daylight(profile.light)
  const night = '#08131e',
    gold = '#ffcf84',
    slate = light ? '#435b70' : '#243549'
  const base = height - 188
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
  // Pavement, kerb and reflections
  for (const [dy, col] of [
    [18, night],
    [10, copper],
    [6, '#172534'],
    [0, light ? '#788595' : '#324254'],
  ])
    path(
      col,
      [5, base + dy],
      [550, base - 134 + dy],
      [1095, base + dy],
      [977, base + 64 + dy],
      [550, base + 161 + dy],
      [123, base + 64 + dy],
    )
  for (const side of [-1, 1]) {
    c.save()
    c.translate(550, base)
    c.scale(side, 1)
    for (let i = 0; i < 13; i++) {
      const x = 64 + i * 32
      path(
        '#172535',
        [x, 97 - x * 0.19],
        [x + 1, 97 - x * 0.19],
        [x + 27, 151 - x * 0.23],
        [x + 25, 151 - x * 0.23],
      )
    }
    c.restore()
  }
  // Roof and copper service rails
  const top = 214
  path(night, [90, top - 89], [550, top - 182], [1010, top - 89], [550, top + 14])
  path(slate, [98, top - 90], [550, top - 177], [1002, top - 90], [550, top + 3])
  for (let i = 0; i < 9; i++) {
    const x = 245 + i * 62
    box(x, top - 95, 48, 10, night)
    box(x, top - 99, 48, 5, copper)
  }
  for (const x of [595, 703]) {
    box(x, top - 145, 88, 51, night)
    box(x, top - 147, 89, 8, slate)
    for (let i = 0; i < 6; i++) box(x + 6, top - 132 + i * 6, 75, 2, '#608099')
    oval(x + 44, top - 148, 35, 8, copper)
    oval(x + 44, top - 148, 31, 6, night)
  }
  box(448, 16, 5, 114, copper)
  box(438, 42, 26, 4, night)
  box(435, 56, 31, 4, copper)
  shine(450, 16, 18, '#ff844f')
  oval(450, 16, 4, 4, '#ff9263')
  box(308, 71, 14, 64, night)
  c.save()
  c.translate(310, 75)
  c.rotate(0.5)
  oval(0, 5, 72, 29, night)
  oval(0, 0, 72, 27, copper)
  oval(0, -3, 69, 25, '#8baabe')
  oval(0, -3, 52, 18, '#678399')
  path(night, [-52, 1], [0, -51], [2, -49], [-47, 1])
  path(night, [52, 1], [1, -51], [-1, -49], [47, 1])
  oval(0, -51, 8, 6, gold)
  c.restore()
  function tree(x, y, size) {
    box(x - 4, y - 27, 8, 27, '#4a2c25')
    for (let j = 0; j < 3; j++) {
      const h = y - 12 - size * j * 0.21,
        b = size * (0.28 - j * 0.04)
      path('#0c3737', [x - b, h], [x, h - size * 0.63], [x + b, h])
      path(light ? '#45997d' : '#237669', [x - b, h], [x, h - size * 0.63], [x + 0.2 * b, h])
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
        box(x, y + 14, 196, 112, slate)
        const lit = !!r && !['disconnected', 'unavailable'].includes(state)
        for (let n = 0; n < 7; n++)
          for (let m = 0; m < 3; m++) {
            const shade = lit
              ? (n + m) % 3 === 0
                ? col
                : m === 0
                  ? '#ab7448'
                  : '#f9c579'
              : light
                ? '#577791'
                : '#26405b'
            box(x + 6 + n * 27, y + 19 + m * 23, 23, 19, shade)
            if (m === 2) box(x + 6 + n * 27, y + 76 + (n % 3) * 3, 23, 9 - (n % 3) * 3, night)
          }
        if (r) {
          if (lit) shine(x + 97, y + 55, 88, col)
          box(x, y + 83, 196, 46, night)
          label(x + 98, y + 102, r.name, 18, 189, '#ffedca')
          label(x + 98, y + 123, stateName(state).toUpperCase(), 14, 182, col)
          box(x, y + 131, 196, 3, col)
          if (['pending', 'running', 'error'].includes(state)) {
            shine(x + 98, y + 52, 52, col)
            oval(x + 98, y + 51, 21, 21, night)
            label(x + 98, y + 60, { pending: '?', running: '▶', error: '!' }[state], 26, 42, col)
          }
        } else for (let n = 0; n < 7; n++) box(x + 5 + n * 27, y + 90, 24, 27, night)
      }
    }
    const y = 148 * rows.length
    box(0, y, 436, 90, night)
    for (let i = 0; i < 15; i++) {
      box(i * 29 + 4, y + 11, 22, 62, i % 3 ? slate : gold)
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
      rows[i].floor === 0 ? 'G' : rows[i].floor === -1 ? 'B' : String(rows[i].floor),
      26,
      47,
    )
  }
  box(386, top - 43, 328, 64, night)
  box(390, top - 39, 320, 56, copper)
  box(393, top - 36, 314, 50, night)
  label(550, top, profile.name, 32, 300)
  // Entrance canopy, warm doors and the resident on the front step
  box(479, base - 2, 142, 96, night)
  box(480, base + 3, 140, 5, copper)
  for (let i = 0; i < 4; i++) box(488 + i * 32, base + 12, 28, 73, gold)
  for (let i = 0; i < 4; i++)
    box(470 - i * 9, base + 88 + i * 8, 160 + i * 18, 7, i % 2 ? slate : '#537184')
  shine(550, base + 44, 94, gold)
  for (const side of [-1, 1]) {
    for (const j of [0, 1, 2]) tree(550 + side * (466 + 24 * j), base + 29 - 14 * j, 112 - j * 16)
    for (const j of [0, 1, 2]) {
      const x = 550 + side * (168 + j * 132),
        y = base + 103 - j * 31
      oval(x, y, 15, 5, night)
      box(x - 3, y - 83, 6, 83, night)
      box(x - 8, y - 85, 16, 23, gold)
      path(night, [x - 13, y - 85], [x, y - 99], [x + 13, y - 85])
      shine(x, y - 76, 41, '#ffbd5a')
      if (j !== 0) tree(x - 48 * side, y + 4, 48 + j * 11)
    }
  }
  c.save()
  c.translate(550, base + 84)
  const shell = { Claw: '#fa492d', Ant: '#823832', Robot: '#c2dfeb' }[profile.resident] || '#fa492d'
  oval(0, 37, 39, 7, '#101a29')
  for (const side of [-1, 1]) {
    oval(13 * side, 29, 13, 9, night)
    oval(29 * side, 7, 13, 16, shell, side * 0.45)
    box(13 * side - 1, -42, 3, 20, night)
    oval(13 * side, -43, 5, 5, shell)
  }
  oval(0, 10, 23, 21, '#195157')
  oval(0, -10, 30, 26, night)
  oval(0, -11, 28, 24, shell)
  for (const side of [-1, 1]) {
    oval(side * 10, -10, 6, 8, night)
    oval(side * 10 + 2, -13, 2, 2, '#ffffff')
  }
  box(-21, 8, 42, 6, copper)
  c.restore()
}
