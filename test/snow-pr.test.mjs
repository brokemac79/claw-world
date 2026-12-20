import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parsePull,pullReader} from '../snow-day/github-pr.mjs'
import {recheck,briefReview} from '../scripts/verify-snow.mjs'
import {session} from '../snow-day/private-day.mjs'
import {exampleDay} from '../snow-day/evidence.mjs'
import {spawnSync} from 'node:child_process'
const url='https://github.com/Example/SomeProject/pull/17'
const first='a'.repeat(40),second='b'.repeat(40)
function mock(paths=['private/notes.md','tools/run.sh','tests/verify.ts'],total=paths.length,next=false){
  return {data:{repository:{nameWithOwner:'example/someProject',pullRequest:{
    state:'OPEN',number:17,isDraft:true,headRefOid:first,baseRefOid:second,changedFiles:total,
    files:{totalCount:total,nodes:paths.map(path=>({path})),pageInfo:{hasNextPage:next,endCursor:next?'next':null}}
  }}}}
}
test('pull requests only accept one explicit github.com URL, with no external hosts or conflicting modes',()=>{
  assert.deepEqual(parsePull(url+'/'),{owner:'Example',repo:'SomeProject',number:17})
  for(const bad of [null,'',1,'/tmp',url+'?q=1',url+'#tag',url+'/files',url.replace('17','0'),url.replace('17','0017'),
    url.replace('17','-17'),url.replace('17','2147483648'),url.replace('Exam','%2fExam'),url.replace('SomeProject','..'),
    url.replace('https:','http:'),url.replace('github.com','example.com'),url.replace('github.com','github.com@example.com')]){
    assert.throws(()=>parsePull(bad))
  }
  for(const extra of ['--audit','--keys','--light','--draft=.','--base=HEAD','--release=.','--today=.','--live']){
    const r=spawnSync(process.execPath,['scripts/snow-launch.mjs','--pr',url,extra,'--check'],{encoding:'utf8',windowsHide:true})
    assert.equal(r.status,1)
    assert.match(r.stderr,/optional scheduling flags/)
    assert.doesNotMatch(r.stderr,/SomeProject/)
  }
})
test('paginated read retains only the review fields, with no names, query or paths',async()=>{
  const cursors=[]
  const result=await pullReader(url, async vars=>{
    cursors.push(vars.after)
    return vars.after ? mock(['migration/01.sql','tests/private.sh'],3) : mock(['notes.md'],3,true)
  })()
  assert.deepEqual(cursors,[null,'next'])
  assert.deepEqual(result,{head:first,base:second,draft:true,total:3,
    counts:{storage:1,tests:1,docs:1,delivery:0,packages:0,runtime:0}})
})
test('missing, duplicated or mixed revisions never yield a proposal, and remote errors are private',async()=>{
  for(const change of [
    r=>r.errors=['sensitive'],
    r=>r.data.repository.nameWithOwner='secret/repo',
    (r,p)=>p.headRefOid=second,
    (r,p)=>p.baseRefOid='c'.repeat(40),
    (r,p)=>p.isDraft=false,
    (r,p)=>p.changedFiles=501,
    (r,p)=>p.number=18,
    (r,p)=>p.state='MERGED',
    (r,p)=>p.files.totalCount=1,
    (r,p)=>p.files.nodes[0].path='a.md',
    (r,p)=>p.files.nodes[0].path='',
    (r,p)=>p.files.nodes=[],
    (r,p)=>p.files.pageInfo.hasNextPage=true,
    ()=>{throw Error('sensitive')}
  ]){
    const read=pullReader(url,async({after})=>{
      if(!after)return mock(['a.md'],2,true)
      const row=mock(['b.md'],2)
      change(row,row.data.repository.pullRequest)
      return row
    })
    await assert.rejects(read(),error=>/Cannot confirm/.test(error.message)&&!/secret|sensitive/.test(error.message))
  }
})
test('a new PR base, draft status, closed PR or head after approval prevents publishing stale downloads',async()=>{
  const r=exampleDay(),input={...r.settings,meetings:'10:10-10:45',imported:[[823,840]]}
  for(const where of ['base','head','draft','offline','writers','stable']){
    const initial={head:r.head,base:second,counts:r.counts,total:2,draft:true}
    let time=Date.parse(r.reviewed),reads=0
    const roles=[]
    const desk=session({pull:true,initial,settings:r.settings,now:()=>time,read:async()=>{
      reads++
      if(where==='stable'||reads<(where==='writers'?4:3))return initial
      if(where==='offline')throw Error('sensitive')
      return {...initial,[where==='writers'?'head':where]:where==='draft'?false:'c'.repeat(40)}
    },run:fn=>fn(async role=>{
      roles.push(role)
      return structuredClone(r.rooms.find(item=>item.role===role))
    })})
    const opening=await desk.action({op:'open'})
    assert.equal(opening.pull,'draft')
    assert.doesNotMatch(JSON.stringify(opening),/SomeProject|private|\.md|[0-9a-f]{40}/)
    const review=await desk.action({op:'plan',input})
    assert.equal(review.status,'review')
    time=Date.parse(r.approved)
    const answer=await desk.action({op:'decide',approve:true,id:review.id})
    if(where==='stable'){
      assert.equal(answer.status,'approved')
      assert.equal(reads,4)
      assert.deepEqual(roles,['home','work','publish-home','publish-work'])
      assert.deepEqual(answer.files.map(f=>f.download),['home.ics','work.ics','release-review.md','private-day.json'])
      const receipt=JSON.parse(answer.files[3].body)
      assert.equal(receipt.base,second)
      assert.equal(receipt.head,r.head)
      assert.doesNotMatch(JSON.stringify(answer.sheet),/SomeProject|private|\.md|[0-9a-f]{40}|pickup/)
      desk.close()
      continue
    }
    assert.equal(answer.status,'blocked')
    assert.equal(answer.files,undefined)
    assert.doesNotMatch(JSON.stringify(answer),/sensitive|"[0-9a-f]{40}"/)
    assert.equal(roles.length,where==='writers'?4:2)
    if(where!=='offline'){
      assert.equal(answer.change.range,'pull')
      const newChoice=await desk.action({op:'adopt',id:answer.change.id})
      assert.equal(newChoice.status,'updated')
      assert.equal(newChoice.pull,where==='draft'?'open':'draft')
    }
    desk.close()
  }
})

