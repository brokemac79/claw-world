import {test} from 'node:test'
import assert from 'node:assert/strict'
import {slot,collect,exchange,interval,permission,signal} from '../connector/beacon.mjs'
import {host,day,setup,plot} from './world-fixture.mjs'
import {metrics} from '../world/client/highlights.js'

async function fixture(){
 const world=setup(),{api,login,route}=world
 const owner=await login(1)
 await api('save',owner,plot)
 const pair=await exchange(host,(await api('pair',owner,{})).code,route)
 const post=(path,data,headers={})=>route(host+'/api/'+path,{method:'POST',headers:{authorization:'Bearer '+pair.token,
  'Content-Type':'application/json',...headers},body:JSON.stringify(data)})
 return {...world,owner,pair,post,view:async()=>(await api('directory'))[0],
  share:(hours,sharing,status)=>api('sharing',owner,{hours,sharing},status)}
}
const at=Date.UTC(2026,11,18,15)
const read=async()=>({entries:[20,30,40,day].map((age,i)=>({ts:at-age,jobId:i===2?'B':'A',summary:'hidden'})),hasMore:false,total:4})

test('presence only by default, interval agreed on beat, 72 hour schedule remains present on day two',async()=>{
 const {share,pair,route,view,tick}=await fixture()
 let delay
 const options={schedule:ms=>delay=ms,read:assert.fail,search:assert.fail}
 assert.equal(interval,day)
 const beat=()=>signal(pair,async()=>true,route,options)
 await beat()
 assert.equal(delay,day)
 for(const hours of [0,73,-1,1.1,'3',null])await share(hours,[],400)
 for(const keys of [['jobs','jobs'],['constructor'],['__proto__'],['summary'],[2],{}])await share(1,keys,400)
 await share(72,[])
 await beat()
 assert.equal(delay,3*day)
 const row=await view()
 for(const field of ['hours','schedule','lastBeat','sharing','activity','highlights','account'])assert.ok(!(field in row))
 await share(1,[])
 tick(2*day)
 assert.equal((await view()).state,'recent')
 tick(day+15*60000)
 assert.equal((await view()).state,'offline')
 await beat()
 assert.equal(delay,3600000)
 tick(75*60000)
 assert.equal((await view()).state,'offline')
})

test('local intersect owner permissions, totals only, remove on save, expire before long check-ins',async()=>{
 const {share,pair,route,view,tick,api,owner}=await fixture()
 await share(72,['runs','jobs','prs'])
 let called=0
 const ping=()=>signal(pair,async()=>true,route,{at,read:async()=>{called++;return read()},search:assert.fail})
 await ping()
 assert.equal(called,0)
 assert.equal((await view()).activity,undefined)
 Object.assign(pair,permission('runs,issues','test-account'))
 await ping()
 assert.equal(called,1)
 assert.deepEqual((await view()).activity,{runs:3})
 assert.doesNotMatch(JSON.stringify(await view()),/test-account|hidden|jobId/)
 await share(72,[])
 assert.equal((await view()).activity,undefined)
 await share(72,['runs'])
 await ping()
 assert.deepEqual((await view()).activity,{runs:3})
 tick(day)
 assert.equal((await view()).state,'recent')
 assert.equal((await view()).activity,undefined)
 assert.equal((await api('me',owner)).me,null) // the old browser session expired too
})

test('server enforces field, integer, paired device, freshness, single write and revocation',async()=>{
 const {post,api,owner,share,view,sqlite,tick}=await fixture()
 await share(1,['jobs'])
 const beat=async()=>(await (await post('beat')).json()).beat
 const first=await beat()
 const put=async(counts,stamp=first,headers)=> (await post('activity',{beat:stamp,counts},headers)).status
 assert.equal(await put({jobs:1},first,{origin:host}),403)
 assert.equal(await put({jobs:1},first,{cookie:'x'}),403)
 for(const invalid of [{jobs:1,name:'X'},{jobs:-1},{jobs:2.7},{jobs:'7'},{runs:0}])assert.equal(await put(invalid),400)
 tick(60000)
 assert.equal(await put({jobs:0}),200)
 assert.deepEqual((await view()).activity,{jobs:0})
 assert.equal(await put({jobs:6}),409)
 await api('pause',owner,{})
 assert.equal((await view()).activity,undefined)
 assert.equal(sqlite.prepare('SELECT highlights FROM owners').get().highlights,null)
 await api('resume',owner,{})
 const current=await beat()
 assert.equal(await put({jobs:9}),409)
 tick(301000)
 assert.equal(await put({jobs:9},current),409)
 await api('disconnect',owner,{})
 assert.equal(await put({jobs:9}),401)
 assert.deepEqual((await api('me',owner)).me.sharing,[])
})

