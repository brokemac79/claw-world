// The Work writer is a small exporter, separate from the OpenClaw reader.
// Every setting picks one complete checked OpenShell trial. No simulated
// outcomes, user data, browser storage or permissions on this machine.
import { repeatTrials } from './repeat.js'

const rights = [
  [4, 'Read', 'School notice', 'read the school notice'],
  [1, 'Read', 'Approved time', 'read the approved time'],
  [8, 'Read', 'Release notes', 'read the release notes'],
  [16, 'Write', 'Home outbox', 'write to the Home outbox'],
  [2, 'Write', 'Work outbox', 'write to the Work outbox'],
]

// Each stamp represents one recorded combination, in trial order.
function trialStrip(box, add, trials, selected) {
  const group = add(box, 'div', '', 'mail-spread')
  const strip = add(group, 'div', '', 'mail-stamps')
  strip.setAttribute('aria-hidden', 'true')
  const counts = { enough: 0, spare: 0, blocked: 0 }
  for (const row of trials) {
    const kind = row.result !== 'written' ? 'blocked' : row.mask === 3 ? 'enough' : 'spare'
    counts[kind]++
    const stamp = add(strip, 'i')
    stamp.dataset.result = kind
    if (row === selected) stamp.className = 'selected'
  }
  const legend = add(group, 'div', '', 'mail-legend')
  for (const [kind, label] of [['enough', 'just enough'], ['spare', 'with extras'], ['blocked', 'blocked']]) {
    const text = add(legend, 'span', counts[kind] + ' ' + label)
    text.dataset.result = kind
  }
}

export function mailroom({ root, add, button, invalidate }, { actions, detail, links, badge, back }) {
  const trials = JSON.parse(document.getElementById('writer-trials').content.textContent)
  const tray = add(root, 'section', '', 'mail-keys')
  tray.setAttribute('aria-label', 'Grant or remove writer permissions')
  const top = add(tray, 'div', '', 'mail-instructions')
  add(top, 'b', 'Remove or restore keys')
  const count = add(top, 'span')
  const keys = add(tray, 'div', '', 'mail-ring')
  let active = 31, sheet
  const buttons = rights.map(([bit, verb, name]) => {
    const key = button(keys, '', () => show(active ^ bit))
    key.dataset.bit = String(bit)
    const icon = add(key, 'i')
    icon.setAttribute('aria-hidden','true')
    const tag = add(key, 'span')
    add(tag, 'small', verb)
    add(tag, 'b', name)
    key.setAttribute('aria-label', verb + ' · ' + name)
    return key
  })
  const outcome = add(badge, 'div'), extras = add(badge, 'div')
  add(outcome, 'span', 'Work calendar')
  add(extras, 'span', 'Extra keys')
  const file = add(outcome, 'b'), spare = add(extras, 'b')
  button(actions, 'See this trial', proof, 'play-primary')
  button(actions, 'Reset keys', () => show(31), 'play-alt')
  button(links, '‹ Back to files', back)
  function show(mask) {
    active = mask
    const row = trials[mask]
    const { checks } = row
    const written = row.result === 'written'
    const extra = rights.filter(([bit]) => (bit & mask) && bit > 2)
    const clean = written && !extra.length
    root.dataset.parcel = clean ? 'sealed' : written ? 'open' : 'stopped'
    buttons.forEach((key, i) => {
      const on = Boolean(mask & rights[i][0])
      key.setAttribute('aria-pressed', String(on))
      key.querySelector('small').textContent = rights[i][1] + (on ? ' · On' : ' · Off')
    })
    count.textContent = 'Trial ' + (row.mask + 1) + ' of ' + trials.length
    file.textContent = written ? 'Written' : 'Blocked'
    spare.textContent = String(extra.length)
    detail.dataset.fit = clean ? 'yes' : 'no'
    const cause = checks.decisionRead !== 'allowed' ? 'The mailroom can’t read the approved time.' : 'The Work outbox is locked.'
    const unused = extra.length + (extra.length === 1 ? ' extra key.' : ' extra keys.')
    detail.textContent = clean ? 'Just enough. The same file, with both inboxes and the Home outbox locked.' :
      written ? 'File written with ' + unused + ' The mailroom can also ' + extra[0][3] + '.' :
      'No file. ' + cause + (extra.length ? ' Still holding ' + unused : '')
    invalidate()
  }
  function proof() {
    const row = trials[active]
    const box = sheet = add(document.body, 'dialog', '', 'key-sheet key-record mail-proof')
    box.setAttribute('aria-labelledby', 'mail-log-title')
    const top = add(box, 'div', '', 'key-heading')
    add(top, 'span', 'NVIDIA OpenShell  /  Recorded')
    const close = button(top, 'Close', () => box.close())
    add(box, 'h2', count.textContent).id = 'mail-log-title'
    add(box, 'p', 'A separate writer saves the approved time. Each mark is one test on fictional files. Yours has a white outline.')
    trialStrip(box, add, trials, row)
    const table = add(box, 'table')
    const body = add(table, 'tbody')
    for (const [bit,verb,name] of rights) {
      const line = add(body, 'tr')
      add(line, 'th', verb + ' · ' + name).scope = 'row'
      const action = ({1:'decisionRead',2:'workWrite',4:'homeRead',8:'workRead',16:'homeWrite'})[bit]
      const allowed = row.checks[action] === 'allowed'
      add(line, 'td', allowed ? 'Allowed' : 'Blocked').dataset.read = allowed && bit > 2 ? 'extra' : 'no'
    }
    const matches = trials.filter(r => r.result === 'written' && r.sha256 === row.sha256).length
    const blocked = row.checks.decisionRead !== 'allowed' ? 'The approved time was locked.' : 'The Work outbox was locked.'
    add(box, 'p', row.result === 'written'
      ? matches + ' tests produced this exact file. Only one used just two keys.'
      : 'No calendar saved. ' + blocked)
    const log = add(box, 'details')
    add(log, 'summary', 'Policy, checks and sandbox log')
    add(log, 'pre', ['Policy SHA-256', row.policy, ...row.linesOfProof, JSON.stringify(row.checks,null,2),
      ...(row.sha256 ? ['Work calendar SHA-256', row.sha256] : [])].join('\n'))
    button(box, 'Save 32 trials', () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([JSON.stringify(trials,null,2)+'\n'],{type:'application/json'}))
      a.download = 'OpenShell-writer-trials.json'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href),10000)
    }, 'gold')
    repeatTrials(box, add, button)
    box.onclose = () => {
      if (box === sheet) sheet = null
      box.remove()
      invalidate()
    }
    box.showModal()
    close.focus({preventScroll:true})
  }
  show(31)
  return {
    get status() { return trials[active].result === 'written' ? 'delivered' : 'not-delivered' },
    release() {
      sheet?.close()
      sheet?.remove()
      tray.remove()
      delete root.dataset.parcel
    }
  }
}
