import test from 'node:test'
import assert from 'node:assert/strict'
import { trace } from '../hq/voyage/trace.js'
import { verifyTrace } from '../hq/voyage/tokyo.js'
import { create, inspect, change, status } from '../hq/rescue/project.mjs'
import { snapshot, job } from '../hq/rescue/snapshot.js'

test('the portable Tokyo story exactly reproduces three local checks in a new rehearsal', async t => {
  const { case: id } = create()
  t.after(() => change('remove', id, String(inspect(id).revision)))
  const recorded = []
  function capture() {
    const r = inspect(id)
    const { ledger } = snapshot(status(id), r.project)
    const at = ledger.events.find(e => e.keys.includes('job:' + job) && e.id.startsWith('run:')).at
    recorded.push({ at, desk: r.lastChecked.desk, file: r.lastOutput, ...r.proof })
  }
  capture()
  for (const desk of ['LON', 'TYO']) {
    const rev = String(inspect(id).revision)
    const pending = change('edit', id, rev, 'title,changes,rollback', desk)
    change('check', id, String(pending.revision))
    capture()
  }
  assert.deepEqual(recorded, trace)
  assert.equal(await verifyTrace(trace), 'match')
  assert.ok(!JSON.stringify(trace).includes(id))
  assert.equal(trace[0].at, Date.UTC(2026, 11, 13, 7, 49))
  assert.equal(trace[1].inboxSHA256, null)
  assert.equal(trace[2].inboxSHA256, trace[1].bundleSHA256)
})

test('a different file, wrong destination or missing proof cannot earn a matching result', async () => {
  for (const mutate of [
    a => { a[0].file += 'x' },
    a => { a[1].file = a[1].file.trim() },
    a => { a[1].desk = 'TYO' },
    a => { a[2].inboxSHA256 = null },
    a => { a[0].inboxSHA256 = a[2].bundleSHA256 },
    a => { a[2].tokyo = 'not-delivered' },
    a => { a[1].build = 'failed' },
    a => { a.pop() },
  ]) {
    const copy = structuredClone(trace)
    mutate(copy)
    assert.equal(await verifyTrace(copy), 'mismatch')
  }
  assert.equal(await verifyTrace(trace, null), 'unavailable')
  assert.equal(await verifyTrace(trace, { digest() { throw Error() } }), 'unavailable')
})
