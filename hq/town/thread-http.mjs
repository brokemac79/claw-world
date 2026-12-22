import { randomBytes } from 'node:crypto'
export const secret = () => randomBytes(24).toString('base64url')
export function requireDesk(test, message = 'Bad request', status = 400) {
  if (!test) throw Object.assign(Error(message), { publicError: message, status })
}
export const strict = (o, keys) =>
  requireDesk(
    o &&
      typeof o === 'object' &&
      !Array.isArray(o) &&
      Object.keys(o).length === keys.length &&
      keys.every((k) => Object.hasOwn(o, k)),
  )
export function plain(input, max) {
  requireDesk(
    typeof input === 'string' &&
      input.trim().length &&
      input.length <= max &&
      !/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(input),
  )
  return input.trim()
}
export function privateRoute(origin, handle) {
  return async (req, res) => {
    const finish = (code, body) => {
      res.writeHead(code, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Cross-Origin-Resource-Policy': 'same-origin',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
      })
      res.end(JSON.stringify(body))
    }
    try {
      const h = req.headers
      requireDesk(
        req.method === 'POST' &&
          h.host === origin.slice(7) &&
          h.origin === origin &&
          (!h['sec-fetch-site'] || h['sec-fetch-site'] === 'same-origin') &&
          h['content-type'] === 'application/json' &&
          h['x-claw-request'] === '1' &&
          !h['transfer-encoding'],
        'Local access only',
        403,
      )
      requireDesk(+h['content-length'] > 0 && +h['content-length'] <= 20000)
      let n = 0,
        chunks = []
      for await (const c of req) {
        n += c.length
        requireDesk(n <= 20000)
        chunks.push(c)
      }
      let obj
      try {
        obj = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      } catch {
        requireDesk(false)
      }
      requireDesk(obj && typeof obj.action === 'string')
      finish(200, await handle(obj, h['x-claw-session']))
    } catch (e) {
      finish(e.publicError ? e.status : 502, {
        error:
          e.publicError ||
          'OpenClaw could not confirm the request. Check the original thread before trying again.',
      })
    }
  }
}
