import {
  group,
  box,
  oval,
  cyl,
  ring,
  bar,
  sign,
  light,
  glow,
  shade,
  pi,
  ink,
  black,
  cream,
  iron,
  steel,
  gold,
  teal,
  oak,
  red,
  lantern,
  mint,
} from '../loft/kit.js'
import { desk, terminal, mug, readout, cog, cyan, violet, amber } from '../loft/fittings.js'
import { parcel, plant } from '../loft/props.js'
const finishes = { Lagoon: 0x116769, Bordeaux: 0x853748, Midnight: 0x323669, Honey: 0x955328 }
export function decorate(g, c) {
  const m = c.furniture,
    tone = finishes[c.theme]
  if (tone) {
    for (const x of [-5.5, 5.5]) box(g, x, 2.38, -2.96, 0.58, 3.85, 0.2, tone)
    box(g, 0, 0.014, 1.66, 9.8, 0.017, 2.37, tone)
    for (const z of [0.59, 2.74]) box(g, 0, 0.027, z, 9.7, 0.013, 0.035, gold)
    glow(g, 3.87, 3.55, -2.2, 5, tone, 0.8)
  }
  if (m === 'Original') return
  const f = group(g, 4.44, 0, 2.48)
  f.rotation.y = -0.3
  if (m === 'Botanicals') {
    for (const i of [-1, 0, 1]) plant(f, i * 0.57, 0, i === 0 ? 2.75 : 1.68)
  } else if (m === 'Reading bench') {
    box(f, 0, 0.43, 0, 2.34, 0.71, 0.96, teal, 0.1)
    box(f, 0, 0.94, -0.4, 2.35, 1.09, 0.26, teal)
    for (const x of [-0.95, 0.95]) box(f, x, 0.93, 0, 0.33, 0.43, 1.01, 0xe29e53)
    mug(f, 0.3, 0.8, 0)
  } else {
    box(f, 0, 0.91, 0, 1.68, 0.15, 1.22, oak)
    for (const x of [-0.66, 0.66])
      for (const z of [-0.43, 0.43]) {
        cyl(f, x, 0.54, z, 0.064, 0.81, gold)
        cyl(f, x, 0.18, z, 0.15, 0.11, ink, 'z')
      }
    if (m === 'Dispatch trolley') parcel(f, 0, 1.38, 0, 1.15)
    else {
      cyl(f, 0, 1.05, 0, 0.53, 0.1, ink)
      cyl(f, 0, 1.12, 0, 0.18, 0.06, red)
      cyl(f, 0.6, 1.35, -0.32, 0.05, 0.74, gold)
      bar(f, [0.6, 1.7, -0.32], [0.33, 1.19, 0.14], 0.04, gold)
    }
  }
}
const sun = 0xffae42,
  rose = 0xe45055,
  leaf = 0x58b985,
  blue = 0x3677bc
