import { matches } from './atelier/connect.js'
import { adapters } from './atelier/events.js'
import { readFile, stat } from 'node:fs/promises'

export async function feeds(file) {
  if (!file) return {}
  try {
    const info = await stat(file)
    if (!info.isFile() || info.size > 256 * 1024) throw Error()
    return { feeds: adapters(JSON.parse(await readFile(file, 'utf8'))) }
  } catch {
    return { feedError: true }
  }
}
// Names inform suggestions only. Never silently bind a job by name.
const hints = {
  post: /gmail|email|inbox|imap|himalaya|mailbox/,
  reception: /calendar|remind|agenda|appointment/,
  news: /digest|news|briefing/,
  engineering: /github|coding|codex|pull request|gitlab/,
  library: /knowledge|wiki|obsidian|memory/,
  research: /research|papers|arxiv/,
  social: /twitter|linkedin|social media/,
  archives: /document|archive|pdf/,
  home: /home assistant|vacuum|lighting|thermostat/,
  sales: /crm|prospect|leads/,
  treasury: /invoice|xero|expenses/,
  project: /kanban|trello|todoist|linear|jira/,
  board: /meeting|minutes|transcript/,
  recording: /podcast|audio|voice/,
  studio: /video|image/,
  trading: /market|stocks|trading/,
  support: /support|tickets/,
  gym: /fitness|habit|workout/,
  kitchen: /meals|recipe/,
  shopping: /shopping|grocery|price watch/,
  travel: /travel|flight/,
  weather: /weather/,
  classroom: /tutor|study|learning/,
}
export function recommend(jobs, agents, skills, feedNames = []) {
  const labels = [...jobs.map((j) => j.name), ...skills, ...feedNames].map((s) =>
    String(s).toLowerCase().replace(/[-_]/g, ' '),
  )
  const ranked = Object.entries(hints)
    .map(([id, re]) => [id, labels.filter((s) => re.test(s)).length])
    .filter(([, n]) => n)
    .sort((a, b) => b[1] - a[1])
  const reasons = new Map()
  for (const name of [...jobs.map((j) => j.name), ...feedNames]) {
    const strong = matches(String(name))
    if (strong.length === 1) reasons.set(strong[0], 'Suggested by a local source name.')
  }
  reasons.set('operations', 'See active chat sessions without reading messages.')
  if (jobs.length) reasons.set('automation', jobs.length + ' schedules to plan.')
  if (agents.length > 1) reasons.set('agents', agents.length + ' configured agents.')
  for (const [id, count] of ranked)
    reasons.set(
      id,
      count +
        ' matching schedule, feed or eligible skill name' +
        (count === 1 ? '' : 's') +
        '. Review the connection.',
    )
  if (jobs.length >= 8) reasons.set('maintenance', 'Watch scheduled failures separately.')
  if (agents.length > 1 || jobs.length > 5) reasons.set('control', 'Keep permission requests visible.')
  if (reasons.size === 1) reasons.set('library', 'Start with a quiet room for notes or ad hoc work.')
  return {
    jobs: jobs.length,
    agents: agents.length,
    options: Object.fromEntries(reasons),
    picks: [...reasons.keys()].slice(0, 8),
  }
}
export async function arrange(summary, model, request = fetch) {
  if (!/^[a-z0-9][a-z0-9_.:-]{0,70}$/i.test(model) || /cloud/i.test(model))
    throw Error('Use a local model')
  const choices = Object.keys(summary.options)
  // The model chooses a priority policy, not executable text or arbitrary IDs.
  const core = ['operations', 'automation', 'agents', 'maintenance', 'control']
  const work = choices.filter((k) => !core.includes(k))
  const utilities = choices.filter((k) => core.includes(k))
  const plans = {
    A: choices.slice(0, 8),
    B: [...work, ...utilities].slice(0, 8),
    C: [...utilities, ...work].slice(0, 8),
    D: ['operations', ...work, ...utilities.filter((k) => k !== 'operations')].slice(0, 4),
  }
  const prompt =
    'Choose best HQ: A balanced B workflows first C operations first D compact. ' +
    summary.jobs +
    ' jobs, ' +
    summary.agents +
    ' agents. ' +
    work.join(',') +
    '. One letter.'
  const r = await request('http://127.0.0.1:11434/api/generate', {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(120000),
    body: JSON.stringify({
      model,
      prompt,
      stream: false,
      think: false,
      keep_alive: '1m',
      options: { temperature: 0, num_predict: 8, num_ctx: 2048 },
      format: { type: 'string', enum: Object.keys(plans) },
    }),
  })
  if (!r.ok) throw Error()
  const key = JSON.parse((await r.json()).response)
  if (typeof key !== 'string' || !Object.hasOwn(plans, key)) throw Error()
  return {
    picks: plans[key],
    priority: { A: 'balanced', B: 'workflows first', C: 'operations first', D: 'compact' }[key],
  }
}
export async function discover(cli, useModel, model, file) {
  const [j, a, s] = await Promise.all(
    [cli('cron', 'list'), cli('agents', 'list'), cli('skills', 'list')].map((p) => p.catch(() => null)),
  )
  const agents = (Array.isArray(a) ? a : a?.agents || [])
    .map((x) => x.id)
    .filter((x) => typeof x === 'string' && /^[\w.-]{1,96}$/.test(x))
  const skills = (s?.skills || []).filter((x) => x.eligible && !x.disabled).map((x) => x.name)
  const report = recommend(
    j?.jobs || [],
    agents,
    skills,
    ((await feeds(file)).feeds || []).map((x) => x.name),
  )
  const result = {
    ...report,
    agentIds: agents,
    partial: !j?.jobs || !a || !s?.skills,
    method: 'Local rules',
  }
  if (useModel) {
    try {
      const plan = await arrange(report, model || '')
      result.picks = plan.picks
      result.method = 'Local AI · Ollama · ' + plan.priority
    } catch {
      result.method = 'Local rules · AI unavailable'
    }
  }
  return result
}
