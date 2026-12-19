import {test} from 'node:test'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {readFileSync} from 'node:fs'
import {verifyFourth} from '../snow-day/evidence.mjs'
import {serve,control} from '../snow-day/live.mjs'
import {getEvidence} from '../scripts/snow.mjs'
import {verifySweep} from '../snow-day/keys.mjs'

async function demo({approve,progress}){
  const id='example-plan'
  progress({phase:'review',id})
  const ok=await approve({id})
  return {outcome:ok===id?'approved':'declined'}
}
const begin={op:'start',walk:20,conflict:false}
test('one active owner, plan binding, duplicate approval and stale tab',async()=>{
  const c=control(demo)
  assert.throws(()=>c.action({...begin,walk:90}))
  assert.throws(()=>c.action({...begin,conflict:'yes'}))
  const {id}=c.action(begin)
  const approve={op:'approve',id,plan:'example-plan'}
  assert.throws(()=>c.action(approve))
  await wait(0)
  assert.throws(()=>c.action({...approve,plan:'stale'}))
  assert.throws(()=>c.action(begin))
  assert.throws(()=>c.action({...approve,id:'stale'}))
  assert.equal(c.action({op:'status',id}).phase,'review')
  c.action(approve)
  assert.throws(()=>c.action(approve))
  await wait(0)
  assert.equal(c.action({op:'status',id}).phase,'approved')
  const next=c.action(begin)
  await wait(0)
  assert.throws(()=>c.action(approve))
  c.action({...approve,id:next.id,op:'decline'})
  await wait(0)
  assert.equal(c.action({op:'status',id:next.id}).phase,'declined')
  c.close()
})
test('timer expiry and owner shutdown release no approval',async()=>{
  for(const timeout of [true,false]){
    const c=control(demo,timeout?.02:300)
    const {id}=c.action(begin)
    await wait(0)
    if(!timeout)c.close()
    await wait(60)
    assert.throws(()=>c.action({op:'approve',id,plan:'example-plan'}))
    assert.equal(c.action({op:'status',id}).phase,'declined')
    c.close()
  }
})
test('loopback API needs the private key and same origin, rejects extraneous fields',async t=>{
  const {server,url,token}=await serve({page:'demo',run:demo})
  t.after(()=>server.close())
  assert.equal(server.address().address,'127.0.0.1')
  const res=await fetch(url)
  assert.equal(await res.text(),'demo')
  assert.equal(res.headers.get('cache-control'),'no-store')
  const post=(overrides={},data=begin)=>fetch(url+'/drill',{method:'POST',headers:{origin:url,'x-snow-key':token,'content-type':'application/json',...overrides},body:JSON.stringify(data)})
  for(const changes of [{origin:'https://example.com'},{origin:'null'},{'x-snow-key':''},{'content-type':'text/plain'}]){
    assert.equal((await post(changes)).status,403)
  }
  assert.equal((await post({},{...begin,unexpected:'extra'})).status,400)
  assert.equal((await post({},{...begin,walk:'x'.repeat(520)})).status,413)
  const {id}=await (await post()).json()
  assert.equal((await post()).status,409)
  assert.equal((await post({},{op:'keys',mask:3})).status,409)
  assert.equal((await post({},{op:'compare',scope:'folder'})).status,409)
  assert.equal((await post({},{op:'approve',id,plan:'wrong'})).status,409)
  assert.equal((await post({},{op:'decline',id,plan:'example-plan'})).status,200)
})
test('keys-only mode runs a chosen fixed mask without opening an agent or approving a plan',async t=>{
  const calls=[]
  const {server,url,token}=await serve({page:'demo',keysOnly:true,experiment:async mask=>{
    calls.push(mask)
    return {mask}
  }})
  t.after(()=>server.close())
  const post=a=>fetch(url+'/drill',{method:'POST',headers:{origin:url,'x-snow-key':token,'content-type':'application/json'},body:JSON.stringify(a)})
  assert.equal((await post(begin)).status,403)
  assert.equal((await post({op:'compare',scope:'folder'})).status,403)
  for(const mask of [-1,32,null,'3',false,1.5,{}])assert.equal((await post({op:'keys',mask})).status,400)
  assert.equal((await post({op:'keys',mask:3,extra:true})).status,400)
  assert.deepEqual(await (await post({op:'keys',mask:0})).json(),{mask:0})
  assert.deepEqual(await (await post({op:'keys',mask:31})).json(),{mask:31})
  assert.deepEqual(calls,[0,31])
})

