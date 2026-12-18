import { blueprint, compose, draftRooms } from './blueprint.js'

const count = (n, noun) => n + ' ' + noun + (n === 1 ? '' : 's')
function why(group, demo) {
  if (group.pending)
    return (
      count(group.pending, 'session') +
      ' waiting for permission. Keep decisions in view without granting anything here.'
    )
  if (group.active)
    return (
      count(group.active, 'active session') +
      ' reported, with no schedules. A desk for ongoing work rather than an empty timetable.'
    )
  const facts = []
  if (group.failed)
    facts.push(
      group.failed === 1
        ? 'Latest run failed in the last 24 hours'
        : group.failed + ' schedules failed on their last run in the last 24 hours',
    )
  if (group.running) facts.push(count(group.running, 'schedule') + ' running')
  if (!facts.length && group.runs) facts.push(count(group.runs, 'run') + ' in recent history')
  const reason = group.failed
    ? 'A first stop for troubleshooting.'
    : group.items.length > 1
      ? 'Keep related schedules together.'
      : demo
        ? 'From the fictional work roster.'
        : 'Suggested by the schedule name.'
  return [reason, facts.length ? facts.join(' · ') + '.' : 'No recent run evidence.'].join(' ')
}

// This dialog owns only a draft. Leave the live stage, saved rooms and polling alone.
export function folio({
  dialog,
  demo,
  temporary,
  prior,
  skyline,
  profile,
  extras,
  read,
  accept,
  manual,
  add,
  button,
  thumb,
  floorName,
}) {
  const exit = () => dialog.close()
  dialog.replaceChildren()
  const head = add(dialog, 'div', '', 'folio-head')
  const heading = add(head, 'div')
  add(heading, 'small', (demo ? 'SIMULATED' : 'PRIVATE') +
    (temporary ? '   /   UNTIL RELOAD' : '   /   LOCAL PREVIEW'))
  add(heading, 'h2', 'Design my HQ')
  const x = button(head, '×', exit)
  x.setAttribute('aria-label', 'Close preview')
  const body = add(dialog, 'div', '', 'folio-body')
  const foot = add(dialog, 'div', '', 'folio-foot')
  const status = add(body, 'p', 'Checking the local snapshot…', 'folio-note')
  status.setAttribute('role', 'status')
  let model
  function stopModel() {
    model?.stop()
    model = null
    dialog.oncancel = null
    dialog.classList.remove('walking')
  }
  dialog.onclose = () => {
    if (dialog.open) return
    stopModel()
    dialog.replaceChildren()
    if (location.hash === '#design')
      history.replaceState(history.state, '', location.href.split('#')[0])
  }
  dialog.showModal()
  const alive = () => dialog.open && head.isConnected
  const tryManual = () => {
    exit()
    manual()
  }
  function empty(message) {
    status.textContent = message
    button(foot, 'Keep current HQ', exit)
    button(foot, 'Choose manually', tryManual, 'gold')
  }
  async function start() {
    const ledger = await read()
    if (!alive()) return
    const plan = blueprint(ledger, prior, demo)
    if (!plan.fresh) {
      empty(
        ledger.jobsPartial ? 'Partial schedule list. Try again before planning rooms.' :
          'No fresh schedule snapshot. Nothing inferred or connected. Check the local feed or try again.',
      )
      button(foot, 'Try again', () => {
        foot.replaceChildren()
        status.textContent = 'Checking…'
        start()
      })
      return
    }
    if (!plan.groups.length) {
      empty(
        prior.length >= 100
          ? 'All 100 room slots are in use. Your layout is unchanged.'
          : !plan.total
            ? 'No schedules or active work reported to design around. Start manually, or come back when work appears.'
            : plan.kept === plan.total
              ? 'Every schedule already has a room, including hidden rooms. Nothing to add.'
              : 'No clear new matches. Ambiguous or unknown schedules stay unassigned. Choose rooms manually from the editor.',
      )
      return
    }
    const draft = draftRooms(plan, demo, prior)
    let london = false
    const layoutRooms = () => compose(draft, prior, london ? skyline : null)
    const additions = () => layoutRooms().slice(prior.length)
    const summary = () =>
      prior.length
        ? 'Add only. Keep ' + count(prior.length, temporary ? 'current room' : 'saved room') + ' and all existing links.'
        : london ? 'London demo layout · 17 rooms. Spare rooms stay disconnected.'
        : 'Replace the starter only. Undo before editing or reloading.'
    let selected = draft[0]
    function page() {
      stopModel()
      body.replaceChildren()
      foot.replaceChildren()
      body.scrollTop = 0
      heading.tabIndex = -1
      heading.focus({ preventScroll: true })
    }
    async function walk() {
      page()
      dialog.classList.add('walking')
      const root = add(body, 'div', '', 'plan-walk')
      root.dataset.ready = 'loading'
      add(root, 'div', '', 'vista')
      const wait = add(root, 'div', 'Lighting the rooms…', 'lighting')
      wait.setAttribute('role', 'status')
      add(root, 'div', '', 'rail').setAttribute('aria-label', 'Preview camera')
      const rooms = layoutRooms().filter(r => !r.hidden).map(r => ({ ...r, sources: [] }))
      add(foot, 'span', (demo ? 'Simulated' : 'Private') + ' · ' + count(rooms.length, 'room') + ' · No live readings')
      const back = button(foot, '‹ Floor plan', preview)
      button(foot, 'Review rooms & links →', review, 'gold')
      back.focus({ preventScroll: true })
      dialog.oncancel = e => { e.preventDefault(); preview() }
      function fail() {
        if (!alive() || !root.isConnected) return
        model?.stop()
        model = null
        wait.hidden = false
        wait.textContent = 'Preview unavailable. Return to the plan.'
      }
      try {
        const { visit } = await import('./london.js')
        if (!alive() || !root.isConnected) return
        model = visit({
          root, rooms, extras, profile, model: true, add, button, fail,
          stateName: () => 'Preview',
          data: () => ({
            state: 'idle', mode: 'idle', label: 'Preview', active: 0,
            jobs: [], staff: [], signals: {}, top: null,
          }),
        })
      } catch { fail() }
    }
    function preview() {
      page()
      const choices = add(body, 'div', '', 'plan-actions')
      if (skyline) {
        for (const [name, value] of [['Compact', false], ['London · 17 rooms', true]]) {
          const key = button(choices, name, () => {
            if (value === london) return
            london = value
            preview()
            body.querySelector('.plan-actions [aria-pressed=true]').focus({ preventScroll: true })
          })
          key.setAttribute('aria-pressed', String(london === value))
        }
      } else add(choices, 'span', 'Include your current rooms in the preview')
      button(choices, 'Walk inside →', walk, 'accent')
      const layout = add(body, 'div', '', 'drawing')
      const board = add(layout, 'div', '', 'elevation')
      const rooms = additions()
      if (london) board.classList.add('landmark')
      const levels = [...new Set(rooms.map((r) => r.floor))].sort((a, b) => b - a)
      if (levels.length === 1) board.classList.add('single-level')
      const title = add(board, 'div', '', 'measure')
      add(title, 'b', prior.length ? 'New rooms' : 'Floor plan')
      add(title, 'span', count(rooms.length, 'room') + '  /  ' + count(levels.length, 'floor'))
      const bays = new Map()
      for (const floor of levels) {
        const line = add(board, 'div', '', 'folio-level')
        add(line, 'small', floorName(floor))
        for (const r of rooms.filter((r) => r.floor === floor)) {
          const g = draft.find((g) => g.room.key === r.key) || { room: r, spare: true, items: [] }
          const bay = button(
            line,
            '',
            () => {
              inspect(g)
              if (matchMedia('(max-width:760px)').matches)
                ticket.scrollIntoView({ block: 'nearest' })
            },
            'model-room',
          )
          if (g.spare) bay.classList.add('spare')
          thumb(bay, r.type).loading = 'eager'
          add(bay, 'span', r.name)
          bays.set(g, bay)
        }
      }
      const note = add(layout, 'div', '', 'folio-side')
      const coverage = draft
        .filter((g) => g.include)
        .flatMap((g) => g.items)
        .filter((i) => i.key.startsWith('job:')).length
      add(
        note,
        'h3',
        plan.total
          ? coverage + ' of ' + plan.total + ' schedules in plan'
          : 'A desk for active work',
      )
      add(
        note,
        'p',
        [
          london ? 'Bright rooms have proposals. Dim rooms are spare. Select one to see its plan.'
            : 'Failed runs first, then decisions and active work. Select a room to see why.',
          plan.kept ? plan.kept + ' already assigned.' : '',
          plan.uncertain ? plan.uncertain + ' unclear; left for manual review.' : '',
          plan.deferred ? plan.deferred + ' beyond this plan.' : '',
        ]
          .filter(Boolean)
          .join(' '),
      )
      const ticket = add(note, 'div', '', 'ticket')
      ticket.setAttribute('aria-live', 'polite')
      function inspect(g) {
        selected = g
        for (const [group, bay] of bays) bay.setAttribute('aria-pressed', String(group === g))
        ticket.replaceChildren()
        const r = rooms.find((r) => r.key === g.room.key)
        add(ticket, 'small', floorName(r.floor).toUpperCase() + '   /   DESIGN NOTE')
        add(ticket, 'h3', r.name)
        add(ticket, 'p', g.spare
          ? 'A spare room from the demo layout. No connections. Furnish it or give it work later.'
          : why(g, demo))
        for (const i of g.items) {
          const line = add(ticket, 'div', '', 'clue')
          add(line, 'bdi', i.label)
          if (i.failed || i.running) add(line, 'span', i.failed ? 'Last run failed' : 'Running')
        }
        ticket.scrollTop = 0
      }
      inspect(bays.has(selected) ? selected : draft.find((g) => g.include))
      add(
        note,
        'p',
        demo
          ? 'Fictional work only. Nothing saved yet.'
          : 'Names are clues, not account access. Links start off. No model or extra inspection.',
      )
      add(foot, 'span', summary())
      button(foot, 'Cancel', exit)
      button(foot, 'Review rooms & links →', review, 'gold')
    }
    function review() {
      page()
      const list = add(body, 'div', '', 'room-list')
      add(list, 'h3', 'Choose rooms and connections')
      add(
        list,
        'p',
        summary() +
          (temporary ? ' Changes disappear on reload. ' : ' ') +
          (demo ? 'Simulated schedules are preselected.' : 'Only ticked sources will be linked.') +
          ' Unticked sources stay disconnected.',
      )
      const spares = london ? add(list, 'p', '', 'spare-list') : null
      const labels = []
      function check(p, text, checked, change) {
        const field = add(p, 'label', '', 'pick')
        const input = add(field, 'input')
        input.type = 'checkbox'
        input.checked = checked
        input.onchange = () => {
          change(input.checked)
          update()
        }
        add(field, 'bdi', text)
        return input
      }
      for (const g of draft) {
        const row = add(list, 'div', '', 'choice')
        thumb(row, g.room.type)
        const basic = add(row, 'div')
        check(basic, g.room.name, g.include, (on) => (g.include = on))
        const floor = add(basic, 'small')
        const options = add(row, 'div')
        for (const item of g.items) {
          const text = item.key.startsWith('job:')
            ? item.label + ' · ' + item.key
            : item.label + ' (shared feed)'
          check(options, text, item.link, (on) => (item.link = on))
        }
        labels.push({ g, floor, options })
      }
      const tally = add(foot, 'span')
      tally.setAttribute('role', 'status')
      const back = button(foot, '‹ Preview', preview)
      button(foot, 'Cancel', exit)
      const apply = button(
        foot,
        'Accept design',
        async () => {
          apply.disabled = true
          back.disabled = true
          list.inert = true
          tally.textContent = 'Rechecking sources…'
          const current = blueprint(await read(), prior, demo)
          if (!alive()) return
          const error =
            JSON.stringify(plan) !== JSON.stringify(current)
              ? 'Work changed or went stale. Close and reopen to review a fresh plan.'
              : accept(layoutRooms())
          if (error) {
            tally.textContent = error
            return
          }
          exit()
        },
        'gold',
      )
      function update() {
        const rooms = additions()
        for (const { g, floor, options } of labels) {
          const r = rooms.find((r) => r.key === g.room.key)
          floor.textContent = r ? floorName(r.floor) : 'Not included'
          options.hidden = !r
        }
        if (spares) {
          const names = rooms.filter(r => !draft.some(g => r.key === g.room.key)).map(r => r.name)
          spares.textContent = 'Spare windows without links · ' + names.join(' · ')
        }
        const n = rooms.flatMap((r) => r.sources).length
        tally.textContent = count(rooms.length, 'new room') + ' · ' + count(n, 'new link')
        apply.textContent = n ? 'Accept & link ' + n : 'Accept without links'
        apply.disabled = back.disabled = !draft.some(g => g.include)
      }
      update()
    }
    preview()
  }
  start()
}
