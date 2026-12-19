import {test} from 'node:test'
import assert from 'node:assert/strict'
import {routine,onDates,readRoutine} from '../snow-day/routine.mjs'
import {weekdays} from '../snow-day/week.mjs'

const values={earliest:465,deadline:997,walk:17,buffer:8,length:35}
const prefs={version:1,...values,monToFri:[910,920,930,null,950]}
const read=text=>readRoutine(new Blob([text]))

test('a Wednesday start maps to actual weekdays, including year rollover and every rotation',async()=>{
  const dates=weekdays('2026-12-30')
  const data=routine({...values,notes:'ignored'},dates,[930,null,950,910,920])
  assert.deepEqual(data,prefs)
  assert.deepEqual(await read(JSON.stringify(data,null,2)),prefs)
  for(let i=0;i<7;i++){
    const week=weekdays('2027-03-'+(22+i))
    assert.deepEqual(routine(values,week,onDates(data,week)),prefs)
  }
  assert.deepEqual(onDates(data,weekdays('2027-01-08')),[950,910,920,930,null])
})

test('v1 is strictly bounded numeric data, never copied calendar fields or free text',async()=>{
  for(const change of [{version:2},{version:undefined},{walk:0},{walk:121},{walk:'17'},
    {buffer:-1},{buffer:121},{length:0},{length:241},{earliest:997},{earliest:-1},{deadline:1440},
    {deadline:901.5},{monToFri:[1,2]},{monToFri:[null,null,null,null,null]},
    {monToFri:[910,true,null,920,930]},{monToFri:[910,920,930,940,950,960]},
    {monToFri:[910,920,'09:30',940,950]},{monToFri:[24,920,930,940,950]},
    {monToFri:[1423,920,930,940,950]},{meeting:'private'},{date:'2027-01-01'},{extra:null}]){
    await assert.rejects(read(JSON.stringify({...prefs,...change})))
  }
  for(const text of ['','[]','null','{',new Uint8Array([255]),' '.repeat(513),
    JSON.stringify(prefs).replace('{','{"version":1,'),
    JSON.stringify(prefs).replace('{','{"__proto__":{},')])await assert.rejects(read(text))
  await assert.rejects(readRoutine({size:513,arrayBuffer(){assert.fail('oversize read')}}),/size/)
  const edges={...prefs,monToFri:[25,null,1422,920,930]}
  assert.deepEqual(await read(JSON.stringify(edges)),edges)
})