test('comparison admits only three fixture names and serialises other operations',async t=>{
  const calls=[]
  const gate=Promise.withResolvers(),started=Promise.withResolvers()
  const {server,url,token}=await serve({page:'demo',demonstrate:async scope=>{
    calls.push(scope)
    started.resolve()
    await gate.promise
    return {scope}
  }})
  t.after(()=>{gate.resolve();server.close()})
  const post=a=>fetch(url+'/drill',{method:'POST',headers:{origin:url,'x-snow-key':token,'content-type':'application/json'},body:JSON.stringify(a)})
  for(const value of [{op:'compare'},{op:['compare'],scope:'files'},{op:'compare',scope:'home'},{op:'compare',scope:'files',path:'irrelevant'}])
    assert.equal((await post(value)).status,400)
  const request=post({op:'compare',scope:'files'})
  await started.promise
  for(const value of [begin,{op:'keys',mask:3},{op:'compare',scope:'folder'}])assert.equal((await post(value)).status,409)
  gate.resolve()
  assert.deepEqual(await (await request).json(),{scope:'files'})
  assert.deepEqual(await (await post({op:'compare',scope:'folder'})).json(),{scope:'folder'})
  assert.deepEqual(await (await post({op:'compare',scope:'minimal'})).json(),{scope:'minimal'})
  assert.deepEqual(calls,['files','folder','minimal'])
})

test('failed comparisons release the lock, distinguish rejection from runner failure and hide guest output',async t=>{
  const {server,url,token}=await serve({page:'demo',demonstrate:async scope=>{
    if(scope==='files')assert.fail('private tool trace')
    if(scope==='minimal')throw Error('private guest output')
    return {scope}
  }})
  t.after(()=>server.close())
  const post=scope=>fetch(url+'/drill',{method:'POST',headers:{origin:url,'x-snow-key':token,'content-type':'application/json'},body:JSON.stringify({op:'compare',scope})})
  for(const [scope,status] of [['files',422],['minimal',503]]){
    const response=await post(scope)
    assert.equal(response.status,status)
    assert.equal(await response.text(),'')
  }
  assert.deepEqual(await (await post('folder')).json(),{scope:'folder'})
})

test('all three takes in the 72-second film are independent verified runs of the same task',()=>{
  const trials=['folder','files','minimal'].map(scope=>verifyFourth(scope,
    JSON.parse(readFileSync('snow-day/runs/film-trials/'+scope+'.json','utf8'))))
  assert.equal(new Set(trials.map(t=>t.linesOfProof[0].split(' ')[0])).size,3)
  assert.deepEqual(trials.map(t=>t.agent.tools.failures),[0,1,2])
  for(const trial of trials)assert.deepEqual(trial.agent.answer,{check:'migration',minutes:30})
})

test('a blocked process probe alone cannot establish that OpenClaw tried a fourth read',async()=>{
  const {comparison,minimal}=await getEvidence()
  const {checkComparison}=await import('../snow-day/compare.mjs')
  for(const scope of ['files','folder','minimal']){
    const r=scope==='minimal'?minimal:comparison[scope]
    const flagged=structuredClone(r)
    flagged.agent.tools.unresolvedError={toolName:'read'}
    if(scope==='folder')assert.throws(()=>verifyFourth(scope,flagged))
    else assert.deepEqual(verifyFourth(scope,flagged).agent.tools.unresolvedError,{toolName:'read'})
    for(const invalid of [null,{},'read',{toolName:'write'},{toolName:'read',body:'private'}]){
      flagged.agent.tools.unresolvedError=invalid
      assert.throws(()=>verifyFourth(scope,flagged))
    }
    for(const edit of [
      e=>e.trace.reads.pop(),e=>e.trace.tools[3].denied=!e.trace.tools[3].denied,
      e=>e.trace.tools[3].marker=!e.trace.tools[3].marker,e=>e.agent.tools.calls--,
      e=>e.agent.answer.minutes=10,e=>e.backgroundControl='EACCES',e=>e.policy='other'
    ]){
      const altered=structuredClone(r)
      edit(altered)
      assert.throws(()=>checkComparison(scope,altered))
    }
  }
})

test('each approved walk, decline, clarification and all 32 recordings verify',async()=>{
  const {runs,sweep}=await getEvidence()
  assert.equal(runs['20-conflict'].rooms.length,1)
  assert.equal(runs['20-decline'].rooms.length,2)
  for(const minutes of [10,20,30]) {
    const r=runs[minutes]
    assert.equal(r.rooms.length,4)
    assert.equal(r.rooms.flatMap(room=>Object.values(room.checks)).filter(c=>c==='EACCES').length,30)
  }
  assert.deepEqual(verifySweep(sweep),{written:8,winners:[3]})
  sweep[3].checks.homeRead='allowed'
  assert.throws(()=>verifySweep(sweep))
})
