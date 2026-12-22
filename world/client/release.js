// Both private HQ and the community map use the same release rule.
// The server already excludes drafts and prereleases. A tab may only replay
// automatically on release day, never for an older tag after a rollback.
export function stableRelease(value, now) {
  const { tag, at } = value ?? {}
  if (
    typeof tag !== 'string' ||
    !/^v?\d{4}\.\d{1,2}\.\d{1,2}(?:-\d+)?$/.test(tag) ||
    !Number.isSafeInteger(at) ||
    at <= 0 ||
    at > now
  )
    return null
  return { tag, at }
}

export function releaseNotice() {
  const key = 'claw-world:release-v1'
  let seen = null
  return (value, now, storage = () => localStorage) => {
    const release = stableRelease(value, now)
    if (!release || now - release.at >= 86400000) return false
    let disk
    try {
      disk = stableRelease(JSON.parse(storage().getItem(key)), now)
    } catch {}
    if ([disk, seen].some((r) => r && (release.at <= r.at || release.tag === r.tag))) return false
    seen = release
    try {
      storage().setItem(key, JSON.stringify(release))
    } catch {}
    return true
  }
}
