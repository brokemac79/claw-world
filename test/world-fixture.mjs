import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readdirSync,readFileSync} from 'node:fs'
import {handle} from '../world/server/index.js'
export const host='https://world.invalid',day=86400000
export function setup(sqlite=new DatabaseSync(':memory:'),init=true){
 if(init)for(const f of readdirSync('world/drizzle').sort())sqlite.exec(readFileSync('world/drizzle/'+f,'utf8'))
 function prepare(sql){
  const s=sqlite.prepare(sql)
  function bind(...params){return {first:async()=>s.get(...params),all:async()=>({results:s.all(...params)}),run:()=>s.run(...params)}}
  return {bind,...bind()}
 }
 const db={prepare,batch:async rows=>{
  const result=[]
  sqlite.exec('BEGIN')
  try{
   for(const row of rows)result.push({meta:row.run()})
   sqlite.exec('COMMIT')
   return result
  }catch(e){sqlite.exec('ROLLBACK');throw e}
 }}
 const env={DB:db,WORLD_MODE:'github',WORLD_ORIGIN:host,WORLD_ADMIN_IDS:'1',WORLD_ALLOW_IDS:'1,2',WORLD_CLIENT_ID:'example',WORLD_CLIENT_SECRET:'example',WORLD_IDENTITY_KEY:'ab'.repeat(32),WORLD_CONTACT:'test@example.org'}
 let now=Date.now(),id=1
 const provider=async(url,opts)=>{
  if(url==='https://github.com/login/oauth/access_token'){
   assert.ok(opts.body.get('code_verifier'));return Response.json({access_token:'dummy',scope:''})
  }
  assert.equal(url,'https://api.github.com/user')
  return Response.json({id,login:'do-not-store',email:'do-not-store'})
 }
 const route=async(url,options={},upstream=provider)=>{
  try{return await handle(new Request(url,options),env,{waitUntil:work=>work.catch(()=>{})},upstream,now)}
  catch(e){if(!e.status)throw e;return Response.json({error:e.message},{status:e.status})}
 }
 const sessions=new Map()
 const api=async(path,cookie='',data,expected=200)=>{
  const r=await route(host+'/api/'+path,{headers:{cookie,'X-World-Session':sessions.get(cookie)||'',origin:host,'content-type':'application/json'},method:data?'POST':'GET',body:JSON.stringify(data)})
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
  if(denied)return
  const value=end.headers.getSetCookie().find(x=>x.startsWith('__Host-cw_session='))
  assert.match(value,/Path=\/; HttpOnly; Secure; SameSite=Lax; Max-Age=28800/)
  const cookie=value.split(';')[0]
  sessions.set(cookie,(await api('me',cookie)).session)
  return cookie
 }
 return {db,env,api,route,login,tick:ms=>now+=ms,sqlite}
}
export const plot={alias:'River House',style:2,tint:3,city:0,greeting:0,listed:true}
