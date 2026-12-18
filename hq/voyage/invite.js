// Only the fictional World and rehearsal load this module. The request is
// built from constants, independent of the case, URL, layout and local data.
const requests = [
  ['Needs attention', 'What needs my attention now? Include the review link if available.'],
  ['Last night', 'What happened overnight? Include the Night Shift link, time zone and any gaps.'],
  ['Room plan', 'Explain your room choices. Include the design link so I can adjust them.'],
]
export function setupRequest(index) {
  if (!Number.isInteger(index) || !requests[index]) throw Error('Unknown setup request')
  return [
    requests[index][1] + '\n\n',
    'On my trusted single-user host, set up https://github.com/brokemac79/claw-world on main per AGENTS.md. ',
    'Build the rooms for my OpenClaw using existing GitHub access if available. Keep HQ on loopback. Verify a fresh private brief or stop. Share the building link without names or logs. ',
    'No publishing, job changes or retries.',
  ].join('')
}

const panel = `
  <div class="ki-head">
    <span>
      <svg width="32" height="24" viewBox="0 0 32 24" aria-hidden="true">
        <path d="M16 10H30V16H26V13H22V16H18V13H16M9 5a7 7 0 1 0 0 14A7 7 0 1 0 9 5ZM6 12a1 1 0 1 0 2 0 1 1 0 0 0-2 0Z"
          fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" />
      </svg> Private HQ
    </span>
    <button type="button" aria-label="Close setup preview">Close</button>
  </div>
  <div class="ki-body">
    <h2 id="ki-title">Build my private HQ</h2>
    <p>Paste one request into a private OpenClaw chat. Your agent chooses the rooms, builds your HQ and checks the link.</p>
    <div class="ki-title" id="ki-question">Include in the reply</div>
    <div class="ki-options" role="group" aria-labelledby="ki-question"></div>
    <div class="ki-request" aria-live="polite" tabindex="0"></div>
    <p class="ki-consent"><strong>Sending this request</strong> lets your agent install local HQ dependencies and read health, schedules, recent runs, session metadata, host readings and available GitHub activity. Other processes on that machine can reach HQ.<span hidden> Reading history can update daily totals if archiving is already on.</span></p>
    <button class="ki-copy gold" type="button">Copy request for OpenClaw</button>
    <p class="ki-status" role="status"></p>
  </div>`

export function invite(source) {
  if (!document.documentElement.hasAttribute('data-demo') || document.querySelector('.ki-dialog')) return
  const dialog = document.createElement('dialog')
  dialog.className = 'ki-dialog'
  dialog.setAttribute('aria-labelledby', 'ki-title')
  dialog.innerHTML = panel
  const get = selector => dialog.querySelector(selector)
  const choices = get('.ki-options')
  const status = get('.ki-status')
  const request = get('.ki-request')
  const copy = get('.ki-copy')
  const close = get('.ki-head button')
  let version = 0
  function pick(index) {
    version++
    for (const [i, b] of [...choices.children].entries()) b.setAttribute('aria-pressed', String(index === i))
    const [opening, instructions] = setupRequest(index).split('\n\n')
    const lead = document.createElement('strong')
    lead.textContent = opening
    request.replaceChildren(lead, '\n\n' + instructions)
    get('.ki-consent span').hidden = index !== 1
    status.textContent = 'Preview only. Nothing runs or connects here.'
  }
  for (const [index, [name]] of requests.entries()) {
    const choice = document.createElement('button')
    choice.type = 'button'
    choice.textContent = name
    choice.onclick = () => pick(index)
    choices.append(choice)
  }
  pick(0)
  copy.onclick = async () => {
    const ticket = ++version
    try {
      await navigator.clipboard.writeText(request.textContent)
      if (ticket === version && dialog.open) status.textContent = 'Copied. Paste it in your private OpenClaw chat when ready.'
    } catch {
      if (ticket !== version || !dialog.open) return
      request.focus()
      const range = document.createRange()
      range.selectNodeContents(request)
      const selection = window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      status.textContent = 'Request selected. Use your device’s Copy command.'
    }
  }
  const parent = source?.closest('dialog')
  const leave = () => dialog.close()
  close.onclick = leave
  parent?.addEventListener('close', leave, { once: true })
  dialog.onclose = () => {
    parent?.removeEventListener('close', leave)
    dialog.remove()
    if (source?.getClientRects().length) source.focus({ preventScroll: true })
    if (location.hash === '#my-hq') {
      try { history.replaceState(null, '', location.pathname + location.search) } catch {}
    }
  }
  document.body.append(dialog)
  dialog.showModal()
  dialog.scrollTop = 0
}

export function offerSetup(parent) {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'ki-open'
  b.textContent = 'Set up my own HQ…'
  b.setAttribute('aria-haspopup', 'dialog')
  b.onclick = () => invite(b)
  parent.append(b)
  return b
}
