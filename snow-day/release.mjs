import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {tally,estimate} from './change-set.mjs'
import {scenario} from './cases.mjs'
import {renderPolicy} from './policy.mjs'
import {room,withKit,validate} from './run-room.mjs'

const object=/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/
export function changes(dir,base){return revision(dir,base).counts}
export function revision(dir,base){
  if(!dir||base!==undefined&&!object.test(base))throw Error('Supply a repository folder and optionally a full, lowercase base commit ID.')
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>!k.toUpperCase().startsWith('GIT_')))
  Object.assign(env,{GIT_NO_LAZY_FETCH:'1',GIT_NO_REPLACE_OBJECTS:'1',GIT_OPTIONAL_LOCKS:'0',GIT_TERMINAL_PROMPT:'0'})
  function git(...args){
    const r=spawnSync('git',['--no-pager','-c','core.fsmonitor=false','-c','diff.ignoreSubmodules=none',...args],
      {cwd:dir,env,windowsHide:true,timeout:15000,maxBuffer:8*1024*1024,stdio:['ignore','pipe','pipe']})
    if(r.status!==0)throw Error('Cannot read committed changes locally. Check the Git folder, base commit, history and size.')
    return r.stdout.toString('utf8')
  }
  const head=git('rev-parse','--verify','HEAD^{commit}').trim()
  if(!object.test(head))throw Error('Check the current revision.')
  if(git('rev-parse','--show-prefix')!=='\n')throw Error('Choose the top folder of the checkout, not a subfolder.')
  // Never treat an unavailable parent as a root commit and count the entire tree.
  const first=git('rev-list','--parents','--max-count=1',head).trim().split(' ')[1]
  const shallow=git('rev-parse','--is-shallow-repository').trim()==='true'
  if(!base&&!first&&shallow)throw Error('No local parent. Choose a local base commit or a checkout with history.')
  if(base&&git('cat-file','-t',base).trim()!=='commit')throw Error('Use a full base commit ID.')
  const refs=base||first?[base||first,head]:[head]
  const names=git('diff-tree','--root','-r','--no-commit-id','--no-ext-diff','--no-textconv','--no-renames','--ignore-submodules=none','--name-only','-z',...refs,'--')
  if(!names)throw Error('No committed changes. Choose another base. Working files are ignored.')
  const counts=tally(names.slice(0,-1).split('\0'))
  estimate(counts)
  return {head,counts}
}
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
