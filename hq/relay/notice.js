// Fictional editorial exercise, not a rescue receipt. Only codes cross desks.
// Both desks reconstruct the same brief and wording from their trusted copy.
const release = 'Claw Desk 1.8\n変更点: Calendar sync\nRollback: 1.7\n'
const brief = 'Tokyo reception shares a calendar. A booking time looks wrong after sync. ' +
  'Would a new clerk know which record to trust while waiting, and who can switch back to 1.7? ' +
  'The paper diary is authoritative. Only support can change versions. Judge clarity under pressure.'
const notices = {
  A: 'Calendar sync is new in 1.8. If times disagree, use the paper diary and arrange a rollback to 1.7.',
  B: 'If the synced calendar looks wrong, call support to restore 1.7. Check bookings as usual while you wait.',
  C: 'If calendar sync shows a different time, use the paper diary. Call support: they can switch back to 1.7.',
  D: 'Paper diary first if the new calendar disagrees. Support handles the return to 1.7.',
}
const decisions = {
  owner: 'It sounds as if reception might need to change versions. Make the support team’s role explicit.',
  record: 'A clerk could still use the disputed screen while waiting. Name the paper diary as the record to trust.',
  wording: 'The technical wording slows down a busy clerk. Put the immediate action first in everyday language.',
  accept: 'I can tell which record to use now and who can restore the previous version.',
}
const requireValid = ok => { if (!ok) throw Error('Invalid fictional notice exchange') }

// A random first reference separates identical drafts in different exercises.
// Later references bind the entire preceding exchange, not a revision number alone.
async function letter(index, choice, parent) {
  const london = index % 2 === 0
  const options = london ? notices : decisions
  requireValid(typeof choice === 'string' && Object.hasOwn(options, choice))
  if (!index) requireValid(typeof parent === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(parent))
  const data = {
    format: 'claw-desk-1.8/notice-v1', simulated: true, role: london ? 'London' : 'Tokyo',
    revision: index < 2 ? 1 : 2, choice, parent,
  }
  const bytes = new TextEncoder().encode(JSON.stringify([release, brief, options[choice], data]))
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const sha256 = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('')
  return {
    raw: JSON.stringify({ ...data, sha256 }) + '\n',
    step: { role: data.role, revision: data.revision, choice, text: options[choice] },
    sha256,
  }
}

// Pass file contents in order. Reject extra fields, duplicate keys, noncanonical
// encoding and mismatches. Never return received prose to a renderer or agent.
export async function inspectRelay(files) {
  requireValid(Array.isArray(files) && files.length <= 4)
  const steps = []
  let head = null, status = 'draft', next = 'offer'
  for (const raw of files) {
    requireValid(next && typeof raw === 'string' && raw.length <= 512)
    let packet
    try { packet = JSON.parse(raw) } catch { throw Error('Invalid notice JSON') }
    requireValid(packet && typeof packet === 'object')
    const { choice, parent } = packet
    const entry = await letter(steps.length, choice, head ?? parent)
    requireValid(raw === entry.raw && (next !== 'revise' || choice !== steps[0].choice))
    steps.push(entry.step)
    head = entry.sha256
    status = next !== 'reply' ? 'awaiting' : choice === 'accept' ? 'accepted' : 'objected'
    next = status === 'awaiting' ? 'reply' : status === 'objected' && steps.length === 2 ? 'revise' : null
  }
  const options = !next ? {} : next === 'reply' ? { ...decisions } : { ...notices }
  if (next === 'revise') delete options[steps[0].choice]
  return { simulated: true, release, brief, steps, status, head, next, options }
}

// The caller chooses a verdict. No wording is automatically right or wrong.
export async function writeLetter(files, action, choice, expected = null) {
  const { next, head, options } = await inspectRelay(files)
  requireValid(next && action === next && expected === head &&
    typeof choice === 'string' && Object.hasOwn(options, choice))
  return (await letter(files.length, choice, head ?? crypto.randomUUID())).raw
}
