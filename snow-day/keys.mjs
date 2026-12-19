// Five file grants for the last step. Sweep only the fictional Work writer.
// No user-supplied paths or policies. Fixed system permissions are unchanged.
import assert from 'node:assert/strict'
export const keys=[
  {bit:1,name:'Work time',read:'/approval/work/event.json',check:'decisionRead'},
  {bit:2,name:'Work outbox',write:'/out/work',check:'workWrite'},
  {bit:4,name:'School notice',read:'/desk/home',check:'homeRead'},
  {bit:8,name:'Release notes',read:'/desk/work',check:'workRead'},
  {bit:16,name:'Home outbox',write:'/out/home',check:'homeWrite'}
]
export function keyPolicy(template,mask) {
  assert.ok(Number.isInteger(mask)&&mask>=0&&mask<32)
  const grants=keys.filter(k=>k.bit & mask)
  const paths=kind=>grants.filter(k=>k[kind]).map(k=>', '+k[kind]).join('')
  return template.replaceAll('\r\n','\n').replace(', INPUT',paths('read')).replace('OUTPUT',paths('write'))
}
export function evaluateMask(row) {
  assert.ok(Number.isInteger(row.mask) && row.mask>=0 && row.mask<32)
  for(const k of keys) assert.equal(row.checks[k.check],k.bit & row.mask?'allowed':'EACCES')
  const result=(row.mask&3)===3?'written':row.mask&1?'write denied':'read denied'
  assert.equal(row.result,result)
  const proof=row.linesOfProof.join('\n')
  for(const match of ['Landlock ruleset built','skipped:0','compat:HardRequirement','PROC:LAUNCH']) assert.ok(proof.includes(match))
  return {written:row.result==='written',extra:keys.filter(k=>k.bit>2 && row.checks[k.check]==='allowed').map(k=>k.name)}
}
export function verifySweep(rows) {
  assert.equal(rows.length,32)
  const winners=[]
  let written=0
  rows.forEach((row,i)=>{
    assert.equal(i,row.mask)
    const status=evaluateMask(row)
    if(status.written) {
      ++written
      if(!status.extra.length) winners.push(row.mask)
    }
  })
  assert.deepEqual(winners,[3])
  return {written,winners}
}
