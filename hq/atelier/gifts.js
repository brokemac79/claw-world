import { project, copyRoom } from './visual.js'
import { maxCardBytes, readCard } from './postcard.js'
const reduce = matchMedia('(prefers-reduced-motion: reduce)')

function add(parent, name, value, cls = '') {
  const node = document.createElement(name)
  node.className = cls
  node.textContent = value
  parent.append(node)
  return node
}

// A brief snow shower when the owner shakes the globe. The actual room is
// rendered only once and stays visible when motion is disabled.
function snowfall(stage) {
  const layer = add(stage, 'canvas', '', 'gift-snow')
  layer.setAttribute('aria-hidden', 'true')
  layer.width = layer.height = 600
  const ctx = layer.getContext('2d')
  let id
  function stop() {
    cancelAnimationFrame(id)
    ctx.clearRect(0, 0, 600, 600)
  }
  function shake() {
    stop()
    if (reduce.matches) return toggle()
    const start = performance.now()
    function tick(now) {
      const t = Math.max(0, (now - start) / 1000)
      ctx.clearRect(0, 0, 600, 600)
      if (reduce.matches) return toggle()
      if (t > 4.6 || !stage.isConnected) return
      ctx.save()
      ctx.beginPath()
      ctx.arc(300, 297, 204, 0, 2 * Math.PI)
      ctx.clip()
      ctx.fillStyle = '#fffcea'
      ctx.globalAlpha = Math.min(1, t * 4, 4.6 - t)
      for (let i = 1; i <= 172; ++i) {
        const x = 102 + i * 313 % 404 + Math.sin(i * 2 + t * 2.1) * (13 + 49 * Math.exp(-t))
        const y = 464 - (224 + i * 63 % 190) * (1 - Math.exp(-t * (4 + i % 5))) +
          t * (36 + i * 37 % 54)
        if (y > 450) continue
        ctx.beginPath()
        ctx.arc(x, y, .8 + i % 5 * .42, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
  }
  function toggle(change) {
    stage.disabled = change?.matches ?? reduce.matches
    stop()
  }
  toggle()
  stage.onclick = shake
  reduce.addEventListener('change', toggle)
  return () => { stop(); reduce.removeEventListener('change', toggle) }
}

export function give(room, definitions) {
  return preview(project(room, definitions))
}

// A received file is a recipe, never an image source. Build the preview from
// the same disconnected copy the owner will get if they accept.
export function receive(parent, accept) {
  const open = add(parent, 'button', 'Open postcard')
  const file = add(parent, 'input', '')
  file.type = 'file'
  file.accept = 'image/png,.png'
  file.hidden = true
  file.setAttribute('aria-label', 'Original Claw World postcard PNG')
  const note = add(parent, 'p', '', 'warn')
  note.setAttribute('role', 'status')
  note.hidden = true
  open.onclick = () => file.click()
  file.onchange = async () => {
    const picked = file.files[0]
    if (!picked) return
    note.hidden = true
    file.value = ''
    try {
      if (picked.size > maxCardBytes) throw Error()
      const choices = readCard(new Uint8Array(await picked.arrayBuffer()))
      if (open.isConnected) preview(choices, accept)
    } catch {
      note.hidden = false
      note.textContent = 'Choose an original Claw World PNG up to 8 MiB. Screenshots and re-saved images can lose the room design.'
    }
  }
}

async function preview(choices, accept) {
  const demo = copyRoom(choices)
  const dialog = add(document.body, 'dialog', '', 'gift')
  dialog.setAttribute('aria-label', 'Room postcard')
  const bar = add(dialog, 'div', '', 'row')
  add(bar, 'h2', accept ? 'Unwrap a room' : 'Room postcard')
  const exit = add(bar, 'button', 'Close')
  exit.onclick = () => dialog.close()
  const box = add(dialog, 'div', '', 'gift-box')
  const mount = add(box, 'button', 'Lighting the snow globe…', 'gift-globe')
  mount.disabled = true
  mount.setAttribute('aria-label', 'Shake the snow globe')
  add(box, 'strong', demo.name + '　·　' + demo.theme)
  add(box, 'div', 'Furniture · ' + demo.furniture + '　 /　Crew · ' + demo.crew)
  add(box, 'p', accept
    ? 'Rebuilt from four design choices. Adds one room with no connections. Your other rooms stay as they are.'
    : 'The PNG includes these four design choices. Your room name, activity and connections stay here. Nothing is uploaded.')
  const actions = add(box, 'div', '', 'gift-actions')
  let url, stop
  if (accept) {
    const button = add(actions, 'button', 'Add disconnected room', 'gold')
    button.onclick = () => {
      dialog.close()
      accept(demo)
    }
  }
  const status = add(box, 'small', accept
    ? 'Only add a room if you recognise the design.'
    : 'Give the original PNG to a friend. In Edit HQ they can choose ＋ Room → Open postcard.')
  status.setAttribute('role', 'status')
  dialog.onclose = () => {
    stop?.()
    if (url) URL.revokeObjectURL(url)
    dialog.remove()
  }
  dialog.showModal()
  try {
    const { postcard } = await import('./snow.js')
    if (!dialog.open) return
    const { canvas, png, illustrated } = await postcard(choices)
    if (!dialog.open) return
    if (illustrated) status.textContent = 'Illustrated preview. The PNG keeps the design choices shown above. ' + status.textContent
    mount.replaceChildren(canvas)
    stop = snowfall(mount)
    mount.title = 'Shake the snow globe'
    if (!accept) {
      url = URL.createObjectURL(png)
      const download = add(actions, 'a', 'Save postcard PNG', 'gold')
      download.href = url
      download.download = 'Claw-World-' + choices.design + '.png'
    }
  } catch {
    mount.textContent = 'A WebGL 2 browser is needed to render this miniature.'
    if (!accept) status.textContent = 'No file was created.'
  }
}