test('public-only GitHub author counts, OpenClaw subset, no tokens, no incomplete estimates',async()=>{
 const keys=Object.keys(metrics),pair=permission(keys.join(','),'test-account')
 let calls=0
 const result=await collect(pair,keys,{at,read,search:async(url,options)=>{
  const target=new URL(url)
  assert.equal(target.origin,'https://api.github.com')
  const q=target.searchParams.get('q')
  assert.match(q,/^is:public author:test-account /)
  assert.match(q,/2026-12-17T15:00:01Z\.\.2026-12-18T15:00:00Z$/)
  assert.equal(options.redirect,'error')
  assert.doesNotMatch(JSON.stringify(options),/authorization/i)
  calls++
  return Response.json({total_count:q.includes('org:openclaw')?3:8,incomplete_results:q.includes('closed:'),items:[{name:'hidden'}]})
 }})
 assert.equal(calls,8)
 assert.deepEqual(result,{runs:3,jobs:2,issues:8,prs:8,merges:8,ocIssues:3,ocPrs:3,ocMerges:3})
 assert.deepEqual(await collect(pair,keys,{at,read:async()=>({entries:[],total:1,hasMore:true}),search:async()=>new Response('',{status:403})}),{})
 assert.deepEqual(permission('off'),{allow:[]})
 for(const args of [['issues','user org:x'],['jobs','abc'],['token'],['merges']])assert.throws(()=>permission(...args))
})

test('a run that started yesterday and finished today is outside the trigger window',async()=>{
 const data={entries:[{runAtMs:at-day-1,ts:at-5,jobId:'A'}],total:1,hasMore:false}
 assert.deepEqual(await collect(permission('runs,jobs'),['runs','jobs'],{at,read:async()=>data}),{runs:0,jobs:0})
})

test('trial settings give a simulated snapshot that vanishes on withdrawal',async()=>{
 const {route,env,api}=setup()
 env.WORLD_MODE='preview'
 const {token}=await api('trial','',{})
 const trial=async(path,data)=>{
  const r=await route(host+'/api/'+path,{method:'POST',headers:{origin:host,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(data)})
  assert.ok(r.ok,path)
  return r.json()
 }
 await trial('save',plot)
 await trial('simulate',{code:(await trial('pair',{})).code})
 await trial('sharing',{hours:36,sharing:['runs']})
 await trial('light',{})
 const row=(await api('directory'))[0]
 assert.equal(row.simulated,true)
 assert.deepEqual(row.activity,{runs:23})
 await trial('sharing',{hours:24,sharing:[]})
 assert.equal((await api('directory'))[0].activity,undefined)
})

test('named connectors use separate pair files, services and CLI targets',()=>{
 const home=slot({HQ_OPENCLAW_PROFILE:'home'}),work=slot({OPENCLAW_PROFILE:'work'})
 assert.equal(slot({}).folder,'claw-world-beacon')
 assert.deepEqual(slot({}).prefix,[])
 assert.deepEqual(work.prefix,['--profile','work'])
 assert.deepEqual(home.prefix,['--profile','home'])
 assert.notEqual(home.service,work.service)
 assert.notEqual(home.folder,work.folder)
 for(const env of [{HQ_OPENCLAW_PROFILE:'../escape'},{HQ_OPENCLAW_PROFILE:'home',OPENCLAW_PROFILE:'work'},
                    {HQ_OPENCLAW_PROFILE:'work',OPENCLAW_CONFIG_PATH:'other'}])assert.throws(()=>slot(env))
})
