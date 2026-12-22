import {
  T,
  group,
  box,
  oval,
  cyl,
  ring,
  bar,
  cord,
  sign,
  glow,
  shade,
  bake,
  bulb,
  light,
  gold,
  lantern,
  withSeed,
  rand,
} from 'cw/hq/loft/kit.js'
import { worker } from 'cw/hq/loft/crew.js'

const brass = 0xeeb057,
  snow = 0xeaf5ff,
  spruce = 0x08675d,
  wine = 0xb62937,
  wood = 0x743827,
  ink = 0x102737
const lamp = light(0xffca67)
function present(g, x, y, z, w, c, ribbon = brass) {
  const p = group(g, x, y, z)
  p.rotation.y = rand() * 0.45 - 0.22
  box(p, 0, w * 0.44, 0, w, w * 0.88, w, c, 0.032)
  box(p, 0, w * 0.84, 0, w * 1.07, w * 0.19, w * 1.07, c, 0.025)
  for (const a of [-1, 1]) {
    box(p, 0, w * 0.48, 0, a === 1 ? w * 1.09 : w * 0.17, w * 0.96, a === 1 ? w * 0.17 : w * 1.09, ribbon)
    ring(p, a * 0.116 * w, w, 0, w * 0.13, w * 0.035, ribbon).scale.y = 0.67
  }
}
function bear(g, ribbon) {
  const fur = 0xd88938,
    cream = 0xffdf9f,
    dark = 0x30150e
  const a = group(g)
  shade(a, 0, 0, 2, 1.4, 0.012, 0.95)
  oval(a, 0, 0.65, 0, 1.1, 1.26, 0.92, fur)
  oval(a, 0, 0.61, 0.32, 0.77, 0.85, 0.34, cream)
  for (const k of [-1, 1]) {
    oval(a, k * 0.55, 0.75, 0.15, 0.44, 0.82, 0.51, fur).rotation.z = k * 0.42
    oval(a, k * 0.44, 0.31, 0.4, 0.63, 0.64, 0.72, fur)
    oval(a, k * 0.44, 0.32, 0.693, 0.41, 0.42, 0.16, cream)
    oval(a, k * 0.58, 1.99, -0.04, 0.58, 0.62, 0.33, fur)
    oval(a, k * 0.58, 1.99, 0.08, 0.36, 0.4, 0.19, cream)
    oval(a, k * 0.279, 1.68, 0.582, 0.128, 0.154, 0.114, dark)
    oval(a, k * 0.279 - 0.017, 1.705, 0.634, 0.046, 0.044, 0.025, lantern)
    oval(a, k * 0.175, 1.097, 0.53, 0.35, 0.265, 0.17, ribbon).rotation.z = k * 0.26
  }
  oval(a, 0, 1.64, 0, 1.54, 1.26, 1.29, fur)
  oval(a, 0, 1.476, 0.58, 0.712, 0.467, 0.31, cream)
  oval(a, 0, 1.576, 0.74, 0.2, 0.146, 0.115, dark)
  cord(
    a,
    [
      [-0.148, 1.438, 0.727],
      [0, 1.394, 0.738],
      [0.148, 1.438, 0.727],
    ],
    0.014,
    dark,
  )
  oval(a, 0, 1.094, 0.603, 0.17, 0.17, 0.14, ribbon)
  bake(a)
  return a
}
function tree(g, x, z, h) {
  const a = group(g, x, 0, z)
  cyl(a, 0, 0.28, 0, 0.12, 0.58, wood)
  shade(a, 0, 0, h * 0.7, h * 0.43)
  for (let i = 0; i < 3; i++) {
    const y = 0.23 + i * 0.24,
      w = 0.264 - i * 0.04
    cyl(a, 0, y * h, 0, h * w, h * 0.422, spruce, 'y', 0, 9)
    cyl(a, 0, (y + 0.067) * h, 0, h * w * 0.81, h * 0.33, snow, 'y', 0, 9)
    for (let j = 0; j < 6; j++) {
      const theta = j * 2.4 + i
      oval(
        a,
        Math.cos(theta) * h * w * 0.82,
        (y - 0.127) * h,
        Math.sin(theta) * h * w * 0.82,
        0.11,
        0.12,
        0.11,
        j % 2 ? lamp : wine,
      )
    }
  }
}
function plaque(g, x, y, z, w, h, label, bg = ink, col = '#fff1c9') {
  box(g, x, y, z, w, h, 0.13, brass, 0.06)
  box(g, x, y, z + 0.05, w - 0.072, h - 0.072, 0.1, bg, 0.042)
  sign(g, x, y, z + 0.106, w - 0.18, h - 0.085, label, col, '', true)
}
function shop(scene) {
  const g = group(scene)
  // Quayside paving, kerb and lighted skyline
  box(g, 0, -0.46, 0, 60, 0.25, 28, 0x173551)
  box(g, 0, -0.23, 0, 20, 0.32, 9.4, ink, 0.12)
  for (let i = -7; i <= 7; i++)
    for (let j = 0; j < 5; j++) {
      box(
        g,
        1.38 * i + (j % 2) * 0.69,
        -0.068,
        j * 1.02,
        1.366,
        0.136,
        1.01,
        [0x82a0bc, 0x91b0cc, 0x8ba4bc][Math.floor(rand() * 3)],
        0.027,
      )
      if (j === 0) box(g, 1.38 * i, -0.162, 4.71, 1.353, 0.32, 0.35, snow, 0.039)
    }
  for (let i = -8; i <= 8; i++) {
    const x = i * 1.75,
      z = -6 - rand() * 3,
      h = 3 + rand() * 4
    box(g, x, h / 2, z, 1.69, h, 2, 0x162d49)
    box(g, x, h, z, 1.71, 0.081, 2.02, 0x6081a0)
    for (let j = 1; j < h - 0.5; j += 0.49)
      for (let k = -1; k <= 1; k++)
        if (rand() > 0.43)
          box(g, x + k * 0.42, j, z + 1.01, 0.2, 0.22, 0.031, rand() > 0.73 ? light(0xc79869) : 0x396080)
  }
  for (const k of [-1, 1]) {
    tree(g, 5.55 * k, -0.33, k === 1 ? 4.42 : 3.85)
    tree(g, 6.74 * k, -0.7, 3)
    tree(g, k * 4.85, 1.15, 2.14)
    for (let i = 0; i < 10; i++)
      oval(g, k * (4 + rand() * 4), 0, rand() * 2, 1 + rand(), 0.27 + rand() * 0.26, 0.8 + rand(), snow)
  }
  shade(g, 0, 1, 13, 4)
  box(g, 0, 2.71, -1.1, 9.18, 5.46, 3.1, wood, 0.09)
  for (let j = 0; j < 15; j++)
    box(g, 0, 0.235 + j * 0.36, 0.49, 9.2, 0.34, 0.143, j % 2 ? 0x96342a : 0x862922, 0.023)
  for (const x of [-4.44, 1.33, 4.44]) {
    box(g, x, 2.51, 0.7, 0.41, 5.1, 0.6, spruce, 0.043)
    for (const y of [0.24, 0.52, 4.48, 4.72]) box(g, x, y, 0.7, 0.49, 0.121, 0.71, brass, 0.023)
  }
  for (const [y, w, d, h, c] of [
    [5.24, 9.7, 4, 0.26, ink],
    [5.46, 9.97, 4.17, 0.16, brass],
    [5.59, 10, 4.24, 0.218, snow],
  ]) {
    box(g, 0, y, -0.72, w, h, d, c, 0.079)
  }
  box(g, 3.53, 5.96, -1.58, 0.86, 1.52, 0.8, wood)
  box(g, 3.53, 6.74, -1.58, 1.04, 0.18, 1, snow, 0.064)
  plaque(g, 0, 5.48, 1.46, 7.41, 1.037, 'POPPY’S TOY SHOP', 0x103f40)
  for (const k of [-1, 1])
    for (let i = 0; i < 3; i++) oval(g, k * (3.95 + i * 0.32), 5.37, 1.44, 0.135, 0.135, 0.135, lantern)
  // Shop window
  box(g, -1.55, 2.403, 0.678, 5.34, 3.865, 0.21, brass, 0.046)
  box(g, -1.55, 2.452, 0.811, 5.16, 3.58, 0.18, 0x3a1520)
  for (let j = 0; j < 13; j++) box(g, -3.905 + j * 0.392, 2.478, 0.912, 0.379, 3.41, 0.1, 0x6f2223, 0.024)
  for (const k of [-1, 1]) {
    const x = -1.55 + 2.24 * k
    for (const y of [1.043, 2.235, 3.33]) {
      box(g, x, y, 1.26, 0.703, 0.101, 0.785, wood)
      present(g, x, y + 0.065, 1.22, 0.54, y === 2.235 ? spruce : wine)
    }
  }
  box(g, -1.55, 0.514, 1.262, 5.51, 0.99, 1.814, spruce, 0.046)
  for (const y of [0.115, 0.972]) box(g, -1.55, y, 1.262, 5.59, 0.086, 1.86, brass, 0.029)

  for (let j = 0; j < 16; j++) {
    const x = -4.212 + j * 0.355,
      c = j % 2 ? 0xffe6bb : 0xd0333b
    box(g, x, 4.365, 1.3, 0.357, 0.148, 1.97, c, 0.026).rotation.x = 0.34
    cyl(g, x, 4.067, 2.213, 0.18, 0.16, c, 'z')
  }
  for (let j = 0; j < 17; j++) {
    const x = -4.58 + j * 0.572,
      y = 4.84 - Math.abs(Math.sin((Math.PI * j) / 8)) * 0.26
    if (j)
      bar(
        g,
        [x - 0.572, 4.84 - Math.abs(Math.sin((Math.PI * (j - 1)) / 8)) * 0.26, 1.6],
        [x, y, 1.6],
        0.016,
        ink,
      )
    oval(g, x, y - 0.08, 1.6, 0.119, 0.173, 0.12, j % 4 === 0 ? light(0xff6951) : lantern)
    glow(g, x, y - 0.082, 1.615, 0.64, 0xffbf51, 0.54)
  }
  // Office door and a brass deadbolt
  const x = 2.91
  box(g, x, 2.057, 0.789, 2.533, 4.23, 0.295, brass, 0.03)
  box(g, x, 2.03, 0.96, 2.385, 4.087, 0.19, 0x143c43, 0.025)
  for (const k of [-1, 1])
    for (const y of [2.076, 2.836]) {
      box(g, x + k * 0.508, y, 1.086, 0.91, 0.679, 0.12, 0x081e30)
      box(g, x + k * 0.508, y, 1.157, 0.807, 0.589, 0.062, 0x254d64)
    }
  plaque(g, x, 3.657, 1.15, 2.18, 0.618, 'OFFICE')
  plaque(g, x, 1.143, 1.131, 2.09, 0.56, 'PRIVATE', 0x802932)
  ring(g, x, 2.54, 1.32, 0.224, 0.061, gold)
  box(g, x, 2.269, 1.331, 0.697, 0.496, 0.204, brass, 0.05)
  cyl(g, x, 2.305, 1.448, 0.081, 0.041, ink, 'z')
  box(g, x, 2.209, 1.444, 0.064, 0.137, 0.05, ink)
  box(g, x, 0.11, 1, 2.85, 0.22, 1.19, snow, 0.055)
  present(g, 3.92, 0.009, 2.184, 0.82, wine)
  present(g, 3.487, 0.012, 2.874, 0.541, spruce)
  bake(g)
}

