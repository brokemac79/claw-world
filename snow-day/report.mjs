// Deterministic HTML with no active file or network inputs. The same Node
// verifier checks both a full unopened report and a JSON export.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {verifyAllTrials,verifyFourth} from './evidence.mjs'
import {tag} from './run-room.mjs'

export function verifyAudit(data){
  const third=data.kind==='claw-world/openshell-2'
  if(third){
    assert.deepEqual(Object.keys(data).sort(),['kind','minimal','pair','trials'])
    assert.ok(data.pair && data.minimal)
  }else{
    assert.deepEqual(Object.keys(data).sort(),['kind','pair','trials'])
    assert.equal(data.kind,'claw-world/openshell-1')
  }
  assert.ok(Array.isArray(data.trials))
  const {written,winners}=verifyAllTrials(data.trials)
  let last=''
  function sequence(row){
    for(const line of row.linesOfProof){
      const stamp=line.slice(0,24)
      assert.ok(stamp>=last)
      last=stamp
    }
  }
  data.trials.forEach(sequence)
  const info='32 writer trials · '+written+' identical calendars · '+winners.length+' policy without extra access'
  if(data.pair===null)return info+' · No model used'
  assert.deepEqual(Object.keys(data.pair).sort(),['files','folder'])
  for(const scope of ['folder','files'])sequence(verifyFourth(scope,data.pair[scope]))
  assert.deepEqual(data.pair.files.agent.answer,data.pair.folder.agent.answer)
  if(third){
    sequence(verifyFourth('minimal',data.minimal))
    assert.deepEqual(data.minimal.agent.answer,data.pair.files.agent.answer)
    return info+' · Same OpenClaw decision in three runs · Busy interval and reminder blocked with two files'
  }
  return info+' · OpenClaw fourth read blocked with three files · Same answer'
}

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8').replaceAll('\r\n','\n')
const asset=name=>readFileSync(new URL('art/'+name,import.meta.url)).toString('base64')
export function reportPage(data){
  verifyAudit(data)
  const content=JSON.stringify(data).replaceAll('<','\\u003c').replaceAll('&','\\u0026')
  // Keep the original view so earlier exported HTML remains verifiable byte for byte.
  const base=data.kind==='claw-world/openshell-1'?'report-v1':'report'
  const script=read(base+'.js').trim()
  const hash=createHash('sha256').update(script).digest('base64')
  return read(base+'.html')
    .replace('REPORT_FONT',()=>asset('dm-sans.woff2'))
    .replace('REPORT_ROOM',()=>asset('work.webp'))
    .replace('REPORT_TAG',()=>tag)
    .replace('REPORT_HASH',()=>hash)
    .replace('REPORT_CODE',()=>script)
    .replace('REPORT_DATA',()=>content)
    +'\n<!--'+read('art/OFL.txt').replaceAll('-->','--&gt;')+'-->\n'
}
// Check the evidence separately. To verify an HTML artifact the caller must
// also re-render the correct viewer and compare the entire file.
export function reportEvidence(html){
  const marker='<script id="results" type="application/json">'
  const start=html.indexOf(marker)
  assert.ok(start>=0)
  const end=html.indexOf('</script>',start)
  assert.ok(end>start&&end-start<=256*1024)
  const data=JSON.parse(html.slice(start+marker.length,end))
  verifyAudit(data)
  return data
}
export function readReport(html){
  const data=reportEvidence(html)
  assert.ok(reportPage(data)===html)
  return data
}
export function inspectReport(html){return verifyAudit(readReport(html))}
