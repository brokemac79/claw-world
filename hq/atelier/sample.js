import { room } from './catalogue.js'
// The showroom is a paused look at the morning after Night Shift. The
// recorded follow-up checks in Tokyo happen *after* this reading.
export const showroomAt = Date.UTC(2026, 11, 13, 8, 12)
export const releaseAt = Date.UTC(2026, 11, 13, 7, 49)
// Isolated fixture. No gateway calls, private settings or wall-clock claims.
export function sample(now = Date.now()) {
  const agents = ['ash', 'pip', 'coral']
  const jobs = [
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
  ].map((name, i) => ({
    id: 'sample' + i,
    name,
    agent: agents[i % 3],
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
    runs: jobs.slice(3).map((j, i) => ({
      id: j.id,
      job: j.id,
      name: j.name,
      agent: j.agent,
      result: j.id === 'sample6' ? 'error' : 'ok',
      delivery:
        j.id === 'sample6' ? 'not-delivered' : j.id === 'sample5' ? 'not-requested' : 'delivered',
      end: now - (j.id === 'sample6' ? showroomAt - releaseAt : 60000 * (i + 1)),
    })),
  }
}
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
