// Shared by the verified agent handover and the private first-open hook.
// Never echo snapshot text or source IDs in the agent summary.
import { catalogue, room } from './atelier/catalogue.js'
import { matches } from './atelier/connect.js'
import { collect } from './atelier/events.js'

const count = n => Number.isSafeInteger(n) && n >= 0 ? n : null

// Counts are source readings, not synthetic runs. An idle event with a newer
// timestamp would mask a successful build in the same Engineering room.
const githubSource = 'claw-world-github'
const reviewSource = 'claw-world-reviews'
export function githubFeeds(data) {
  if (!data || !Number.isSafeInteger(data.observed)) return []
  const reading = (source, label, observed = data.observed) => ({
    version: 1, source, name: 'GitHub · ' + label, observed, events: [],
  })
  const list = []
  if (count(data.merged7d) !== null)
    list.push(reading(githubSource, 'PRs merged in 7 days: ' + data.merged7d, data.mergedAt))
  if (count(data.reviewRequests) !== null)
    list.push(reading(reviewSource, 'Open review requests: ' + data.reviewRequests, data.reviewsAt))
  return list.every(f => f.name.length <= 42) ? list : []
}

// First-open vocabulary only. Don't widen discovery, the manual designer or
// skill hints. Generic words like check, digest, report and sync are not topics.
const topics = {
  engineering: /\b(git|repositories|repository|repo (issues?|activity|releases?)|merge requests?|pull requests?|pr (reviews?|checks?|triage)|code reviews?|issue triage|ci cd|ci pipelines?|continuous integration|container registr(?:y|ies)|dependency updates?|unit tests?|release notes?|changelogs?|dependabot|npm|docker|kubernetes|codebase)\b/,
  infrastructure: /\b(dns|ssl|tls|network latency|packet loss|domain (expiration|expiry|renewals?)|certificate expiry|firewall|vpn|connectivity|security (audits?|scans?|patches?)|vulnerabilit(?:y|ies))\b/,
  servers: /\b(servers?|uptime|cpu|ram usage|memory pressure|memory usage|service health|system health|system load|host health|vps)\b/,
  storage: /\b(disk|filesystem|storage (space|usage|capacity)|free space)\b/,
  archives: /\b(backups?|archiving|database snapshots?|file snapshots?|memory (cleanup|consolidation|maintenance)|retention policy)\b/,
  library: /\b(reading list|bookmarks?|documentation|notebooks?|knowledge base|books?|reading queue)\b/,
  research: /\b(journal articles?|publications?|preprints?|literature review|pubmed|citations?|scholar)\b/,
  post: /\b(e mail|emails|unread mail|outlook mail|mail box|mail digest|mailboxes|newsletters?|spam|mailing list|dmarc|smtp bounce rates?)\b/,
  reception: /\b(calendars|appointments|diary entries|birthdays?|anniversar(?:y|ies))\b/,
  project: /\b(backlogs?|sprints?|deadlines?|milestones?|task (lists?|boards?)|asana|linear issues?)\b/,
  board: /\b(standups?|stand ups?|meeting notes|transcripts|conference calls?)\b/,
  treasury: /\b(payroll|vat|receipts? reconciliation|bookkeeping|accounting|bank (balance|statements?)|credit card statements?|direct debits?|payments?|budgets?|tax returns?|cash flow|bills?|expense reports?)\b/,
  trading: /\b(portfolio (valuation|balance|performance)|equities|crypto(?:currency)?|bitcoin|ethereum|share prices?|stock prices?|exchange rates?|forex|dividends?)\b/,
  news: /\b(headlines?|rss|press coverage|briefings|current affairs|bulletins|newswire)\b/,
  weather: /\b(pollen count|air quality|temperatures?|snowfall|wind speed|wind gusts?|rain (forecast|radar)|meteo|storm alerts?|uv index)\b/,
  power: /\b(electricity|kwh|solar (generation|output)|energy (costs?|prices?|tariffs?|usage|consumption)|power consumption|smart meter)\b/,
  home: /\b(smart home|doorbell|heating|housekeeping|household|chores?|pet care|grocery delivery|recycling|bin collection)\b/,
  travel: /\b(ferr(?:y|ies)|(train|rail|bus) (times?|delays?|tickets?|departures?|cancellations?)|commute|traffic delays?|boarding pass|airfares?|hotels?|itineraries)\b/,
  social: /\b(instagram|mastodon|bluesky|facebook|reddit|social posts?|social mentions?|engagement metrics)\b/,
  recording: /\b(podcasts|audio recording|voiceovers?|audio (editing|mastering|transcription)|mixdown)\b/,
  studio: /\b(videos|youtube|photography|thumbnails?|subtitles?|illustrations?)\b/,
  sales: /\b(sales (pipeline|leads|forecast)|customer contacts?|quotations?)\b/,
  support: /\b(customer (support|care|enquiries|inquiries)|help desk|service desk|zendesk)\b/,
  gym: /\b(exercise|step count|hydration|training plan|running distance)\b/,
  shopping: /\b(grocery list|coupons?|parcel tracking|shipment tracking|retail prices?|price (alerts?|drops?|tracker|tracking|comparison)|discounts?)\b/,
  kitchen: /\b(meal prep|menus?|meal plans|ingredients)\b/,
  classroom: /\b(homework|flashcards?|coursework|spaced repetition|spelling practice|curriculum|exams?|quizzes)\b/,
}

function suggestion(name) {
  const types = new Set(matches(name))
  if (typeof name === 'string' && name.length <= 200 && !/[<>\p{Cc}\p{Cf}]/u.test(name)) {
    const label = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[_\s/-]+/g, ' ')
    if (label !== name) for (const type of matches(label)) types.add(type)
    for (const [type, pattern] of Object.entries(topics)) if (pattern.test(label)) types.add(type)
  }
  return { type: types.size === 1 ? [...types][0] : 'automation', ambiguous: types.size > 1, topics: [...types] }
}

