// Private --personal startup, before Atelier reads its v1 layout. A saved value,
// including an empty design or unreadable data, always wins.
import { personalPlan } from './personal.js'
import { restore } from './atelier/catalogue.js'
import { collect } from './atelier/events.js'

async function seed() {
  const key = 'atelier:local:v1'
  if (localStorage.getItem(key) !== null) return
  // After idle, /state can return yesterday's reading while starting a new
  // sample. Wait only for this first read, not for a failed or partial feed.
  const signal = AbortSignal.timeout(12000)
  let triedSessions = false
  for (const delay of [0, 500, 1000, 2000, 3000, 4500]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay))
    const res = await fetch('/state', { cache: 'no-store', redirect: 'error', signal })
    if (!res.ok) return
    const state = await res.json()
    if (state.offline) return
    const ledger = collect(state, state.serverTime || Date.now())
    if (!state.personal || !ledger.ok) continue
    if (!triedSessions && !ledger.sources.get('sessions')?.available && delay < 4500) {
      triedSessions = true
      continue
    }
    const { layout } = personalPlan(state, ledger)
    if (layout) {
      restore(layout)
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(layout))
    }
    return
  }
}
try { await seed() } catch { /* Storage or reading unavailable: ordinary HQ still works. */ }
await import('./atelier/app.js')
await import('./voyage/owner.js')
