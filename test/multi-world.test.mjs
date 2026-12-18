import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {exchange,permission,signal} from '../connector/beacon.mjs'
import {district} from '../world/client/street-life.js'
import {setup,host,plot,day} from './world-fixture.mjs'

// Each tab keeps its own selector + form binding. The cookie can be shared.
async function tab(w,cookie,id='primary'){
 const headers={cookie,origin:host,'Content-Type':'application/json'}
 if(id!=='primary')headers['X-World-HQ']=id
 async function call(path,data,status=200,extra={}){
  const res=await w.route(host+'/api/'+path,{headers:{...headers,...extra},method:data?'POST':'GET',body:JSON.stringify(data)})
  assert.equal(res.status,status,path)
  return res.json()
 }
 const info=await call('me')
 headers['X-World-Session']=info.session
 const pair=async()=>exchange(host,(await call('pair',{})).code,w.route)
 return {id,cookie,call,info,pair,me:async()=>(await call('me')).me}
}
async function street(){
 const w=setup()
 const a=await tab(w,await w.login(1))
 await a.call('save',{...plot,alias:'Harbour'})
 const b=await tab(w,a.cookie,(await a.call('add-hq',{})).id)
 const c=await tab(w,await w.login(2))
 for(const h of [b,c]){
  assert.equal(h.info.me.listed,false)
  assert.equal(h.info.me.paired,false)
  assert.deepEqual(h.info.me.sharing,[])
  await h.call('save',{...plot,alias:h===b?'Orchard':'Lighthouse'})
 }
 return {w,a,b,c}
}
const share=(hours,...sharing)=>({hours,sharing})
const device=(w,p,path,data,headers={})=>w.route(host+'/api/'+path,{method:'POST',body:JSON.stringify(data),
 headers:{Authorization:'Bearer '+p.token,'Content-Type':'application/json',...headers}})
const yes=async()=>true

test('three installations, two simulated GitHub identities: isolated real connector flow and distinct-account quorum',async()=>{
 const {w,a,b,c}=await street()
 const [pa,pb,pc]=await Promise.all([a.pair(),b.pair(),c.pair()])
 const gh=share(2,'completed','merges','ocMerges')
 await a.call('sharing',gh)
 await b.call('sharing',share(1,'ocMerges'),409)
 await b.call('sharing',share(12,'completed'))
 await c.call('sharing',share(24,'completed'))
 const at=w.tick(0)
 let searches=0
 const run=(pair,n,hours)=>signal({...pair,...permission('completed,merges,ocMerges','fictional')},yes,w.route,{
  at,read:async()=>({entries:Array.from({length:n},()=>({jobId:'private',status:'ok',ts:at})),total:n,hasMore:false}),
  search:async()=>{searches++;return Response.json({total_count:5,incomplete_results:false})},
  schedule:ms=>assert.equal(ms,hours*3600000),warn:assert.fail})
 assert.equal(await run(pa,13,2),'online')
 assert.equal((await b.me()).state,'waiting')
 await run(pb,12,12)
 await run(pc,1,24)
 assert.equal(searches,2)
 const rows=await w.api('directory')
 assert.deepEqual(rows.find(h=>h.alias==='Harbour').activity,{completed:13,merges:5,ocMerges:5})
 assert.deepEqual(rows.find(h=>h.alias==='Orchard').activity,{completed:12})
 assert.deepEqual(district(rows),{festival:false,completed:26,merges:5,houses:3})
 assert.ok(rows.every(h=>!h.quorum))
 assert.ok(!JSON.stringify(rows).includes(b.id))
 for(const h of rows)for(const key of ['account','owner','hqs','sharing','lastBeat','identity','session'])assert.ok(!(key in h))
 await b.call('pause',{})
 assert.equal(await signal(pb,yes,w.route),'paused')
 assert.equal((await b.me()).activity,undefined)
 assert.equal((await a.me()).activity.completed,13)
 await b.call('resume',{})
 assert.equal((await b.me()).state,'waiting')
 await a.call('sharing',share(2,'completed'))
 await b.call('sharing',gh)
 assert.equal((await a.me()).activity,undefined)
 await run(pb,12,2)
 assert.equal(district(await w.api('directory')).merges,5)
 await b.call('disconnect',{})
 assert.equal(await signal(pb,yes,w.route),'disconnected')
 assert.equal(await signal(pa,yes,w.route),'online')
 assert.equal((await c.me()).activity.completed,1)
 assert.equal((await device(w,pa,'revoke')).status,200)
 assert.equal((await a.me()).paired,false)
 assert.equal(await signal(pc,yes,w.route),'online')
})

