// Synthetic example. Run with node examples/feed.mjs > /private/path/feeds.json
const now = Date.now()
console.log(
  JSON.stringify([
    {
      version: 1,
      source: 'seedlings',
      name: 'Example · seedlings',
      observed: now,
      events: [{ id: 'check', label: 'Simulated climate check', state: 'running', at: now }],
    },
  ]),
)
