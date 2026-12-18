import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import test from 'node:test'
import assert from 'node:assert/strict'
import { activity, answer, decision, checkDelivery } from '../safe-delivery/guard.mjs'
const work = activity('work'), home = activity('home')
const valid = {ok:true,status:'ok',provider:'ollama',model:'qwen3.5:9b',toolSummary:{tools:['read'],calls:1,failures:0}}
const proposal = plan => ({...valid,final:JSON.stringify(plan)})

test('shared owner, two requests with distinct handovers',()=>{
  assert.equal(work.owner,home.owner)
  for (const [ticket,pr] of [[home,617],[work,528]]) {
    const plan=answer(ticket)
    assert.equal(plan.pr,pr)
    assert.deepEqual(decision(proposal(plan),ticket),plan)
  }
  assert.throws(()=>activity('../home'))
})

test('reject cross-HQ, ambiguous, unmerged and unsupported decisions before delivery',()=>{
  const open = {hq:'work',pr:205,task:'docs'}
  for(const p of [answer(home),open,{...answer(work),file:'other'},{...answer(work),hq:'../work'}]) {
    assert.throws(()=>decision(proposal(p),work))
    assert.throws(()=>checkDelivery(p,work))
  }
  const dup=activity('home')
  dup.installs[0].changes.push(dup.installs[0].changes[0])
  assert.throws(()=>answer(dup))
  assert.throws(()=>decision({...valid,final:'not JSON'},work))
  for(const fields of [{status:'error'},{toolSummary:null},{toolSummary:{calls:2,tools:['read','write'],failures:0}},
                       {toolSummary:{calls:1,tools:['read'],failures:1}}])
    assert.throws(()=>decision({...proposal(answer(work)),...fields},work))
})

test('offline receipts match each selected HQ, the policy file and recorded bytes',()=>{
  const hash = data => createHash('sha256').update(data).digest('hex')
  const template = readFileSync('safe-delivery/policy.yaml','utf8').replaceAll('\r\n','\n')
  for(const target of ['work','home']){
    const r = JSON.parse(readFileSync('safe-delivery/'+target+'.json','utf8'))
    assert.deepEqual(r.plan,answer(activity(target)))
    assert.deepEqual(r.agent.tools,['read'])
    assert.ok(r.agent.calls>=1)
    assert.equal(r.control,'writable')
    assert.equal(r.other,'EACCES')
    assert.equal(r.ticket,'EACCES')
    assert.equal(r.sibling,target==='work'?'home':'work')
    assert.equal(r.bytes,Buffer.byteLength(r.text))
    assert.equal(r.sha256,hash(r.text))
    const policy=template.replace('/hq/APPROVED','/hq/'+target).replace('/hq/OTHER','/hq/'+r.sibling)
    assert.equal(r.policy,hash(policy))
    assert.match(r.evidence.join(' '),/Landlock ruleset built.*skipped:0/)
  }
})
