// Never render the last visit's alerts while a new private reading is pending.
// Each visit gets its own abort signal. A late response cannot update a later visit.
export function privateFeed({ profile, receive, request = fetch }) {
  let tracking = null,
    timer
  async function read(session) {
    let data = null,
      readingTime
    try {
      // Device clocks can differ. Trust the HQ clock only on the response to
      // this exact poll. Jobs, sessions and receipts retain their original ages.
      const poll = crypto.randomUUID()
      const began = performance.now()
      const response = await request('/state', {
        headers: { 'x-town-reading': poll },
        cache: 'no-store',
        mode: 'same-origin',
        redirect: 'error',
        signal: AbortSignal.any([session.signal, AbortSignal.timeout(8000)]),
      })
      if (response.ok) {
        const body = await response.json()
        const echo = response.headers?.get('x-town-reading')
        const elapsed = Math.ceil(performance.now() - began)
        if ((body.instanceKey ?? '') === profile && elapsed <= 8000 && (!echo || echo === poll)) {
          data = body
          if (
            echo === poll &&
            Number.isSafeInteger(body.serverTime) &&
            body.serverTime > 0 &&
            body.serverTime <= 8640000000000000 - elapsed
          ) {
            readingTime = body.serverTime + elapsed
          }
        }
      }
    } catch {}
    if (tracking !== session) return
    const fresh = receive(data, false, readingTime)
    if (tracking === session) timer = setTimeout(() => read(session), fresh ? 10000 : 2400)
  }
  return function setVisible(visible) {
    if (visible === Boolean(tracking)) return
    if (visible) {
      tracking = new AbortController()
      void read(tracking)
    } else {
      tracking.abort()
      clearTimeout(timer)
      tracking = null
      receive(null, true)
    }
  }
}
