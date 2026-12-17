import { room, definition } from './catalogue.js'

// Strong clues only. One name can mean two things: leave it open in that case.
const clues = {
  post: /\b(inbox|gmail|email|imap|mailbox|himalaya|morning post)\b/,
  engineering: /\b(github|gitlab|codex|build|deployment|pull request)\b/,
  library: /\b(knowledge|obsidian|wiki)\b/,
  reception: /\b(calendar|agenda|appointment|reminders?|family diary)\b/,
  project: /\b(trello|kanban|jira|todoist)\b/,
  treasury: /\b(invoices?|xero|expenses)\b/,
  news: /\b(news|briefing|bulletin)\b/,
  recording: /\b(podcast|recording)\b/,
  home: /\b(thermostat|vacuum|home assistant|home energy)\b/,
  research: /\b(research|arxiv|papers)\b/,
  studio: /\b(film|video|image editing)\b/,
  weather: /\b(weather|rainfall)\b/,
  sales: /\b(crm|prospects?|leads)\b/,
  board: /\b(meetings?|minutes of meeting|transcript)\b/,
  social: /\b(linkedin|twitter|social media)\b/,
  trading: /\b(stocks|trading|markets?)\b/,
  support: /\b(helpdesk|support tickets?)\b/,
  gym: /\b(workouts?|fitness)\b/,
  shopping: /\b(shopping|groceries|price watch)\b/,
  kitchen: /\b(recipes?|meal plan)\b/,
  classroom: /\b(tutor|study|lessons?)\b/,
  travel: /\b(flights?|itinerary|travel)\b/,
  archives: /\b(archive|documents?|pdf)\b/,
}
export function matches(label) {
  if (typeof label !== 'string' || label.length > 200 || /[<>\p{Cc}\p{Cf}]/u.test(label)) return []
  const text = label.toLowerCase().replace(/[_-]/g, ' ')
  return Object.keys(clues).filter((id) => clues[id].test(text))
}
export function describe(source, ledger) {
  const job = ledger.jobs.find((j) => 'job:' + j.id === source.key)
  return [source.label, job?.agent, source.key, source.available ? '' : 'unavailable']
    .filter(Boolean)
    .join(' · ')
}
export function proposal(ids, ledger, saved = []) {
  const linked = new Set(saved.flatMap((r) => r.sources))
  const draft = []
  const optional = new Set(ids)
  const choices = []
  for (const s of ledger.sources.values()) {
    if (linked.has(s.key)) continue
    const direct = /^(job|feed|agent):/.test(s.key)
    const types = direct && !s.key.startsWith('agent:') ? matches(s.label) : []
    const preset = ids.some((id) => definition(id).source === s.key)
    if (!direct && !preset) continue
    let selected
    if (types.length === 1 && s.available) {
      selected = draft.find((r) => r.type === types[0])
      if (!selected) {
        selected = { ...room(types[0]), sources: [] }
        draft.push(selected)
        optional.delete(types[0])
      }
    }
    choices.push({
      source: s,
      target: selected?.key || '',
      reason: selected
        ? 'Name suggests ' + selected.name
        : types.length > 1
          ? 'Ambiguous name · choose manually'
          : preset
            ? 'Optional room feed · includes all matching activity'
            : 'Choose manually',
    })
  }
  return {
    draft,
    optional: [...optional],
    choices: choices.sort((a, b) => Number(!!b.target) - Number(!!a.target)),
  }
}
export function approve({ draft, choices }, prior = []) {
  const result = draft.map((r, i) => ({
    ...r,
    floor: Math.floor((i + prior.length) / 4),
    sources: choices.filter((c) => c.target === r.key).map((c) => c.source.key),
  }))
  result.sort((a, b) => Number(!a.sources.length) - Number(!b.sources.length))
  result.forEach((r, i) => (r.floor = Math.floor((i + prior.length) / 4)))
  return prior.concat(result)
}
