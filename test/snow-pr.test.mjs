import {test} from 'node:test'
import assert from 'node:assert/strict'
import {parsePull,pullReader} from '../snow-day/github-pr.mjs'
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
