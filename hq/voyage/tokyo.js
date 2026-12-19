import { trace } from './trace.js'

// These are the three results of a fixed disposable exercise. Recalculate the
// embedded files in the browser, never claim to read the offline agent's inbox.
export async function verifyTrace(rows, digest = globalThis.crypto?.subtle) {
  if (!digest) return 'unavailable'
  try {
    if (!Array.isArray(rows) || rows.length !== 3) return 'mismatch'
    const encoder = new TextEncoder()
    for (const [i, row] of rows.entries()) {
      const bytes = new Uint8Array(await digest.digest('SHA-256', encoder.encode(row.file)))
      const hash = [...bytes].map(b => b.toString(16).padStart(2, '0')).join('')
      const passed = hash === rows[0].expectedSHA256
      const delivered = row.desk === 'TYO' && passed
      if (hash !== row.bundleSHA256 || row.expectedSHA256 !== rows[0].expectedSHA256 ||
          passed !== (i > 0) || delivered !== (i === 2) ||
          row.desk !== ['TYO', 'LON', 'TYO'][i] ||
          row.build !== (passed ? 'passed' : 'failed') ||
          row.tokyo !== (delivered ? 'received' : 'not-delivered') ||
          row.inboxSHA256 !== (delivered ? hash : null)) return 'mismatch'
    }
    return 'match'
  } catch {
    return 'unavailable'
  }
}

export const request = 'From https://github.com/brokemac79/claw-world on main, follow RESCUE.md for the fictional Tokyo release. Show me Engineering before the repair. Why didn’t the 07:49 release get there? Fix only the disposable project. Check the build and local receipt separately, show me what changed and keep the original failure in history. No real jobs, private data, deployment or external delivery.'
const times = trace.map(r => new Date(r.at).toISOString().slice(11, 16))
const chapters = [
  ['Did the file arrive?', 'London Engineering must send the Tokyo team a release file. Missing rollback instructions blocked the build. Both inboxes are demo folders.', 'Fix the notes →'],
  ['Passed, but sent to the wrong team', 'The file passed its checks, but London copied it to its own folder. Tokyo’s inbox is still empty.', 'Correct the address →'],
  ['Delivery confirmed', 'Tokyo received the exact file London approved. Compare the two successful runs to see why checking the destination matters.', 'Explore Tokyo →'],
]

const ticket = `
  <div class="tk-over">Fictional case replay</div>
  <nav aria-label="Recorded checks" class="tk-tabs">
    <button>07:49</button><button>08:13</button><button>08:14</button>
  </nav>
  <div class="tk-main">
    <div aria-live="polite" aria-atomic="true">
      <h2></h2><p class="tk-story"></p>
    </div>
    <div class="tk-paper">
      <div class="tk-bill"><span>Destination</span><strong></strong></div>
      <div class="tk-lines"></div>
      <div class="tk-proof"><span>Job <b></b></span><span>Tokyo inbox <b></b></span></div>
    </div>
    <button class="tk-hashes"></button>
    <button class="tk-review" hidden>Review the note for reception →</button>
    <button class="vw-hot tk-next"></button>
    <button class="tk-ask">Try with OpenClaw</button>
  </div>
  <div class="tk-desk" hidden></div>
  <div class="tk-detail" hidden>
    <h2>File evidence</h2>
    <p class="tk-result"></p>
    <dl></dl>
    <button class="tk-back">‹ Back to replay</button>
  </div>
  <div class="tk-agent" hidden>
    <h2>Can your agent fix delivery?</h2>
    <p>The London team needs to get a file to the Tokyo team. Both inboxes are local folders. Give OpenClaw a fresh practice copy.</p>
    <div class="tk-request" tabindex="0"></div>
    <button class="vw-hot tk-copy">Copy request for OpenClaw</button>
    <p class="vw-note" role="status"></p>
    <details class="tk-direct">
      <summary>Send directly from a local checkout</summary>
      <p>This tour has no chat access. To enable one send, run <code>node hq/preview.mjs --send-rescue main</code> in your trusted Claw World checkout. Replace main with your agent ID and open the link printed there.</p>
    </details>
    <button class="tk-back">Watch the recorded repair →</button>
  </div>
  <p class="vw-note tk-note">Recorded checks · UTC · No external delivery</p>`

