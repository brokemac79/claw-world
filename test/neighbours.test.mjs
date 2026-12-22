import test from 'node:test'
import assert from 'node:assert/strict'
import {setup,host,plot,day} from './world-fixture.mjs'
import {collect,permission} from '../connector/beacon.mjs'
import {signals,district,featured} from '../world/client/street-life.js'

const user = (w,cookie) => async(path,data,status)=>w.api(path,cookie,data,status)
async function neighbours(){
  const w=setup(),a=user(w,await w.login(1)),b=user(w,await w.login(2))
  await a('save',{...plot,alias:'Luna Lab'})
  await b('save',{...plot,alias:'Kite House'})
  const sender=(await a('me')).me.plot, dest=(await b('me')).me.plot
  const send=(status=200,design=2)=>a('postcard',{plot:dest,design},status)
  const tray=async()=> (await b('me')).me.cards
  return {...w,a,b,sender,dest,send,tray}
}

test('new plot age does not renew with a settings save, and no time is public',async()=>{
  const {a,api,tick,login}=await neighbours()
  const row=async()=> (await api('directory')).find(r=>r.alias==='Luna Lab')
  const before=await row()
  assert.equal(before.newHere,true)
  assert.ok(!('opened' in before))
  tick(3600000)
  await a('save',{...plot,alias:'Luna Lab',style:0})
  tick(day-3600000)
  assert.equal((await row()).newHere,undefined)
  assert.ok((await api('me',await login(1))).me.listed)
})

test('postcards require a listed visitor, willing recipient, and an exact preset',async()=>{
  const {a,b,sender,dest,api,send,tray}=await neighbours()
  await send(409)
  await b('reception',{open:true})
  await a('postcard',{plot:sender,design:1},409)
  await b('postcard',{plot:dest,design:1},409)
  for(const invalid of [-1,1.5,4,'2',null])await send(400,invalid)
  await a('postcard',{plot:dest,design:1,text:'hello'},400)
  await a('postcard',{plot:dest,design:1,sender},400)
  await api('postcard','',{plot:dest,design:0},401)
  await send()
  const [card]=await tray()
  assert.deepEqual(Object.keys(card).sort(),['alias','city','design','id','plot','style','tint'])
  assert.equal(card.plot,sender)
  assert.equal(card.alias,'Luna Lab')
  assert.equal(card.design,2)
  assert.deepEqual((await a('me')).me.cards,[])
  assert.deepEqual((await b('export')).cards,[card])
  const rows=await api('directory')
  assert.equal(rows.find(r=>r.plot===dest).accepts,true)
  assert.ok(!JSON.stringify(rows).includes(card.id))
  for(const r of rows)for(const k of ['cards','sender','recipient','posted','owner'])assert.ok(!(k in r))
  await a('dismiss-card',{id:card.id},409)
  await b('dismiss-card',{id:card.id})
  assert.deepEqual(await tray(),[])
  await send(409)
  await a('save',{...plot,listed:false})
  await send(409)
})

test('concurrent sends, cooldown, opt-out and rotation all enforce privacy at write time',async()=>{
  const {a,b,send,tray,sqlite,route,api}=await neighbours()
  await b('reception',{open:true})
  const outcomes=await Promise.allSettled([send(),send()])
  assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1)
  assert.equal((await tray()).length,1)
  await b('reception',{open:false})
  assert.equal(sqlite.prepare('SELECT count(*) n FROM postcards').get().n,0)
  await send(409)
  await b('reception',{open:true})
  await send(409)
  await a('save',{...plot,listed:false})
  await a('save',plot)
  await send(409)
  await b('save',{...plot,listed:false})
  assert.deepEqual(await tray(),[])
  assert.equal((await b('me')).me.accepts,undefined)
  await b('save',plot)
  await b('reception',{open:true})
  await send(409)
  assert.equal((await route(host+'/api/postcard',{method:'POST',headers:{origin:'https://other.invalid'}})).status,403)
})

test('the daily postage limit survives relisting and releases after 24 hours',async()=>{
  const {a,sqlite,tick,login,api}=await neighbours()
  const seed=sqlite.prepare(`INSERT INTO owners(owner,plot,alias,listed,listingConsent,accepts)
    VALUES(?,?,?,1,?,1)`)
  const card=i=>({plot:'host'+i,design:0})
  for(let i=0;i<7;i++)seed.run('u'+i,'host'+i,'House '+i,Date.now())
  for(let i=0;i<6;i++)await a('postcard',card(i))
  assert.deepEqual(await a('postage',{plot:'host0'}),{status:'sent'})
  assert.deepEqual(await a('postage',{plot:'host6'}),{status:'limit'})
  await a('postcard',card(6),409)
  await a('save',{...plot,listed:false})
  await a('save',plot)
  await a('postcard',card(6),409)
  tick(day-1)
  const session=await login(1)
  await api('postcard',session,card(0),409)
  tick(1)
  await api('postcard',session,card(0))
  await api('delete',session,{})
  assert.equal(sqlite.prepare('SELECT count(*) n FROM postage').get().n,0)
})

test('a full tray rejects new cards until the recipient makes space',async()=>{
  const {b,sqlite,dest,send,tray}=await neighbours()
  await b('reception',{open:true})
  const seed=sqlite.prepare('INSERT INTO owners(owner,plot,alias,listed,listingConsent) VALUES(?,?,?,1,?)')
  const post=sqlite.prepare('INSERT INTO postcards(id,sender,recipient,design,posted) SELECT ?,?,owner,0,? FROM owners WHERE plot=?')
  for(let i=0;i<12;i++){
    seed.run('u'+i,'host'+i,'House '+i,Date.now())
    post.run('p'+i,'u'+i,Date.now()-60000,dest)
  }
  assert.equal((await tray()).length,12)
  await send(409)
  await b('dismiss-card',{id:'p0'})
  await send()
  assert.equal((await tray()).length,12)
})

