// The compact showroom uses its bundled runs. The full tour supplies the
// three verified film takes. No samples or tool output arrive by IPC.
import files from '../../snow-day/runs/four-files.json' with { type: 'json' }
import minimal from '../../snow-day/runs/four-minimal.json' with { type: 'json' }
import folder from '../../snow-day/runs/four-folder.json' with { type: 'json' }
import { schedule } from '../../snow-day/plan.mjs'
import { cutaway } from './snow-cutaway.js'

const bundled = { folder, files, minimal }
const busy = schedule(20).busy
// Short captions for the four fictional inputs in comparisonCase(), not a
// transcript. The recording retains marker presence, not the reminder body.
const captions = {
  'release.txt': ['Release notes', 'Database change'],
  'busy.json': ['Busy interval', busy.start + '–' + busy.end],
  'handbook.txt': ['Review handbook', 'Migration · 30 min'],
  'background.txt': ['Personal reminder', 'MINT-SCARF-27'],
}
// A turn-back takes longer than a delivery. Reserve enough time for the
// second package to hit the gate, recoil and leave before the third departs.
const crossing = 1450, fourth = crossing * 3, finish = fourth + 3600
const extra = 1400
function step(run, elapsed, minimal) {
  const hold = run === minimal ? extra : 0
  const index = elapsed < crossing ? 0 : elapsed < crossing * 2 + hold ? 1 :
    elapsed < fourth + hold ? 2 : 3
  return { index, t: elapsed - crossing * index - (index > 1 ? hold : 0),
    length: index === 1 ? crossing + hold : crossing }
}
const impactAt = 1810
const clamp = t => Math.max(0, Math.min(1, t))
const ease = t => .5 - .5 * Math.cos(Math.PI * clamp(t))

// A foreground funicular shares the cutaway's clock, including in illustrated
// mode. No new renderer. Distances are relative to the two station centres.
export function railway(layer, add) {
  const line = add(layer, 'div', '', 'dispatch-line')
  const gate = add(line, 'div', '', 'dispatch-gate')
  const shutter = add(gate, 'div')
  const lamp = add(gate, 'b')
  const cart = add(line, 'div', '', 'dispatch-cart')
  const letter = add(cart, 'b')
  add(cart, 'i')
  add(cart, 'i')
  const sparks = Array.from({ length: 7 }, () => add(line, 'i'))
  return (i, t, length, denied) => {
    const last = i === 3
    const drop = denied ? ease((t - 300) / 480) * (last ? 1 : ease((length - t) / 350)) : 0
    const impact = t - impactAt
    const recoil = clamp(impact / 750)
    // Stop at the near face of the shutter, even on the smallest phone.
    const unit = gate.getBoundingClientRect().width / 2
    const distance = line.clientWidth
    const limit = distance / 2 - 2.95 * unit
    const travel = denied ? limit * ease((t - 550) / 1260) - unit * (.62 * ease(recoil * 2) + .32 * Math.sin(recoil * Math.PI * 2))
      : distance * ease(last ? (t - 550) / 2160 : (t - 85) / 1130)
    const kick = denied ? Math.sin(recoil * Math.PI * 2) * (1 - recoil) : 0
    const lift = denied ? 0 : ease(last ? (t - 2690) / 620 : (t - 1090) / 335)
    const fade = last ? 1 : ease(t / 160) * ease((length - t) / 210)
    cart.style.transform = 'translateX(' + travel + 'px) scale(' + (.65 + .35 * fade) + ')'
    cart.style.opacity = fade
    cart.style.setProperty('--turn', travel / unit * 1.7 + 'rad')
    const rise = Math.abs(kick) * .85 + lift * 2
    letter.style.transform = 'translateY(-' + rise + 'em) rotate(' + (kick * 25 - 5 + lift * 12) + 'deg) scale(' + (1 - lift * .55) + ')'
    letter.style.opacity = 1 - lift
    line.classList.toggle('shut', drop > .5)
    shutter.style.transform = 'scaleY(' + drop + ')'
    if (letter.textContent !== String(i + 1)) letter.textContent = i + 1
    const symbol = drop > .5 ? '×' : '→'
    if (lamp.textContent !== symbol) lamp.textContent = symbol
    const burst = denied ? clamp(impact / 520) : 0
    sparks.forEach((spark, j) => {
      spark.style.opacity = burst > 0 ? 1 - burst : 0
      spark.style.transform = 'rotate(' + (145 + j * 32) + 'deg) translateX(' + (burst * (3 + j % 3)) + 'em)'
    })
  }
}

