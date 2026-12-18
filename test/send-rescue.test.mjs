import test from 'node:test'
import assert from 'node:assert/strict'
import {oneTurn} from '../hq/rescue/send.mjs'
import {request} from '../hq/voyage/tokyo.js'
const host = '127.0.0.1:18818', origin = 'http://' + host
function call(bridge, overrides = {}, patch = {}) {
  const headers = { host, origin, 'content-length': '0', 'x-rescue-code': bridge.code, ...overrides }
  return bridge.send({ method: 'POST', url: '/send-rescue', headers, ...patch },
    { writeHead: status => ({ end: () => status }) })
}

test('explicit IPv4 loopback, selected agent and same-origin, code-protected empty POST only', async () => {
  assert.throws(() => oneTurn('http://0.0.0.0:18818', 'main'))
  for (const value of ['--deliver', undefined, 'a b', '"><script>', 'main;'])
    assert.throws(() => oneTurn(origin, value))
  const calls = []
  const bridge = oneTurn(origin, 'example', (...args) => calls.push(args))
  for (const headers of [{host:'localhost:18818'}, {origin:''}, {origin:'null'}, {origin:'https://other.invalid'},
    {'x-rescue-code':''}, {'sec-fetch-site':'cross-site'}, {'content-length':'1'}, {'transfer-encoding':'chunked'}])
    assert.equal(await call(bridge, headers), 403)
  assert.equal(await call(bridge, {}, {method:'GET'}), 403)
  assert.equal(await call(bridge, {}, {url:'/send-rescue?message=other'}), 403)
  assert.equal(calls.length, 0)
  assert.deepEqual(await Promise.all([call(bridge),call(bridge)]), [204,410])
  assert.equal(calls.length, 1)
  assert.equal(calls[0][0], 'example')
  assert.match(calls[0][1], /^rescue-[0-9a-f-]{36}$/)
  assert.equal(calls[0][2], request)
  assert.match(request,/only the disposable project/)
})

test('expiry and unconfirmed agent turn do not auto-repeat', async () => {
  let time = 0
  const expired = oneTurn(origin, 'main', assert.fail, () => time)
  time += 600000
  assert.equal(await call(expired), 410)
  const failed = oneTurn(origin, 'main', async () => { throw Error('private error') })
  assert.equal(await call(failed), 502)
  assert.equal(await call(failed), 410)
})
