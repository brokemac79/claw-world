import { createInterface } from 'node:readline'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
export function modelRelay() {
  const lines = createInterface({ input: process.stdin })
  const listeners = new Map()
  let id = 0
  lines.on('line', (line) => {
    const response = JSON.parse(line)
    const res = listeners.get(response.id)
    listeners.delete(response.id)
    res.writeHead(response.status, { 'content-type': response.type })
    res.end(Buffer.from(response.body, 'base64'))
  })
  const server = createServer(async (req, res) => {
    try {
      const chunks = []
      let length = 0
      for await (const chunk of req) {
        length += chunk.length
        assert.ok(length < 2e6)
        chunks.push(chunk)
      }
      assert.ok(++id <= 32)
      listeners.set(id, res)
      console.log(
        JSON.stringify({
          id,
          method: req.method,
          path: req.url,
          body: Buffer.concat(chunks).toString('base64'),
        }),
      )
    } catch {
      res.writeHead(400)
      res.end()
    }
  })
  return { lines, server }
}
