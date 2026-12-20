import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,writeFileSync,rmSync,mkdirSync,copyFileSync,readFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {recordings,describe} from '../snow-day/evidence.mjs'

const {runs,sweep,comparison,reviews}=recordings()
function rejectChanges(source,changes){
  assert.equal(typeof describe(source),'string')
  for(const change of changes){
    const item=structuredClone(source)
    change(item)
    assert.throws(()=>describe(item),undefined,String(change))
  }
}
test('v1 receipts bind policy, probes, execution, approval and write evidence',()=>{
  rejectChanges(runs[20],[
    r=>r.rooms[0].policy=r.rooms[1].policy,
    r=>r.rooms[0].uid=0,
    r=>r.rooms[0].control.workRead='denied',
    r=>r.rooms[1].trace.inferences=11,
    r=>r.rooms[1].trace.instructions='unrecorded',
    r=>r.rooms[2].agent.bytes--,
    r=>r.rooms[2].trace.reads.push('inbox.txt'),
    r=>r.rooms[3].engine='another engine',
    r=>r.rooms[3].linesOfProof[1]=sweep[0].linesOfProof[1],
    r=>r.rooms[2].linesOfProof[0]=r.rooms[0].linesOfProof[0],
    r=>r.rooms[2].linesOfProof.push('unexpected'),
    r=>r.rooms[3].event=r.rooms[2].event,
    r=>r.rejections.push({role:'home',reason:'proposal mismatch',attempt:2}),
    r=>r.at='not a date',
    r=>r.conflict=0,
    r=>r.outcome='constructor',
    r=>r.approval=runs[30].approval,
    r=>r.handoff.note='unexpected'
  ])
  rejectChanges(runs['20-conflict'],[r=>r.handoff=runs[20].handoff,r=>r.rejections=[{}]])
  rejectChanges(runs['20-decline'],[r=>r.approval=runs[20].approval,r=>r.rooms.push(runs[20].rooms[2])])
})
test('all 32 key settings bind grant counts, denied probes and output bytes',()=>{
  rejectChanges(sweep,[
    rows=>rows.splice(23,1),
    rows=>rows[31].checks.homeSourceChange='allowed',
    rows=>rows[0].checks.otherDecision='allowed',
    rows=>rows[3].policy=rows[7].policy,
    rows=>rows[3].sha256=rows[3].policy,
    rows=>rows[0].sha256=rows[3].sha256,
    rows=>rows[31].linesOfProof[1]=rows[3].linesOfProof[1],
  ])
  for(const row of sweep)assert.match(describe(row),/^policy /)
})
test('comparison and Git results cannot borrow another policy or add fields',()=>{
  rejectChanges(comparison.files,[
    r=>r.background='allowed',
    r=>r.agent.answer.check='copy',
    r=>r.policy=comparison.folder.policy,
    r=>r.trace.tools[3].marker=true,
    r=>r.trace.tools[3].denied=false
  ])
  rejectChanges(reviews[0],[
    r=>r.evidence.trace.reads=['release.txt'],
    r=>r.evidence.control.extra='allowed',
    r=>r.counts.storage++,
    r=>r.evidence.agent.comment='unchecked'
  ])
})
test('CLI checks fresh folder contents and never prints rejected input',t=>{
  const folder=mkdtempSync(join(tmpdir(),'Claw World receipt '))
  t.after(()=>rmSync(folder,{recursive:true,force:true}))
  const save=(name,value)=>writeFileSync(join(folder,name),value)
  const cmd=(...paths)=>spawnSync(process.execPath,['scripts/verify-snow.mjs','--json',...paths],{encoding:'utf8',windowsHide:true})
  const bad=()=>{
    const p=cmd(folder)
    assert.equal(p.status,1)
    assert.equal(p.stdout,'')
    assert.doesNotMatch(p.stderr,/PRIVATE_INPUT/)
  }
  const all=JSON.parse(cmd().stdout).checks
  assert.equal(all.length,13)
  assert.ok(all.some(s=>s.startsWith('minimal / busy interval EACCES / fourth read EACCES')))
  const r=runs[20]
  save('receipt.json',JSON.stringify(r))
  assert.equal(cmd(join(folder,'receipt.json')).status,0)
  bad()
  save('home.ics',r.rooms[2].event)
  save('work.ics',r.rooms[3].event)
  assert.equal(JSON.parse(cmd(folder).stdout).consistent,true)
  save('work.ics',r.rooms[3].event+'PRIVATE_INPUT')
  bad()
  save('work.ics',r.rooms[3].event)
  save('PRIVATE_INPUT','')
  bad()
  save('receipt.json','{"untrusted":"PRIVATE_INPUT"}')
  bad()
})

// Run without the checkout alongside it. A new import can pass every other
// test and still leave the smaller portable kit unable to open its receipts.
test('the portable Desk manifest can verify all records without the source tree',t=>{
  const folder=mkdtempSync(join(tmpdir(),'claw desk '))
  t.after(()=>rmSync(folder,{recursive:true,force:true,maxRetries:5}))
  const {files,modules,runs}=JSON.parse(readFileSync('scripts/desk-files.json','utf8'))
  for(const path of [...files,...modules.map(n=>'snow-day/'+n+'.mjs'),...runs.map(n=>'snow-day/runs/'+n+'.json')]){
    assert.ok(/^[a-z0-9_.\/-]+$/i.test(path)&&!path.startsWith('/')&&!path.split('/').includes('..'))
    const dest=join(folder,path)
    mkdirSync(dirname(dest),{recursive:true})
    copyFileSync(path,dest)
  }
  const result=spawnSync(process.execPath,['scripts/verify-snow.mjs','--json'],
    {cwd:folder,encoding:'utf8',windowsHide:true})
  assert.equal(result.status,0,result.stderr)
  assert.equal(JSON.parse(result.stdout).checks.length,13)
})
