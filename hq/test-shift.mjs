import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ledger,aggregate,cost,quota} from './ledger.mjs'
import {watches,wrap,weekly,night,day} from './loft/metrics.js'
const at=Date.UTC(2026,11,13,12)
test('late does not mean failed; respect twice the observed median',()=>{
 const s={jobs:[{id:1,name:'usual',active:at-21*60000},{id:2,name:'last'},{id:3,name:'short',active:at-3000}],runs:[{job:2,result:'error'},...[9,15,30].map(n=>({job:1,result:'ok',duration:n*60000}))]}
 assert.deepEqual(watches(s,20,at).map(w=>w.kind),['fail'])
 s.jobs[0].active=at-31*60000
 assert.deepEqual(watches(s,20,at).map(w=>w.kind),['slow','fail'])
 s.runs.unshift({job:2,result:'ok'})
 assert.equal(watches(s,20,at).length,1)
})
test('usage fields are narrowed, unpriced calls survive and provider metadata stays local',()=>{
 const out=cost({daily:[{date:'2026-12-13',missingCostEntries:4,totalCost:1.50,missingCostByModel:'private'}]})
 assert.equal(out.daily[0].missing,4);assert.equal(out.daily[0].tokens,null)
 assert(!JSON.stringify(out).includes('private'))
 assert.equal(quota({providers:[{provider:'sample',windows:[{usedPercent:20,label:'Week',secret:'test'}]}]}).windows[0].secret,undefined)
})
test('history deduplicates page overlap and flags a moving archive',async()=>{
 const read=async(...a)=>a[6]==='0'?{entries:[{id:'a',end:at}],hasMore:true,total:2,nextOffset:1}:{entries:[{id:'a',end:at},{id:'b',end:at-2}],hasMore:false,total:3}
 const x=await ledger(read,x=>x,at)
 assert.equal(x.runs.length,2);assert(!x.complete)
})
test('night ends at 08:00 or now; rolling seven UTC dates, closed week, no private fields',()=>{
 for(const [hour,result] of [[0,2],[7,9],[10,10],[23,1]]){
  const [a,b]=night(new Date(2026,11,8,hour).getTime());assert.equal((b-a)/3600000,result)
 }
 const runs=[0,0,1,7,14].map((n,i)=>({name:'private',end:at-day*n,result:i===2?'error':'ok',duration:100000,delivery:'delivered'}))
 const h={at,runs,complete:true}
 assert.equal(wrap(h).completed,2);assert.equal(wrap(h,true).completed,1)
 const counts=aggregate(runs,at)
 for(const prev of [true,false])assert.deepEqual(weekly({...h,days:counts.days},prev),wrap(h,prev))
 assert(!JSON.stringify(counts).includes('private'))
 assert(!JSON.stringify(weekly({...h,days:counts.days},true)).includes('private'))
 const next=aggregate([],at+day,counts);assert.equal(weekly({...next,runs:[]},true).completed,2)
 assert(weekly({at,days:[],runs:[]}).partial)
})

import {pulse,tagged} from './loft/metrics.js'
test('only counts successful distinct tags within bounds; no names or precise amounts in pulse',()=>{
 const start=Date.UTC(2026,11,7)
 const h={runs:[0,1,3,4,8].map(i=>({end:start+day*i,result:i===4?'error':'ok',job:i}))}
 const tags={0:{skill:'abc',project:'one'},1:{skill:'ABC',project:'two'},3:{skill:'abc'},4:{project:'error'},8:{project:'future'}}
 assert.deepEqual(tagged(h,start,tags),{projects:2,skills:1,jobs:3})
 assert.equal(pulse({start,completed:0}),null)
 assert.deepEqual([2,10,49,50,200].map(completed=>pulse({start,completed,partial:completed===2}).code),['AP','B','B','C','D'].map(x=>'CW1:2026-12-13:'+x))
})
