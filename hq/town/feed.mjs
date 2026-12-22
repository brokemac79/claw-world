// Never render the last visit's alerts while a new private reading is pending.
// Each visit gets its own abort signal. A late response cannot update a later visit.
export function privateFeed({ profile, receive, request = fetch }) {
  let tracking = null,
    timer
  async function read(session) {
    let data = null
    try {
      const response = await request('/state', {
        cache: 'no-store',
        mode: 'same-origin',
        redirect: 'error',
        signal: AbortSignal.any([session.signal, AbortSignal.timeout(8000)]),
      })
      if (response.ok) {
        const body = await response.json()
        if ((body.instanceKey ?? '') === profile) data = body
      }
    } catch {}
    if (tracking !== session) return
    const fresh = receive(data)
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