// A schedule has one destination even if several clues agree. Never infer from
// old runs, agents, skills or contents. Only use evidence to order the rooms.
function assignments(ledger) {
  const seen = new Set(), duplicates = new Set(), faults = new Set()
  for (const j of ledger.jobs) {
    if (seen.has(j.id)) duplicates.add(j.id)
    seen.add(j.id)
  }
  for (const event of ledger.events) {
    if (event.keys.includes('faults')) faults.add(event.keys.find(k => k.startsWith('job:')))
  }
  const choices = []
  for (const j of ledger.jobs) {
    const key = 'job:' + j.id
    if (duplicates.has(j.id) || !/^[\w.-]{1,96}$/.test(j.id) || !ledger.sources.get(key)?.available) continue
    const choice = suggestion(j.name)
    choices.push({ ...choice, key, failed: faults.has(key), specific: choice.type !== 'automation', active: !!j.active })
  }
  return choices.sort((a, b) => b.failed - a.failed || b.specific - a.specific || b.active - a.active).slice(0, 100)
}

export function personalPlan(state, ledger = collect(state, state.serverTime || Date.now())) {
  const info = state.personal
  const agents = count(info.agents)
  const eligibleSkills = count(info.eligibleSkills)
  const channels = ledger.ok ? count(info.channels) : null
  const gh = info.github
  const github = { status: info.mode === 'local' ? 'disabled' : 'unavailable' }
  const keys = info.mode === 'github' ? githubFeeds(gh).map(f => 'feed:' + f.source) : []
  if (keys.length && keys.every(k => ledger.sources.has(k))) {
    const fresh = source => ledger.sources.get('feed:' + source)?.available
    github.status = keys.some(k => ledger.sources.get(k).available) ? 'available' : 'stale'
    github.merged7d = fresh(githubSource) ? count(gh.merged7d) : null
    github.reviewRequests = fresh(reviewSource) ? count(gh.reviewRequests) : null
    if (github.status === 'available' && keys.length === 2 && (github.merged7d === null || github.reviewRequests === null))
      github.stale = github.merged7d === null ? 'merged7d' : 'reviewRequests'
  }
  const summary = { agents, eligibleSkills, channels, github, rooms: [], mappedSchedules: null,
    specificSchedules: null, fallbackSchedules: null, ambiguousSchedules: null,
    unassignedSchedules: null, linkedFeeds: 0, layout: 'unavailable' }
  const suggestions = new Map()
  if (!ledger.ok || ledger.jobsPartial) return { summary, suggestions }

  const rooms = new Map(), reasons = new Map()
  function add(type, reason, sources) {
    if (!rooms.has(type)) {
      const r = room(type)
      if (sources) r.sources = []
      rooms.set(type, r)
      reasons.set(type, new Set())
    }
    reasons.get(type).add(reason)
    if (sources) rooms.get(type).sources.push(...sources)
  }
  const choices = assignments(ledger)
  for (const { key, type, failed, ambiguous, specific, topics } of choices) {
    const reason = specific ? 'schedule topic' : ambiguous ? 'multiple topics · review' : 'no clear topic · review'
    add(type, reason, [key])
    if (failed) reasons.get(type).add('failed schedule')
    suggestions.set(key, { type, ambiguous, topics })
  }
  summary.mappedSchedules = suggestions.size
  summary.specificSchedules = choices.filter(c => c.specific).length
  summary.fallbackSchedules = suggestions.size - summary.specificSchedules
  summary.ambiguousSchedules = choices.filter(c => c.ambiguous).length
  summary.unassignedSchedules = ledger.jobs.length - suggestions.size
  if (summary.unassignedSchedules) add('maintenance', 'unassigned work · latest faults')
  if (github.status === 'available' || github.status === 'stale')
    add('engineering', github.status === 'stale' ? 'older GitHub snapshot' : 'GitHub activity', keys)
  for (const source of ledger.sources.values()) {
    if (!source.available || !source.key.startsWith('feed:') || keys.includes(source.key)) continue
    const types = matches(source.label)
    if (types.length === 1) {
      add(types[0], 'local feed match', [source.key])
      summary.linkedFeeds++
    }
  }
  if (agents > 1 || ledger.sources.get('sessions')?.available) {
    add(agents > 1 ? 'agents' : 'operations', agents > 1 ? 'configured agents · session activity' : 'active session feed')
    if (ledger.staff.some(p => p.waiting)) add('control', 'waiting decisions')
  }
  if (channels || ledger.events.some(e => e.keys.includes('receipts')))
    add(channels ? 'comms' : 'mailroom', channels ? 'configured channels · run receipts only' : 'run receipts')
  add('gateway', 'gateway health')
  if (ledger.sources.get('host')?.available) add('servers', 'host memory', ['host'])

  // A skill is not an authenticated connection. Keep a couple of useful
  // unlinked spaces, never add an entire catalogue from an installed bundle.
  let spare = 2
  for (const d of catalogue) {
    if (!spare || rooms.has(d.id) || d.source || !Array.isArray(info.hints) || !info.hints.includes(d.id)) continue
    add(d.id, 'eligible skill · unlinked', [])
    spare--
  }
  const all = [...rooms.values()]
  all.forEach((r, i) => {
    r.floor = Math.floor(i / 4)
    const schedules = r.sources.filter(key => key.startsWith('job:')).length
    summary.rooms.push({ name: r.name, reason: [...reasons.get(r.type)].join(' + '), schedules })
  })
  summary.layout = 'first open only'
  return { summary, suggestions, layout: { version: 1, rooms: all, extras: [] } }
}
