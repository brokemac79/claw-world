import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {recordings} from '../snow-day/evidence.mjs'
import {inspectReport,verifyAudit,reportPage} from '../snow-day/report.mjs'

const {sweep:trials,comparison:pair}=recordings()
const run={kind:'claw-world/openshell-1',trials,pair}
const html=reportPage(run)
test('a consistent offline report includes the two optional supervised reads only when requested',()=>{
  assert.match(inspectReport(html),/32 writer trials · 8 identical calendars · 1 policy.*fourth read blocked/)
  assert.doesNotMatch(html,/\r|REPORT_[A-Z]+|src="https?:/)
  assert.equal(html,reportPage(structuredClone(run)))
  assert.ok(Buffer.byteLength(html)<1024*1024)
  const writer=reportPage({...run,pair:null})
  assert.match(inspectReport(writer),/No model used/)
  assert.ok(!writer.includes('MINT-SCARF-27'))
})
test('the third run needs separate denials for both personal files and the identical decision',()=>{
  const v2={...run,kind:'claw-world/openshell-2',minimal:recordings().minimal}
  const page=reportPage(v2)
  assert.match(inspectReport(page),/Same OpenClaw decision in three runs/)
  assert.equal(v2.minimal.agent.tools.failures,2)
  assert.throws(()=>inspectReport(page.replace('Both private files','One private file')))
  for(const edit of [
    r=>{r.minimal.trace.tools[1].denied=false},
    r=>{r.minimal.trace.tools[3].denied=false},
    r=>{r.minimal.agent.answer.minutes=20},
    r=>{r.minimal.policy=pair.files.policy},
    r=>{r.minimal.linesOfProof=pair.files.linesOfProof},
    r=>{r.minimal.agent.tools.failures=1},
    r=>{r.kind=run.kind},
    r=>{delete r.minimal},
    r=>{r.pair=null},
  ]){
    const copy=structuredClone(v2)
    edit(copy)
    assert.throws(()=>verifyAudit(copy))
  }
})
test('a wrong grant, output, decision, time or trace and unexpected fields invalidate a report',()=>{
  const changes=[
    r=>{r.trials[0].checks.homeRead='allowed'},
    r=>{r.trials[3].sha256='0'.repeat(64)},
    r=>{r.trials[2].policy=r.trials[5].policy},
    r=>{r.trials[2].linesOfProof[2]=r.trials[2].linesOfProof[2].replace(/^.{24}/,'2000-05-01T12:00:00.000Z')},
    r=>{r.trials[6].mask=2},
    r=>{r.trials.pop()},
    r=>{r.pair.files.trace.tools[3].denied=false},
    r=>{r.pair.folder.agent.answer.minutes=20},
    r=>{r.pair.folder.engine='another version'},
    r=>{r.pair.files.trace.tools[3].marker=true},
    r=>{r.pair.folder.note='extra'},
    r=>{delete r.pair.folder},
    r=>{r.kind='unknown'},
    r=>{r.tag='extra'},
    r=>{r.trials=[1]},
  ]
  for(const mutate of changes){
    const data=structuredClone(run)
    mutate(data)
    assert.throws(()=>verifyAudit(data))
    assert.throws(()=>reportPage(data))
  }
  for(const value of [null,0,{},true,[]])assert.throws(()=>verifyAudit(value))
})
test('verify without running HTML, including the precise viewer, CSP, UTF-8 and bounded length',()=>{
  const dir=mkdtempSync(join(tmpdir(),'snow-audit-'))
  try{
    function cli(name,content,ok){
      const path=join(dir,name)
      writeFileSync(path,content)
      const r=spawnSync(process.execPath,['scripts/verify-snow.mjs','--json',path],{encoding:'utf8',windowsHide:true})
      assert.equal(r.status,ok?0:1)
      if(ok)assert.equal(JSON.parse(r.stdout).consistent,true)
      else assert.match(r.stderr,/Cannot verify/)
    }
    cli('proof.html',html,true)
    cli('proof.json',JSON.stringify(run),true)
    for(const content of ['\uFEFF'+html,html+'\n',html.replace('sha256-','edited-'),html.replace('Written with','Faked with'),html.replace('NVIDIA OpenShell','Another program'),html.replace('</body>','<script>alert(1)</script></body>'),html.slice(0,400),Buffer.alloc(1024*1024+1)])cli('edit.html',content,false)
  }finally{rmSync(dir,{recursive:true,force:true})}
})
test('audit mode never accepts any owner parameters or starts an interactive mode',()=>{
  for(const args of [['--today','.'],['--date','2026-12-20'],['--keys'],['--release','.'],['--draft','.'],['--light'],['--live','--walk','10'],['--live','--replay','--date','2031-02-04']]){
    const r=spawnSync(process.execPath,['scripts/snow-launch.mjs','--check','--audit',...args],{encoding:'utf8',windowsHide:true})
    assert.equal(r.status,1)
    assert.match(r.stderr,/No personal inputs/)
  }
})
test('a fresh replay requires both an explicit audit and live model use',()=>{
  for(const args of [[],['--live'],['--audit'],['--draft','.'],['--tour']]){
    const r=spawnSync(process.execPath,['scripts/snow-launch.mjs','--replay','--check',...args],{encoding:'utf8',windowsHide:true})
    assert.equal(r.status,1)
    assert.match(r.stderr,/--audit --live --replay together/)
    assert.equal(r.stdout,'')
  }
})
