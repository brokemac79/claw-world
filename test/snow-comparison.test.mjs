import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {describe} from '../snow-day/evidence.mjs'

test('a saved three-way comparison needs each exact policy and the matching delivery result',()=>{
  const runs=Object.fromEntries(['files','minimal','folder'].map(name=>[name,
    JSON.parse(readFileSync('snow-day/runs/four-'+name+'.json'))]))
  const record={kind:'claw-world/read-test-1',runs}
  assert.match(describe(record),/12 read results/)
  for(const change of [
    r=>{delete r.runs.minimal},
    r=>{r.runs.files=r.runs.folder},
    r=>{r.runs.folder.trace.tools[3].marker=false},
    r=>{r.runs.files.trace.tools[3].denied=false},
    r=>{r.runs.minimal.agent.answer.minutes=20},
    r=>{r.runs.minimal.extra='never add a field'},
    r=>{r.runs.extra=null},
    r=>{r.token='hidden'},
    r=>{r.kind='unknown'}
  ]){
    const altered=structuredClone(record)
    change(altered)
    assert.throws(()=>describe(altered))
  }
})
