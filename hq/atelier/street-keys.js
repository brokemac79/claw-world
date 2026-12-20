// Only the full fictional tour supplies the three verified film takes.
// Run the two-room cutaway on the existing street. No second renderer,
// new recording, profile request, network call or window message.
import { installGuestDirector } from './london.js'
import { playDay } from './street-day.js'
import { chooseDay } from './own-day.js'
import { repeatTrials } from './repeat.js'
import { delivery } from './snow-delivery.js'

const trial = document.querySelector('html[data-tour] #key-grants')
if (trial) {
  const report = JSON.parse(trial.content.textContent)
  const files = ['Release notes', 'Busy times', 'Review rules', 'Private note']
  const grants = [
    ['folder', 'Whole folder', 'Everything on the shelf'],
    ['files', 'Three files', 'Release notes, review rules and busy times'],
    ['minimal', 'Two files', 'Release notes and review rules'],
  ]
  let arriving = ['#challenge', '#play', '#mailroom', '#my-day'].includes(location.hash)
  installGuestDirector(context => {
    const { root, rooms, entries, signal, restore, add, button } = context
    let playback, runScope, back, session, strip, sheet
    const fallback = () => { location.href = 'Claw-World-Snow-Day.html#challenge' }

    function leave(removed = false) {
      if (sheet) {
        sheet.close()
        sheet.remove()
        sheet = null
      }
      session?.abort()
      session = null
      strip?.remove()
      strip = null
      playback?.destroy()
      playback = null
      root.classList.remove('street-trial')
      if (!removed) {
        restore()
        back?.focus({ preventScroll: true })
      }
    }
    function panel(heading, type) {
      const box = sheet = add(document.body, 'dialog', '', 'key-sheet ' + type)
      box.setAttribute('aria-labelledby', 'key-heading')
      const top = add(box, 'div', '', 'key-heading')
      add(top, 'span', 'OpenClaw  /  NVIDIA OpenShell')
      button(top, 'Close', () => box.close())
      const title = add(box, 'h2', heading)
      title.id = 'key-heading'
      title.tabIndex = -1
      box.onclose = () => {
        if (sheet !== box) return
        sheet = null
        box.remove()
        context.invalidate()
        if (playback) strip.querySelector('.evidence-key').focus({ preventScroll: true })
        else back?.focus({ preventScroll: true })
      }
      return box
    }
    function download() {
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2) + '\n'], { type: 'application/json' }))
      link.download = 'OpenShell-three-grants.json'
      link.click()
      setTimeout(() => URL.revokeObjectURL(link.href), 10000)
    }
    function evidence() {
      const box = panel('What reached Work?', 'key-record')
      add(box, 'p', 'Three independent OpenClaw runs on the same fictional files. All three chose a 30-minute migration check.')
      const table = add(box, 'table')
      const head = add(add(table, 'thead'), 'tr')
      add(head, 'th', 'File')
      for (const [id, label] of grants) {
        const th = add(head, 'th', label)
        th.scope = 'col'
        if (id === runScope) th.setAttribute('aria-current', 'true')
      }
      const body = add(table, 'tbody')
      files.forEach((name, i) => {
        const row = add(body, 'tr')
        add(row, 'th', name).scope = 'row'
        for (const [id] of grants) {
          const tool = report.runs[id].trace.tools[i]
          const cell = add(row, 'td', tool.denied ? 'Blocked' : 'Read')
          cell.dataset.read = tool.denied ? 'no' : i === 1 || i === 3 ? 'extra' : 'yes'
        }
      })
      const details = add(box, 'details')
      const run = report.runs[runScope]
      const name = grants.find(([id]) => id === runScope)[1]
      add(details, 'summary', name + ' · OpenShell log')
      add(details, 'p', 'The sandbox log shows the policy loading. The table uses the four tool results returned to OpenClaw in each run.')
      add(details, 'pre', run.linesOfProof.join('\n'))
      add(box, 'p', 'The local planner handles times. Work only needs to estimate the review. Blocking the other two reads keeps both details private.')
      const actions = add(box, 'div', '', 'key-actions')
      button(actions, 'Try the mailroom', () => {
        leave()
        story(back, true)
      }, 'gold')
      button(actions, 'Save all three runs', download)
      const next = add(actions, 'a', 'Inspect in the lab →')
      next.href = 'Claw-World-Snow-Day.html#fourth-read'
      repeatTrials(box, add, button)
      box.showModal()
      box.querySelector('h2').focus()
    }
    function play(pair, id) {
      sheet.close()
      sheet.remove()
      sheet = null
      session = new AbortController()
      root.classList.add('street-trial')
      runScope = id
      strip = add(root, 'div', '', 'gate-actions')
      const exit = button(strip, '‹ Back to HQ', () => leave())
      add(strip, 'a', 'Start Here').href = 'Claw-World-Start-Here.html'
      add(strip, 'span', 'Film replay · Fictional files')
      button(strip, 'See the evidence', evidence, 'evidence-key')
      const controls = { ...context, signal: session.signal }
      playback = delivery(controls, pair, id, {
        runs: report.runs,
        changed(key) { runScope = key },
        exit() { leave() },
      })
      root.scrollTop = 0
      exit.focus({ preventScroll: true })
    }
    function choose(event) {
      if (sheet || playback || root.hidden || document.querySelector('dialog[open]')) return
      back = event.detail?.trigger || document.activeElement
      const pair = ['library', 'engineering'].map(type => rooms.find(r => r.type === type && !r.hidden))
      if (pair.some(room => !room || !entries.has(room.key)) || root.dataset.ready !== 'yes') return fallback()
      const box = panel('Give Work a key', 'key-choice')
      add(box, 'p', 'Work needs the release notes and review rules to estimate a code check. Can you keep your busy times and personal note private?')
      const options = add(box, 'div', '', 'grant-choices')
      for (const [key, name, list] of grants) {
        const option = button(options, '', () => play(pair, key))
        option.dataset.grant = key
        const symbol = add(option, 'i')
        symbol.setAttribute('aria-hidden', 'true')
        const words = add(option, 'span')
        add(words, 'b', name)
        add(words, 'small', list)
      }
      add(box, 'small', 'Pick a key to replay a real run with fictional files. Nothing on your computer changes.')
      box.showModal()
      box.querySelector('h2').focus()
    }
    function story(trigger, writer) {
      back = trigger
      playback = playDay(context, () => leave(), () => {
        leave()
        choose({ detail: { trigger } })
      }, null, writer)
    }
    root.addEventListener('street-keys', choose, { signal })
    // The film and Start Here land on this street. Wait for the first
    // complete frame before borrowing the room cameras, even on a slow GPU.
    if (arriving) {
      arriving = false
      const arrived = () => {
        if (root.dataset.ready !== 'yes') return
        observer.disconnect()
        if (signal.aborted) return
        const trigger = root.querySelector('.arrival .brand')
        if (location.hash === '#my-day') {
          back = trigger
          chooseDay(context, panel, day => {
            if (signal.aborted || !sheet?.open) return
            sheet.close()
            sheet.remove()
            sheet = null
            playback = playDay(context, () => leave(), null, day)
          })
        } else if (location.hash === '#play' || location.hash === '#mailroom') {
          story(trigger, location.hash === '#mailroom')
        } else if (location.hash === '#challenge') choose({ detail: { trigger } })
      }
      const observer = new MutationObserver(arrived)
      observer.observe(root, { attributes: true, attributeFilter: ['data-ready'] })
      signal.addEventListener('abort', () => observer.disconnect(), { once: true })
      queueMicrotask(arrived)
    }
    signal.addEventListener('abort', () => leave(true), { once: true })
    return {
      get active() { return !!playback },
      get playing() { return playback?.playing },
      paint(...args) { playback?.paint(...args) },
    }
  })
}
