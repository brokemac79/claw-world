import test from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createServer} from 'node:net'
import {request} from 'node:http'
import {fork} from 'node:child_process'

async function fixture(t){
  const socket=createServer().listen(0,'127.0.0.1')
  await once(socket,'listening')
  const PORT=String(socket.address().port)
  await new Promise(resolve=>socket.close(resolve))
  const env={PORT,PATH:''}
  if(process.env.SystemRoot)env.SystemRoot=process.env.SystemRoot
  const child=fork(new URL('./pulse-fixture.mjs',import.meta.url),[],{env,silent:true,timeout:15000})
  const closed=once(child,'close')
  t.after(async()=>{child.kill();await closed})
  const ready=await Promise.race([once(child.stdout,'data'),closed])
  assert.match(String(ready[0]),/Local HQ/)
  const base='http://127.0.0.1:'+PORT
  const set=async (message={})=>{
    const reply=once(child,'message')
    child.send(message)
    return (await reply)[0]
  }
  const get=async (path='/pulse',options={})=>{
    const res=await fetch(base+path,options)
    assert.equal(res.status,200,path)
    assert.equal(res.headers.get('cache-control'),'no-store')
    assert.equal(res.headers.get('content-type'),'application/json')
    const text=await res.text()
    if(path==='/pulse')assert.doesNotMatch(text,/PRIVATE/)
    return JSON.parse(text)
  }
  return {base,get,set}
}

const chat={key:'agent:main:PRIVATE',sessionId:'PRIVATE',agentId:'PRIVATE',status:'running',
  label:'PRIVATE',model:'PRIVATE',lastMessage:'PRIVATE',systemSent:true,activitySummary:{updatedAt:1}}
const one=at=>({at,sessions:1,helpers:0,waiting:0,queued:0})

test('private pulse shares the nonblocking activity read with state; no jobs, GitHub or private fields',async t=>{
  const {base,get,set}=await fixture(t)
  const {now}=await set({page:{sessions:[chat],hold:true}})
  for(const options of [{method:'POST'},{headers:{Origin:'https://outside.invalid'}},
    {headers:{'Sec-Fetch-Site':'cross-site'}},{headers:{'Sec-Fetch-Site':'same-site'}}])
    assert.equal((await fetch(base+'/pulse',options)).status,403)
  const [wrongHost]=await once(request(base+'/pulse',{headers:{Host:'outside.invalid'}}).end(),'response')
  wrongHost.resume()
  assert.equal(wrongHost.statusCode,403)
  assert.equal((await fetch(base+'/pulse?extra=1')).status,403)
  assert.equal((await set()).reads,0)
  assert.deepEqual(await get('/pulse',{headers:{Origin:base}}),{now,samples:[]})
  assert.equal((await get('/state')).activity,null)
  await Promise.all([get(),get('/state'),get()])
  assert.equal((await set({finish:true})).reads,1)
  const state=await get('/state')
  assert.deepEqual(state.jobs,[])
  assert.deepEqual(state.runs,[])
  assert.equal(state.activity.staff.length,1)
  assert.equal(state.activity.staff[0].model,'PRIVATE')
  assert.deepEqual(await get(),{now,samples:[one(now)]})
  await set({advance:9999})
  assert.deepEqual(await get(),{now:now+9999,samples:[one(now)]})
  assert.equal((await set()).reads,1)
  const sessions=[chat,
    {key:'agent:main:subagent:PRIVATE',hasActiveRun:true,permissionModePending:true},
    {key:'child',status:'running',spawnDepth:2},
    {key:'pending',status:'queued',permissionModePending:true,hasActiveRun:true},
    {key:'later',status:'queued'},{key:'finished',status:'done',permissionModePending:true},
    {key:'agent:main:cron:PRIVATE:run:1',status:'running',permissionModePending:true},
    {key:'cron:PRIVATE',status:'queued'},{key:'agent:main:system:PRIVATE',status:'running'},
    {key:'x',createdActor:{type:'system'},hasActiveRun:true},
    {key:'y',classification:'heartbeat',status:'queued'},
    {key:'z',kind:'cron',status:'running'},{key:'w',kind:'system',status:'queued'}]
  const next=await set({advance:1,page:{sessions,count:sessions.length,totalCount:sessions.length,hasMore:false}})
  await get('/state')
  const sample={at:next.now,sessions:1,helpers:2,waiting:1,queued:2}
  assert.deepEqual(await get(),{now:next.now,samples:[one(now),sample]})
  const {activity}=await get('/state')
  assert.equal(activity.staff.length,3)
  assert.equal(activity.queued,2)
  assert.equal(activity.staff.filter(p=>p.waiting).length,1)
  assert.equal((await set()).reads,2)
})

