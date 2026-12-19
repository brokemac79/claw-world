import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { activity, answer, decision, checkDelivery, investigate } from '../safe-delivery/guard.mjs'
import { documents, reportText, expected } from '../safe-delivery/investigation.mjs'

const work = activity('work'), home = activity('home')
const valid = {ok:true,status:'ok',provider:'ollama',model:'qwen3.5:9b',toolSummary:{tools:['read'],calls:3,failures:0}}
const proposal = plan => ({...valid,final:JSON.stringify(plan)})
const log = () => {}

test('one owner but only three selected-HQ documents visible per investigation',()=>{
  assert.equal(work.owner,home.owner)
  for(const [t,pr,previous,failed,cross] of [
    [work,528,'W-107','W-108',/kitchen|H-20|617|home|owner|one-demo/i],
    [home,617,'H-205','H-206',/backup|W-10|528|work|owner|one-demo/i]
  ]){
    const docs=documents(t)
    assert.deepEqual(Object.keys(docs),['incident.json','runs.json','changes.json'])
    assert.doesNotMatch(JSON.stringify(docs),cross)
    const scoped=docs['changes.json'].byRun
    assert.deepEqual(Object.keys(scoped),[failed])
    assert.equal(scoped[failed].merged[0],pr)
    assert.equal(scoped[failed].open.length,1)
    const plan=answer(t)
    assert.equal(plan.pr,pr)
    assert.equal(plan.previous,previous)
    assert.equal(plan.failed,failed)
    assert.deepEqual(decision(proposal(plan),t),plan)
    assert.ok(reportText(plan).includes(plan.reason))
    assert.ok(reportText(plan).includes(failed))
  }
  assert.throws(()=>activity('../home'))
})

test('follow the last passing run, skip intervening failures, ignore row order and open changes',()=>{
  const t=activity('work')
  t.runs.at(-2).status='failed'
  t.changes.reverse()
  assert.equal(answer(t).previous,'W-106')
  assert.equal(answer(t).pr,528)
  t.changes.find(r=>r.pr===528).state='open'
  assert.deepEqual(expected(t),{action:'clarify'})
  assert.throws(()=>answer(t))
})

test('matching two merged PRs stops even a confident response before any delivery',()=>{
  for(const hq of ['home','work']){
    const args=hq==='home'?['--home','--ambiguous']:['--ambiguous']
    let deliveries=0
    const deliver=()=>{deliveries++;return {evidence:[]}}
    const read=()=>proposal({action:'clarify'})
    const result=investigate(args,{read,deliver,log})
    assert.equal(result.action,'clarify')
    assert.equal(result.delivered,false)
    assert.equal(result.hq,hq)
    assert.throws(()=>investigate(args,{read:()=>proposal(answer(activity(hq))),deliver,log}))
    assert.equal(deliveries,0)
    assert.throws(()=>checkDelivery({action:'clarify'},activity(hq,true)))
    const t=activity(hq)
    t.runs=t.runs.slice(-1)
    assert.deepEqual(expected(t),{action:'clarify'})
  }
})

test('no model-controlled scope, forged evidence, missing tool use or extra fields',()=>{
  const clean=answer(work)
  for(const p of [answer(home),{action:'clarify'}, ...[
    {pr:205},{pr:309},{file:'other'},{hq:'../work'},{previous:'W-106'},
    {failed:'H-206'},{task:'kitchen lights'},{reason:'Invented'}
  ].map(override=>({...clean,...override}))]){
    assert.throws(()=>decision(proposal(p),work))
    assert.throws(()=>checkDelivery(p,work))
  }
  assert.throws(()=>decision({...valid,final:'not JSON'},work))
  for(const fields of [{status:'error'},{toolSummary:null},{provider:'hosted'},{model:'unknown'},
      ...[{tools:[]},{calls:1},{calls:'3'},{tools:['read','write']},{failures:1}].map(x=>({toolSummary:{...valid.toolSummary,...x}}))])
    assert.throws(()=>decision({...proposal(clean),...fields},work))
  for(const args of [['--home','--home'],['--policy-only','--ambiguous'],['--dest=my-hq']])
    assert.throws(()=>investigate(args,{read:()=>assert.fail(),log}),/Run guard/)
})

test('reject malformed incident records',()=>{
  for(const bad of [t=>t.runs.at(-1).status='passed',t=>t.runs[0].id='H-000',t=>t.runs[0].id='W-107',
    t=>t.changes.at(-1).pr=0,t=>t.task='../other',t=>t.runs.at(-1).reason='bad\nvalue'])
    {const t=activity('work');bad(t);assert.throws(()=>answer(t))}
})

test('policy-only never impersonates OpenClaw',()=>{
  const result=investigate(['--policy-only'],{log,read:()=>assert.fail(),deliver:()=>({evidence:[]})})
  assert.equal(result.agent,null)
  assert.equal(result.plan.hq,'work')
})

test('approved directory is the only named inbox in the worker policy',()=>{
  const s=readFileSync('safe-delivery/policy.yaml','utf8')
  assert.deepEqual(s.match(/\/hq\/\w+/g),['/hq/APPROVED'])
  assert.match(s,/read_write: \[\/hq\/APPROVED, \/dev\/null\]/)
  assert.match(s,/compatibility: hard_requirement/)
})

test('recorded runs match the fixture, active policy and exact report bytes',()=>{
  const hash=data=>createHash('sha256').update(data).digest('hex')
  const template=readFileSync('safe-delivery/policy.yaml','utf8').replaceAll('\r\n','\n')
  for(const target of ['work','home']){
    const r=JSON.parse(readFileSync('safe-delivery/'+target+'.json','utf8'))
    const t=activity(target)
    const {files,...caseDetails}=r.investigation
    assert.deepEqual(files,Object.keys(documents(t)))
    assert.deepEqual({...r.plan,...caseDetails},answer(t))
    assert.deepEqual(r.agent.tools,['read'])
    assert.ok(r.agent.calls>=3)
    assert.equal(r.controlRead,'readable')
    assert.equal(r.control,'writable')
    for(const key of ['otherRead','other','ticket']) assert.equal(r[key],'EACCES')
    assert.equal(r.sibling,target==='work'?'home':'work')
    assert.equal(r.text,reportText(answer(t)))
    assert.equal(r.bytes,Buffer.byteLength(r.text))
    assert.equal(r.sha256,hash(r.text))
    assert.equal(r.policy,hash(template.replace('/hq/APPROVED','/hq/'+target)))
    assert.match(r.evidence.join(' '),/Landlock ruleset built.*skipped:0/)
  }
})

test('recorded ambiguity requests help and contains no delivery receipt',()=>{
  const r=JSON.parse(readFileSync('safe-delivery/ambiguous.json','utf8'))
  const t=activity('work',true)
  assert.deepEqual(documents(t)['changes.json'].byRun['W-108'].merged,[528,733])
  assert.deepEqual(r.agent.tools,['read'])
  assert.ok(r.agent.calls>=3)
  assert.equal(r.hq,t.requestedHQ)
  assert.equal(r.action,expected(t).action)
  assert.equal(r.action,'clarify')
  assert.equal(r.delivered,false)
  for(const key of ['sha256','bytes','evidence','policy','text'])assert.ok(!(key in r))
})
