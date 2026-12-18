// Offline example. One fictional check-in, no owner settings or account.
import { metrics, sample } from '../../world/client/highlights.js'
import { signals } from '../../world/client/street-life.js'
import { tile, claw, delivery, milestone } from '../../world/client/city.js'
import { places, seed } from '../../world/client/atlas.js'

const get = id => document.getElementById(id)
const city = get('city'), hours = get('hours'), age = get('age')
const towns = places.flatMap(p => p.towns.map(t => t.name)).sort()
for (const town of towns) city.add(new Option(town, town, town === 'London', town === 'London'))
const choices = Object.entries(metrics).map(([key, [name, n]]) => {
  const label = document.createElement('label'), box = document.createElement('input')
  box.type = 'checkbox'
  box.value = key
  const count = document.createElement('b')
  count.setAttribute('aria-hidden', 'true')
  count.textContent = n
  label.append(box, name, count)
  get('sharing').append(label)
  return {box, key, name, n}
})

// The same windows, courier and rooftop display as the World street.
const canvas = get('house'), ctx = canvas.getContext('2d')
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const house = { kind: 'tower', levels: 4, trade: 0, tint: 1, sign: 'LANTERN', resident: {slot: 0} }
let frame, art, appearance
function draw(state, effects) {
  if (!ctx) return
  cancelAnimationFrame(frame)
  if (appearance !== state) {
    appearance = state
    art = tile({...house, dim: state === 'recent', dark: state === 'offline'}, seed(3743))
  }
  const start = performance.now()
  function paint(now) {
    const elapsed = (now - start) / 1000
    const still = motion.matches || elapsed >= 7
    ctx.save()
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.scale(2, 2)
    ctx.translate(132, 223)
    ctx.drawImage(art, -95, -200, 190, 254)
    if (state === 'online') claw(ctx, -27, 32, still ? 0 : elapsed, 1.42, '#ff6948', 0)
    if (effects.fireworks) milestone(ctx, house.levels * 17, elapsed + .95, still)
    if (effects.van) delivery(ctx, house, elapsed + 1, still, 0, {side: 1, stop: 48})
    ctx.restore()
    if (!still && (effects.fireworks || effects.van)) frame = requestAnimationFrame(paint)
  }
  paint(start)
}
function duration(value) {
  const h = Math.floor(value), m = Math.round((value - h) * 60)
  return [h && h + 'h', m && m + 'm'].filter(Boolean).join(' ') || 'Now'
}
function preview() {
  const t = age.valueAsNumber, interval = hours.valueAsNumber, valid = hours.validity.valid
  const due = interval + .25
  const state = !valid || t >= due ? 'offline' : t < .5 ? 'online' : 'recent'
  const visible = state !== 'offline' && t < 24
  const picked = choices.filter(c => c.box.checked)
  const activity = visible ? sample(picked.map(c => c.key)) : {}
  const effects = signals({state, activity})
  get('elapsed').textContent = duration(t)
  age.setAttribute('aria-valuetext', duration(t))
  get('town').textContent = city.value
  get('signal').dataset.state = state
  get('signal').textContent = !valid ? 'Choose 1–72 hours' : state === 'offline' ? 'Check-in overdue'
    : state === 'online' ? 'Checked in' : 'Within check-in window'
  get('timing').textContent = valid ? 'Overdue after ' + duration(due) + ' without a check-in.' : 'Enter 1–72 whole hours.'
  get('late').disabled = !valid
  const totals = get('totals')
  const line = document.createElement('p')
  line.textContent = !valid ? 'Preview paused' : !picked.length ? 'Presence only · no activity counts'
    : !visible ? 'Counts hidden until the next check-in.' : 'Sample totals · 24 hours before check-in'
  totals.replaceChildren(line)
  if (visible) for (const {name, n} of picked) {
    const row = document.createElement('div'), num = document.createElement('b')
    row.className = 'row'
    num.textContent = n
    row.append(name, num)
    totals.append(row)
  }
  get('effects').textContent = [effects.van && 'Delivery van', effects.fireworks && 'Rooftop fireworks'].filter(Boolean).join(' + ')
  get('next').textContent = !valid ? 'Choose a whole number of hours from 1 to 72.'
    : t >= due ? 'Your HQ missed its check-in. Visitors can still see its city.'
    : t >= 24 ? 'Your HQ is still on time. Its activity totals expired after 24 hours.'
    : t >= interval ? 'Check-in due. There is a 15-minute grace period.'
    : 'Next check-in in ' + duration(interval - t) + '. Counts expire after 24 hours or a missed check-in.'
  get('jump').textContent = 'See visitor view · ' + (picked.length ? picked.length + ' selected' : 'presence only') + ' ↓'
  draw(state, effects)
}
function preset(keys) {
  for (const {key, box} of choices) box.checked = keys.includes(key)
  age.value = 0
  if (!hours.validity.valid) hours.value = 24
  preview()
  if (matchMedia('(max-width: 920px)').matches) get('visitor').scrollIntoView({block:'nearest'})
}
get('world').addEventListener('input', preview)
get('active').onclick = () => preset(['completed', 'merges'])
get('minimal').onclick = () => preset([])
get('late').onclick = () => { age.value = hours.valueAsNumber + .25; preview() }
get('now').onclick = () => { age.value = 0; preview() }
motion.addEventListener('change', preview)
preview()
