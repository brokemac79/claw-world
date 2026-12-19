// Only the fixed, fictional Work fixture. No location, command, Git ref,
// policy or file content from the caller can enter a guest.
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {scenario} from './cases.mjs'
import {verifyTrial,verifyFourth} from './evidence.mjs'
import {compare} from './compare.mjs'
import {withKit,room} from './run-room.mjs'
import {reportPage,verifyAudit} from './report.mjs'

async function sweep(first,log){
  const c=scenario(20),events={home:c.plan.busy,work:c.plan.after}
  assert.equal(first.mask,0)
  const rows=[verifyTrial(first)]
  return withKit(async dir=>{
    for(let mask=1;mask<32;mask++){
      const row=await room(dir,'publish-work','experiment',c,events,'',mask)
      rows.push(verifyTrial(row))
      if(rows.length%4===0)log('Writer policies checked · '+rows.length+' of 32')
    }
    return rows
  })
}
export async function runAudit(first,agents,log=console.log){
  const trials=await sweep(first,log)
  let pair=null, minimal
  if(agents){
    log('OpenClaw · trying four reads with folder access…')
    const folder=verifyFourth('folder',await compare('folder'))
    log('OpenClaw · repeating with three named files…')
    const files=verifyFourth('files',await compare('files'))
    pair={folder,files}
    log('OpenClaw · withholding both personal files, leaving the two review inputs…')
    minimal=verifyFourth('minimal',await compare('minimal'))
  }
  const audit=agents ? {kind:'claw-world/openshell-2',trials,pair,minimal}
    : {kind:'claw-world/openshell-1',trials,pair}
  const result=verifyAudit(audit)
  const html=reportPage(audit)
  const root=resolve('screens')
  await mkdir(root,{recursive:true})
  const folder=await mkdtemp(join(root,'OpenShell-'))
  const file=join(folder,'Claw-World-Report.html')
  await writeFile(file,html,{flag:'wx',mode:0o600})
  log(result)
  return file
}
