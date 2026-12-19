// A rehearsal with fixed synthetic data. An approval can only create two local .ics files.
import {createInterface} from 'node:readline/promises'
import {parseArgs} from 'node:util'
import {mkdtempSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {rescue} from './shift.mjs'
import {verifyShift} from './evidence.mjs'
const {values}=parseArgs({options:{walk:{type:'string',default:'20'},conflict:{type:'boolean'},'approve-demo':{type:'boolean'},decline:{type:'boolean'}}})
if(values.decline && values['approve-demo']) throw Error('Choose one decision.')
const walk=Number(values.walk)
const progress=step=>console.log(new Date().toISOString(),JSON.stringify(step))
const approve=async({id})=>{
  if(values['approve-demo']) return id
  if(values.decline || !process.stdin.isTTY) return null
  const screen=createInterface({input:process.stdin,output:process.stdout})
  try{
    const ok=await screen.question('Create BOTH fictional calendar files for 21 Dec 2026? Type YES to approve this plan. No calendar connects. ')
    return ok==='YES'?id:null
  } finally {screen.close()}
}
try {
  console.log('Snow Day · sample only · Qwen via local Ollama · OpenShell · no connected calendar')
  const record=verifyShift(await rescue({walk,conflict:!!values.conflict,approve,progress}))
  // Files are made available only after both containers have returned verified bytes.
  const dir=mkdtempSync(resolve('snow-result-'))
  if(record.outcome==='approved'){
    for(const r of record.rooms.slice(2)){
      writeFileSync(join(dir,r.role.slice(8)+'.ics'),r.event,{flag:'wx'})
    }
  }
  writeFileSync(join(dir,'receipt.json'),JSON.stringify(record,null,2)+'\n',{flag:'wx'})
  console.log('Evidence',dir)
}catch(e){console.error('Stopped. '+e.message);process.exitCode=1}