export function makeTokyo(root, { frame, visit, explain }) {
  root.innerHTML = ticket
  const find = s => root.querySelector(s)
  const tabs = [...root.querySelectorAll('.tk-tabs button')]
  const sections = ['main', 'detail', 'agent', 'desk']
  const reviewButton = find('.tk-review')
  let second, opening = 0
  const next = find('.tk-next')
  const hashButton = find('.tk-hashes')
  const ask = find('.tk-ask')
  const message = find('.tk-agent .vw-note')
  const prompt = find('.tk-request')
  const needs = 'Your agent needs repo access, Node 24+ and npm.'
  let directRequest = false
  const text = (tag, value) => {
    const element = document.createElement(tag)
    element.textContent = value
    return element
  }
  let current = 0, pane, review = 'checking'
  function attest() {
    const lines = {
      checking: 'Checking the embedded files…',
      match: 'Your browser rechecked the embedded build files. The inbox hash comes from the recorded local check.',
      unavailable: 'Recorded hashes only. This browser could not recheck the files.',
      mismatch: 'File check failed. Do not rely on this copy of the replay.',
    }
    find('.tk-result').textContent = lines[review]
    hashButton.textContent = review === 'mismatch' ? 'File check failed' :
      'Compare file fingerprints ↗'
    hashButton.setAttribute('aria-label', 'Compare recorded SHA-256 hashes')
    next.disabled = review === 'mismatch'
    reviewButton.hidden = current !== 2 || review !== 'match' || !globalThis.crypto?.randomUUID
  }
  verifyTrace(trace).then(result => {
    review = result
    attest()
    if (review === 'mismatch') section('detail')
  })

  function section(name, focus) {
    if (name !== 'desk') stop()
    pane = name
    root.dataset.pane = name
    const asking = name === 'agent'
    const desk = name === 'desk'
    explain(asking, desk)
    find('.tk-over').textContent = desk ? 'Second opinion' :
      asking ? 'Start a fresh case' : 'Fictional replay · ' + (current + 1) + ' of 3'
    find('.tk-tabs').hidden = asking || desk
    find('.tk-note').hidden = asking || desk
    find('.tk-note').textContent = current === 2
      ? 'Local folders · Demo HQ stays at 08:12 UTC'
      : 'Fictional teams · Two local folders · Times in UTC'
    find('.tk-agent .tk-back').textContent = directRequest ? 'Watch the recorded repair →' : '‹ Back to replay'
    for (const id of sections) find('.tk-' + id).hidden = name !== id
    message.textContent = asking ? needs : ''
    if (focus) focus.focus({ preventScroll: true })
    root.parentElement.scrollTop = 0
    if (focus === reviewButton) reviewButton.scrollIntoView({ block: 'nearest' })
  }
  function stop() {
    opening++
    reviewButton.disabled = false
    second?.stop()
  }
  reviewButton.onclick = async () => {
    if (current !== 2 || review !== 'match') return
    const token = ++opening
    reviewButton.disabled = true
    try {
      const { desks } = await import('../relay/desks.js')
      if (token !== opening || !root.closest('dialog')?.open) return
      second ??= desks(find('.tk-desk'), step => frame(2, trace[2].at, times[2], step),
        question => explain(false, true, question))
      section('desk')
      second.start()
    } catch {
      if (token !== opening) return
      reviewButton.disabled = false
      reviewButton.textContent = 'Desk unavailable · Retry'
    }
  }
  function back() {
    if (pane === 'desk') {
      if (!second.back()) select(2, reviewButton)
      return true
    }
    if (pane === 'agent' && directRequest) return false
    if (pane === 'main') return false
    section('main', pane === 'detail' ? hashButton : ask)
    return true
  }
  function select(index, focus = tabs[index]) {
    current = index
    const row = trace[index]
    const [title, body, action] = chapters[index]
    root.dataset.step = String(index)
    tabs.forEach((button, i) => {
      button.textContent = times[i]
      button.setAttribute('aria-pressed', String(i === index))
    })
    find('.tk-main h2').textContent = title
    find('.tk-story').textContent = body
    find('.tk-bill strong').textContent = row.desk === 'TYO' ? 'Tokyo team' : 'London team'
    const expected = trace[2].file.trimEnd().split('\n')
    const actual = row.file.trimEnd().split('\n')
    find('.tk-lines').replaceChildren(...expected.map((line, i) => {
      const missing = actual[i] !== line
      const item = text('div', (missing ? '− ' : i === 2 ? '+ ' : '  ') + line)
      if (missing) item.className = 'tk-missing'
      else if (i === 2) item.className = 'tk-added'
      if (missing) item.append(text('small', 'missing'))
      return item
    }))
    const statuses = root.querySelectorAll('.tk-proof b')
    statuses[0].textContent = row.build === 'passed' ? 'Passed' : 'Failed'
    statuses[1].textContent = row.tokyo === 'received' ? 'Received' : 'No receipt'
    statuses[0].classList.toggle('tk-ok', row.build === 'passed')
    statuses[1].classList.toggle('tk-ok', row.tokyo === 'received')
    const details = find('dl')
    details.replaceChildren()
    for (const [name, hash] of [
      ['Approved file', row.expectedSHA256],
      ['Built file', row.bundleSHA256],
      ['Local Tokyo inbox', row.inboxSHA256],
    ]) {
      details.append(text('dt', name), text('dd', hash || 'No receipt'))
    }
    next.textContent = action
    attest()
    section(review === 'mismatch' ? 'detail' : 'main', focus)
    frame(index, row.at, times[index])
  }
  tabs.forEach((b, i) => { b.onclick = () => select(i) })
  next.onclick = () => current === trace.length - 1 ? visit() : select(current + 1, next)
  ask.onclick = () => {
    directRequest = false
    section('agent', find('.tk-copy'))
  }
  hashButton.onclick = () => section('detail', find('.tk-detail .tk-back'))
  find('.tk-detail .tk-back').onclick = back
  find('.tk-agent .tk-back').onclick = () => {
    if (!directRequest) return back()
    directRequest = false
    select(0)
  }
  prompt.textContent = request
  find('.tk-copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(request)
      message.textContent = 'Copied. Paste it into your own OpenClaw chat.'
    } catch {
      prompt.focus()
      const range = document.createRange()
      range.selectNodeContents(prompt)
      window.getSelection().removeAllRanges()
      window.getSelection().addRange(range)
      message.textContent = 'Request selected. Use your device’s Copy command.'
    }
  }
  return {
    start(agent = false, hashes = false) {
      directRequest = agent
      select(hashes ? trace.length - 1 : 0)
      if (hashes) section('detail', find('.tk-detail .tk-back'))
      if (agent && review !== 'mismatch') section('agent', find('.tk-copy'))
    },
    back, stop,
  }
}