test('a withdrawal, erasure or moderation clears the sender’s cards',async()=>{
  for(const action of ['hide','delete','suspend']){
    const {a,b,send,tray,sqlite,sender,env}=await neighbours()
    await b('reception',{open:true})
    await send()
    if(action==='hide')await a('save',{...plot,listed:false})
    if(action==='delete')await a('delete',{})
    if(action==='suspend'){
      env.WORLD_ADMIN_IDS='1 2'
      await b('moderate',{plot:sender,action:'suspend'})
    }
    assert.deepEqual(await tray(),[])
    assert.equal(sqlite.prepare('SELECT count(*) n FROM postcards').get().n,0)
  }
})

test('cards expire after seven days, including when physical cleanup has not run',async()=>{
  const {b,send,api,tick,login,sqlite}=await neighbours()
  await b('reception',{open:true})
  await send()
  tick(7*day-1)
  const cookie=await login(2)
  assert.equal((await api('me',cookie)).me.cards.length,1)
  tick(1)
  assert.equal((await api('me',cookie)).me.cards.length,0)
  tick(61000)
  await api('directory')
  assert.equal(sqlite.prepare('SELECT count(*) n FROM postcards').get().n,0)
})

test('only opted-in successful finishes drive deliveries, failures and unknown status never do',async()=>{
  const at=100*day,run=status=>({ts:at-1,runAtMs:at-day-1,jobId:'x',status})
  const read=async()=>({entries:['ok','error','skipped'].map(run),total:3,hasMore:false})
  const pair=permission('completed')
  assert.deepEqual(await collect(pair,['completed'],{at,read}),{completed:1})
  assert.deepEqual(await collect(pair,['completed'],{at,read:async()=>({entries:[run('unknown')],total:1,hasMore:false})}),{})
  assert.deepEqual(await collect(pair,['runs'],{at,read:assert.fail}),{})
  assert.equal(signals({state:'recent',activity:{runs:100}}).van,false)
  assert.equal(signals({state:'private',activity:{completed:2,merges:3}}).fireworks,false)
  assert.equal(signals({state:'offline',activity:{completed:2}}).van,false)
})

test('festival uses distinct buildings, disjoint totals and only visible snapshots',()=>{
  const rows=featured.map((r,i)=>({...r,plot:String(i),state:'recent'}))
  assert.deepEqual(district(rows),{festival:true,houses:3,completed:28,merges:5})
  const busy={plot:'a',state:'online',activity:{merges:3,ocMerges:2,completed:25}}
  assert.deepEqual(district([busy,busy]),{festival:false,houses:1,completed:25,merges:3})
  const few=rows.slice(0,3).map((r,i)=>({...r,activity:{completed:1,merges:i}}))
  assert.equal(district(few).festival,false)
  few[0].activity.merges=2
  assert.equal(district(few).festival,false)
  assert.equal(signals(few[0]).fireworks,false)
  few[0].activity={merges:300}
  few[1].activity.completed=30
  assert.equal(district(few).houses,2)
  assert.equal(district(few).festival,false)
  few[0].activity.completed=1
  assert.equal(district(few).festival,true)
  few[0].state='dormant'
  assert.equal(district(few).festival,false)
})

test('postage is sender-only, scoped to an open plot and resets at 24 hours', async()=>{
  const {a,b,api,send,tray,sender,dest,login,tick}=await neighbours()
  const check=()=>a('postage',{plot:dest})
  await api('postage','',{plot:dest},401)
  await a('postage',{plot:dest,sender},400)
  assert.deepEqual(await check(),{status:'unavailable'})
  await b('reception',{open:true})
  await a('reception',{open:true})
  assert.deepEqual(await check(),{status:'ready'})
  await send()
  await send(409)
  assert.equal((await tray()).length,1)
  assert.deepEqual(await check(),{status:'sent'})
  assert.deepEqual(await b('postage',{plot:sender}),{status:'ready'})
  assert.ok((await api('directory')).every(r=>!('sent' in r || 'postage' in r)))
  await b('dismiss-card',{id:(await tray())[0].id})
  assert.deepEqual(await check(),{status:'sent'})
  tick(day-1)
  const again=user({api},await login(1))
  assert.deepEqual(await again('postage',{plot:dest}),{status:'sent'})
  tick(1)
  assert.deepEqual(await again('postage',{plot:dest}),{status:'ready'})
  await again('postcard',{plot:dest,design:1})
})

test('postage does not identify withdrawn plots or reveal a cleared visit', async()=>{
  const {a,b,send,dest}=await neighbours()
  await b('reception',{open:true})
  const fresh=await a('postage',{plot:dest})
  await send()
  await b('reception',{open:false})
  assert.deepEqual(await a('postage',{plot:dest}),{status:'unavailable'})
  await b('save',{...plot,listed:false})
  await b('save',plot)
  await b('reception',{open:true})
  const next=(await b('me')).me.plot
  assert.notEqual(next,dest)
  assert.deepEqual(await a('postage',{plot:next}),fresh)
  for(const id of [dest,'unknown'])
    assert.deepEqual(await a('postage',{plot:id}),{status:'unavailable'})
  await a('postcard',{plot:next,design:1},409)
})