test('no selector fallback or cross-account access, even with a known private selector or stale form',async()=>{
 const {w,a,b,c}=await street()
 assert.notEqual(a.info.session,b.info.session)
 assert.equal(c.info.hqs.length,1)
 assert.equal((await tab(w,await w.login(1),b.id)).info.me.alias,'Orchard')
 for(const path of ['me','export','save','remove-hq','pair','disconnect','delete','sharing','pause','add-hq']){
  await c.call(path,['me','export'].includes(path)?undefined:{},404,{'X-World-HQ':b.id})
 }
 await a.call('save',plot,409,{'X-World-HQ':b.id})
 await b.call('disconnect',{},409,{'X-World-HQ':'primary'})
 await c.call('me',undefined,400,{'X-World-HQ':b.info.me.plot})
 await a.call('remove-hq',{},409)
 const code=(await b.call('pair',{})).code
 const cred=await exchange(host,code,w.route)
 await assert.rejects(exchange(host,code,w.route))
 assert.equal((await device(w,cred,'beat',undefined,{'X-World-HQ':'primary'})).status,403)
 await b.call('sharing',share(1,'jobs'))
 const {beat}=await (await device(w,cred,'beat')).json()
 assert.equal((await device(w,cred,'activity',{beat,counts:{merges:3}})).status,400)
 assert.equal((await device(w,cred,'activity',{beat,counts:{jobs:2}})).status,200)
 assert.equal((await device(w,cred,'activity',{beat,counts:{jobs:9}})).status,409)
 assert.equal((await a.me()).activity,undefined)
 const next=await b.pair()
 assert.equal(await signal(cred,yes,w.route),'disconnected')
 assert.deepEqual((await b.me()).sharing,[])
 await b.call('save',{...plot,alias:'Private Orchard',listed:false})
 assert.equal(await signal(next,yes,w.route),'disconnected')
 assert.equal((await a.me()).listed,true)
 assert.ok(!JSON.stringify(await w.api('directory')).includes('Orchard'))
 await b.call('remove-hq',{})
 await b.call('save',plot,404)
 assert.equal((await a.me()).alias,'Harbour')
})

test('concurrent sharing, private trays, self-interactions, account limits and erasure',async()=>{
 const {w,a,b,c}=await street()
 await a.pair();await b.pair()
 const results=await Promise.all([a,b].map(h=>w.route(host+'/api/sharing',{method:'POST',
  headers:{cookie:h.cookie,origin:host,'Content-Type':'application/json','X-World-Session':h.info.session,'X-World-HQ':h.id},
  body:JSON.stringify(share(3,'prs'))})))
 assert.deepEqual(results.map(r=>r.status).sort(),[200,409])
 await b.call('reception',{open:true})
 const target={plot:(await b.me()).plot}
 await a.call('postcard',{...target,design:0},409)
 await a.call('report',{...target,reason:'Spam'},400)
 await a.call('moderate',{...target,action:'suspend'},400)
 await c.call('postcard',{...target,design:1})
 const [card]=(await b.me()).cards
 assert.deepEqual((await a.me()).cards,[])
 await a.call('dismiss-card',{id:card.id},409)
 await c.call('reception',{open:true})
 const dest={plot:(await c.me()).plot,design:0}
 await b.call('postcard',dest)
 assert.deepEqual(await a.call('postage',{plot:dest.plot}),{status:'sent'})
 await a.call('postcard',dest,409)
 const data=await b.call('export')
 assert.equal(data.alias,'Orchard')
 assert.deepEqual(data.otherHQs.map(h=>h.alias),['Harbour'])
 assert.ok(!JSON.stringify(data).includes('beacon'))
 const pending=await b.call('pair',{})
 await a.call('logout',{})
 await assert.rejects(exchange(host,pending.code,w.route))
 await b.call('me',undefined,404)
 const back=await tab(w,await w.login(1),b.id)
 await back.call('delete',{},409)
 await back.call('delete',{allHQs:true})
 assert.deepEqual((await w.api('directory')).map(h=>h.alias),['Lighthouse'])
 assert.equal(w.sqlite.prepare('SELECT count(*) n FROM owners').get().n,1)
 assert.equal(w.sqlite.prepare('SELECT count(*) n FROM postage').get().n,0)
 assert.deepEqual(w.sqlite.prepare('PRAGMA foreign_key_check').all(),[])
})

