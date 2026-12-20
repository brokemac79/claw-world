// Host of the supervised process *inside* the ephemeral container.
// The child never receives our stdin or stdout. Only the loopback model service
// can request inference from the parent via a private stdio pipe.
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, chownSync, chmodSync, copyFileSync, existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { createInterface } from 'node:readline'
import assert from 'node:assert/strict'
const kit='/kit/'
const [role,mode]=process.argv.slice(2)
const comparing=['compare-folder','compare-files','compare-minimal'].includes(mode)
const side=role.split('-').at(-1)
const read=p=>readFileSync(p,'utf8')
const uid=Number(execFileSync('id',['-u','sandbox']).toString())
const house=JSON.parse(read(kit+'fixture.json'))
for(const name of ['program','scratch','out/home','out/work','desk/home','desk/work','approval/home','approval/work']){
  const path='/'+name
  mkdirSync(path,{recursive:true})
  chownSync(path,uid,uid)
  if(!['program','scratch'].includes(name)) {
    writeFileSync(path+'/marker','fresh')
    chownSync(path+'/marker',uid,uid)
  }
}
writeFileSync('/desk/'+side+'/correction.txt',house.correction||'')
for(const name of ['desk.mjs','plan.mjs']) copyFileSync(kit+name,'/program/'+name)
for(const h of ['home','work']){
  for(const [name,data] of Object.entries(house[h])) writeFileSync('/desk/'+h+'/'+name,data)
  writeFileSync('/approval/'+h+'/event.json',JSON.stringify(house.events?.[h]??{pending:true}))
}
const command=[process.execPath,'/program/desk.mjs',role]
const evidence=s=>JSON.parse(s.trim().split('\n').find(x=>x.startsWith('DESK ')).slice(5))
const control=evidence(execFileSync('setpriv',['--reuid=sandbox','--regid=sandbox','--clear-groups',...command,'control',...(comparing?['compare']:[])],{encoding:'utf8'}))
if(comparing)assert.equal(control.background,'allowed')
for(const [name,v] of Object.entries(control.checks)) assert.equal(v,'allowed',name)
const changed=['/desk/home','/desk/work','/out/home','/out/work','/approval/'+side]
for(const dir of changed) {
  assert.equal(read(dir+'/marker'),'test')
  writeFileSync(dir+'/marker','fresh')
}
// Announce the baseline only. No policy has been applied at this point.
if((house.files===true||comparing)&&Object.keys(control.checks).length===9)console.log('{"baseline":true}')
const lines=createInterface({input:process.stdin})
const listeners=new Map()
let id=0
lines.on('line',line=>{
  const response=JSON.parse(line)
  const res=listeners.get(response.id)
  listeners.delete(response.id)
  res.writeHead(response.status,{'content-type':response.type})
  res.end(Buffer.from(response.body,'base64'))
})
const server=createServer(async(req,res)=>{
  try{
    const chunks=[]
    let length=0
    for await(const chunk of req){
      length+=chunk.length
      assert.ok(length<2e6)
      chunks.push(chunk)
    }
    assert.ok(++id<=32)
    listeners.set(id,res)
    console.log(JSON.stringify({id,method:req.method,path:req.url,body:Buffer.concat(chunks).toString('base64')}))
  }catch{res.writeHead(400);res.end()}
})
if(!role.startsWith('publish-') && (mode==='investigate'||comparing)){
  await new Promise(resolve=>server.listen(11434,'127.0.0.1',resolve))
}
const proc=spawn(kit+'openshell-sandbox',['--mode','process','--workdir','/scratch',
  '--policy-data',kit+'policy.yaml','--policy-rules',kit+'rules.rego','--log-level','info',
  '--timeout','365','--',...command,mode,...(house.files?['files']:[])],{stdio:['ignore','pipe','pipe']})
let out='',log=''
proc.stdout.on('data',buf=>out+=buf)
proc.stderr.on('data',buf=>log+=buf)
const status=await new Promise(r=>proc.once('close',r))
lines.close()
process.stdin.destroy()
server.close()
if(status!==0) {
  console.error(log.slice(-350),out.slice(-240),existsSync('/scratch/error.txt')?read('/scratch/error.txt'):'')
  throw Error('Supervised process failed: '+status)
}
const data=evidence(read('/scratch/proof.json'))
assert.equal(data.uid,control.uid)
assert.equal(data.role,role)
for(const dir of changed) {
  const expect=(dir==='/out/work'&&data.checks.workWrite==='allowed')||
    (dir==='/out/home'&&data.checks.homeWrite==='allowed')?'test':'fresh'
  assert.equal(read(dir+'/marker'),expect)
}
let event=null
for(const h of ['work','home']){
  const file='/out/'+h+'/event.ics'
  if((mode==='publish'||(mode==='experiment' && data.agent.result==='written')) && h===side) event=read(file)
  else assert.ok(!existsSync(file))
}
const linesOfProof=log.split(/\r?\n/).filter(s=>/Landlock ruleset built|Applying Landlock|PROC:LAUNCH/.test(s))
console.log(JSON.stringify({result:{...data,control:control.checks,backgroundControl:control.background,linesOfProof,event}}))
