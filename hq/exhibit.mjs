import { randomBytes } from 'node:crypto'
import { visual } from './atelier/visual.js'

// One process, one sample lobby. Only the opt-in localhost showroom instantiates this.
export function exhibition(origin) {
  const key = randomBytes(24).toString('hex')
  let current = null
  return {
    ownerLink: origin + '/open-house#owner=' + key,
    async request(req, res) {
      const end = (status, payload) => {
        res.writeHead(status, {
          'Cache-Control': 'no-store',
          'Content-Type': 'application/json',
          'X-Content-Type-Options': 'nosniff',
          'Cross-Origin-Resource-Policy': 'same-origin',
        })
        res.end(JSON.stringify(payload))
      }
      if (req.method === 'GET') return end(200, current)
      if (req.headers.origin !== origin || req.headers['x-exhibit-owner'] !== key) return end(403, null)
      if (req.method === 'DELETE') {
        current = null
        return end(200, null)
      }
      if (req.method !== 'PUT' || req.headers['content-type'] !== 'application/json')
        return end(400, null)
      try {
        let raw = ''
        for await (const chunk of req) {
          if (Buffer.byteLength(raw) + chunk.length > 512) return end(413, null)
          raw += chunk.toString()
        }
        current = visual(JSON.parse(raw))
        end(200, current)
      } catch {
        end(400, null)
      }
    },
  }
}
