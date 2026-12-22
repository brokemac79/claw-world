// The offline town makes no requests. Keep the sample separate from the private gateway.
export const highlights =
  'Three PRs need your review. Your 10am meeting moved to 11. The overnight stock sync failed.'
export const stockNote =
  'The supplier renamed Qty to Stock. Nothing has changed in the shop.\n\nMap Stock to quantity and test it on a copy first.'
export function sampleThreads(name) {
  const now = Date.now()
  const other = name === 'Scout' ? 'Pip' : 'Scout'
  const rows = [],
    history = new Map()
  const add = (room, title, status, offset, lines) => {
    const id = 'demo' + rows.length
    rows.push({
      id,
      room,
      agent: name,
      title,
      status,
      updatedAt: now - offset * 60000,
      createdAt: now - (offset + (room === 'engineering' ? 180 : 14)) * 60000,
      owner: room === 'agents' ? 'Helper' : 'You',
      kind: room === 'agents' ? 'helper' : 'chat',
      pinned: room === 'library',
      unread: room === 'mailroom',
      reply: status === 'finished',
    })
    history.set(
      id,
      lines.map((line, i) => ({
        role: i % 2 ? 'assistant' : 'user',
        text: line,
        at: now - (offset + (lines.length - 1 - i) * 4) * 60000,
      })),
    )
  }
  add('engineering', 'Fix the price tracker', 'active', 1, [
    'Why did my price alerts stop?',
    'The shop redesigned its product pages. The tracker was reading the crossed-out price instead of the sale price.',
    'Can you check the new price before turning alerts back on?',
    'The headphones show £79 in the basket and £99 on the old label. I’m checking the rest of your list now. Alerts are still paused.',
  ])
  add('mailroom', 'Missing morning briefing', 'finished', 4, [
    'Where’s my morning briefing?',
    'I saved the briefing, but Telegram didn’t confirm delivery. I stopped before retrying so you won’t get it twice.',
  ])
  add('agents', 'Test a price drop', 'waiting', 7, [
    'Check if a £5 drop triggers an alert.',
    'I’m waiting for the tracker to finish checking the new prices.',
  ])
  add('library', 'Weekend reading list', 'finished', 76, [
    'What did I save for the weekend?',
    'Three reads made the list. A guide to night photography, a walk along the Thames and a history of London’s lost rivers.',
    'Did I bookmark the rivers article twice?',
    'Yes. I kept the original and removed the duplicate. Your list is ready.',
  ])
  add('engineering', 'Review three pull requests', 'active', 11, [
    'Can you check the three PRs before I review them?',
    'I’m checking the changes and the test results.',
  ])
  rows.at(-1).agent = other
  let review = null
  return (action, o) => {
    if (action === 'list') return { rows: [...rows], agents: [name, other], profile: 'Offline example' }
    if (action === 'history') return { messages: history.get(o.id) || [] }
    if (action === 'prepare') return { ...o, title: rows.find((x) => x.id === o.id)?.title || 'New thread' }
    if (action === 'submit') {
      const p = o.ticket
      let row = rows.find((x) => x.id === p.id)
      if (!row) {
        row = {
          id: 'demo' + rows.length,
          room: p.room,
          agent: p.agent === other ? other : name,
          title: p.text.slice(0, 56),
          kind: 'chat',
          createdAt: Date.now(),
          owner: 'You',
        }
        rows.unshift(row)
        history.set(row.id, [])
      }
      const answer =
        row.room === 'mailroom' && /important|highlight|summary|summarise|briefing/i.test(p.text)
          ? highlights
          : row.room === 'engineering' && /stock sync/i.test(p.text)
            ? stockNote
            : null
      Object.assign(row, { status: 'active', reply: false, unread: false, updatedAt: Date.now() })
      history.get(row.id).push({ role: 'user', text: p.text, at: Date.now() })
      setTimeout(() => {
        row.status = 'finished'
        row.reply = true
        row.updatedAt = Date.now()
        history.get(row.id).push({
          role: 'assistant',
          text:
            answer ||
            'Demo only · This is where your OpenClaw’s answer will appear in private HQ. Nothing was sent.',
          at: Date.now(),
        })
      }, 3200)
      return { id: row.id }
    }
    if (action === 'review')
      review = {
        text: o.text,
        guests: 1,
        notes: [
          {
            by: 'Reviewer 1 · sample',
            text: /stock|quantity/i.test(o.text)
              ? 'Test a sold-out item too. Zero must stay zero.'
              : 'Could we see a summary of what changed before the next step?',
            at: Date.now(),
          },
        ],
        until: Date.now() + 1800000,
      }
    if (action === 'reviewState') return { review }
    if (action === 'comment') review.notes.push({ by: 'Owner', text: o.text, at: Date.now() })
    if (action === 'endReview') review = null
    return review
  }
}
