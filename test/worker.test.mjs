import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {handle} from '../world/server/index.js'
import {refresh} from '../world/server/feed.mjs'
import {exchange,signal} from '../connector/beacon.mjs'
const host='https://world.invalid',day=86400000
function setup(){
 const sqlite=new DatabaseSync(':memory:')
 sqlite.exec(readFileSync('world/drizzle/0000_one_world.sql','utf8'))
 function prepare(sql){
  const s=sqlite.prepare(sql)
  function bind(...params){return {first:async()=>s.get(...params),all:async()=>({results:s.all(...params)}),run:async()=>s.run(...params)}}
  return {bind,...bind()}
 }
 const db={prepare,batch:async rows=>{for(const row of rows)await row.run()}}
 const env={DB:db,WORLD_MODE:'github',WORLD_ORIGIN:host,WORLD_ADMIN_IDS:'1',WORLD_ALLOW_IDS:'1,2',WORLD_CLIENT_ID:'example',WORLD_CLIENT_SECRET:'example',WORLD_IDENTITY_KEY:crypto.randomUUID(),WORLD_CONTACT:'test@example.org'}
 let now=Date.now(),id=1
 const provider=async(url,opts)=>{
  if(url==='https://github.com/login/oauth/access_token'){
   assert.ok(opts.body.get('code_verifier'));return Response.json({access_token:'dummy',scope:''})
  }
  assert.equal(url,'https://api.github.com/user')
  return Response.json({id,login:'do-not-store',email:'do-not-store'})
 }
 const route=async(url,options={})=>{
  try{return await handle(new Request(url,options),env,{},provider,now)}
  catch(e){if(!e.status)throw e;return Response.json({error:e.message},{status:e.status})}
 }
 const api=async(path,cookie='',data,expected=200)=>{
  const r=await route(host+'/api/'+path,{headers:{cookie,origin:host,'content-type':'application/json'},method:data?'POST':'GET',body:JSON.stringify(data)})
  const j=await r.json()
  assert.equal(r.status,expected,path+': '+(j.error||r.status));return j
 }
 const login=async(user,denied=false)=>{
  id=user
  const start=await route(host+'/auth/github')
  const params=new URL(start.headers.get('location')).searchParams
  assert.equal(params.get('scope'),'');assert.equal(params.get('code_challenge_method'),'S256')
  const url=host+'/auth/callback?code=stub&state='+params.get('state')
  const headers={cookie:start.headers.get('set-cookie').split(';')[0]}
  assert.equal((await route(url)).headers.get('location'),'/#expired')
  const end=await route(url,{headers})
  assert.equal(end.headers.get('location'),denied?'/#denied':'/#mine')
  assert.equal((await route(url,{headers})).headers.get('location'),'/#expired')
  if(!denied)return end.headers.getSetCookie().find(x=>x.startsWith('__Host-cw_session=')).split(';')[0]
 }
 return {db,env,api,route,login,tick:ms=>now+=ms,sqlite}
}
const plot={alias:'River House',style:2,tint:3,city:0,greeting:0,listed:true}
test('invite-only claims, anonymous browsing, one identity through opening, deletion',async()=>{
 const {env,api,login,sqlite}=setup()
 await login(3,true)
 const a=await login(1)
 await api('save',a,{...plot,listed:false})
 assert.deepEqual(await api('directory'),[])
 await api('save',a,plot)
 const [row]=await api('directory')
 assert.equal(row.state,'private');assert.equal(row.slot,0)
 for(const k of ['owner','lastBeat','beacon','email','session','code','identity'])assert.ok(!(k in row))
 await api('save',a,{...plot,secret:'not allowed'},400)
 env.WORLD_ACCESS='open';delete env.WORLD_ALLOW_IDS
 const again=await login(1)
 assert.equal((await api('me',again)).me.plot,row.plot)
 assert.equal(sqlite.prepare('SELECT count(*) AS n FROM owners').get().n,1)
 const b=await login(3)
 await api('save',b,plot)
 assert.equal((await api('me',b)).me.slot,1)
 await api('delete',again,{})
 assert.equal((await api('me',a)).me,null)
 await api('save',b,{...plot,city:3})
 assert.equal((await api('me',b)).me.slot,0)
 await api('delete',b,{})
 assert.deepEqual(await api('directory'),[])
})
test('one-use exchange, real connector protocol, pause, reversal, plot reset and status bands',async()=>{
 const {api,login,route,tick}=setup()
 const a=await login(1)
 await api('save',a,plot)
 const prior=await api('pair',a,{}),{code}=await api('pair',a,{})
 await assert.rejects(exchange(host,prior.code,route))
 const result=await Promise.allSettled([exchange(host,code,route),exchange(host,code,route)])
 assert.equal(result.filter(x=>x.status==='fulfilled').length,1)
 const device=result.find(x=>x.value).value
 const ping=()=>signal(device,async()=>true,route)
 const state=async()=> (await api('directory'))[0]?.state
 assert.equal(await state(),'waiting')
 await ping();assert.equal(await state(),'online')
 await api('pause',a,{});await ping();assert.equal(await state(),'private')
 await api('resume',a,{});assert.equal(await state(),'waiting')
 await ping();tick(1800000);assert.equal(await state(),'recent')
 tick(day);assert.equal(await state(),'offline')
 tick(7*day);assert.equal(await state(),'dormant')
 tick(22*day);assert.deepEqual(await api('directory'),[])
 const b=await login(1);assert.equal((await api('me',b)).me.alias,plot.alias)
 assert.equal((await api('me',b)).me.paired,false)
})
test('moderation, suspension and revoked devices, sign out, consent and link rotation',async()=>{
 const {api,login,route}=setup()
 const a=await login(1),b=await login(2)
 await api('save',b,plot)
 const id=(await api('directory'))[0].plot
 const pair=await exchange(host,(await api('pair',b,{})).code,route)
 await api('review',b,undefined,403)
 await api('report',a,{plot:id,reason:'Spam'})
 assert.equal((await api('review',a))[0].reports,1)
 await api('moderate',a,{action:'suspend',plot:id})
 assert.deepEqual(await api('directory'),[])
 assert.equal((await route(host+'/api/beat',{method:'POST',headers:{Authorization:'Bearer '+pair.token}})).status,401)
 await api('save',b,plot,403)
 const next=(await api('review',a))[0].plot
 await api('moderate',a,{action:'restore',plot:next})
 await api('save',b,plot)
 assert.notEqual((await api('directory'))[0].plot,id)
 await api('logout',b,{})
 assert.equal((await api('me',b)).me,null)
})
test('preview cannot enrol a real device, rejects cross-origin writes and unknown credentials',async()=>{
 const {api,route,env}=setup()
 assert.equal((await route(host+'/api/save',{method:'POST',headers:{Origin:'https://example.invalid'}})).status,403)
 await api('me') // pin the first configured identity before testing a replacement
 env.WORLD_MODE='preview'
 await api('trial','',{})
 await assert.rejects(exchange(host,'1111-2222-3333',route))
 assert.equal((await route(host+'/auth/github')).status,401)
 env.WORLD_MODE='github';env.WORLD_IDENTITY_KEY=crypto.randomUUID()
 assert.equal((await route(host+'/api/me')).status,503)
})
test('public feed refresh is leased; a failed fetch leaves the prior edition intact',async()=>{
 const {db,api}=setup();await api('me')
 let calls=0
 const provider=async url=>{
  if(url.endsWith('/latest')){calls++;return Response.json({tag_name:'v1',published_at:new Date().toISOString(),body:'- News'})}
  return Response.json([])
 }
 const now=Date.now()
 await Promise.all([refresh(db,now,provider),refresh(db,now,provider)])
 assert.equal(calls,1)
 await refresh(db,now+610000,async()=>{throw Error('offline')})
 assert.equal((await api('wire')).release.tag,'v1')
})
