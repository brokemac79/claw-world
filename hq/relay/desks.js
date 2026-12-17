import { inspectRelay, writeLetter } from './notice.js'
import { filenames, openExchange, opinion } from './exchange.js'
import { offerSetup } from '../voyage/invite.js'

const response = {
  owner: 'Who switches back?',
  record: 'Which record?',
  wording: 'Simpler words',
  accept: 'Clear to me',
}

function add(parent, tag, label, cls = '') {
  const el = document.createElement(tag)
  if (label) el.textContent = label
  el.className = cls
  parent.append(el)
  return el
}

function button(parent, label, fn, cls = '') {
  const el = add(parent, 'button', label, cls)
  el.type = 'button'
  el.onclick = fn
  return el
}

// Two roles on the same device. Only a deliberate file choice can bring in
// an outside desk. Treat the chain as anonymous, even when every hash matches.
export function desks(root, fly, explain) {
  let files, view, pending, version = 0, asking = false, draft
  const heading = add(root, 'h2')
  heading.tabIndex = -1
  const body = add(root, 'div')
  const status = add(root, 'p', '', 'vw-note')
  status.setAttribute('role', 'status')

  function focus() {
    root.closest('.vw-console').scrollTop = 0
    heading.focus({ preventScroll: true })
  }
  function stop() {
    version++
    pending = asking = false
    files = view = draft = undefined
    body.replaceChildren()
    status.textContent = ''
  }
  async function update(load) {
    if (pending) return
    pending = true
    const ticket = ++version
    try {
      const result = await load()
      if (ticket !== version) return
      files = result.files
      view = result.view
      draft = undefined
      render()
      fly(view.steps.at(-1))
    } catch {
      if (ticket !== version) return
      status.textContent = files
        ? 'Could not verify this exchange. Check the filenames, order and exact revision. Your desk is unchanged.'
        : 'The desk could not start. Return to the receipt and try again.'
      status.scrollIntoView({ block: 'nearest' })
    } finally {
      if (ticket === version) pending = false
    }
  }
  function choose(code) {
    if (!view?.next || pending) return
    update(async () => {
      const raw = await writeLetter(files, view.next, code, view.head)
      const next = [...files, raw]
      return { files: next, view: await inspectRelay(next) }
    })
  }
  function start() {
    stop()
    heading.textContent = 'Opening the desk…'
    update(async () => {
      // Give the visitor a real editorial decision on the first screen.
      const opening = [await writeLetter([], 'offer', 'B')]
      return { files: opening, view: await inspectRelay(opening) }
    })
  }

  function showQuestion() {
    if (pending || !view?.next) return
    const ticket = version
    const text = opinion(view)
    asking = true
    explain(true)
    heading.textContent = 'Ask for a second opinion'
    body.replaceChildren()
    add(body, 'p', 'Paste the question into your OpenClaw chat. Read its reasoning, then make your choice here.')
    const field = add(body, 'textarea', text)
    field.setAttribute('aria-label', 'Fictional desk question')
    field.readOnly = true
    field.spellcheck = false
    button(body, 'Copy question', async () => {
      try {
        await navigator.clipboard.writeText(text)
        if (asking && version === ticket) status.textContent = 'Copied. Nothing was sent.'
      } catch {
        if (!asking || version !== ticket) return
        field.value = text
        field.focus()
        field.select()
        status.textContent = 'Question selected. Use your device’s Copy command.'
      }
    }, 'vw-hot')
    button(body, '‹ Return to my desk', render, 'dr-link')
    status.textContent = 'Only the fictional brief, choices and wording are included.'
    focus()
  }

  function note(step, label) {
    const card = add(body, 'div', '', 'dr-note')
    const line = add(card, 'div', '', 'tk-bill')
    add(line, 'span', label)
    add(line, 'b', 'v' + step.revision)
    add(card, 'q', step.text)
    return card
  }
  function options() {
    const line = add(body, 'div', '', 'dr-options')
    for (const [code, description] of Object.entries(view.options)) {
      const b = button(line, response[code], () => choose(code))
      b.title = description
      b.dataset.choice = code
      b.setAttribute('aria-description', description)
    }
  }
  function edit() {
    const group = add(body, 'div', '', 'dr-drafts')
    group.setAttribute('role', 'group')
    group.setAttribute('aria-label', 'Replacement wording')
    const card = note({ revision: 2, text: '' }, 'London · Draft')
    const send = button(body, 'Send revision to Tokyo →', () => choose(draft), 'vw-hot')
    function show(code) {
      draft = code
      for (const b of group.children) b.setAttribute('aria-pressed', String(b.dataset.choice === code))
      card.querySelector('q').textContent = view.options[code]
      send.textContent = 'Send draft ' + code + ' to Tokyo →'
    }
    for (const code of Object.keys(view.options)) {
      const b = button(group, 'Draft ' + code, () => show(code))
      b.dataset.choice = code
    }
    card.querySelector('q').setAttribute('aria-live', 'polite')
    show(draft || Object.keys(view.options)[0])
  }
  function exchange() {
    const box = add(body, 'details', '', 'dr-exchange')
    add(box, 'summary', 'Desk files · ' + files.length + ' of 4')
    add(box, 'p', 'Each reply belongs to one draft. Checks show the chain is consistent. Anyone can recreate it.')
    for (const [i, step] of view.steps.entries()) {
      const entry = add(box, 'div')
      const name = filenames[i], raw = files[i]
      button(entry, 'Save ' + name, () => {
        const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }))
        const a = document.createElement('a')
        a.href = url
        a.download = name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 3000)
      })
      add(entry, 'p', step.text)
    }
    add(box, 'code', 'SHA-256 · ' + view.head)
    function picker(label, append) {
      const input = add(box, 'input')
      input.type = 'file'
      input.accept = '.json'
      input.multiple = true
      input.hidden = true
      button(box, label, () => input.click())
      input.onchange = () => {
        const chosen = [...input.files]
        input.value = ''
        if (chosen.length && !pending) update(() => openExchange(chosen, append ? files : []))
      }
    }
    add(box, 'p', 'Keep the original filenames. Add the next letter here, or replace this desk by opening a full set starting with london-1.json. Files stay on this device.')
    if (view.next) picker('Add next letter', true)
    picker('Open another set', false)
  }

  function render() {
    asking = false
    explain(false)
    body.replaceChildren()
    const last = view.steps.at(-1)
    if (view.next === 'reply') {
      heading.textContent = last.revision === 1 ? 'A caller is waiting.' : 'Is it clear now?'
      add(body, 'p', 'You’re at Tokyo reception. The screen says 9 am. The paper diary says 10. Paper wins. Only support can change versions.')
      note(last, 'London · Notice ' + last.choice)
      add(body, 'strong', 'What would you tell London?', 'dr-question')
      options()
    } else if (view.next === 'revise') {
      heading.textContent = 'London, try again.'
      add(body, 'p', 'Tokyo replied to notice ' + view.steps[0].choice + '. Choose a revision for the clerk.')
      add(body, 'blockquote', last.text)
      edit()
    } else {
      const agreed = view.status === 'accepted'
      heading.textContent = agreed ? 'Tokyo accepts.' : 'Still unresolved.'
      add(body, 'p', agreed ? 'Your two desks agreed on the wording. The release itself is unchanged.' :
        'The second review left a question open. The release still reached the inbox.')
      if (view.steps.length > 2) add(body, 'blockquote', view.steps[1].text)
      const card = note(view.steps.at(-2), 'London · Final notice')
      add(card, 'b', agreed ? 'Accepted' : 'Revise', 'dr-stamp')
      add(body, 'p', 'Tokyo · ' + last.text)
      button(body, 'Play again', start, 'dr-link')
      offerSetup(body)
    }
    if (view.next) button(body, 'Ask OpenClaw for an opinion', showQuestion, 'dr-link')
    exchange()
    status.textContent = 'You play both desks locally. Nothing is sent.'
    focus()
  }
  return {
    start, stop,
    back() {
      if (!asking) return false
      render()
      return true
    },
  }
}
