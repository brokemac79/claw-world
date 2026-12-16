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
      end: now - 60000 * (i + 1),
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

// Unsaved showroom only. The private starter and stored rooms never use this plan.
export const showroom = [
  'research',
  'post',
  'engineering',
  'home',
  'weather',
  'library',
  'project',
  'control',
]
