import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'

test('the offline tour rejects personal, live and other launch options before installing', () => {
  for (const flag of ['--live','--audit','--today=.','--pr=bad','--date=2026-12-24','--keys','--light','--check']) {
    const p=spawnSync(process.execPath,['scripts/snow-launch.mjs','--tour',flag],{encoding:'utf8',windowsHide:true})
    assert.equal(p.status,1)
    assert.equal(p.stdout,'')
    assert.match(p.stderr,/--tour by itself/)
  }
})
