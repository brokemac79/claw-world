import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {clockRisk} from '../snow-day/local-clock.mjs'

const home={start:'14:18',end:'14:52'}
const work={start:'13:13',end:'13:43'}
const day='2026-12-23'
test('local dates and both starts are checked even when the review follows pickup',()=>{
  const t=Number(new Date(day+'T13:13:00'))
  assert.equal(clockRisk(day,home,work,t-1),undefined)
  assert.match(clockRisk(day,home,work,t),/review/)
  assert.match(clockRisk(day,home,{start:'15:00',end:'15:10'},t+7200000),/walk/)
  assert.match(clockRisk('2026-12-22',home,work,t),/passed/)
  assert.equal(clockRisk('2026-12-24',home,work,t),undefined)
})
test('reject skipped, repeated and clock-spanning local times but keep the rest of the day',()=>{
  const child=spawnSync(process.execPath,['--input-type=module','-e',`
    import {clockRisk} from './snow-day/local-clock.mjs'
    const home={start:'09:00',end:'09:40'}
    const run=(day,start,end)=>clockRisk(day,home,{start,end},0)
    console.log(JSON.stringify([
      run('2026-03-29','01:10','01:40'),
      run('2026-10-25','01:20','01:50'),
      run('2026-03-29','00:45','02:15'),
      run('2026-10-25','00:45','02:15'),
      run('2026-03-29','02:15','02:45'),
      run('2026-10-25','02:15','02:45')
    ]))
  `],{env:{...process.env,TZ:'Europe/London'},encoding:'utf8',windowsHide:true})
  assert.equal(child.status,0,child.stderr)
  const results=JSON.parse(child.stdout)
  for(const item of results.slice(0,4))assert.match(item,/clock change/)
  assert.deepEqual(results.slice(4),[null,null])
})