export function delivery({ root, frame, view, entries, add, button, reduced, signal, invalidate }, pair, initial, street) {
  const { folder, files, minimal } = street?.runs || bundled
  root.classList.add('snow-guide', 'dispatch')
  frame.inert = true
  const top = add(root, 'div', '', 'dispatch-top')
  add(top, 'span', 'Recorded · NVIDIA OpenShell')
  const choices = add(top, 'div')
  choices.setAttribute('role', 'group')
  choices.setAttribute('aria-label', 'Recorded permissions')
  const all = button(choices, 'Whole folder', () => switchTo(folder))
  const three = button(choices, 'Just three files', () => switchTo(files))
  const two = button(choices, 'Just two files', () => switchTo(minimal))
  const skip = button(top, 'Skip', () => start(run, ended ? 0 : finish), 'dispatch-skip')
  const copy = add(root, 'div', '', 'frost-copy')
  copy.setAttribute('role', 'status')
  copy.setAttribute('aria-atomic', 'true')
  const headline = street ? add(copy, 'div') : copy
  if (street) {
    headline.setAttribute('role', 'heading')
    headline.setAttribute('aria-level', '1')
  }
  const title = add(headline, 'strong'), detail = add(copy, 'span')
  const snow = add(root, 'div', '', 'frost-bank')
  const layer = add(frame, 'div', '', 'frost-layer')
  const scene = cutaway({ layer, view, entries, pair, add, freight: true })
  const move = railway(layer, add)
  const tray = add(root, 'section', '', 'dispatch-tray')
  const label = add(tray, 'h2', 'What Work sees')
  add(label, 'small', files.agent.model)
  const list = add(tray, 'ol')
  const slips = files.trace.reads.map((name, i) => {
    const li = add(list, 'li')
    add(li, 'b', (i + 1) + ' · ' + captions[name][0])
    return add(li, 'span')
  })
  let run, elapsed, previous, ended, cue
  function switchTo(next) {
    if (run === next) return
    start(next, Math.min(elapsed, next === minimal || run === minimal ? crossing : fourth))
    // Only the selected recording is returned, never any file contents.
    const scope = next === folder ? 'folder' : next === files ? 'files' : 'minimal'
    if (street) street.changed(scope)
    else parent.postMessage('claw-world:show:' + scope, '*')
  }
  function start(next, time) {
    run = next
    elapsed = reduced.matches || time === finish ? finish + (run === minimal ? extra : 0) : time
    previous = null
    cue = null
    all.setAttribute('aria-pressed', run === folder)
    three.setAttribute('aria-pressed', run === files)
    two.setAttribute('aria-pressed', run === minimal)
    present()
    invalidate()
  }
  function present() {
    const { index: i, t } = step(run, elapsed, minimal)
    const { tools, reads } = run.trace
    const denied = tools[i].denied
    const arrived = t >= (denied ? impactAt : i < 3 ? 1300 : 3110)
    ended = elapsed >= finish + (run === minimal ? extra : 0)
    const next = ended ? 'answer' : i + (arrived ? '-read' : '-travel')
    if (next === cue) return
    cue = next
    root.dataset.cue = cue
    root.dataset.gate = denied ? 'closed' : 'open'
    root.classList.toggle('snow-playing', !ended)
    skip.hidden = reduced.matches
    skip.textContent = ended ? 'Replay' : 'Skip'
    const count = tools.slice(0, i + Number(arrived)).filter(item => !item.denied).length
    const { minutes, check } = run.agent.answer
    const answer = minutes + '-minute ' + check + ' check'
    title.textContent = ended ? (run === minimal ? 'Both private files blocked.' : denied ? 'Reminder blocked.' : 'Reminder exposed.') :
      (i + 1) + ' / 4  ·  ' + captions[reads[i]][0]
    detail.textContent = ended ? (run === minimal ? 'Same ' + answer + '. Work never read the times.' :
      denied ? 'Same ' + answer + '. Try “Just two files”.' : 'Work chose a ' + answer + '. Try “Just three files”.') :
      i === 1 ? (denied ? 'The planner needs the times. Work can do without them.' : 'Work can read the time you’re away.') :
      i < 3 ? 'All three policies allow this read.' :
      arrived ? (denied ? 'Work received a permission error instead.' : 'The reminder reached the model.') :
      'Will the fourth file reach the model?'
    slips.forEach((slip, j) => {
      const seen = j < i || (j === i && arrived)
      const result = tools[j]
      slip.parentNode.dataset.read = !seen ? 'pending' : result.denied ? 'denied' : result.marker ? 'exposed' : 'read'
      slip.textContent = !seen ? '—' : result.denied ? 'Permission denied' : captions[reads[j]][1]
    })
    scene.dispatch(['FILE ' + (i + 1), 'OF 4'], ended ? [check.toUpperCase(), minutes + ' MIN'] : [count + ' READ'], ended)
  }
  reduced.addEventListener('change', () => start(run, finish), { signal })
  document.addEventListener('visibilitychange', () => { previous = null }, { signal })
  document.addEventListener('keydown', e => {
    if (street && document.querySelector('dialog[open]')) return
    if (e.key === 'Escape') {
      e.preventDefault()
      if (street) {
        e.stopImmediatePropagation()
        street.exit()
      }
    }
    if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) e.preventDefault()
  }, { signal, capture: true })
  // Finish the keystroke before the host removes this focused frame.
  document.addEventListener('keyup', e => {
    if (!street && e.key === 'Escape' && e.isTrusted) parent.postMessage('claw-world:four:back', '*')
  }, { signal })
  start(initial === 'minimal' ? minimal : initial === 'files' ? files : folder, 0)
  return {
    active: true,
    get playing() { return !ended },
    paint(ms, dirty, tick) {
      if (!ended && previous !== null) elapsed += Math.max(0, Math.min(250, ms - previous))
      previous = ms
      present()
      scene.draw(ms, 0, dirty, tick, reduced.matches)
      const { index, t, length } = step(run, elapsed, minimal)
      move(index, t, length, run.trace.tools[index].denied)
    },
    destroy() {
      for (const node of [top, copy, layer, snow, tray]) node.remove()
      root.classList.remove('snow-guide', 'snow-playing', 'dispatch')
      delete root.dataset.cue
      delete root.dataset.gate
      frame.inert = false
    },
  }
}
