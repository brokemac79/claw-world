import { followFailure } from './compare.js'
import { scheduleName } from './incidents.js'

const delivery = {
  delivered: 'Delivery reported',
  'not-delivered': 'Not delivered',
  'not-requested': 'Delivery not requested',
  unknown: 'Delivery unknown',
}

// One owner-selected schedule, for this visit only. All observations come from
// the existing state refresh. No poll, timer, storage or job action of its own.
export function followSchedule({ root, add, button, observation, close, activity, when }) {
  let tracking
  const stamp = t => new Date(t).toLocaleTimeString('en-GB', {
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  })

  function clear() {
    tracking?.strip.remove()
    tracking = null
  }
  function refresh() {
    if (!tracking) return
    const { check, strip, outcome, receipt, label, key } = tracking
    const current = observation()
    const result = check(current)
    const { at, status } = result
    const jobs = current.state.jobs
    const job = status !== 'unknown' && jobs?.find(j => 'job:' + j.id === key)
    const name = job ? scheduleName(jobs, job) : 'Followed schedule'
    if (label.textContent !== name) label.title = label.textContent = name
    const title = status === 'waiting' ? 'Waiting for a later run'
      : status === 'unknown' ? 'No reliable comparison'
      : stamp(at) + (status === 'passed' ? ' · Later run passed' : ' · Later run failed')
    const text = at ? delivery[result.delivery] : status === 'unknown'
      ? 'Check the feed and run history' : 'Read-only · This visit only'
    if (outcome.textContent !== title || receipt.textContent !== text) {
      strip.dataset.status = status
      outcome.textContent = title
      receipt.textContent = text
    }
  }
  function start(room, failure, check) {
    clear()
    const strip = add(root, 'section', '', 'follow-strip')
    strip.setAttribute('aria-label', 'Following one schedule')
    const origin = add(strip, 'div', '', 'follow-origin')
    const label = add(origin, 'strong')
    add(origin, 'span', stamp(failure.at) + ' · Failed')
    const line = add(strip, 'div', '', 'follow-line')
    line.setAttribute('aria-hidden', 'true')
    const current = add(strip, 'div', '', 'follow-current')
    current.setAttribute('role', 'status')
    const outcome = add(current, 'strong')
    const receipt = add(current, 'span')
    const stop = button(strip, 'Stop', () => {
      clear()
      root.querySelector('.rail .accent, .rounds-key, .route-floor')?.focus({ preventScroll: true })
    })
    stop.setAttribute('aria-label', 'Stop following this schedule')
    const key = failure.keys.find(k => k.startsWith('job:'))
    tracking = { room, key, check, strip, label, outcome, receipt, at: failure.at }
    refresh()
    close()
    stop.focus({ preventScroll: true })
  }
  function offer(panel, room, failure) {
    if (root.hidden) return
    if (tracking) {
      if (tracking.room !== room) return
      const note = add(panel, 'section', '', 'follow-note')
      add(note, 'small', tracking.label.textContent + ' · Failed ' + when(tracking.at))
      add(note, 'strong', tracking.outcome.textContent)
      add(note, 'p', tracking.receipt.textContent)
      button(note, 'Stop following', () => {
        clear()
        activity(room)
      }, 'follow-key')
      return
    }
    if (!failure || !followFailure(observation(), failure)) return
    const offer = add(panel, 'section', '', 'follow-offer')
    button(offer, 'Follow this schedule', () => {
      const check = followFailure(observation(), failure)
      if (check) start(room, failure, check)
      else activity(room)
    }, 'follow-key')
    add(offer, 'small', 'Show its name and later results here. No retries. Ends on edit, reload or Stop.')
  }
  return { refresh, offer, clear }
}
