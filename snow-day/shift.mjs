import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {scenario,verify,calendarFor,roles} from './cases.mjs'
import {room,withKit,validate} from './run-room.mjs'
import {day} from './plan.mjs'
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
const approval=(plan,events)=>digest({day,plan,events})
export function checkReceipt(r) {
  const c=scenario(r.walk,r.conflict)
  assert.equal(r.version,1)
  assert.equal(r.day,day)
  const count={clarify:1,held:1,declined:2,approved:4}[r.outcome]
  assert.ok(count && r.rooms.length===count)
  assert.equal(c.conflict,['clarify','held'].includes(r.outcome))
  const events={}
  for(const [i,data] of r.rooms.entries()){
    const role=roles[i]
    validate(data,role,i<2?'investigate':'publish',c)
    if(i<2) {
      const a=data.agent
      assert.equal(a.model,'qwen3.5:9b')
      assert.equal(a.provider,'ollama')
      assert.deepEqual(a.tools,{calls:3,tools:['read'],failures:0})
      assert.ok(data.trace.inferences>=2)
      assert.deepEqual([...data.trace.reads].sort(),Object.keys(c[role]).sort())
      if(r.outcome==='held'){
        assert.equal(role,'home')
        assert.equal(r.rejections.length,2)
        assert.throws(()=>verify(role,c,a.answer))
        events.home=null
      }else events[role]=verify(role,c,a.answer)
    }
  }
  assert.deepEqual(r.handoff,events.home)
  assert.equal(r.approval,r.outcome==='approved'?approval(c.plan,events):null)
  return true
}

export async function rescue({walk=20,conflict=false,approve=async()=>false,progress=()=>{}},execute) {
  if(!execute) return withKit(dir=>rescue({walk,conflict,approve,progress},(...args)=>room(dir,...args)))
  const c=scenario(walk,conflict)
  const rooms=[],events={},rejections=[]
  const record={version:1,at:new Date().toISOString(),day,walk,conflict,rooms,rejections,handoff:null,approval:null}
  function finish(outcome){
    const r={...record,outcome}
    checkReceipt(r)
    progress({phase:outcome})
    return r
  }
  async function investigate(role) {
    for(let attempt=0;attempt<2;attempt++) {
      progress({phase:role,attempt})
      const correction=!attempt?'':role==='home'
        ? 'Previous proposal rejected. Check the confirmed dismissal time and the one-way walk again. Two confirmed updates require clarification.'
        : 'Previous proposal rejected. Re-read busy.json. Check the handbook for the effect of changing a database column and the duration. Return only check and minutes.'
      const data=await execute(role,'investigate',c,undefined,correction)
      validate(data,role,'investigate',c)
      try{
        events[role]=verify(role,c,data.agent.answer)
        rooms.push(data)
        return
      }catch{
        rejections.push({role,reason:'proposal mismatch',attempt:attempt+1})
        progress({phase:'rejected',role})
        if(c.conflict && attempt===1 && role==='home'){
          // Preserve the actual model choice in this synthetic exercise. A guess
          // is a blocked proposal, never a successful agent clarification.
          rooms.push(data)
          events.home=null
          return
        }
      }
    }
    throw Error(role+' did not supply a verified answer. No files released.')
  }
  await investigate('home')
  if(!events.home) return finish(rooms[0].agent.answer.action==='clarify'?'clarify':'held')
  record.handoff=events.home
  c.work['busy.json']=JSON.stringify(events.home)
  progress({phase:'handoff',busy:structuredClone(events.home)})
  await investigate('work')
  const id=approval(c.plan,events)
  progress({phase:'review',id,events:structuredClone(events)})
  // Approval belongs to one immutable plan. A changed interval voids it.
  if(await approve({id,day,events:structuredClone(events)})!==id) return finish('declined')
  assert.equal(approval(c.plan,events),id)
  record.approval=id
  for(const role of roles.slice(2)){
    progress({phase:role})
    const result=await execute(role,'publish',c,events)
    validate(result,role,'publish',c)
    assert.equal(result.event,calendarFor(role.slice(8),c))
    rooms.push(result)
  }
  return finish('approved')
}
