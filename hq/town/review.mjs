// A separate, ephemeral loopback origin. It has no connection to the gateway,
// owner account, browser storage, history, profile, job data or room selection.
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { privateRoute, secret, plain, strict, requireDesk as check } from './thread-http.mjs'
export async function reviewRoom(excerpt) {
  const text = plain(excerpt, 3000)
  const page = readFileSync(new URL('./guest.html', import.meta.url), 'utf8')
  const guests = new Map(),
    notes = []
  const code = secret()
  const until = Date.now() + 1800000
  let post,
    closed = false
  const http = createServer((req, res) => {
    if (req.url === '/review' && post) return post(req, res)
    if (req.url !== '/' || req.method !== 'GET' || req.headers.host !== address.slice(7))
      return res.writeHead(404).end()
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Content-Security-Policy':
        "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    })
    res.end(page)
  })
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  const address = 'http://127.0.0.1:' + http.address().port
  const close = () => {
    closed = true
    clearTimeout(timer)
    http.close()
    http.closeAllConnections()
    guests.clear()
    notes.length = 0
  }
  const timer = setTimeout(close, 1800000).unref()
  const state = () => ({ text, until, guests: guests.size, notes: [...notes] })
  const note = (name, body) => {
    check(notes.length < 50, 'This review has reached 50 comments. Start a fresh review.')
    notes.push({ by: name, text: plain(body, 600), at: Date.now() })
  }
  post = privateRoute(address, async (o, key) => {
    check(!closed && Date.now() < until, 'Review closed', 410)
    if (o.action === 'join') {
      strict(o, ['action', 'code'])
      check(code === o.code && guests.size < 5, 'Check the invite or ask the owner for a new one.', 403)
      const token = secret(),
        name = 'Reviewer ' + (guests.size + 1)
      guests.set(token, name)
      return { ...state(), token, name }
    }
    check(guests.has(key), 'Review access required.', 403)
    if (o.action === 'comment') {
      strict(o, ['action', 'text'])
      note(guests.get(key), o.text)
    } else {
      strict(o, ['action'])
      check(o.action === 'view')
    }
    return state()
  })
  return {
    close,
    expired: () => closed || Date.now() >= until,
    view: () => ({ ...state(), address, code }),
    comment: (t) => note('Owner', t),
  }
}
