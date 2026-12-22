import { fireworks } from '../../world/client/sky.js'
import { releaseNotice } from '../../world/client/release.js'

const isNew = releaseNotice()
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let stop
export function endRelease() {
  stop?.()
}

export function showRelease(scene, release, paused, manual = false) {
  if (!manual && !isNew(release, Date.now())) return
  endRelease()
  const layer = document.createElement('div')
  layer.className = 'releaseSky'
  const bar = document.createElement('div')
  bar.className = 'releaseRibbon'
  const label = document.createElement('span')
  label.setAttribute('role', 'status')
  label.textContent = release
    ? (manual ? 'Replay · OpenClaw ' : 'New OpenClaw release · ') + release.tag
    : 'Preview · OpenClaw release day'
  const close = document.createElement('button')
  close.setAttribute('aria-label', 'Dismiss release celebration')
  close.textContent = '×'
  bar.append(label, close)
  layer.append(bar)
  scene.append(layer)
  let frame
  const timer = setTimeout(endRelease, 8500)
  stop = () => {
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    layer.remove()
    reduced.removeEventListener('change', endRelease)
    stop = null
  }
  reduced.addEventListener('change', endRelease)
  close.onclick = endRelease
  if (paused || reduced.matches) return
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  layer.prepend(canvas)
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const start = performance.now()
  function paint(time) {
    const t = Math.max(0, (time - start) / 1000)
    if (t >= 8.5 || !layer.isConnected || document.hidden) return endRelease()
    const w = layer.clientWidth,
      h = layer.clientHeight,
      scale = Math.min(2, devicePixelRatio || 1)
    if (canvas.width !== Math.round(w * scale) || canvas.height !== Math.round(h * scale)) {
      canvas.width = Math.round(w * scale)
      canvas.height = Math.round(h * scale)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
    }
    ctx.clearRect(0, 0, w, h)
    const points = [
      [0.13, 0.31],
      [0.29, 0.21],
      [0.89, 0.37],
      [0.72, 0.23],
      [0.18, 0.48],
      [0.84, 0.52],
      [0.57, 0.17],
    ]
    fireworks(
      ctx,
      w,
      h,
      t,
      Math.min(1, t * 3, 8.5 - t),
      points.map(([x, y]) => ({ x: w * x, y: h * y, radius: x < 0.2 || x > 0.8 ? 0.16 : 0.12 })),
    )
    frame = requestAnimationFrame(paint)
  }
  frame = requestAnimationFrame(paint)
}
