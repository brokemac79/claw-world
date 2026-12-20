import assert from 'node:assert/strict'
import test from 'node:test'
import { dayBook } from '../hq/atelier/yesterday.js'
import { yesterday, recent } from '../hq/atelier/shift.js'

process.env.TZ = 'Europe/London'
const hour = 3600000
const now = new Date(2030, 1, 3, 19).getTime()
const start = new Date(2030, 1, 2).getTime()
const run = (id, end, result = 'ok', job = 'a') => ({ id, job, name:'Parcel', end, result, delivery:'delivered' })
const state = (runs, time=now) => ({ time, jobs: [{id:'a', name:'Parcel'}, {id:'b', name:'Parcel'}], ok:true, runs })
for (const [m, d, length] of [[2, 29, 23], [9, 25, 25]]) {
  test('UK calendar day includes ' + length + ' hours; excludes both adjacent days', () => {
    const from = new Date(2026, m, d).getTime()
    const until = new Date(2026, m, d+1).getTime()
    const t = until + 12 * hour
    const data = state([run('late', until),run('last',until-1),run('early',from-1),run('first',from)], t)
    const r = yesterday(data, t)
    assert.equal(r.from, from)
    assert.equal(r.to+1, until)
    assert.equal(r.to+1-r.from, length*hour)
    assert.deepEqual(r.rows.map(x=>x.id), ['first','last'])
    assert.deepEqual(recent(data,t).rows.map(x=>x.id), ['last','late'])
  })
}
test('stale, offline, broken and just-before-midnight reads are not a quiet day', () => {
  for(const v of [null, {}, state([], now-75000), {...state([]),offline:true}, {...state([]),runs:null}])
    assert.equal(dayBook(v,now,[]),null)
  assert.equal(yesterday(state([],start-200),start+10),null)
  assert.equal(dayBook(state([]),now,[]).rows.length,0)
  assert.equal(dayBook(state([]),now,[]).unseen,2)
  assert.equal(dayBook({...state([]),jobsPartial:true},now,[]).unseen,null)
  assert.equal(dayBook(state([run('a',start),run('b',start+1)]),now,[]).unseen,1)
})
test('multiple routes never duplicate finishes or treat broad signals, hidden rooms or removed jobs as direct', () => {
  const s=state([run('one',start,'error'),run('two',start,'skipped','b'),run('three',start+1,'ok','gone')])
  const rooms=[{type:'automation', sources:['job:a','job:a']}, {type:'post',sources:['job:a','job:gone']},
    {hidden:true,sources:['job:b']}, {sources:['planner','receipts','faults']}]
  const b=dayBook(s,now,rooms)
  assert.equal(b.failed.length,1)
  assert.equal(b.schedules,3)
  assert.equal(b.unlinked,2)
  assert.equal(b.rows[0].fallback,true)
  assert.deepEqual(b.rows[0].linked,rooms.slice(0,2))
  assert.match(b.rows[0].title,/1 of 2/)
  assert.match(b.rows[1].title,/2 of 2/)
  assert.match(b.rows[2].title,/Unlisted/)
})
test('unknown delivery, non-delivery, skipped runs and partial input remain distinct', () => {
  const s=state([{...run('a',start,'error'),delivery:'other',private:'omit'},
    {...run('b',start+1,'ok'),delivery:'not-delivered'},run('c',start+2,'skipped')])
  const b=dayBook(s,now,[])
  assert.equal(b.unknown,1)
  assert.equal(b.missing,1)
  assert.equal(b.failed.length,1)
  assert.equal(b.partial,true)
  assert.ok(!JSON.stringify(b).includes('omit'))
  for(const field of ['jobsPartial','runsPartial'])
    assert.equal(dayBook({...state([]),[field]:true},now,[]).partial,true)
})
test('bounded page, missing entries and contradictory results cannot be presented as complete', () => {
  const a=run('a',start,'error')
  assert.equal(yesterday(state([a,a]),now).rows.length,1)
  for(const other of [run('b',start),run('a',start+1),null,{...a,result:'unknown'}]){
    const b=dayBook(state([a,other]),now,[])
    assert.equal(b.partial,true)
    if(other)assert.equal(b.rows.length,0)
  }
  const bad=state([a])
  bad.jobs.push({id:'a',name:'Duplicate'})
  assert.equal(dayBook(bad,now,[]).rows.length,0)
  const b=dayBook(state(Array.from({length:100},(_,i)=>run('event'+i,now-i))),now,[])
  assert.ok(b.capped && b.partial)
  assert.equal(b.rows.length,0)
})
