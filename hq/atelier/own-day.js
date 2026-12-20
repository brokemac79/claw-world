import { readSet, receipt, equal, names } from '../../snow-day/day-files.js'
import { estimate } from '../../snow-day/change-set.mjs'

// Only an explicit choice in an offline, top-level tour may show personal
// times. No names, revisions, log lines, verbatim output or file handles
// reach the renderer. No installation, server, model or storage access.
export async function projection(files, rules) {
  const buffers = await readSet(files)
  const checked = await receipt(buffers[0], rules)
  if (!checked.files.every((s, i) => equal(buffers[i + 1], s))) throw Error('File mismatch')
  const { settings, home, work, counts, version } = checked.data
  const { total, check, minutes } = estimate(counts)
  const roles = rules[version].map(({checks, control, reads}) => ({checks, control, reads:reads.length}))
  return {
    settings: { date:settings.date, pickup:settings.pickup, walk:settings.walk, deadline:settings.deadline },
    home: {start:home.start, end:home.end}, work: {start:work.start, end:work.end},
    roles, total, check, duration:minutes, privateWork:version === 3,
  }
}

export function chooseDay(context, panel, open) {
  const { add, button } = context
  const source = document.querySelector('#offline-day-rules')
  const allowed = source && location.protocol === 'file:' && window.top === window && globalThis.crypto?.subtle
  const box = panel(allowed ? 'Follow your own day.' : 'Open your offline tour.', 'own-pick')
  if (allowed) {
    add(box, 'p', 'Pick the four files from one approved OpenClaw plan. HQ checks them together, then shows your date, times, review size and permissions on this screen.')
    const list = add(box, 'ul')
    for (const name of names) add(list, 'li', name)
    const control = add(box, 'input')
    control.type = 'file'
    control.multiple = true
    control.hidden = true
    const choose = button(box, 'Choose all four files', () => {
      result.textContent = ''
      control.click()
    }, 'own-choose')
    const result = add(box, 'div', '', 'own-status')
    result.setAttribute('role', 'status')
    add(box, 'small', 'Local replay only. Nothing saved or sent. Close to clear. File checks cannot prove who produced them or whether the plan is current.')
    let serial = 0
    control.onchange = async () => {
      const n = ++serial
      const files = [...control.files]
      control.value = ''
      choose.disabled = true
      result.textContent = 'Checking the receipt and all three outputs…'
      let day
      try {
        day = await projection(files, JSON.parse(source.content.textContent))
      } catch {
        if (n !== serial || !box.open) return
        result.textContent = 'No replay. Choose all four unchanged files from the same approved day.'
        choose.disabled = false
        choose.focus()
        return
      }
      if (n === serial && box.open) open(day)
    }
  } else {
    add(box, 'p', 'Use a trusted local copy of the full tour on your computer. Open Start Here, then Plan my afternoon. No file can be selected here.')
  }
  const start = add(box, 'a', '‹ Start Here')
  start.href = 'Claw-World-Start-Here.html'
  box.showModal()
  box.querySelector('h2').focus()
}
