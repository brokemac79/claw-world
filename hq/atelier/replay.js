import { rewind, scheduleTracks } from './rewind.js'
import { definition } from './catalogue.js'
import { miniature as illustrate } from './illustrated.js'
import {
  shift,
  recent,
  training,
  playbackMs,
  dwell,
  highlights,
  frames,
  hasStart,
  outcome,
  destinations,
} from './shift.js'

export function install({ demo, stage, add, button, rooms, extras, resume, canRewind, rewindHQ, reading }) {
  const dialog = document.getElementById('night')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const stamp = (t) =>
    new Date(t).toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      ...(demo ? { timeZone: 'UTC' } : {}),
    })
  const finishTime = t => new Date(t).toLocaleString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    ...(demo ? { timeZone: 'UTC' } : { timeZoneName: 'shortOffset' }),
  }) + (demo ? ' UTC' : '')
  let generation = 0,
    timer,
    history,
    toBuilding,
    link,
    visit,
    controller
  const exit = () => dialog.close()
  const clearNightLink = () => {
    if (link === location.hash && ['#night', '#rewind', '#recent', '#example'].includes(link)) {
      try { window.history.replaceState(null, '', location.pathname + location.search) } catch {}
    }
  }
  dialog.onclose = () => {
    // A close event can run after the user has reopened the projector.
    const enter = toBuilding
    toBuilding = null
    if (dialog.open) return
    ++generation
    clearTimeout(timer)
    controller?.abort()
    dialog.replaceChildren()
    if (enter) return enter()
    clearNightLink()
    resume(visit)
    // If a normal snapshot refresh removed the original comparison
    // button, leave the reader inside the still-open evidence drawer.
    const drawer = document.getElementById('drawer')
    if (drawer?.open && !drawer.contains(document.activeElement))
      document.getElementById('close').focus({ preventScroll: true })
    visit = null
  }
  function header(title, comparing = false) {
    // A link can arrive while the archive is still loading.
    dialog.replaceChildren(...dialog.querySelectorAll(':scope > .link-waiting'))
    const top = add(dialog, 'div', '', 'row')
    add(top, 'h2', title)
    const back = document.querySelector('.cinema[open]') ? 'Back to film'
      : comparing ? 'Back to evidence' : demo ? 'Back to showroom' : 'Back to live'
    button(top, back, exit, 'accent')
    const body = add(dialog, 'div', '', 'archive')
    add(
      body,
      'span',
      comparing ? (demo ? 'Simulated' : 'Private') + ' · Selected finishes · May have gaps'
      : demo
        ? 'Fictional · 12–13 Dec 2026 · UTC'
        : 'Private · recorded schedules · ' + Intl.DateTimeFormat().resolvedOptions().timeZone,
      'eyebrow',
    )
    dialog.scrollTop = 0
    return body
  }
  function miniature(parent, target) {
    if (!target) return
    illustrate(add(parent, 'span', '', 'miniature'), definition(target.type, extras()).design)
  }
  function summary(direct = false) {
    ++generation
    clearTimeout(timer)
    const daytime = !!history.tracks
    const body = header(daytime ? 'Recent runs' : 'Night Shift')
    stage.then((engine) => engine?.stage([]))
    body.classList.add('morning')
    const { rows, failed, delivered, partial, from, to } = history
    const day = (t) =>
      new Date(t).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        ...(demo ? { timeZone: 'UTC' } : {}),
      })
    add(body, 'p', day(from) + ' ' + stamp(from) + ' — ' + day(to) + ' ' + stamp(to), 'window-time')
    if (daytime) add(body, 'p', 'Last 24 hours · up to 100 runs in this reading. There may be gaps.', 'disclaimer')
    if (partial) add(body, 'p', 'Partial history · totals may be incomplete.', 'warn')
    if (!rows.length) {
      add(
        body,
        'h3',
        partial
          ? 'No finishes in the available records.'
          : 'No scheduled finishes recorded in this window.',
      )
      if (!daytime && reading) button(body, 'See recent runs →', () => openRecent(), 'gold')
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
    const tools = add(body, 'div', '', 'tools choices')
    const picks = highlights(rows)
    const ms = playbackMs(picks)
    const watch = button(tools, 'Watch highlights', () => play(picks, 'Highlights'), 'gold watch')
    if (ms) {
      const duration = add(watch, 'span', '≈ ' + Math.round(ms / 1000) + 's')
      duration.title = 'Playback time to the final event, excluding pauses and loading'
    }
    if (failed.length) button(tools, 'Failures only', () => play(failed, 'Failures only'), 'failures')
    const full = daytime ? 'All runs' : 'Full shift'
    button(tools, full, () => play(rows, full))
    if (canRewind?.()) {
      const key = button(tools, 'Rewind HQ', () => {
        const reel = rewind(rows, rooms())
        if (daytime) {
          reel.tracks = history.tracks
          if (direct === true) {
            reel.initial = history.fromStart ? 0 : reel.steps.length - 1
            reel.job = history.job
          }
        } else if (direct === true) {
          const latest = failed.at(-1)
          reel.initial = latest ? reel.steps.findIndex(step => step.time === latest.end) : 0
        }
        const archive = history
        toBuilding = () => rewindHQ(reel, partial, room => {
          if (room) return clearNightLink()
          history = archive
          dialog.showModal()
          summary()
          dialog.querySelector('.rewind-key')?.focus({ preventScroll: true })
        })
        exit()
      }, 'rewind-key')
      key.title = 'Move through recorded finishes on the whole building'
      if (direct === true) return key.click()
    }
    if (!daytime && reading) button(tools, 'Recent runs', () => openRecent(), 'recent-key')
    watch.focus({ preventScroll: true })
    if (failed.length) {
      const r = failed.at(-1)
      const target = destinations(r, rooms())[0]
      const jump = button(body, '', () => play([r], 'Failure review', true), 'jump')
      miniature(jump, target)
      const text = add(jump, 'span')
      add(text, 'span', 'Latest failure · ' + stamp(r.end), 'eyebrow')
      add(text, 'strong', r.name)
      add(text, 'small', (target?.name || 'No room assigned') + ' · ' + outcome(r).receipt)
      add(jump, 'span', 'View result →', 'jump-action')
    }
    add(
      body,
      'p',
      'Read-only · current room assignments. A delivery report does not confirm the intended outcome.',
      'disclaimer',
    )
    add(body, 'span', 'Recorded finishes', 'eyebrow')
    for (const r of rows) {
      const { result, receipt } = outcome(r)
      const assigned = destinations(r, rooms())
      const route = assigned.map((d) => d.name)
      const b = button(
        body,
        (daytime ? day(r.end) + ' ' : '') + stamp(r.end) + '  ·  ' + r.name,
        () => play([r]),
        'option ' + (r.result === 'error' ? 'warn' : ''),
      )
      miniature(b, assigned[0])
      add(b, 'small', result + ' · ' + receipt + '  /  ' + (route.join(' · ') || 'No room assigned'))
    }
  }
  function play(rows, title = 'Replay', jump = false, comparing = false) {
    const v = ++generation
    clearTimeout(timer)
    const body = header(title, comparing)
    body.classList.add('screening')
    const cues = frames(rows)
    let index = jump ? cues.length - 1 : 0,
      paused = comparing || jump || reduced.matches,
      lastRoom,
      // If the district is still loading, don't start compiling a second
      // WebGL scene against the first cue's deadline. Seeking stays in 3D.
      behind = !!document.querySelector('#panorama:not([hidden])[data-ready="loading"]'),
      serial = 0
    const tools = add(body, 'div', '', 'tools')
    if (!comparing) button(tools, 'Summary', () => summary())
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
    if (cues.length === 1) {
      prev.hidden = toggle.hidden = next.hidden = slider.hidden = true
    }
    slider.type = 'range'
    slider.min = '0'
    slider.max = cues.length - 1
    slider.step = '1'
    slider.setAttribute('aria-label', 'Replay timeline')
    slider.oninput = () => seek(Number(slider.value))
    const picks = []
    if (comparing) {
      tools.hidden = slider.hidden = true
      const choices = add(body, 'div', '', 'finish-choices')
      for (const [i, r] of rows.entries()) {
        const pick = button(choices, '', () => seek(i), r.result)
        add(pick, 'b', r.label)
        add(pick, 'span', stamp(r.end))
        add(pick, 'small', r.report)
        pick.title = finishTime(r.end)
        pick.setAttribute('aria-label', [r.label, pick.title, r.report].join(' · '))
        picks.push(pick)
      }
    }
    const caption = add(body, 'div', '', 'caption')
    caption.setAttribute('aria-live', 'polite')
    const scene = add(body, 'div', '', 'projector')
    const footer = add(body, 'div', '', 'location')
    const route = add(footer, 'div', '', 'route')
    const visitButton = button(footer, demo ? 'Open room →' : 'Open live room →', () => {}, 'accent')
    add(body, 'p', comparing ? 'Frozen comparison · Delivery reports do not prove receipt.'
      : 'Read-only replay · no jobs are run.', 'disclaimer')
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
      const matches = destinations(r, rooms(), start)
      const target = matches[0]
      const finished = index === cues.length - 1
      prev.disabled = index === 0
      next.disabled = finished
      slider.value = index
      slider.setAttribute(
        'aria-valuetext',
        stamp(cues[index].time) + ' · ' + r.name + ' · ' + (start ? 'Recorded start' : result),
      )
      visitButton.hidden = comparing || !target
      visitButton.onclick = () => {
        visit = target
        exit()
      }
      toggle.textContent = finished ? 'Replay again' : paused ? 'Play' : 'Pause'
      picks.forEach((pick, i) => pick.setAttribute('aria-pressed', String(i === index)))
      caption.replaceChildren()
      add(
        caption,
        'span',
        comparing ? finishTime(r.end)
        : 'Replay ' + (index + 1) + ' / ' + cues.length + ' · ' + stamp(start ? r.at : r.end),
        'code',
      )
      add(caption, 'h3', r.name)
      add(
        caption,
        'div',
        comparing ? result + ' · ' + r.report
        : start ? 'Recorded start' : 'Run: ' + result + ' · Delivery: ' + receipt,
        !start && r.result === 'error' ? 'warn' : '',
      )
      route.textContent = target?.name || (comparing ? 'No room assigned' : 'No room assigned · archive only')
      route.title = matches.map((t) => t.name).join(' · ')
      route.setAttribute('aria-label', route.title || route.textContent)
      const state = start
        ? 'running'
        : r.result === 'error'
          ? 'error'
          : r.result === 'ok'
            ? 'completed'
            : 'idle'
      body.dataset.state = state
      const reading = () => ({
        state,
        mode: state,
        active: start ? 1 : 0,
        label: start ? 'Recorded start' : result,
        headline: r.name,
        signals: {},
        jobs: [],
        staff: [],
        incident: false, // An archived failure is not a live alarm.
        top: { id: r.id + ':' + index, at: start ? r.at : r.end, delivery: start ? null : r.delivery },
      })
      const same = target && target === lastRoom && scene.querySelector('canvas.lit')
      lastRoom = target
      if (!same) scene.replaceChildren()
      // Scrubbing back must not leave the previous outcome on a room's sign.
      // The illustrated view has no baked-in statuses and needs no repaint.
      else if (!same.classList.contains('illustration')) same.classList.remove('lit')
      // Keep the correct design visible while the 3D scene is constructed.
      // On slow devices do not spend a whole cue compiling room geometry.
      if (target && !same) miniature(scene, target)
      scene.classList.toggle('rolling', !!target && !paused && !finished)

      if (!target) {
        const slip = add(scene, 'section', '', 'archive-slip')
        add(slip, 'strong', comparing ? 'Schedule record' : history?.tracks ? 'Recent run' : 'Night archive', 'eyebrow')
        const log = add(slip, 'dl')
        function entry(label, value) {
          add(log, 'dt', label)
          add(log, 'dd', value)
        }
        entry('Started', hasStart(r) ? stamp(r.at) : 'Not recorded')
        if (!start) {
          entry('Finished', stamp(r.end))
          entry('Run', result)
          entry('Delivery', comparing ? r.report : receipt)
          if (r.delivery === 'delivered') add(slip, 'small', 'Receipt time not recorded.')
        } else add(slip, 'small', 'Advance to the finish to see the result.')
      }
      stage.then(async (engine) => {
        if (!engine || v !== generation || ticket !== serial) return
        if (!paused && !finished && (behind || engine.slowProjection)) {
          scene.querySelector('canvas')?.remove()
          await engine.stage([])
        } else if (same) {
          engine.update(reading)
          engine.repaint()
        } else {
          const out = target ? add(scene, 'canvas') : null
          await engine.stage(target ? [{ out, r: target, focus: true }] : [], extras(), reading)
        }
      })
      if (!paused && !finished) {
        const due = performance.now() + dwell(cues[index])
        timer = setTimeout(() => {
          if (v === generation && ticket === serial) {
            if (performance.now() - due > 400) behind = true
            index++
            show()
          }
        }, dwell(cues[index]))
      }
    }
    show()
    ;(picks[0] || (slider.hidden ? tools.firstElementChild : slider)).focus({ preventScroll: true })
  }
  async function recorded(signal) {
    const res = await fetch('/ledger/history', {
      cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([signal, AbortSignal.timeout(45000)]),
    })
    if (!res.ok) throw Error('History unavailable')
    return res.json()
  }
  document.getElementById('replay').onclick = async () => {
    const v = ++generation
    const body = header('Night Shift')
    link = location.hash
    dialog.showModal()
    controller = new AbortController()
    const wait = add(body, 'p', 'Reading recorded finishes…')
    try {
      const h = demo ? training() : await recorded(controller.signal)
      if (v !== generation || !dialog.open) return
      history = shift(h, demo)
      summary(link === '#rewind' && location.hash === link)
    } catch {
      wait.textContent = 'History unavailable. No conclusions can be drawn. Close and try again.'
    }
  }
  // A second entry to the same projector. Use the already sampled state,
  // never an archive request. A missing selection cannot open a sibling.
  function openRecent(job, fromStart = false) {
    ++generation
    const { state, now } = reading()
    const sample = recent(state, now)
    if (!dialog.open) {
      link = location.hash
      dialog.showModal()
    }
    if (!sample || (job && !sample.rows.some(r => r.job === job))) {
      const body = header('Recent runs')
      add(body, 'p', sample ? 'No finish for that schedule in this reading.'
        : 'No fresh reading. Check the connection and try again.', 'warn')
      button(body, 'Check latest reading', () => openRecent(job, fromStart), 'accent')
      return
    }
    history = { ...sample, job, fromStart, tracks: scheduleTracks(sample.rows, state.jobs) }
    summary(true)
  }
  // Reuse the room projector above the open drawer. No archive request.
  const compare = (rows) => {
    link = location.hash
    dialog.showModal()
    play(rows, 'Compare finishes', false, true)
  }
  compare.recent = openRecent
  return compare
}
