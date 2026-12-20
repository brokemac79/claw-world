// Read-only CLI. Offline unless the user explicitly supplies --pr.
// Check a single downloaded JSON, a fresh drill directory,
// or every recording. No values from untrusted inputs are printed on failure.
import assert from 'node:assert/strict'
import {readFileSync,lstatSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {parseArgs,isDeepStrictEqual} from 'node:util'
import {revision} from '../snow-day/git-day.mjs'
import {pullReader} from '../snow-day/github-pr.mjs'
import {estimate} from '../snow-day/change-set.mjs'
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
export function inspect(path){
  const dir=lstatSync(path).isDirectory()
  if(!dir&&/\.html$/i.test(path)){
    const bytes=bounded(path,1024*1024)
    const html=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)
    return {checks:[inspectReport(html),'complete offline report matches the checked data and this copy of the viewer']}
  }
  const privateDay=dir&&readdirSync(path).includes('private-day.json')
  const name=privateDay?'private-day.json':'receipt.json'
  const data=bounded(dir?join(path,name):path,256*1024)
  const r=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data))
  const label=['claw-world/openshell-1','claw-world/openshell-2'].includes(r?.kind)?verifyAudit(r):describe(r)
  if(!dir)return {checks:[label]}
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
  return {saved:privateDay?r:null,checks:[label,privateDay?'both calendars and the Work checklist match the private receipt':'folder contains exactly the expected files and calendar bytes']}
}
function all(){
  const {runs,sweep,comparison,reviews,minimal}=recordings()
  return [
    ...Object.values(runs).map(r=>r.walk+' min each way / '+describe(r)),
    describe(sweep),...Object.values(comparison).map(describe),describe(minimal),...reviews.map(describe),
    describe(exampleDay())
  ]
}
// A saved review is a snapshot. Compare it only when the owner provides an
// explicit target, and only after checking every saved file. A receipt never
// supplies the repository path, GitHub address or an executable.
function budget(counts){
  const {summary,minutes,check}=estimate(counts)
  return {summary,minutes,check}
}
export async function recheck(saved,{checkout,pr},get){
  const pull=pr!==undefined
  if(pull)assert.ok(saved.base)
  const current=pull?await pullReader(pr,get)():revision(checkout,saved.base??undefined)
  const changes=[]
  if(current.head!==saved.head)changes.push('head')
  if(pull&&current.base!==saved.base)changes.push('base')
  if(!isDeepStrictEqual(current.counts,saved.counts))changes.push('categories')
  const source=pull?'github':'git'
  return {source,...(pull?{draftNow:current.draft}:{}),
    status:changes.length?'changed':'match',changes,
    then:budget(saved.counts),now:budget(current.counts)}
}
function show(result){
  const line=({summary,minutes,check})=>minutes+' min '+check+' · '+summary
  const rows=[result.source==='github'
    ?'Open GitHub PR · '+(result.draftNow?'currently a draft':'currently marked ready for review')
    :'Local committed changes · working files excluded']
  if(result.status==='changed'){
    rows.push('STOP  Changed since approval · '+result.changes.join(', '),
      'Planned  '+line(result.then),'Current  '+line(result.now),
      'Plan a new review, even if the estimate stayed the same.')
  }else rows.push('MATCH  Revisions and path counts agree with the saved plan.',line(result.now))
  return rows.join('\n')
}
export function briefReview({status,source,draftNow,changes,then,now}){
  const target=source==='github'?
    (draftNow?'The PR is currently a draft. ':'')+'Confirm the PR link and previous draft status separately.':
    'Local edits are excluded.'
  const price=({minutes,check})=>minutes+'-minute '+check+' review'
  const close=target+' No schedule or test results checked.'
  if(status==='match')return 'The committed scope still matches the saved '+price(now)+'. '+close
  const reasons={head:'The commit changed.',base:'The base changed.',categories:'The mix of files changed.'}
  const cause=changes.map(k=>reasons[k]).join(' ')
  const time=then.check===now.check&&then.minutes===now.minutes?
    'The estimate is still a '+price(now)+'.':'A '+price(now)+' replaces the '+price(then)+'.'
  return 'Plan again. '+cause+' '+time+' '+close
}
let reason='Cannot verify. Use a Snow Day JSON file, a matching OpenShell report HTML, a complete drill folder, or no path to check bundled runs. Check for missing, changed or unexpected data.'
if(import.meta.main??process.argv[1]===fileURLToPath(import.meta.url))try{
  const {values,positionals}=parseArgs({options:{json:{type:'boolean'},brief:{type:'boolean'},
    checkout:{type:'string',multiple:true},pr:{type:'string',multiple:true}},allowPositionals:true})
  const targets=[...(values.checkout??[]),...(values.pr??[])]
  if(values.brief){
    reason='Use --brief with a complete saved review folder and one --checkout or --pr target.'
    assert.ok(!values.json&&targets.length)
  }
  if(targets.length){
    reason='Use one complete private day folder and one explicit --checkout folder or --pr URL. Check all four saved files first.'
    assert.ok(targets.length===1&&targets[0].trim()&&positionals.length===1)
  }
  assert.ok(positionals.length<=1)
  const {checks,saved}=positionals.length?inspect(positionals[0]):{checks:all()}
  let comparison
  let note='Checks recorded fields against the project rules. This does not authenticate the source or run a new sandbox.'
  if(targets.length){
    assert.ok(saved)
    reason=values.pr?'Could not compare the saved head and base. Check the PR link, existing gh access, open status and file limit.':'Could not compare committed changes. Check the checkout root, history and recorded base.'
    comparison=await recheck(saved,{checkout:values.checkout?.[0],pr:values.pr?.[0]})
    note='Point-in-time scope check only. No tests ran. The schedule, authorship and readiness to ship are unverified. '+
      (values.pr?'The receipt omits PR identity and previous draft status. Confirm the PR yourself.':
        'Local committed changes only, using the recorded base or first parent. Working files are excluded.')
    if(comparison.status==='changed')process.exitCode=2
  }
  if(values.brief)console.log(briefReview(comparison))
  else if(values.json)console.log(JSON.stringify({consistent:comparison?.status!=='changed',
    ...(comparison?{filesConsistent:true,comparison}:{}),checks,note}))
  else console.log(checks.map(s=>'PASS  '+s).join('\n')+(comparison?'\n\n'+show(comparison):'')+'\n\n'+note)
}catch{
  console.error(reason)
  process.exitCode=1
}