export function workshop(g, stage, c) {
  const id = c.id,
    tone = light(c.accent)
  const wall = readout(g, -3.32, 3.08, -2.78, 3.56, 1.03)
  const d = desk(g, -3.39, -0.63, 3.57, finishes[c.theme] || teal)
  terminal(d, 0.17, 1, 0, tone)
  mug(d, -1.12, 1, 0.22)
  const x = 2.29
  shade(g, x, 0, 7.8, 4.9)
  const motion = group(stage, x, 0, 0)
  const panel = (title, color = ink) => {
    box(g, x, 2.33, -1.81, 5.44, 3.06, 0.35, gold)
    box(g, x, 2.33, -1.6, 5.23, 2.87, 0.12, color)
    sign(g, x, 3.35, -1.49, 4.54, 0.45, title, '#ffedb6', '', true)
    for (const i of [-1, 1]) cyl(g, x + i * 1.85, 0.6, -1.84, 0.09, 1.2, iron)
  }
  const disc = (a, b, r, col) => cyl(g, a, b, 0.1, r, 0.2, col, 'z')
  const plantBox = (a, z) => {
    box(g, a, 0.5, z, 1.67, 0.97, 1.31, oak)
    for (const y of [0.19, 0.81]) box(g, a, y, z, 1.72, 0.09, 1.36, gold)
    for (let i = 0; i < 5; i++) {
      const q = group(g, a + (i - 2) * 0.26, 0.84, z)
      q.rotation.z = (2 - i) * 0.25
      cyl(q, 0, 0.82, 0, 0.04, 1.76, teal)
      for (let j = 0; j < 4; j++)
        oval(
          q,
          j % 2 ? 0.2 : -0.2,
          0.43 + j * 0.35,
          0,
          0.67,
          0.28,
          0.44,
          j % 2 ? leaf : 0x368049,
        ).rotation.z = j % 2 ? 0.52 : -0.52
      oval(q, 0, 1.8, 0, 0.31, 0.44, 0.33, i % 2 ? amber : rose)
    }
  }
  let animate = () => {}
  if (id === 'post' || id === 'factory') {
    const mail = id === 'post'
    panel(mail ? 'AIR MAIL' : 'ASSEMBLY   /   01')
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 6; i++) {
        const a = 0.18 + i * 0.84,
          b = 1.56 + 0.84 * j
        if (mail) {
          box(g, a, b, -1.38, 0.81, 0.77, 0.48, oak)
          box(g, a, b, -1.11, 0.7, 0.67, 0.08, i % 3 ? teal : red)
          box(g, a, b, -1.04, 0.41, 0.1, 0.08, cream)
        } else if (i % 2 === 0) cog(g, a + 0.42, b, -1.13, 0.39)
      }
    box(g, x, 0.58, 0.93, 5.81, 0.91, 1.36, ink)
    for (let i = 0; i < 19; i++) cyl(g, x - 2.69 + i * 0.299, 1.09, 0.93, 0.14, 1.36, steel, 'z')
    for (const z of [0.22, 1.64]) box(g, x, 1, z, 5.8, 0.17, 0.09, gold)
    for (let j = 0; j < 3; j++) {
      const a = j * 2 - 2
      if (mail) parcel(motion, a, 1.24, 0.93, 1.13)
      else {
        box(motion, a, 1.59, 0.93, 0.94, 0.7, 0.78, iron)
        for (const u of [-0.21, 0.21]) oval(motion, a + u, 1.67, 1.35, 0.18, 0.19, 0.11, mint)
      }
    }
    if (!mail) {
      bar(g, [4.98, 0.13, 0.02], [4.59, 3.68, 0.38], 0.23, sun)
      bar(g, [4.59, 3.68, 0.38], [2.61, 2.84, 0.93], 0.2, sun)
      cyl(g, 2.61, 2.63, 0.93, 0.26, 0.55, iron)
    }
    animate = (t) => (motion.position.x = x + ((t * 1.35) % 2) - 1)
  } else if (['project', 'reception', 'classroom', 'sales'].includes(id)) {
    const calendar = id === 'reception',
      school = id === 'classroom'
    panel(
      calendar
        ? 'M   T   W   T   F   S   S'
        : school
          ? 'NIGHT SCHOOL'
          : id === 'sales'
            ? 'LEAD       TALK       DEAL'
            : 'TO DO        NOW        DONE',
      school ? 0x125446 : 0x21455a,
    )
    if (school) {
      sign(g, x, 2.07, -1.47, 3.89, 0.88, 'a² + b² = c²', '#ecffbe', '', true)
      for (let i = 0; i < 2; i++) {
        const v = desk(g, 0.64 + i * 3.16, 1, 2.36, oak)
        box(v, 0, 1.1, 0, 1.1, 0.13, 0.82, cream)
      }
    } else {
      const cols = calendar ? 7 : 3
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < (calendar ? 4 : 3); j++) {
          if (!calendar && j === 0) continue
          const a = x + ((i - (cols - 1) / 2) * 4.8) / cols,
            b = 2.71 - j * (calendar ? 0.46 : 0.6)
          box(
            g,
            a,
            b,
            -1.46,
            calendar ? 0.55 : 1.27,
            calendar ? 0.38 : 0.47,
            0.08,
            calendar ? (i > 4 ? rose : cream) : [sun, blue, leaf][i],
          )
          if (!calendar) box(g, a - 0.14, b, -1.39, 0.67, 0.06, 0.02, cream)
        }
      box(motion, 0, 2.72, -1.3, calendar ? 0.54 : 1.27, 0.44, 0.12, tone)
      animate = (t) => (motion.position.x = x - 1.6 + Math.min(1, (t % 4) / 3) * 3.2)
      const front = desk(g, x, 1.3, 4.52, calendar ? red : teal)
      if (calendar) {
        cyl(front, 0, 1.06, 0, 0.52, 0.13, ink)
        oval(front, 0, 1.14, 0, 0.77, 0.63, 0.77, gold)
        cyl(front, 0, 1.49, 0, 0.09, 0.18, gold)
      } else
        for (let i = 0; i < 4; i++)
          box(front, 0.9, 1.05 + i * 0.087, 0.09, 1.08, 0.081, 0.76, i % 2 ? cream : oak).rotation.y =
            i * 0.2
      if (id === 'sales')
        for (const i of [-1, 0, 1])
          cyl(front, i * 0.61 - 1, 1.35 + i * 0.11, 0, 0.24, 0.79 + i * 0.22, gold)
    }
  } else if (id === 'news' || id === 'trading') {
    panel(id === 'news' ? 'THE NIGHT EDITION' : 'MARKET WATCH')
    if (id === 'news') {
      disc(x, 2.21, 1.29, blue)
      for (const r of [0.49, 0.88, 1.29]) ring(g, x, 2.21, 0.23, r, 0.032, cyan)
      for (let i = 0; i < 5; i++)
        oval(g, x + Math.sin(i * 2) * 0.69, 2.25 + Math.cos(i * 2) * 0.75, 0.26, 0.72, 0.48, 0.07, leaf)
    } else
      for (let i = 0; i < 14; i++) {
        const h = 0.7 + Math.sin(i * 1.42) * 0.51 + i * 0.087
        box(g, x - 2.27 + i * 0.35, 1.1 + h / 2, -1.25, 0.22, h, 0.15, i % 3 ? mint : rose)
      }
    desk(g, x, 1.04, 5.25, ink, 1.48)
    const ticker = readout(g, x, 0.92, 1.69, 5.07, 0.64)
    for (let i = 0; i < 5; i++) box(motion, i * 0.82 - 1.64, 0.41, 1.69, 0.51, 0.085, 0.08, tone)
    animate = (t, data) => {
      motion.position.x = x + 0.28 * Math.sin(t * 4)
      ticker(data.headline || '— OFF AIR —')
    }
  } else if (id === 'recording' || id === 'support') {
    panel(id === 'support' ? 'HELPLINE' : 'STUDIO B')
    for (let i = 0; i < 25; i++)
      box(
        g,
        x - 2.29 + i * 0.19,
        2.11,
        -1.43,
        0.1,
        0.18 + 1.25 * Math.abs(Math.sin(i * 0.7)),
        0.08,
        i % 3 ? tone : amber,
      )
    desk(g, x, 0.55, 4.9, ink)
    if (id === 'recording') {
      cyl(g, x, 1.6, 0.82, 0.105, 1.21, steel)
      oval(g, x, 2.51, 0.82, 1.27, 1.88, 1.17, gold)
      for (let i = -3; i <= 3; i++) box(g, x, 2.56 + i * 0.15, 1.39, 0.85, 0.066, 0.1, ink)
      ring(g, x, 2.38, 0.86, 1.05, 0.08, steel)
    } else {
      ring(g, x, 2.41, 0.82, 1.24, 0.15, ink)
      for (const i of [-1, 1]) oval(g, x + i * 1.24, 2.14, 0.92, 0.74, 1.34, 0.94, rose)
      bar(g, [x + 1.21, 2.1, 1.21], [x + 0.16, 1.46, 1.66], 0.072, steel)
    }
  } else if (id === 'treasury' || id === 'archives') {
    if (id === 'treasury') {
      box(g, x, 1.9, -0.28, 3.8, 3.74, 1.99, iron)
      box(g, x, 1.9, 0.73, 3.47, 3.43, 0.15, ink)
      ring(g, x, 1.91, 0.92, 1.29, 0.15, gold)
      for (let i = 0; i < 3; i++)
        box(motion, 0, 1.91, 1, 2.35, 0.13, 0.16, steel).rotation.z = (i * pi) / 3
      cyl(g, x, 1.91, 1.18, 0.36, 0.39, gold, 'z')
      for (let i = 0; i < 5; i++)
        for (let k = 0; k <= i; k++) cyl(g, x - 2 + i * 0.64, 0.13 + k * 0.2, 1.98, 0.33, 0.18, gold)
      // Vault stays locked, even when a schedule completes.
    } else
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 5; j++) {
          const a = 0.09 + i * 1.51,
            b = 0.46 + j * 0.8
          box(g, a, b, -0.71, 1.42, 0.78, 2.04, i % 2 ? oak : teal)
          box(g, a, b, 0.34, 0.87, 0.35, 0.05, cream)
          box(g, a, b, 0.39, 0.52, 0.09, 0.13, gold)
        }
  } else if (id === 'gym') {
    for (let i = 0; i < 2; i++) {
      const a = 0.72 + i * 3.12
      cyl(g, a, 1.34, -0.47, 0.11, 2.76, iron)
      for (let j = 0; j < 3; j++) cyl(g, a, 1.54, 0.52, 0.72 - j * 0.09, 0.19, iron, 'x')
    }
    cyl(g, x, 1.55, 0.52, 0.09, 5.03, steel, 'x')
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        cyl(g, x + s * (1.94 + i * 0.22), 1.55, 0.52, 0.84 - i * 0.11, 0.21, i === 1 ? rose : ink, 'x')
    box(g, x, 0.64, 1.11, 1.33, 0.41, 3.01, rose)
    box(g, x, 0.33, 1.11, 0.98, 0.62, 2.61, iron)
  } else if (id === 'garden' || id === 'kitchen' || id === 'shopping') {
    if (id === 'garden') {
      for (const a of [0.37, 2.32, 4.27]) plantBox(a, 0.37)
      for (const i of [-1, 0, 1]) ring(g, x + i * 1.7, 2.68, -1.18, 1.16, 0.059, gold)
    } else {
      desk(g, x, 0.62, 5.41, id === 'kitchen' ? teal : red)
      if (id === 'kitchen') {
        cyl(g, x, 1.69, 0.61, 1, 1.23, red)
        cyl(g, x, 2.34, 0.61, 1.08, 0.12, steel)
        cyl(g, x, 2.5, 0.61, 0.2, 0.29, black)
        for (const i of [-1, 1]) box(g, x + i * 1.12, 1.99, 0.61, 0.55, 0.22, 0.24, ink)
        for (let i = 0; i < 4; i++)
          oval(motion, Math.cos(i) * 0.44, 2.82 + i * 0.24, 0.51, 0.39, 0.4, 0.39, cream)
        animate = (t, data) => {
          motion.visible = !!data.active
          motion.position.y = Math.sin(t * 4) * 0.22
        }
      } else {
        for (let i = 0; i < 11; i++)
          box(g, x + (i - 5) * 0.5, 3.42, 0.19, 0.5, 0.29, 2.23, i % 2 ? red : cream).rotation.x = 0.21
        for (const i of [-1, 1]) cyl(g, x + i * 2.5, 2.14, -0.38, 0.08, 2.72, gold)
      }
      for (const s of [-1, 1])
        for (let i = 0; i < 7; i++)
          oval(
            g,
            x + s * (1.4 + i * 0.14),
            1.31 + (i % 2) * 0.2,
            0.73,
            0.41,
            0.43,
            0.42,
            [sun, leaf, rose][i % 3],
          )
    }
  } else if (id === 'travel') {
    panel('D E P A R T U R E S')
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 12; i++)
        box(g, x - 2.27 + 0.41 * i, 2.63 - j * 0.53, -1.44, 0.31, 0.37, 0.1, i % 4 === 0 ? sun : iron)
    for (let i = 0; i < 3; i++) {
      const a = 0.51 + i * 1.75,
        h = 1.94 - i * 0.4
      box(g, a, h / 2, 0.91, 1.44, h, 0.93, [rose, teal, oak][i])
      for (const s of [-1, 1]) box(g, a + s * 0.43, h / 2, 0.91, 0.12, h + 0.07, 1, gold)
      ring(g, a, h, 0.91, 0.31, 0.065, iron)
    }
  } else if (id === 'social') {
    for (let i = -1; i < 2; i++) {
      const p = group(g, x + i * 1.78, 1.93, 0)
      p.rotation.z = -i * 0.15
      box(p, 0, 0, 0, 1.57, 3.29, 0.31, ink)
      box(p, 0, 0, 0.17, 1.39, 2.84, 0.09, [blue, rose, teal][i + 1])
      oval(p, 0, 0.57, 0.24, 0.82, 0.82, 0.09, cream)
      for (let j = 0; j < 3; j++) box(p, 0, -0.23 - 0.33 * j, 0.24, 0.99 - j * 0.18, 0.11, 0.08, tone)
    }
  } else if (id === 'board') {
    panel('ROUND TABLE')
    for (let i = 0; i < 6; i++) {
      const a = x + 2.44 * Math.sin((i * pi) / 3),
        z = 0.4 + 1.62 * Math.cos((i * pi) / 3)
      cyl(g, a, 0.56, z, 0.51, 1.14, teal)
      oval(g, a, 1.25, z, 0.99, 0.77, 0.46, teal)
    }
    cyl(g, x, 0.71, 0.4, 0.69, 1.4, iron)
    cyl(g, x, 1.42, 0.4, 2.23, 0.21, oak).scale.z = 0.67
    for (const a of [1, 3.49]) mug(g, a, 1.54, 0.45)
  } else if (id === 'control') {
    box(g, x, 2.09, 0, 1.86, 4, 0.86, ink)
    const lamps = [rose, sun, leaf].map((col, i) => {
      cyl(g, x, 3.37 - i * 1.27, 0.48, 0.6, 0.19, iron, 'z')
      return cyl(stage, x, 3.37 - i * 1.27, 0.61, 0.48, 0.15, light(col), 'z')
    })
    animate = (t, data) =>
      lamps.forEach((o, i) => (o.visible = ['error', 'pending', 'running'][i] === data.mode))
  } else if (id === 'operations') {
    panel('MISSION CONTROL')
    for (const r of [0.64, 1.24, 1.83]) ring(g, x, 2, 0, r, 0.04, mint)
    for (const a of [-1, 1]) box(g, x, 2, 0, 3.81, 0.027, 0.09, teal).rotation.z = (a * pi) / 4
    motion.position.y = 2
    box(motion, 0.89, 0, 0.08, 1.78, 0.082, 0.08, tone)
    animate = (t) => (motion.rotation.z = t * 1.64)
  } else if (id === 'automation') {
    for (let i = 0; i < 3; i++) {
      const a = group(motion, (i - 1) * 1.75, 1.46 + (i % 2) * 1.34, 0)
      cog(a, 0, 0, 0, 1.07)
      ring(a, 0, 0, 0.26, 0.59, 0.048, tone)
    }
    animate = (t) => motion.children.forEach((v, i) => (v.rotation.z = t * (i % 2 ? 1 : -1)))
  }
  return ({ data, t, p, busy }) => {
    wall(c.name.toUpperCase(), data.label.toUpperCase())
    animate(busy ? t : p < 5.6 ? p : 0, data)
  }
}
