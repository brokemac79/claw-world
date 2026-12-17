import { room } from './catalogue.js'
// The showroom is a paused look at the morning after Night Shift. The
// recorded follow-up checks in Tokyo happen *after* this reading.
export const showroomAt = Date.UTC(2026, 11, 13, 8, 12)
export const releaseAt = Date.UTC(2026, 11, 13, 7, 49)
const residents = ['ash', 'pip', 'coral']
const names = [
  'Morning post',
  'City bulletin',
  'Build status',
  'Family diary',
  'Weekly expenses',
  'Knowledge index',
  'Release build',
  'Film edit',
  'Research digest',
  'Home energy forecast',
  'Weather brief',
]
export const demoBindings = {
  post: 0,
  news: 1,
  project: 2,
  reception: 3,
  treasury: 4,
  library: 5,
  engineering: 6,
  studio: 7,
  research: 8,
  home: 9,
  weather: 10,
}

// Classic's training shift, UTC. Keys are the showroom's stable work IDs.
// Never substitute this data for missing private history.
export function training() {
  const at = showroomAt
  const records = [
    [-103, 'weather', 187],
    [-42, 'research', 152],
    [-10, 'engineering', 280],
    [24, 'research', 219],
    [126, 'engineering', 276],
    [202, 'home', 333],
    [252, 'library', 99],
    [330, 'weather', 156],
    [392, 'project', 213],
    [444, 'research', 270],
    [469, 'engineering', 327],
  ]
  return {
    at,
    complete: true,
    runs: records.map(([minute, route, seconds]) => {
      const i = demoBindings[route]
      const end = Date.UTC(2026, 11, 13, 0, minute)
      return {
        id: 'training-' + minute,
        name: names[i],
        job: 'sample' + i,
        agent: residents[i % residents.length],
        end,
        at: end - seconds * 1000,
        result: end === releaseAt ? 'error' : 'ok',
        delivery: end === releaseAt ? 'not-delivered' : minute === 252 ? 'not-requested' : 'delivered',
      }
    }),
  }
}

// The morning adds fresh finishes to last night's records. Engineering
// has no newer finish until the separate Tokyo rehearsal.
export function showroomSnapshot() {
  return reading(showroomAt, training().runs)
}

// Small rolling fixture for tests of partial readings at arbitrary times.
export function sample(now = Date.now()) {
  const failed = training().runs.find(r => r.end === releaseAt)
  const delta = now - showroomAt
  return reading(now, [{ ...failed, at: failed.at + delta, end: failed.end + delta }])
}

function reading(now, overnight) {
  const agents = [...residents]
  const jobs = names.map((name, i) => ({
    id: 'sample' + i,
    name,
    agent: agents[i % agents.length],
    next: now + 60000 * (i + 4),
    active: i < 3 ? now - 42000 : null,
  }))
  return {
    agents,
    jobs,
    time: now,
    serverTime: now,
    ok: true,
    host: { ram: 48, load: '0.6', cores: 4 },
    activity: {
      time: now,
      sessions: 1,
      helpers: 0,
      staff: [{ id: 'ask', agent: 'pip', role: 'Helper', waiting: true, since: now - 76000 }],
    },
    runs: [
      ...overnight,
      ...jobs.slice(3).flatMap((j, i) => j.id === 'sample' + demoBindings.engineering ? [] : [{
        id: j.id,
        job: j.id,
        name: j.name,
        agent: j.agent,
        result: 'ok',
        delivery: j.id === 'sample' + demoBindings.library ? 'not-requested' : 'delivered',
        end: now - 60000 * (i + 1),
      }]),
    ],
  }
}

// Same floor order, positions and designs as the original London district.
// Only the standalone fixture gets these bindings. Never repair a saved plan.
const showroom = [
  [0, 'gateway', 'scheduler', 'agents', 'mailroom', 'servers', 'library', 'engineering', 'home'],
  [1, 'research', 'studio', 'comms'],
  [-1, 'infrastructure', 'power', 'storage', 'maintenance'],
  [2, 'satellite', 'weather'],
]
export function londonStarter(simulated = true) {
  return showroom.flatMap(([floor, ...types]) =>
    types.map((type) => {
      const r = room(type, floor)
      if (!simulated) return r
      if (Object.hasOwn(demoBindings, type)) r.sources = ['job:sample' + demoBindings[type]]
      if (type === 'comms') r.sources = ['job:sample2', 'job:sample1', 'job:sample0']
      return r
    }),
  )
}