test('child connectors respect the account allowlist, moderation and independent listing expiry',async()=>{
 const {w,a,b,c}=await street()
 const child=await tab(w,c.cookie,(await c.call('add-hq',{})).id)
 await child.call('save',{...plot,alias:'Fourth'})
 const p=await child.pair()
 w.env.WORLD_ALLOW_IDS='1'
 assert.equal(await signal(p,yes,w.route),'disconnected')
 await child.call('me',undefined,404)
 w.env.WORLD_ALLOW_IDS='1,2'
 const dest={plot:(await child.me()).plot}
 await b.call('report',{...dest,reason:'Spam'})
 assert.equal((await a.call('review'))[0].reports,1)
 await child.call('remove-hq',{},409)
 await b.call('moderate',{...dest,action:'suspend'})
 assert.equal(await signal(p,yes,w.route),'disconnected')
 assert.equal((await c.me()).listed,true)
 const keeper=await b.pair()
 w.tick(29*day)
 assert.equal(await signal(keeper,yes,w.route),'online')
 w.tick(day)
 assert.deepEqual((await w.api('directory')).map(h=>h.alias),['Orchard'])
})

test('additive migration preserves the original session, plot, paired device, settings and pending code',async()=>{
 const db=new DatabaseSync(':memory:')
 const migrate=file=>db.exec(readFileSync('world/drizzle/'+file,'utf8'))
 readdirSync('world/drizzle').filter(f=>/^000[0-3]_/.test(f)).sort().forEach(migrate)
 const w=setup(db,false)
 assert.equal((await w.route(host+'/auth/github')).status,303) // pin the legacy identity key; no redirect followed
 const hash=async value=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))).toString('base64url')
 const token='t'.repeat(43),code='ABCD-ABCD-ABCD',cookie='s'.repeat(43),now=w.tick(0)
 db.prepare(`INSERT INTO owners(owner,plot,alias,listed,slot,listingConsent,beacon,signalConsent,sharing,lastBeat,highlights,code,deadline)
  VALUES('legacy','original','Original',1,0,?,?,?,'["runs"]',?,'{"runs":7}',?,?)`)
  .run(now,await hash(token),now,now,await hash(code),now+600000)
 db.prepare("INSERT INTO sessions VALUES(?,'legacy',?)").run(await hash(cookie),now+day)
 migrate('0004_installations.sql')
 w.env.WORLD_ACCESS='open';delete w.env.WORLD_ALLOW_IDS
 const legacy=await tab(w,'__Host-cw_session='+cookie)
 const {me}=legacy.info
 assert.equal(me.plot,'original')
 assert.deepEqual(me.activity,{runs:7})
 assert.deepEqual(me.sharing,['runs'])
 assert.equal(await signal({origin:host,token},yes,w.route),'online')
 await legacy.call('add-hq',{})
 assert.equal((await legacy.me()).plot,'original')
 const newPair=await exchange(host,code,w.route)
 assert.equal(await signal(newPair,yes,w.route),'online')
 assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[])
})

test('bounded additions from either HQ; preview rows share the original expiry',async()=>{
 const w=setup()
 const a=await tab(w,await w.login(1))
 const child=await tab(w,a.cookie,(await a.call('add-hq',{})).id)
 for(let i=2;i<a.info.maxHQs;i++)await child.call('add-hq',{})
 await a.call('add-hq',{},409)
 assert.equal((await a.call('me')).hqs.length,8)
 w.env.WORLD_MODE='preview'
 const {token}=await w.api('trial','',{})
 const headers={origin:host,Authorization:'Bearer '+token,'Content-Type':'application/json'}
 w.tick(60*60000)
 const {id}=await (await w.route(host+'/api/add-hq',{method:'POST',headers,body:'{}'})).json()
 headers['X-World-HQ']=id
 assert.equal((await w.route(host+'/api/me',{headers})).status,200)
 w.tick(60*60000)
 assert.equal((await w.route(host+'/api/me',{headers})).status,404)
 assert.equal(w.sqlite.prepare('SELECT count(*) n FROM owners WHERE expires IS NOT NULL').get().n,0)
})
