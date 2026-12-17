import test from 'node:test'
import assert from 'node:assert/strict'
import { setupRequest } from '../hq/voyage/invite.js'
import { assets } from '../hq/atelier/assets.mjs'

test('setup previews use only an explicit purpose and the same private setup instructions', () => {
  const options = [0, 1, 2].map(setupRequest)
  const purposes = ['review link', 'Night Shift link', 'design link']
  const [, shared] = options[0].split('\n\n')
  for (const [i, text] of options.entries()) {
    const [opening, scope] = text.split('\n\n')
    assert.ok(opening.includes(purposes[i]))
    assert.equal(scope, shared)
    assert.match(scope, /single-user/)
    assert.match(scope, /https:\/\/github\.com\/brokemac79\/claw-world on main per AGENTS\.md/)
    assert.match(scope, /loopback.+fresh private brief or stop/)
    assert.doesNotMatch(text, /localhost|127\.0\.0\.1|[a-f0-9]{24}|--demo|RESCUE|Tokyo/)
  }
  for (const value of [-1, 3, 1.1, NaN, '0', null, undefined, {}, 'constructor']) {
    assert.throws(() => setupRequest(value))
  }
  assert.equal(Object.keys(assets).some(path => path.includes('invite')), false)
})
