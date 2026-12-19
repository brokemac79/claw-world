// Read-only, offline CLI for a single downloaded JSON, a fresh drill directory,
// or every recording. No values from untrusted inputs are printed on failure.
import assert from 'node:assert/strict'
import {readFileSync,lstatSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {inspectPlan} from '../snow-day/day-plan.mjs'
import {recordings,describe,exampleDay} from '../snow-day/evidence.mjs'
import {inspectReport,verifyAudit} from '../snow-day/report.mjs'

function bounded(file,limit){
  const stat=lstatSync(file)
  assert.ok(stat.isFile()&&stat.size<=limit)
  const b=readFileSync(file)
  assert.equal(b.length,stat.size)
  return b
}
function inspect(path){
  const dir=lstatSync(path).isDirectory()
  if(!dir&&/\.html$/i.test(path)){
    const bytes=bounded(path,1024*1024)
    const html=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)
    return [inspectReport(html),'complete offline report matches the checked data and this copy of the viewer']
  }
  const privateDay=dir&&readdirSync(path).includes('private-day.json')
  const name=privateDay?'private-day.json':'receipt.json'
  const data=bounded(dir?join(path,name):path,256*1024)
  const r=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data))
  const label=['claw-world/openshell-1','claw-world/openshell-2'].includes(r?.kind)?verifyAudit(r):describe(r)
  if(!dir)return [label]
  assert.ok(privateDay?[2,3].includes(r.version):r.version===1)
  const files=[name]
  if(privateDay){
    assert.ok(Buffer.from(inspectPlan(r).brief).equals(bounded(join(path,'release-review.md'),8192)))
    files.push('release-review.md')
  }
  for(const room of r.rooms){
    if(!room.event)continue
    // Never resolve a filename taken from a receipt.
    const file=room.role==='publish-home'?'home.ics':'work.ics'
    assert.ok(Buffer.from(room.event).equals(bounded(join(path,file),8192)))
    files.push(file)
  }
  assert.deepEqual(readdirSync(path).sort(),files.sort())
  return [label,privateDay?'both calendars and the Work checklist match the private receipt':'folder contains exactly the expected files and calendar bytes']
}
function all(){
  const {runs,sweep,comparison,reviews,minimal}=recordings()
  return [
    ...Object.values(runs).map(r=>r.walk+' min each way / '+describe(r)),
    describe(sweep),...Object.values(comparison).map(describe),describe(minimal),...reviews.map(describe),
    describe(exampleDay())
  ]
}
try{
  const {values,positionals}=parseArgs({options:{json:{type:'boolean'}},allowPositionals:true})
  assert.ok(positionals.length<=1)
  const checks=positionals.length?inspect(positionals[0]):all()
  const note='Checks recorded fields against the project rules. This does not authenticate the source or run a new sandbox.'
  if(values.json)console.log(JSON.stringify({consistent:true,checks,note}))
  else console.log(checks.map(s=>'PASS  '+s).join('\n')+'\n\n'+note)
}catch{
  console.error('Cannot verify. Use a Snow Day JSON file, a matching OpenShell report HTML, a complete drill folder, or no path to check bundled runs. Check for missing, changed or unexpected data.')
  process.exitCode=1
}
