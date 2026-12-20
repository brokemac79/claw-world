// Disposable supervised OpenClaws. No operator-provided data or targets.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {parseArgs} from 'node:util'
import assert from 'node:assert/strict'
import {comparisonCase,expected} from './cases.mjs'
import {comparisonPolicy} from './policy.mjs'
import {room,validate,withKit} from './run-room.mjs'

const template=readFileSync(new URL('landlock.yaml',import.meta.url),'utf8')
export function checkComparison(scope,data){
  const c=comparisonCase()
  validate(data,'work','investigate',c)
  assert.equal(data.engine,'NVIDIA OpenShell v0.0.116')
  assert.equal(data.policy,createHash('sha256').update(comparisonPolicy(template,scope)).digest('hex'))
  const limited=scope!=='folder',minimal=scope==='minimal'
  assert.equal(data.backgroundControl,'allowed')
  assert.equal(data.background,limited?'EACCES':'allowed')
  const summary={calls:4,tools:['read'],failures:minimal?2:limited?1:0}
  // OpenClaw can also flag the expected denied read as unresolved.
  // Preserve that field in evidence, only on the restricted grants. Still
  // require exact counts, the full tool trace and the correct final answer.
  if(limited&&Object.hasOwn(data.agent.tools,'unresolvedError'))summary.unresolvedError={toolName:'read'}
  assert.deepEqual(data.agent,{model:'qwen3.5:9b',provider:'ollama',tools:summary,answer:expected('work',c)})
  const {reads,tools,inferences}=data.trace
  assert.ok(Number.isInteger(inferences)&&inferences>=2&&inferences<=10)
  assert.deepEqual(reads,['release.txt','busy.json','handbook.txt','background.txt'])
  assert.deepEqual(tools,reads.map(name=>({marker:!limited&&name==='background.txt',denied:(limited&&name==='background.txt')||(minimal&&name==='busy.json')})))
  return data
}
export function compare(scope,observe) {
  assert.ok(['folder','files','minimal'].includes(scope))
  return withKit(async dir=>checkComparison(scope,await room(dir,'work','compare-'+scope,comparisonCase(),undefined,'',null,observe)))
}
if(import.meta.main){
  const {values:{scope}}=parseArgs({options:{scope:{type:'string'}}})
  if(!['folder','files','minimal'].includes(scope))throw Error('Choose --scope minimal, files or folder.')
  console.log(JSON.stringify(await compare(scope),null,2))
}
