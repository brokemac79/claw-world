// Private --personal startup, before Atelier reads its v1 layout. A saved value,
// including an empty design or unreadable data, always wins.
import { firstVisit, layoutKey, ensureInstance } from './atelier/blueprint.js'
import { personalPlan } from './personal.js'
import { restore } from './atelier/catalogue.js'
import { collect } from './atelier/events.js'

async function seed() {
  const target = document.documentElement.dataset.hq
  const key = layoutKey(target)
  try {
    if (localStorage.getItem(key) !== null) return 'saved'
  } catch {
    firstVisit.temporary = true
  }
  // After idle, /state can return yesterday's reading while starting a new
  // sample. Wait only for this first read, not for a failed or partial feed.
  const signal = AbortSignal.timeout(12000)
  let triedSessions = false
  for (const delay of [0, 500, 1000, 2000, 3000, 4500]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay))
    const res = await fetch('/state', { cache: 'no-store', redirect: 'error', signal })
    if (!res.ok) return
    const state = await res.json()
    ensureInstance(state, target)
    if (state.offline) return
    const ledger = collect(state, state.serverTime || Date.now())
    if (!state.personal || !ledger.ok) continue
    if (!triedSessions && !ledger.sources.get('sessions')?.available && delay < 4500) {
      triedSessions = true
      continue
    }
    const { layout, summary } = personalPlan(state, ledger)
    if (layout) {
      restore(layout)
      if (!firstVisit.temporary) {
        try {
          if (localStorage.getItem(key) !== null) return 'saved'
          localStorage.setItem(key, JSON.stringify(layout))
        } catch {
          // A readable store may reject writes. Never overwrite another tab.
          firstVisit.temporary = true
        }
      }
      firstVisit.layout = layout
      firstVisit.reasons = new Map(layout.rooms.map((r, i) => [r.key, summary.rooms[i].reason]))
      return 'built'
    }
    return
  }
}
const loading = document.createElement('dialog')
loading.className = 'personal-opening'
loading.setAttribute('aria-label', 'Opening private HQ')
loading.textContent = 'Checking your OpenClaw rooms…'
document.body.append(loading)
loading.showModal()
firstVisit.status = 'unavailable'
try { firstVisit.status = await seed() || 'unavailable' }
catch { /* A failed reading must not replace a saved layout. */ }
finally { loading.close(); loading.remove() }
firstVisit.plan = personalPlan
await import('./atelier/app.js')
await import('./voyage/owner.js')