test('saved review compares the specified PR range even when the budget is unchanged',async()=>{
  const counts={storage:0,packages:0,delivery:0,runtime:1,tests:1,docs:1}
  const saved={head:first,base:second,counts}
  let calls=0
  const compare=(snapshot,reply=mock())=>recheck(snapshot,{pr:url},async variables=>{
    assert.deepEqual(variables,{owner:'Example',repo:'SomeProject',number:17,after:null})
    calls++
    return reply
  })
  await assert.rejects(compare({...saved,base:null}))
  assert.equal(calls,0)
  const ok=await compare(saved)
  assert.equal(ok.status,'match')
  assert.equal(ok.draftNow,true)
  assert.equal(ok.then.minutes,20)
  assert.deepEqual(ok.changes,[])
  const revised=await compare({...saved,head:'c'.repeat(40)})
  assert.deepEqual(revised.changes,['head'])
  assert.equal(revised.status,'changed')
  assert.match(briefReview(ok),/scope still matches.*currently a draft/)
  assert.match(briefReview(revised),/^Plan again\. The commit changed\. The estimate is still a 20-minute regression review\./)
  assert.deepEqual(revised.then,revised.now)
  assert.deepEqual((await compare({...saved,base:'d'.repeat(40)})).changes,['base'])
  const change=await compare(saved,mock(['PRIVATE.sql']))
  assert.deepEqual(change.changes,['categories'])
  assert.equal(change.now.minutes,30)
  assert.match(briefReview(change),/30-minute migration review replaces the 20-minute regression review/)
  assert.doesNotMatch(briefReview(change),/PRIVATE|tools|SomeProject|github\.com|[0-9a-f]{40}|\n/i)
  assert.equal(change.status,'changed')
  assert.doesNotMatch(JSON.stringify([ok,revised,change]),/PRIVATE|tools|SomeProject|github\.com|[0-9a-f]{40}/i)
  const closed=mock()
  closed.data.repository.pullRequest.state='CLOSED'
  await assert.rejects(compare(saved,closed))
})

test('CLI rejects ambiguous targets and incomplete private files before a live comparison',()=>{
  const sample='snow-day/runs/filmed/private-day.json'
  for(const flags of [['--pr',url],['--checkout','.','--pr',url,sample],
    ['--checkout','.','--checkout','.',sample],['--pr',url,sample],['--checkout','.',sample]]){
    const result=spawnSync(process.execPath,['scripts/verify-snow.mjs','--json',...flags],
      {env:{...process.env,PATH:''},encoding:'utf8',windowsHide:true})
    assert.equal(result.status,1)
    assert.equal(result.stdout,'')
    assert.match(result.stderr,/one complete private day folder/)
    assert.doesNotMatch(result.stderr,/SomeProject|filmed/)
  }
  for(const flags of [['--brief'],['--brief','--checkout','.',sample]]){
    const r=spawnSync(process.execPath,['scripts/verify-snow.mjs','--json',...flags],{encoding:'utf8'})
    assert.equal(r.status,1)
    assert.equal(r.stdout,'')
    assert.match(r.stderr,/Use --brief/)
  }
})
