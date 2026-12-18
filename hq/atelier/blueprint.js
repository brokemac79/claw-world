import { matches } from './connect.js'
import { room } from './catalogue.js'
import { demoBindings } from './sample.js'

// The private launcher can supply a first-open design before the editor loads.
// Empty in the showroom and in manual setup. Never serialise the handover.
export const firstVisit = {}
export const layoutKey = key => 'atelier:local:v1' + (key ? ':' + key : '')
export function ensureInstance(state, key) {
  if ((state.instanceKey || '') !== (key || '')) throw Error('HQ changed. Reopen the building link.')
}

const fictional = new Map(Object.entries(demoBindings).map(([type, i]) => ['sample' + i, type]))

// Work with the same bounded, read-only evidence as the front desk. No discovery,
// model or automatic preset feeds. An existing assignment (even hidden) wins.
export function blueprint(ledger, prior = [], simulated = false) {
  const linked = new Set(prior.flatMap((r) => r.sources))
  // An incomplete inventory cannot establish that every schedule has a room.
  const fresh = ledger.ok && !ledger.jobsPartial
  const jobs = fresh ? ledger.jobs : []
  const plan = {
    fresh,
    total: fresh ? jobs.length : null,
    kept: 0,
    uncertain: 0,
    deferred: 0,
    groups: [],
  }
  if (!fresh) return plan
  const ids = new Map(),
    evidence = new Map(),
    groups = new Map()
  for (const j of jobs) ids.set(j.id, (ids.get(j.id) || 0) + 1)
  for (const event of ledger.events) {
    const key = event.keys.find((k) => k.startsWith('job:'))
    if (!key) continue
    if (!evidence.has(key)) evidence.set(key, { failed: false, running: false, runs: 0 })
    const e = evidence.get(key)
    if (event.keys.includes('faults')) e.failed = true
    if (event.state === 'running') e.running = true
    if (event.id.startsWith('run:')) e.runs++
  }
  for (const job of jobs) {
    const key = 'job:' + job.id
    if (linked.has(key)) {
      plan.kept++
      continue
    }
    // Only the showroom has known fixture roles. Never infer this from a private ID.
    const types = simulated && fictional.has(job.id) ? [fictional.get(job.id)] : matches(job.name)
    if (
      types.length !== 1 ||
      typeof job.id !== 'string' ||
      !/^[\w.-]{1,96}$/.test(job.id) ||
      ids.get(job.id) !== 1 ||
      !ledger.sources.get(key)?.available
    ) {
      plan.uncertain++
      continue
    }
    const type = types[0]
    const e = evidence.get(key)
    // Give current failures a separate workbench for review. The room view
    // also prioritises failures when an owner combines several sources.
    const bucket = e?.failed ? type + ':review' : type
    if (!groups.has(bucket)) groups.set(bucket, { type, items: [], failed: 0, running: 0, runs: 0 })
    const group = groups.get(bucket)
    if (e?.failed) group.failed++
    if (e?.running) group.running++
    group.runs += e?.runs || 0
    group.items.push({ key, label: job.name, ...e })
  }
  const pending = ledger.events.filter(
    (e) => e.keys.includes('decisions') && e.state === 'pending',
  ).length
  const active = ledger.events.filter((e) => e.keys.includes('sessions')).length
  const ordered = [...groups.values()].sort(
    (a, b) =>
      b.failed - a.failed ||
      b.running - a.running ||
      b.runs - a.runs ||
      b.items.length - a.items.length ||
      a.type.localeCompare(b.type),
  )
  // A decision flag is not a job or an approval endpoint. Offer the aggregate
  // explicitly, not an inferred individual agent connection.
  if (pending && !linked.has('decisions')) {
    const afterFaults = ordered.filter((g) => g.failed).length
    ordered.splice(afterFaults, 0, {
      type: 'control',
      pending,
      items: [{ key: 'decisions', label: 'All pending permission flags' }],
    })
  } else if (!jobs.length && active && !linked.has('sessions')) {
    ordered.push({
      type: 'operations',
      active,
      items: [{ key: 'sessions', label: 'All active sessions & helpers' }],
    })
  }
  let remaining = 100
  for (const g of ordered) {
    if (!remaining || plan.groups.length >= Math.min(12, 100 - prior.length)) break
    g.items.sort(
      (a, b) =>
        Number(!!b.failed) - Number(!!a.failed) ||
        Number(!!b.running) - Number(!!a.running) ||
        (b.runs || 0) - (a.runs || 0) ||
        a.key.localeCompare(b.key),
    )
    if (g.items.length > remaining) {
      g.items = g.items.slice(0, remaining)
      g.failed = g.items.filter((i) => i.failed).length
      g.running = g.items.filter((i) => i.running).length
      g.runs = g.items.reduce((n, i) => n + (i.runs || 0), 0)
    }
    plan.groups.push(g)
    remaining -= g.items.length
  }
  plan.deferred = jobs.length - plan.kept - plan.uncertain - matched(plan)
  return plan
}

export function matched(plan) {
  return plan.groups.reduce((n, g) => n + g.items.filter((i) => i.key.startsWith('job:')).length, 0)
}

// The handover cannot see saved browser layouts. Only counts and fixed reasons leave the planner.
export function designCounts(plan) {
  if (!plan.fresh) return null
  const first = plan.groups[0]
  const firstReason = !first
    ? null
    : first.failed
      ? 'failed schedule'
      : first.pending
        ? 'pending decision'
        : first.active
          ? 'active sessions'
          : first.running
            ? 'running schedule'
            : first.runs
              ? 'recent runs'
              : 'schedule name'
  return { candidateRooms: plan.groups.length, matchedSchedules: matched(plan), firstReason }
}

export function draftRooms(plan, simulated, prior = []) {
  const used = new Set(prior.map((r) => r.name))
  return plan.groups.map((group) => {
    const r = room(group.type)
    const name = r.name
    for (let n = 2; used.has(r.name); n++) r.name = name + ' ' + n
    used.add(r.name)
    return {
      ...group,
      room: { ...r, sources: [] },
      include: true,
      items: group.items.map((item) => ({
        ...item,
        link: simulated && item.key.startsWith('job:'),
      })),
    }
  })
}

// Pack only into free editor slots. Never reorder, rename, replace or reconnect
// a saved room, even when its design matches one of the proposed rooms.
export function compose(draft, prior, skyline) {
  const result = [...prior]
  let floor = 0
  for (const g of draft) {
    if (!g.include) continue
    while (result.filter((r) => r.floor === floor).length >= 4) floor++
    result.push({ ...g.room, floor, sources: g.items.filter((i) => i.link).map((i) => i.key) })
  }
  if (!skyline || prior.length) return result
  // Preserve the original footprint, never the starter's feeds. Reserve
  // exact matches before assigning spare windows to other kinds of work.
  const slots = skyline.map(r => ({ ...r, sources: [] }))
  const available = new Set(slots.map((_, i) => i))
  const extra = []
  function place(i, r) {
    if (i === undefined) throw Error('Not enough windows')
    available.delete(i)
    slots[i] = { ...r, floor: slots[i].floor }
  }
  for (const r of result) {
    const i = slots.findIndex((s, k) => available.has(k) && s.type === r.type)
    if (i === -1) extra.push(r)
    else place(i, r)
  }
  // Prefer unused decorative spaces to the original building's utilities.
  const free = [...available].sort((a, b) =>
    Number(!!skyline[a].sources.length) - Number(!!skyline[b].sources.length))
  for (const r of extra) place(free.shift(), r)
  return slots
}