// A small street set. The stage is driven only by the host-checked decisions.
export function toyShop(canvas, loop, step, paused) {
  const scene = new T.Scene()
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true })
  if (!gl) return null
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8))
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.21
  const camera = new T.OrthographicCamera(-7, 7, 5, -5, 0.1, 70)
  const sun = new T.DirectionalLight(0xffdda8, 1.53)
  sun.position.set(3, 9, 12)
  scene.add(sun, new T.HemisphereLight(0xbad9ff, 0x997476, 1.28))
  bulb(scene, -1.56, 3.75, 2.52, 0xffad56, 6.2, 5)
  bulb(scene, 3, 3.24, 2.2, 0xffbe62, 2.6, 4)
  withSeed(357, () => shop(scene))
  const main = bear(scene, wine),
    spare = bear(scene, spruce)
  const reserved = group(scene),
    labels = group(scene)
  plaque(reserved, -1.55, 0.561, 2.187, 2.65, 0.654, 'RESERVED', 0x163949)
  plaque(labels, -2.606, 0.561, 2.187, 2.05, 0.546, 'RESERVED', 0x163949)
  plaque(labels, -0.51, 0.561, 2.187, 1.975, 0.546, 'FOR SALE', 0x086256)
  const windowLight = bulb(scene, 0, 2.4, 2.4, 0x82ffdd, 0, 3.4)
  const notices = ['BUY NOW', 'SOLD OUT', '1 SPARE'].map((label, i) => {
    const g = group(scene)
    plaque(g, 0, 0, 0, 2.379, 0.642, label, i === 0 ? 0xbf1d25 : 0x086256)
    g.position.set(-1.55, 3.826, 2.565)
    return g
  })
  const poppy = worker(scene, 'Claw', 1, 3),
    helper = worker(scene, 'Claw', 0, 0)
  const foot = shade(scene, 0, 0, 2.4, 1.1)
  const sparks = new Float32Array(590 * 3)
  withSeed(64, () => {
    for (let i = 0; i < sparks.length; i += 3) {
      sparks[i] = rand() * 21 - 10
      sparks[i + 1] = rand() * 13
      sparks[i + 2] = rand() * 11 - 5
    }
  })
  const geo = new T.BufferGeometry()
  const snowPos = new T.BufferAttribute(new Float32Array(sparks), 3)
  geo.setAttribute('position', snowPos)
  const flakes = new T.Points(
    geo,
    new T.PointsMaterial({
      size: 2.25,
      sizeAttenuation: false,
      color: 0xfffbf4,
      transparent: true,
      opacity: 0.78,
    }),
  )
  flakes.frustumCulled = false
  scene.add(flakes)
  const star = group(scene)
  const shape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.223 : 0.5,
      a = (i * Math.PI) / 5
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r)
  }
  shape.closePath()
  star.add(
    new T.Mesh(
      new T.ExtrudeGeometry(shape, {
        depth: 0.08,
        bevelThickness: 0.035,
        bevelSize: 0.032,
        bevelSegments: 2,
      }),
      paintStar(),
    ),
  )
  glow(star, 0, 0, 0.08, 2.5, 0xffac36, 0.7)
  function paintStar() {
    return new T.MeshStandardMaterial({ color: 0xffcb37, emissive: 0x914500, metalness: 0.16 })
  }
  let w,
    h,
    last = -1,
    arrival = 0,
    changed = 0,
    priorTime = -1
  loop((t) => {
    const n = step(),
      still = paused()
    if (priorTime === t && last === n && w === canvas.clientWidth && h === canvas.clientHeight) return
    priorTime = t
    if (n !== last) {
      changed = t
      if (n === 1) arrival = t
      last = n
    }
    if (w !== canvas.clientWidth || h !== canvas.clientHeight) {
      w = canvas.clientWidth
      h = canvas.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
    }
    if (!w || !h) return
    const ease = (x) => {
      x = Math.min(1, Math.max(0, x))
      return x * x * (3 - 2 * x)
    }
    const elapsed = still ? 100 : t - changed
    const z = 1 + (n === 4 ? 0.09 * ease(elapsed / 2) : 0)
    const width = Math.max(12.4, (8.68 * w) / h) * z
    camera.left = -width / 2
    camera.right = width / 2
    camera.top = (width * h) / w / 2
    camera.bottom = -camera.top
    camera.position.set(2.54 + Math.sin(t * 0.23) * 0.53, 8.76, 23)
    camera.lookAt(0, 2.95, 1.05)
    camera.updateProjectionMatrix()
    main.position.set(
      -1.55 - (n === 3 ? 0.86 * ease(elapsed / 0.47) : n === 4 ? 0.86 * (1 - ease(elapsed / 0.47)) : 0),
      1.02,
      1.62,
    )
    main.scale.setScalar(0.942)
    reserved.visible = n !== 3
    labels.visible = spare.visible = n === 3
    windowLight.intensity = n > 0 ? 1.3 : 0
    spare.position.set(-0.66, 1.02, 1.62)
    spare.scale.setScalar(Math.max(0.001, 0.942 * ease(elapsed / 0.41)))
    notices.forEach((m, i) => (m.visible = i === (n < 2 ? 0 : n === 3 ? 2 : 1)))
    const f = n > 1 ? ease(elapsed / 0.58) : 1
    notices[n < 2 ? 0 : n === 3 ? 2 : 1].rotation.x = (1 - f) * 1.37
    star.visible = n === 4
    star.position.set(1.15, 2.48 + 0.15 * Math.sin(t * 2), 3.45)
    star.rotation.y = 0.31 * Math.sin(t * 2)
    poppy.root.position.set(1.68, 0, 3.04)
    poppy.root.rotation.y = -0.36
    poppy.root.scale.setScalar(1.16)
    poppy.pose(t, {
      action: n === 4 ? 'groove' : 'listen',
      amount: 0.82,
      look: Math.sin(t * 1.27) * 0.27,
      wave: n === 1 ? 0.94 : n === 0 ? 0.46 : 0,
    })
    const u = still ? 1 : ease((t - arrival) / 2.68)
    helper.root.visible = foot.visible = n > 0
    const x = -7.7 + 3.9 * u,
      zp = 3.32 + 0.477 * Math.sin(Math.PI * u)
    foot.position.set(x, 0.01, zp)
    helper.root.position.set(x, 0, zp)
    helper.root.rotation.y = 1.54 - 0.98 * ease((u - 0.72) / 0.28)
    helper.root.scale.setScalar(1.085)
    helper.pose(t, {
      walk: Math.min(1, Math.sin(Math.PI * u) * 3),
      distance: 4.4 * u,
      action: n === 4 ? 'groove' : n === 1 ? 'inspect' : 'nod',
      amount: u,
      look: 0.19 * Math.sin(t * 1.9),
    })
    for (let i = 0; i < sparks.length; i += 3) {
      snowPos.setXYZ(
        i / 3,
        sparks[i] + 0.45 * Math.sin(t * 0.54 + i),
        ((sparks[i + 1] + 13 - ((t * (0.61 + 0.074 * (i % 7))) % 13)) % 13) - 2,
        sparks[i + 2],
      )
    }
    snowPos.needsUpdate = true
    renderer.render(scene, camera)
  })
  return () => {
    scene.traverse((obj) => {
      if (obj.material?.map && obj.material.map.isCanvasTexture && obj.isMesh) obj.material.map.dispose()
      obj.geometry?.dispose()
      obj.material?.dispose()
    })
    renderer.dispose()
  }
}