// The destination changes only after the recorded inbox check. No message
// moves on the first two legs. The arc represents the fictional journey.
export function envelope(c, point, fraction, size, status, elapsed) {
  const where = point(fraction)
  if (!where) return
  const [x, y] = where
  const ink = ['#ff856a', '#ffd086', '#81f4d1'][status]
  c.save()
  c.translate(x, y)
  c.scale(size, size)
  if (status === 2 && elapsed >= 1 && elapsed < 1.42) {
    const f = (elapsed - 1) / .42
    c.globalAlpha = 1 - f
    c.strokeStyle = ink
    c.lineWidth = 2
    c.beginPath()
    c.arc(0, 0, 20 + 60 * f, 0, Math.PI * 2)
    c.stroke()
    c.globalAlpha = 1
  }
  c.shadowColor = ink
  c.shadowBlur = 18
  c.fillStyle = '#ffe2ac'
  c.beginPath()
  c.roundRect(-16, -11, 32, 22, 3)
  c.fill()
  c.shadowBlur = 0
  c.lineWidth = 1.6
  c.strokeStyle = '#704222'
  c.stroke()
  c.beginPath()
  c.moveTo(-15, -9)
  c.lineTo(0, 2)
  c.lineTo(15, -9)
  c.stroke()
  c.fillStyle = '#be3c2c'
  c.beginPath()
  c.arc(0, 1, 3.7, 0, Math.PI * 2)
  c.fill()
  c.restore()
}
