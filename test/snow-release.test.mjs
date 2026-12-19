import {test} from 'node:test'
import assert from 'node:assert/strict'
import {changes,desk,review,verifyReview} from '../snow-day/release.mjs'
import {estimate,tally,handover,kind} from '../snow-day/change-set.mjs'
import {fit} from '../snow-day/week.mjs'
import {readFileSync,mkdtempSync,writeFileSync,mkdirSync,rmSync,renameSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

const runs=['revision','manual','database'].map(name=>JSON.parse(readFileSync('snow-day/runs/review-'+name+'.json')))
test('Work classifies three kinds of change using real OpenClaw receipts and OpenShell controls',()=>{
  for(const [i,r] of runs.entries()){
    assert.equal(r.minutes,[20,10,30][i])
    assert.deepEqual(verifyReview(r.counts,r.evidence),{minutes:r.minutes,check:r.check,counts:r.counts})
    const altered=structuredClone(r)
    altered.evidence.checks.homeRead='allowed'
    assert.throws(()=>verifyReview(r.counts,altered.evidence))
    assert.throws(()=>verifyReview(r.counts,{...r.evidence,policy:'unrelated'}))
  }
})
test('Only a classification mistake may be reconsidered once',async()=>{
  const {counts,evidence}=runs[0]
  const wrong=structuredClone(evidence)
  wrong.agent.answer={minutes:30,check:'migration'}
  let n=0
  assert.deepEqual(await review(counts,fn=>fn(async note=>{n++;return note?evidence:wrong})),runs[0])
  assert.equal(n,2)
  await assert.rejects(()=>review(counts,fn=>fn(async()=>{n++;return wrong})))
  assert.equal(n,4)
  await assert.rejects(()=>review(counts,fn=>fn(async()=>{n++;return {...evidence,policy:'unrelated'}})))
  assert.equal(n,5)
})
test('Git uses only committed paths, protects branch and working files, checks root and base',t=>{
  const root=mkdtempSync(join(tmpdir(),'snow review '))
  t.after(()=>rmSync(root,{recursive:true,force:true,maxRetries:4}))
  const git=(...args)=>execFileSync('git',['-c','user.name=Test','-c','user.email=test@example.invalid','-c','commit.gpgsign=false',...args],{cwd:root,encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','pipe']}).trim()
  const commit=()=>{git('add','--all');git('commit','-qm','private-note');return git('rev-parse','HEAD')}
  git('init','-q')
  assert.throws(()=>changes(root))
  writeFileSync(join(root,'private-note.md'),'local data\n')
  const first=commit()
  assert.deepEqual(changes(root),tally(['x.md']))
  renameSync(join(root,'private-note.md'),join(root,'secret.sql'))
  const second=commit()
  const result=changes(root)
  assert.deepEqual(result,tally(['x.md','x.sql']))
  assert.ok(!/private|secret|local data/.test(JSON.stringify(desk(result).work)))
  writeFileSync(join(root,'secret.sql'),'changed')
  mkdirSync(join(root,'other'))
  writeFileSync(join(root,'other','staged.txt'),'test')
  git('add','other')
  const initial=git('status','--porcelain')
  assert.deepEqual(changes(root,first),result)
  assert.throws(()=>changes(join(root,'other')))
  for(const base of [second,'','HEAD','-o','a'.repeat(40)])assert.throws(()=>changes(root,base))
  assert.equal(git('status','--porcelain'),initial)
  assert.equal(git('rev-parse','HEAD'),second)
})
test('Only fixed counts and fixed tasks appear in the handover',()=>{
  for(const [k,path] of [['docs','README.md'],['runtime','guides/data.ts'],['storage','db/migrations/2.js'],['tests','spec/foo.js'],['delivery','.github/workflows/ci.yml'],['packages','app/package.json']])assert.equal(kind(path),k)
  assert.throws(()=>estimate(tally([])))
  assert.throws(()=>estimate({...tally(['a.md']),name:'should not appear'}))
  assert.throws(()=>estimate({...tally(['x.md']),docs:0.1}))
  const input={earliest:'13:00',deadline:'15:00',length:20,meetings:'14:30-14:45',protect:false}
  const slot=fit(input)
  assert.equal(slot.home,null)
  assert.equal(slot.work.start,'14:10')
  const brief=handover(tally(['doc-private.md','private.sql']),'2026-12-22',slot.work)
  assert.match(brief,/rollback/)
  assert.doesNotMatch(brief,/private|school|pickup|14:45|14:30-14:45/i)
})
