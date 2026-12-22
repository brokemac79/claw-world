// Keep some capacity for other clients sharing the account or public IP.
export function cooldown(headers, status, now = Date.now()) {
  const value = (key) => headers?.get?.(key)
  const after = value('retry-after')
  const remaining = value('x-ratelimit-remaining')
  const reset = Number(value('x-ratelimit-reset')) * 1000
  const limited = status === 429 || status === 403
  let until = 0
  if (after) {
    const time = /^\d+$/.test(after) ? now + Number(after) * 1000 : Date.parse(after)
    if (Number.isSafeInteger(time) && time > now) until = time
  }
  if (limited || (remaining != null && Number(remaining) <= 2)) {
    until = Math.max(until, now + 60000, Number.isSafeInteger(reset) ? reset + 1000 : 0)
  }
  return until
}
