import { stableRelease } from '../../world/client/release.js'

// Drop everything except the two independent observations and a stable release.
// Nothing here contributes to the building's status or a visitor code.
export function githubView(personal, now = Date.now()) {
  if (personal?.mode !== 'github') return null
  const data = personal.github
  function total(key, stamp) {
    const at = data?.[stamp] ?? data?.observed
    const n = data?.[key]
    return Number.isSafeInteger(at) &&
      at > 0 &&
      at <= now &&
      now - at < 600000 &&
      Number.isSafeInteger(n) &&
      n >= 0
      ? n
      : null
  }
  const merged = total('merged7d', 'mergedAt')
  const reviews = total('reviewRequests', 'reviewsAt')
  const release = stableRelease(personal.release, now)
  return { merged, reviews, release }
}

export function githubPanel(view) {
  if (!view) return ''
  const { merged, reviews, release } = view
  const link = (path, title) =>
    '<a target="_blank" rel="noopener noreferrer" href="https://github.com/' + path + '">' + title + ' ↗</a>'
  return (
    '<div class="ghPanel"><strong>GitHub · account totals</strong>' +
    (merged === null && reviews === null
      ? '<small>Counts unavailable</small>'
      : '<div class="ghNumbers"><span><b>' +
        (merged ?? '–') +
        '</b> PRs merged · 7d</span><span><b>' +
        (reviews ?? '–') +
        '</b> review requests</span></div>') +
    '<div class="ghLinks">' +
    link('pulls', 'My PRs') +
    link('pulls/review-requested', 'Reviews') +
    link('issues/assigned', 'Issues') +
    '</div>' +
    (release
      ? '<div class="ghShip">' +
        link('openclaw/openclaw/releases/tag/' + release.tag, 'OpenClaw ' + release.tag) +
        '<button data-act="replayRelease">Replay fireworks</button></div>'
      : '') +
    '</div>'
  )
}
