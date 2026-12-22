// A disposable build, real workerd + local D1, no upstream network or host credentials.
import {Miniflare,convertV4MiniflareOptions,Response} from 'miniflare'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtempSync,readdirSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const dir=mkdtempSync(join(tmpdir(),'claw-package-'))
const read=file=>readFileSync(join(dir,file),'utf8')
const host='https://world.invalid'
const unexpected=[]
let feedOnline=false
async function upstream(req){
 const u=new URL(req.url)
 if(req.method==='GET'&&u.origin==='https://api.github.com'&&u.pathname.startsWith('/repos/openclaw/openclaw')){
  if(!feedOnline)return new Response(null,{status:503})
  if(u.pathname.endsWith('/latest'))return Response.json({tag_name:'vTest',draft:false,prerelease:false,published_at:'2026-01-01T00:00:00Z'})
  return Response.json([])
 }
 if(req.url==='https://github.com/login/oauth/access_token'&&req.method==='POST')
  return Response.json({access_token:'fixture',scope:''})
 if(req.url==='https://api.github.com/user'&&req.headers.get('authorization')==='Bearer fixture')
  return Response.json({id:1})
 unexpected.push(u.origin)
 return new Response(null,{status:403})
}
async function runtime(bindings,exercise){
 const mf=new Miniflare(convertV4MiniflareOptions({host:'127.0.0.1',port:0,cf:false,workers:[{
  name:'world',modules:true,script:read('dist/server/index.js'),compatibilityDate:'2026-09-01',
  assets:{directory:join(dir,'dist/client'),binding:'ASSETS',routerConfig:{has_user_worker:true}},d1Databases:['DB'],bindings,outboundService:upstream
 }]}))
 try{
  const url=(await mf.ready).origin
  assert.match(url,/^http:\/\/127\.0\.0\.1:\d+$/)
  const db=await mf.getD1Database('DB')
  for(const file of readdirSync(join(dir,'drizzle')).sort()){
   const statements=read('drizzle/'+file).split('--> statement-breakpoint').filter(q=>q.trim())
   await db.batch(statements.map(q=>db.prepare(q)))
  }
  await exercise(mf,url,db)
 }finally{await mf.dispose()}
}
async function preview(mf,url,db){
 for(const path of ['/api/me','/api/ready','/api/wire','/','/tour','/demo','/london-sample','/london-sample.js','/overview.html','/beacon.mjs']){
  const res=await fetch(url+path)
  assert.equal(res.status,200,path)
  if(path==='/api/wire')assert.deepEqual(await res.json(),{cached:false})
  else if(path==='/beacon.mjs')assert.doesNotMatch(await res.text(),/from ['"]\.\.?\//)
  else await res.arrayBuffer()
 }
 for(const path of ['/state','/inventory','/hq/server.mjs','/atelier','/feeds.json','/pair.json','/world.sqlite','/dist/server/index.js','/drizzle/0000_one_world.sql'])
  assert.equal((await fetch(url+path)).status,404,path)
 if(process.argv.includes('--browser')){
  for(const suite of ['multi-world','browser','community','drag','visits']){
   const args=['-u','test/'+suite+'.py',url]
   if(suite==='browser')args.push('--package')
   const child=spawn(process.env.PYTHON||'python3',args,{stdio:'inherit'})
   assert.equal((await once(child,'exit'))[0],0,suite)
  }
 }
 assert.equal(await db.prepare('SELECT count(*) n FROM owners').first('n'),0)
 console.log('Packaged preview, fallback, route isolation, cleanup OK')
}
const config={WORLD_MODE:'github',WORLD_ORIGIN:host,WORLD_ADMIN_IDS:'1',WORLD_ALLOW_IDS:'1,2',WORLD_CLIENT_ID:'fixture',WORLD_CLIENT_SECRET:'fixture',WORLD_IDENTITY_KEY:'ab'.repeat(32),WORLD_CONTACT:'test@example.invalid'}
async function github(mf,url,db){
 const request=(path,options={})=>mf.dispatchFetch(host+path,{...options,redirect:'manual'})
 assert.equal((await request('/api/ready')).status,503)
 feedOnline=true
 const wire=await request('/api/wire')
 assert.equal((await wire.json()).release.tag,'vTest')
 feedOnline=false
 const start=await request('/auth/github')
 assert.equal(start.status,303)
 const cookie=start.headers.get('set-cookie').split(';')[0]
 const state=new URL(start.headers.get('location')).searchParams.get('state')
 const end=await request('/auth/callback?code=test&state='+state,{headers:{cookie}})
 assert.equal(end.headers.get('location'),'/#mine')
 const owner=end.headers.getSetCookie().find(c=>c.startsWith('__Host-cw_session=')).split(';')[0]
 const info=await (await request('/api/me',{headers:{cookie:owner}})).json()
 assert.equal(info.me.listed,false)
 assert.equal((await request('/api/ready')).status,200)
 const write=(path,data)=>request('/api/'+path,{headers:{cookie:owner,'X-World-Session':info.session,Origin:host,'Content-Type':'application/json'},method:'POST',body:JSON.stringify(data)})
 const plot={alias:'Synthetic',style:0,tint:1,city:0,greeting:0,listed:true}
 assert.equal((await write('save',plot)).status,200)
 assert.equal((await (await request('/api/directory')).json()).length,1)
 const added=await write('add-hq',{})
 assert.equal(added.status,200)
 const {id}=await added.json()
 const selected={cookie:owner,'X-World-HQ':id}
 const second=await (await request('/api/me',{headers:selected})).json()
 assert.equal(second.me.listed,false)
 assert.equal(second.hqs.length,2)
 assert.notEqual(second.session,info.session)
 const save=session=>request('/api/save',{method:'POST',headers:{...selected,Origin:host,
  'X-World-Session':session,'Content-Type':'application/json'},body:JSON.stringify({...plot,alias:'Second'})})
 assert.equal((await save(info.session)).status,409)
 assert.equal((await save(second.session)).status,200)
 assert.equal((await (await request('/api/directory')).json()).length,2)
 assert.equal((await write('delete',{})).status,409)
 assert.equal((await write('delete',{allHQs:true})).status,200)
 assert.equal(await db.prepare('SELECT count(*) n FROM owners').first('n'),0)
 assert.equal((await (await request('/api/me',{headers:{cookie:owner}})).json()).me,null)
 assert.equal(await db.prepare('SELECT count(*) n FROM sessions').first('n'),0)
 console.log('Packaged OAuth double, session, consent, two HQs, stale form rejection and erasure OK')
}
async function measure(mf,url,db){
 const post=async(path,data,token)=>{
  const headers={'Content-Type':'application/json',Origin:url}
  if(token)headers.Authorization='Bearer '+token
  const r=await fetch(url+'/api/'+path,{method:'POST',headers,body:JSON.stringify(data)})
  assert.equal(r.status,200,path)
  return r.json()
 }
 const owners=await Promise.all(Array.from({length:8},()=>post('trial',{})))
 await Promise.all(owners.map(({token},i)=>post('save',{alias:'Fixture '+i,style:0,tint:1,city:0,greeting:0,listed:true},token)))
 const directory=async()=> (await fetch(url+'/api/directory')).json()
 assert.deepEqual((await directory()).map(r=>r.slot).sort(),[0,1,2,3,4,5,6,7])
 console.log('8 concurrent trial claims: unique slots')
 await db.prepare(`WITH RECURSIVE seq(n) AS (SELECT 1 UNION ALL SELECT n+1 FROM seq WHERE n<240)
  INSERT INTO owners(owner,plot,city,slot,alias,listed,listingConsent,expires)
  SELECT 'id'||n,'plot'||n,1,n,'Example '||n,1,?,? FROM seq`).bind(Date.now(),Date.now()+3600000).run()
 const seen=new Set()
 let page='',pages=0
 do{
  const res=await fetch(url+'/api/directory'+page)
  const rows=await res.json()
  assert.ok(rows.length<=100)
  for(const row of rows)seen.add(row.plot)
  const next=res.headers.get('X-World-Next')
  page=next?'?after='+next:''
  assert.ok(++pages<=3)
 }while(page)
 assert.equal(seen.size,248)
 const times=[],started=performance.now()
 await Promise.all(owners.map(async({token})=>{
  for(let i=0;i<20;i++){
   const before=performance.now()
   const res=await fetch(url+'/api/'+(i%2?'me':'directory'),{headers:{Authorization:'Bearer '+token}})
   assert.equal(res.status,200)
   const j=await res.json()
   assert.ok(i%2?j.me?.listed:j.length===100)
   times.push(performance.now()-before)
  }
 }))
 times.sort((a,b)=>a-b)
 assert.equal(times.length,160)
 console.log('248 listings; 8 clients × 20 alternating directory/me: 160 OK, 0 failed; ms',
  {total:Math.round(performance.now()-started),p50:Math.round(times[79]),p95:Math.round(times[151]),max:Math.round(times[159])})
}
try{
 execFileSync(process.execPath,['scripts/package.mjs',dir],{stdio:'inherit'})
 await runtime(config,github)
 await runtime({},measure)
 await runtime({},preview)
 assert.deepEqual(unexpected,[])
}finally{rmSync(dir,{recursive:true,force:true})}
