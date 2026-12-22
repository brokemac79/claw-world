import { fork } from 'node:child_process'
export function profileGateway() {
  let child,
    sequence = 0,
    expiry
  const calls = new Map()
  const stop = () => {
    clearTimeout(expiry)
    const previous = child
    child = null
    previous?.kill()
    for (const { timer, reject } of calls.values()) {
      clearTimeout(timer)
      reject(Error('Gateway request interrupted'))
    }
    calls.clear()
  }
  const idle = () => {
    clearTimeout(expiry)
    if (!calls.size) expiry = setTimeout(stop, 120000).unref()
  }
  function call(method, params) {
    if (calls.size >= 6) throw Error('Busy')
    if (!child) {
      child = fork(new URL('./thread-worker.mjs', import.meta.url), [], {
        execArgv: [],
        stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
        windowsHide: true,
      })
      const current = child
      const drop = () => {
        if (child === current) stop()
      }
      current.once('exit', drop)
      current.once('error', drop)
      current.on('message', (m) => {
        const active = calls.get(m.id)
        if (!active || current !== child) return
        clearTimeout(active.timer)
        calls.delete(m.id)
        idle()
        if (m.error) active.reject(Error('Gateway refused request'))
        else active.resolve(m.result)
      })
    }
    clearTimeout(expiry)
    return new Promise((resolve, reject) => {
      const id = ++sequence
      const timer = setTimeout(stop, 48000)
      calls.set(id, { timer, resolve, reject })
      child.send({ id, method, params }, (err) => {
        if (err && calls.has(id)) stop()
      })
    })
  }
  return { call, stop }
}
