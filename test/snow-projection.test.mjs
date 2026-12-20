import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {projection} from '../hq/atelier/own-day.js'
import {dayRules,exampleDay} from '../snow-day/evidence.mjs'
import {inspectDay} from '../snow-day/day-check.mjs'
import {names} from '../snow-day/day-files.js'

function inputs(row){
  const pack = [JSON.stringify(row),...inspectDay(row,dayRules)]
  return pack.map((text,i)=>new File([text],names[i]))
}

test('a replay shows only times, review size, fixed checks and role permissions',async()=>{
  const earlier=JSON.parse(readFileSync('snow-day/runs/first-planner.json','utf8'))
  for(const row of [earlier,exampleDay()]){
    const batch=inputs(row)
    const plan=await projection(batch.reverse(),dayRules)
    assert.deepEqual(Object.keys(plan).sort(),['check','duration','home','privateWork','roles','settings','total','work'])
    assert.deepEqual(plan.settings,{date:'2026-12-23',deadline:'15:12',pickup:'14:35',walk:17})
    assert.equal(plan.roles[1].reads,row.version===3?2:3)
    assert.equal(plan.privateWork,row.version===3)
    assert.deepEqual(plan.home,row.home)
    assert.deepEqual(plan.work,row.work)
    assert.deepEqual(plan.roles.map(({checks})=>Object.values(checks).filter(v=>v==='allowed').length),[1,1,2,2])
    for(const value of [row.head,row.base,row.reviewed,row.approved,row.approval,'release.txt','busy.json','/desk/','VCALENDAR'].filter(Boolean)){
      assert.ok(!JSON.stringify(plan).includes(value))
    }
  }
})

test('a changed output or receipt never unlocks the local replay',async()=>{
  const row=exampleDay(), pack=inputs(row)
  for(let i=0;i<pack.length;i++){
    const altered=pack.with(i,new File([pack[i],'changed'],names[i]))
    await assert.rejects(projection(altered,dayRules))
  }
  const forged={...row,approval:'0'.repeat(64)}
  await assert.rejects(projection(pack.with(0,new File([JSON.stringify(forged)],names[0])),dayRules))
  await assert.rejects(projection([...pack,pack[0]],dayRules))
  await assert.rejects(projection(pack.with(0,new File([new Uint8Array(262145)],names[0])),dayRules))
})
