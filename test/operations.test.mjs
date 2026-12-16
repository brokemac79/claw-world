import {test} from 'node:test'
import assert from 'node:assert/strict'
import worker from '../world/server/index.js'
import {host,setup} from './world-fixture.mjs'

test('readiness is passive; missing migrations, identity or storage fail closed with no payloads',async t=>{
 const {env,sqlite,api}=setup()
 const records=[]
 t.mock.method(console,'log',line=>records.push(JSON.parse(line)))
 env.WORLD_DIAGNOSTICS='1'
 const get=path=>worker.fetch(new Request(host+path,{headers:{cookie:'SECRET'}}),env,{})
 const probe=()=>get('/api/ready')
 assert.equal((await probe()).status,503)
 assert.equal(sqlite.prepare('SELECT count(*) n FROM identity').get().n,0)
 await api('me')
 const ready=await probe()
 assert.equal(ready.status,200)
 assert.deepEqual(await ready.json(),{ok:true})
 assert.match(ready.headers.get('cache-control'),/no-store/)
 sqlite.exec('DROP INDEX reports_filed')
 assert.equal((await probe()).status,503)
 env.DB={prepare(){throw Object.assign(new Error('SECRET database path'),{status:403})}}
 const res=await get('/api/SECRET?code=SECRET')
 assert.equal(res.status,503)
 assert.deepEqual(await res.json(),{error:'Service unavailable'})
 assert.deepEqual(records.map(x=>x.route),['ready','ready','ready','other'])
 assert.doesNotMatch(JSON.stringify(records),/SECRET|fixture|cookie|code|example/)
})
test('trusted edge separates clients and operations, no raw address, fixed retry and expiry',async t=>{
 const {env,sqlite,tick,route}=setup()
 t.mock.method(Date,'now',()=>tick(0))
 env.WORLD_TRUST_CF_IP='1'
 const ip='192.0.2.1',other='192.0.2.2'
 const start=(addr)=>route(host+'/auth/github',{headers:{'cf-connecting-ip':addr}})
 assert.equal((await route(host+'/auth/github',{headers:{'x-forwarded-for':ip}})).status,503)
 for(let i=0;i<10;i++)assert.equal((await start(ip)).status,303)
 const blocked=await worker.fetch(new Request(host+'/auth/github',{headers:{'cf-connecting-ip':ip}}),env,{})
 assert.equal(blocked.status,429)
 assert.equal(blocked.headers.get('retry-after'),'60')
 assert.equal((await start(other)).status,303)
 const exchange=addr=>route(host+'/api/exchange',{headers:{'cf-connecting-ip':addr,'content-type':'application/json'},method:'POST',body:'{"code":"0000-0000-0000"}'})
 for(let i=0;i<10;i++)assert.equal((await exchange(ip)).status,410)
 assert.equal((await exchange(ip)).status,429)
 assert.equal((await exchange(other)).status,410)
 const buckets=sqlite.prepare('SELECT id FROM limits').all()
 assert.equal(buckets.length,6)
 for(const {id} of buckets)assert.match(id,/^[\w-]{43}$/)
 tick(61000)
 assert.equal((await start(ip)).status,303)
 assert.equal(sqlite.prepare('SELECT count(*) n FROM limits').get().n,2)
})
test('bounded directory, moderation and owner reports with stable cursors on static data',async()=>{
 const {login,api,route,sqlite}=setup()
 const a=await login(1)
 const {session}=await api('me',a)
 const {identity}=await api('export',a)
 const add=sqlite.prepare("INSERT INTO owners(owner,plot,slot,alias,listed,listingConsent) VALUES (?,?,?,'Public',1,?)")
 const report=sqlite.prepare("INSERT INTO reports VALUES(?,?,'Spam',?)")
 for(let i=0;i<205;i++){
  add.run('owner'+i,'plot'+i,i,Date.now())
  report.run(identity,'owner'+i,Date.now())
 }
 for(const name of ['directory','review','export']){
  const headers=name==='directory'?{}:{cookie:a,'X-World-Session':session}
  let after='',all=[]
  for(const n of [100,100,5]){
   const r=await route(host+'/api/'+name+after,{headers})
   const j=await r.json(),rows=j.reports??j
   assert.equal(rows.length,n)
   all=all.concat(rows)
   after=r.headers.has('x-world-next')?'?after='+r.headers.get('x-world-next'):''
   assert.ok(!after.includes('owner'))
  }
  assert.equal(after,'')
  if(name!=='export')assert.equal(new Set(all.map(x=>x.plot)).size,205)
  assert.doesNotMatch(JSON.stringify(all),/owner|reporter|subject|signalConsent|listingConsent|lastBeat/)
  await api(name+'?after=!',a,undefined,400)
 }
})
test('body limit is in bytes; provider redirects are never followed',async()=>{
 const {api,route}=setup()
 await api('save','',{alias:'字'.repeat(400)},413)
 const start=await route(host+'/auth/github')
 const state=new URL(start.headers.get('location')).searchParams.get('state')
 const cookie=start.headers.get('set-cookie').split(';')[0]
 let calls=0,redirect
 const end=await route(host+'/auth/callback?state='+state+'&code=stub',{headers:{cookie}},async(url,options)=>{
  calls++;redirect=options.redirect
  return Response.redirect('https://invalid.invalid/')
 })
 assert.equal(redirect,'manual')
 assert.equal(calls,1)
 assert.equal(end.headers.get('location'),'/#failed')
})
test('last trial seat allocated once; no orphan sessions or phantom ticket',async()=>{
 const {route,env,sqlite}=setup()
 env.WORLD_MODE='preview'
 const add=sqlite.prepare('INSERT INTO owners(owner,plot,expires) VALUES (?,?,?)')
 for(let i=0;i<99;i++)add.run(String(i),'p'+i,Date.now()+60000)
 const start=()=>route(host+'/api/trial',{method:'POST',headers:{origin:host,'content-type':'application/json'},body:'{}'})
 const results=await Promise.all([start(),start(),start()])
 assert.deepEqual(results.map(r=>r.status).sort(),[200,429,429])
 assert.equal(sqlite.prepare('SELECT count(*) n FROM owners').get().n,100)
 assert.equal(sqlite.prepare('SELECT count(*) n FROM sessions').get().n,1)
})
test('bounded provider reads; absent, corrupt and stale cache states are distinct',async()=>{
 const {route,api,sqlite}=setup()
 await api('me')
 const wire=()=>route(host+'/api/wire',{},async()=>new Response(null,{status:503}))
 const fallback=await wire()
 assert.deepEqual(await fallback.json(),{cached:false})
 assert.equal(fallback.headers.get('x-world-wire'),'fallback')
 const set=sqlite.prepare('UPDATE wire SET data=?')
 for(const bad of ['{','null',JSON.stringify({release:{tag:'x'},items:[],merges:[],at:1,padding:'x'.repeat(65536)})]){
  set.run(bad)
  assert.deepEqual(await (await wire()).json(),{cached:false})
 }
 set.run(JSON.stringify({release:{tag:'v1'},items:[],merges:[],at:1}))
 assert.equal((await wire()).headers.get('x-world-wire'),'stale')
 const start=await route(host+'/auth/github')
 const state=new URL(start.headers.get('location')).searchParams.get('state')
 const cookie=start.headers.get('set-cookie').split(';')[0]
 let calls=0
 const end=await route(host+'/auth/callback?state='+state+'&code=stub',{headers:{cookie}},async()=>{
  calls++
  return Response.json({access_token:'stub',scope:'',padding:'x'.repeat(65536)})
 })
 assert.equal(calls,1)
 assert.equal(end.headers.get('location'),'/#failed')
})
