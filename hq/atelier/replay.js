import { shift, training, highlights, frames, outcome, destinations } from './shift.js'

export function install({ demo, stage, add, button, rooms, extras, resume }) {
  const dialog = document.getElementById('night')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const stamp = (t) =>
    new Date(t).toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      ...(demo ? { timeZone: 'UTC' } : {}),
    })
  let generation = 0,
    timer,
    history,
    controller
  const exit = () => dialog.close()
  dialog.onclose = () => {
    ++generation
    clearTimeout(timer)
    controller?.abort()
    dialog.replaceChildren()
    resume()
  }
  function header(title) {
    dialog.replaceChildren()
    const top = add(dialog, 'div', '', 'row')
    add(top, 'h2', title)
    button(top, demo ? 'Back to showroom' : 'Back to live', exit, 'accent')
    const body = add(dialog, 'div', '', 'archive')
    add(
      body,
      'span',
      demo
        ? 'Fictional · 12–13 Dec 2026 · UTC'
        : 'Private · recorded schedules · ' + Intl.DateTimeFormat().resolvedOptions().timeZone,
      'eyebrow',
    )
    dialog.scrollTop = 0
    return body
  }
  function summary() {
    ++generation
    clearTimeout(timer)
    const body = header('Night Shift')
    const { rows, failed, delivered, partial, from, to } = history
    const day = (t) =>
      new Date(t).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        ...(demo ? { timeZone: 'UTC' } : {}),
      })
    add(body, 'p', day(from) + ' ' + stamp(from) + ' — ' + day(to) + ' ' + stamp(to))
    if (partial) add(body, 'p', 'Partial history · totals may be incomplete.', 'warn')
    if (!rows.length) {
      add(
        body,
        'h3',
        partial
          ? 'No finishes in the available records.'
          : 'No scheduled finishes recorded in this window.',
      )
      return
    }
    const roll = add(body, 'div', '', 'tally')
    for (const [n, name] of [
      [rows.length, 'Finished'],
      [failed.length, 'Failed'],
      [delivered, 'Delivered'],
    ]) {
      const item = add(roll, 'div')
      add(item, 'strong', n)
      add(item, 'span', name)
    }
    const tools = add(body, 'div', '', 'tools')
    button(tools, 'Highlights', () => play(highlights(rows)), 'gold')
    if (failed.length) button(tools, 'Failures only', () => play(failed), 'warn')
    button(tools, 'Full shift', () => play(rows))
    add(
      body,
      'p',
      'Read-only replay · mapped to today’s rooms. Delivery is a separate receipt, not proof of an outcome.',
    )
    for (const r of rows) {
      const { result, receipt } = outcome(r)
      const route = destinations(r, rooms()).map((d) => d.name)
      const b = button(
        body,
        stamp(r.end) + '  ·  ' + r.name,
        () => play([r]),
        'option ' + (r.result === 'error' ? 'warn' : ''),
      )
      add(b, 'small', result + ' · ' + receipt + '  /  ' + (route.join(' · ') || 'No room assigned'))
    }
  }
  function play(rows) {
    const v = ++generation
    clearTimeout(timer)
    const body = header('Replay')
    const cues = frames(rows)
    let index = 0,
      paused = reduced.matches,
      lastRoom,
      serial = 0
    const tools = add(body, 'div', '', 'tools')
    button(tools, 'Summary', summary)
    const prev = button(tools, 'Previous', () => seek(index - 1))
    const toggle = button(
      tools,
      'Pause',
      () => {
        if (index === cues.length - 1) {
          index = 0
          paused = false
        } else paused = !paused
        show()
      },
      'gold',
    )
    const next = button(tools, 'Next', () => seek(index + 1))
    const slider = add(body, 'input')
    slider.type = 'range'
    slider.min = '0'
    slider.max = cues.length - 1
    slider.step = '1'
    slider.setAttribute('aria-label', 'Replay timeline')
    slider.oninput = () => seek(Number(slider.value))
    const caption = add(body, 'div', '', 'caption')
    caption.setAttribute('aria-live', 'polite')
    const scene = add(body, 'div', '', 'projector')
    const route = add(body, 'div', '', 'route')
    add(
      body,
      'p',
      'Recorded events only. No jobs are run. Room assignments reflect your current layout.',
    )
    function seek(i) {
      paused = true
      index = i
      show()
    }
    function show() {
      clearTimeout(timer)
      const ticket = ++serial
      const { r, start } = cues[index],
        { result, receipt } = outcome(r)
      const matches = destinations(r, rooms())
      const target = matches[0]
      const finished = index === cues.length - 1
      prev.disabled = index === 0
      next.disabled = finished
      slider.value = index
      toggle.textContent = finished ? 'Replay again' : paused ? 'Play' : 'Pause'
      caption.replaceChildren()
      add(
        caption,
        'span',
        'Replay ' + (index + 1) + ' / ' + cues.length + ' · ' + stamp(start ? r.at : r.end),
        'code',
      )
      add(caption, 'h3', r.name)
      add(
        caption,
        'div',
        start ? 'Recorded start' : 'Run: ' + result + ' · Delivery: ' + receipt,
        !start && r.result === 'error' ? 'warn' : '',
      )
      route.textContent = matches.map((t) => t.name).join('  ·  ') || 'No room assigned · archive only'
      const state = start
        ? 'running'
        : r.result === 'error'
          ? 'error'
          : r.result === 'ok'
            ? 'completed'
            : 'idle'
      const reading = () => ({
        state,
        mode: state,
        active: start ? 1 : 0,
        label: start ? 'Recorded start' : result,
        headline: r.name,
        signals: {},
        jobs: [],
        staff: [],
        incident: state === 'error',
        top: { id: r.id + ':' + index, at: r.end, delivery: start ? null : r.delivery },
      })
      const same = target && target === lastRoom
      lastRoom = target
      if (!same) scene.replaceChildren()
      const out = target && !same ? add(scene, 'canvas') : null
      if (!target) {
        const slip = add(scene, 'section', '', 'archive-slip')
        add(slip, 'strong', 'Night archive', 'eyebrow')
        const log = add(slip, 'dl')
        function entry(label, value) {
          add(log, 'dt', label)
          add(log, 'dd', value)
        }
        const hasStart = Number.isFinite(r.at) && r.at > 0 && r.at < r.end
        entry('Started', hasStart ? stamp(r.at) : 'Not recorded')
        if (!start) {
          entry('Finished', stamp(r.end))
          entry('Run', result)
          entry('Delivery', receipt)
          if (r.delivery === 'delivered') add(slip, 'small', 'Receipt time not recorded.')
        } else add(slip, 'small', 'Advance to the finish to see the result.')
      }
      stage.then(async (engine) => {
        if (!engine || v !== generation || ticket !== serial) return
        if (same) engine.update(reading)
        else await engine.stage(target ? [{ out, r: target, focus: true }] : [], extras(), reading)
      })
      if (!paused && !finished)
        timer = setTimeout(
          () => {
            if (v === generation && ticket === serial) {
              index++
              show()
            }
          },
          start ? 1800 : 3200,
        )
    }
    show()
    slider.focus()
  }
  document.getElementById('replay').onclick = async () => {
    const v = ++generation
    const body = header('Night Shift')
    dialog.showModal()
    controller = new AbortController()
    const wait = add(body, 'p', 'Reading recorded finishes…')
    try {
      const h = demo
        ? training()
        : await (await fetch('/ledger/history', { cache: 'no-store', signal: controller.signal })).json()
      if (v !== generation || !dialog.open) return
      history = shift(h, demo)
      summary()
    } catch {
      wait.textContent = 'History unavailable. No conclusions can be drawn. Close and try again.'
    }
  }
}