test('bad or incomplete observations are unknown, never silence or a repeated good count',async t=>{
  const {set,get}=await fixture(t)
  const {now}=await set({page:{sessions:[chat]}})
  await get()
  const samples=[one(now)]
  for(const page of [null,{}, {sessions:'PRIVATE'}, {sessions:[chat,null]}, {sessions:[{}]},
    {sessions:[chat,chat]}, {sessions:[{...chat,permissionModePending:'false'}]},
    {sessions:[{...chat,hasActiveRun:1}]},{sessions:[{...chat,spawnDepth:-1}]},
    {sessions:[{...chat,status:'PRIVATE'}]}, {sessions:[chat],ts:now},
    {sessions:[{...chat,snapshotAt:now}]},
    ...[{hasMore:true},{nextOffset:1},{offset:1},{totalCount:2},{count:0},{total:2},
      {partial:true},{truncated:true},{complete:false},{ok:false},{stale:true},{incomplete:true}]
      .map(flags=>({sessions:[chat],...flags}))]){
    const {now:at}=await set({advance:10000,page})
    await get()
    samples.push({at,unknown:true})
    assert.deepEqual(await get(),{now:at,samples})
    assert.equal((await get('/state')).activity,null)
  }
  const {now:at}=await set({advance:10000,page:{sessions:[]}})
  await get()
  assert.deepEqual(await get(),{now:at,samples:[...samples,{...one(at),sessions:0}]})
})

test('two reads finishing in the same ten seconds retain just the latest result',async t=>{
  const {get,set}=await fixture(t)
  await set({page:{sessions:[chat],hold:true}})
  await get()
  const first=await set({advance:9500,finish:true})
  assert.deepEqual((await get()).samples,[one(first.now)])
  const next=await set({advance:500,page:null})
  await get()
  assert.deepEqual((await get()).samples,[{at:next.now,unknown:true}])
})

test('an unviewed gap stays empty, expiry is relative to now even while a read is pending',async t=>{
  const {get,set}=await fixture(t)
  const day=86400000
  const {now}=await set({page:{sessions:[chat]}})
  await get()
  assert.deepEqual(await get(),{now,samples:[one(now)]})
  const {now:later}=await set({advance:day-1,page:{sessions:[],hold:true}})
  assert.deepEqual(await get(),{now:later,samples:[one(now)]})
  assert.equal((await get('/state')).activity,null)
  await set({advance:1})
  assert.deepEqual(await get(),{now:now+day,samples:[]})
  const {reads,calls}=await set({finish:true})
  assert.equal(reads,2)
  assert.deepEqual(calls.slice(0,5),['health','cron list','cron runs','gateway call','gateway call'])
  assert.deepEqual(await get(),{now:now+day,samples:[{...one(now+day),sessions:0}]})
})

test('private street navigation serves the local scene with a closed client allowlist',async t=>{
  const {base}=await fixture(t)
  const html=async path=>{
    const r=await fetch(base+path)
    assert.equal(r.status,200,path)
    assert.equal(r.headers.get('cache-control'),'no-store')
    return r.text()
  }
  assert.match(await html('/atelier'),/<html data-street /)
  assert.match(await html('/voyage/owner.js'),/\/atelier\/living\.html/)
  const street=await html('/atelier/living.html')
  assert.doesNotMatch(street,/data-sample/)
  assert.match(street,/href="\/atelier"/)
  for(const path of ['living','living-data','living-map'])await html('/atelier/'+path+'.js')
  await html('/atelier/living.css')
  for(const module of ['atlas','geo','sky','sim','city'])await html('/world/client/'+module+'.js')
  for(const path of ['/world/client/app.js','/world/client/neighbours.js','/atelier/living.html?demo','/server.mjs'])
    assert.equal((await fetch(base+path)).status,403,path)
})
