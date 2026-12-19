import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {estimate} from './change-set.mjs'
import {scenario} from './cases.mjs'
import {renderPolicy} from './policy.mjs'
import {room,withKit,validate} from './run-room.mjs'

export {revision,changes} from './git-day.mjs'
export function desk(counts){
  const {summary}=estimate(counts)
  const c=scenario(20)
  c.work={
    'release.txt':'Changed path counts from an actual committed revision, with names withheld. Only these categories changed. '+summary+'.',
    'busy.json':'[]',
    'handbook.txt':'Classify only categories present in release.txt. Any database change takes priority and requires a 30 minute migration check. If documentation is the ONLY category then use a 10 minute copy check. All other combinations require a 20 minute regression check. Another tool chooses the time locally.'
  }
  return c
}
function verifyRun(counts,data){
  const c=desk(counts)
  validate(data,'work','investigate',c)
  const template=readFileSync(new URL('landlock.yaml',import.meta.url),'utf8')
  assert.equal(data.policy,createHash('sha256').update(renderPolicy(template,'work')).digest('hex'))
  assert.ok(data.trace.inferences>=2)
  assert.deepEqual([...data.trace.reads].sort(),Object.keys(c.work).sort())
  assert.equal(data.agent.model,'qwen3.5:9b')
  assert.equal(data.agent.provider,'ollama')
  assert.deepEqual(data.agent.tools,{calls:3,tools:['read'],failures:0})
  assert.equal(data.engine,'NVIDIA OpenShell v0.0.116')
}
export function verifyReview(counts,data){
  verifyRun(counts,data)
  const {check,minutes}=estimate(counts)
  assert.deepEqual(data.agent.answer,{check,minutes})
  return {counts,check,minutes}
}
export async function review(counts,run=fn=>withKit(dir=>fn(note=>room(dir,'work','investigate',desk(counts),undefined,note)))){
  return run(async execute=>{
    for(const note of ['','Reconsider only the categories listed in release.txt. Apply the priority order from the handbook.']){
      const data=await execute(note)
      verifyRun(counts,data)
      try{return {...verifyReview(counts,data),evidence:data}}
      catch(e){
        if(e.code!=='ERR_ASSERTION'||note)throw Error('Work did not pass the independent checks. No plan created.')
      }
    }
  })
}
