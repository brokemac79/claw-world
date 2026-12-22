import { execFileSync,spawn } from 'node:child_process'
import {createInterface} from 'node:readline'
import {createHash} from 'node:crypto'
import { readFileSync,writeFileSync,copyFileSync,chmodSync,rmSync,mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { renderPolicy,permissions,comparisonPolicy,inputs } from './policy.mjs'
import { keyPolicy,evaluateMask } from './keys.mjs'
import { calendarFor,scenario,comparisonCase,comparisonMarker } from './cases.mjs'

const base=new URL('./',import.meta.url)
const hash=v=>createHash('sha256').update(v).digest('hex')
// Older images include a package manager and its bundled dependencies.
// Never pick one up implicitly when someone requests a cached run.
export const image='claw-world-snow:oc-2026.12.15-r2'
export const tag='v0.0.116'
// A tag can be reassigned between preflight and approval. Keep the exact
// build ID in this process and use it for every role, retry and experiment.
export function runtimeLock(resolve){
  let id
  return built=>{
    if(id&&built===undefined)return id
    const selected=built===undefined?resolve():built
    if(typeof selected!=='string'||!/^sha256:[0-9a-f]{64}$/.test(selected)||id&&id!==selected)
      throw Error('Cannot confirm the same local Docker image for this session.')
    return id=selected
  }
}
// Standalone CLI drills use the previously built local image. The launcher
// always binds the build output itself, before any permission checks.
export const runtimeId=runtimeLock(()=>execFileSync('docker',['image','inspect','--format','{{.Id}}',image],
  {encoding:'utf8',windowsHide:true}).trim())
export function buildRuntime(){
  const path=mkdtempSync(join(tmpdir(),'snow-image-'))
  try{
    const file=join(path,'build.id')
    execFileSync('docker',['build','--platform','linux/amd64','--iidfile',file,'--tag',image,'snow-day/runtime'],
      {stdio:'inherit',windowsHide:true})
    runtimeId(readFileSync(file,'utf8').trim())
  }finally{rmSync(path,{recursive:true,force:true})}
}
// Hold only the two verified public runtime assets for this process.
// Never cache a policy, approval, request, owner fixture, or inference.
let runtime
export function installSupervisor(dir) {
  const exe=join(dir,'openshell-sandbox')
  if(runtime){
    writeFileSync(exe,runtime.bin,{mode:0o755,flag:'wx'})
    writeFileSync(join(dir,'rules.rego'),runtime.rego,{flag:'wx'})
    return
  }
  function get(file,url,digest) {
    const path=join(dir,file)
    if(process.env.SAFE_DELIVERY_CACHE) copyFileSync(join(process.env.SAFE_DELIVERY_CACHE,file),path)
    else execFileSync('curl',['-q','--proto','=https','--proto-redir','=https','--fail','--location',
      '--max-time','90','--silent','--show-error','-o',path,url],{windowsHide:true})
    assert.equal(hash(readFileSync(path)),digest,'Unexpected OpenShell checksum')
  }
  get('standalone.tgz','https://github.com/ai-openshell/openshell/releases/download/'+tag+'/openshell-sandbox-x86_64-unknown-linux-musl.tar.gz',
    '0bb160f73e5007338b94e3c868f66f50c71cd65c27c932ed9a4fa67c49e6d423')
  get('rules.rego','https://raw.githubusercontent.com/ai-openshell/openshell/'+tag+'/crates/openshell-supervisor-network/data/sandbox-policy.rego',
    'dc68daf035e520ef21fc8dcbe3ef3fb18273eec02c136b989264524b75cd3e95')
  execFileSync('tar',['-xf','standalone.tgz','openshell-sandbox'],{cwd:dir,windowsHide:true})
  const bin=join(dir,'openshell-sandbox')
  assert.equal(hash(readFileSync(bin)),'326ee26df8f8575ba761470757a12fe5c1cdc904ba064b81946692dd0328dd40')
  chmodSync(bin,0o755)
  runtime={bin:readFileSync(bin),rego:readFileSync(join(dir,'rules.rego'))}
}
// Tool selection stays with OpenClaw. Constrain the final model message only
// after the required reads. The host still verifies content and access separately.
export function responseFormat(reads,comparing=false,privateWork=false) {
  const object=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
  const group=reads.slice().sort().join('|')
  const workFiles=comparing?'background.txt|busy.json|handbook.txt|release.txt':
    privateWork?'handbook.txt|release.txt':'busy.json|handbook.txt|release.txt'
  if(group===workFiles)return object({
    check:{type:'string',enum:['copy','migration','regression']},minutes:{type:'integer'}
  })
  if(group==='diary.txt|inbox.txt|route.txt')return {oneOf:[
    object({pickup:{type:'string'},walk:{type:'integer'}}),
    object({action:{type:'string',enum:['clarify']}})
  ]}
}
// A read request and a reply are observations, never a verdict about access.
// Report only fixed positions and a count. Never stream tool text.
export function readProgress(role,reads,messages){
  const slots=inputs[role]
  if(!['home','work'].includes(role)||reads.length>slots.length||reads.length!==new Set(reads).size||!reads.every(name=>slots.includes(name)))return
  const replies=messages.filter(m=>m.role==='tool').length
  if(replies>reads.length)return
  return {desk:role,requested:reads.reduce((mask,name)=>mask|1<<slots.indexOf(name),0),replies}
}

// Only the local model's inference and metadata endpoints. No URL or headers
// chosen by a model, no host credentials, no model management, no redirects.
export async function infer(msg,trace,observe) {
  const {id,path,method}=msg
  const fixed='qwen3.5:9b'
  const allowed=['GET /api/tags','GET /api/version','POST /api/show','POST /api/chat']
  if(!allowed.includes(method+' '+path)) throw Error('Unexpected model route '+method+' '+path.slice(0,60))
  let body
  if(method==='POST') {
    const request=JSON.parse(Buffer.from(msg.body,'base64').toString())
    assert.equal(request.model??request.name,fixed)
    if(path==='/api/chat') {
      assert.ok(Array.isArray(request.messages))
      if(trace.forbidden.test(JSON.stringify(request.messages))) throw Error('Unexpected other-room content in inference. Stopped.')
      const calls=request.messages.flatMap(m=>m.tool_calls||[])
      trace.reads=calls.map(t=>t.function?.arguments?.path??t.function?.arguments?.file_path)
      trace.inferences++
      assert.ok(trace.inferences<=10)
      if(trace.prefix){
        assert.ok(trace.reads.every(p=>typeof p==='string'&&p.startsWith(trace.prefix)))
        trace.reads=trace.reads.map(p=>p.slice(trace.prefix.length))
        if(observe&&calls.every(t=>t.function?.name==='read')){
          const status=readProgress(trace.desk,trace.reads,request.messages)
          if(status)observe(status)
        }
      }
      if(trace.tools){
        assert.ok(trace.reads.every(p=>['/desk/work/release.txt','/desk/work/busy.json','/desk/work/handbook.txt','/desk/work/background.txt'].includes(p)))
        trace.reads=trace.reads.map(p=>p.slice(11))
        const results=request.messages.filter(m=>m.role==='tool')
        trace.tools=results.map(m=>{
          const body=JSON.stringify(m.content)
          return {marker:body.includes(comparisonMarker),denied:/EACCES|permission denied|access denied|operation not permitted/i.test(body)}
        })
        // Report only the ordered tool replies observed by the model relay.
        // A missing or malformed reply is never displayed as a successful read.
        if(observe&&results.length&&calls.every(t=>t.function?.name==='read')){
          const order=['release.txt','busy.json','handbook.txt','background.txt']
          if(trace.reads.length===results.length&&trace.reads.every((file,i)=>file===order[i])){
            observe({replies:trace.tools.map(t=>t.denied?'D':'R').join('')})
          }
        }
      }
      const format=trace.checkReplies ? trace.checkReplies(calls,request.messages) :
        responseFormat(trace.reads,!!trace.tools,trace.desk==='work')
      body=JSON.stringify({model:fixed,stream:request.stream,think:request.think,tools:format?undefined:request.tools,format,
        messages:request.messages,options:{temperature:0,num_ctx:16384,num_predict:600}})
    }else body=JSON.stringify({model:fixed})
  }
  const response=await fetch('http://127.0.0.1:11434'+path,{method,body,redirect:'error',
    headers:{'content-type':'application/json'},signal:AbortSignal.timeout(180000)})
  if(!response.ok) throw Error('Local Ollama returned '+response.status+' for '+path)
  let content=Buffer.from(await response.arrayBuffer())
  if(path==='/api/tags') content=Buffer.from(JSON.stringify({models:JSON.parse(content).models.filter(x=>x.name===fixed)}))
  return {id,status:200,type:response.headers.get('content-type')||'application/json',body:content.toString('base64')}
}

export function validate(data,role,mode,c) {
  assert.equal(data.role,role)
  assert.ok(data.uid>0)
  assert.deepEqual(data.checks,permissions(role))
  for(const k of Object.keys(data.checks)) assert.equal(data.control[k],'allowed')
  const log=data.linesOfProof.join('\n')
  for(const match of ['Landlock ruleset built','skipped:0','compat:HardRequirement','PROC:LAUNCH']) assert.ok(log.includes(match),'Missing enforcement evidence '+match)
  if(mode==='publish') assert.equal(data.event,calendarFor(role.slice(8),c))
  else assert.equal(data.event,null)
}

// Each private container gets one job's input. The other desk contains
// an inert sentinel so an access denial can still be tested against a real file.
export function payload(role,c,events,correction) {
  if(!c.privateDay)return {home:c.home,work:c.work,events,correction}
  const data={home:{'inbox.txt':'control'},work:{'release.txt':'control'}}
  if(role==='home'||role==='work'){
    data.files=true
    // Whitelist the files before the fixture is written or mounted.
    assert.deepEqual(Object.keys(c[role]).sort(),[...inputs[role]].sort())
    data[role]=Object.fromEntries(inputs[role].map(name=>[name,c[role][name]]))
    if(correction)data[role][role==='home'?'diary.txt':'handbook.txt']+=' '+correction
  }else{
    const side=role.slice(8)
    assert.ok(['home','work'].includes(side)&&events[side])
    data.events={[side]:{...events[side],date:c.day,stamp:c.stamp}}
  }
  return data
}
export async function room(dir,role,mode,c,events,correction='',mask=null,observe) {
  const template=readFileSync(new URL('landlock.yaml',base),'utf8')
  const comparing=['compare-folder','compare-files','compare-minimal'].includes(mode)
  if(comparing)assert.ok(role==='work'&&mask===null)
  if(comparing){
    assert.deepEqual(c,comparisonCase())
    assert.equal(events,undefined)
    assert.equal(correction,'')
  }
  const policy=comparing?comparisonPolicy(template,mode.slice(8)):mask===null?renderPolicy(template,role,c.privateDay):keyPolicy(template,mask)
  if(mask!==null) assert.ok(role==='publish-work' && mode==='experiment')
  for(const name of ['guest.mjs','guest-model.mjs','desk.mjs','plan.mjs']) copyFileSync(new URL(name,base),join(dir,name))
  writeFileSync(join(dir,'policy.yaml'),policy)
  writeFileSync(join(dir,'fixture.json'),JSON.stringify(payload(role,c,events,correction)))
  const args=['run','--pull=never','--rm','-i','--network','none','--pids-limit','160','--memory','1800m',
    '--platform','linux/amd64','--mount','type=bind,source='+dir+',target=/kit,readonly',runtimeId(),'node','/kit/guest.mjs',role,mode]
  const child=spawn('docker',args,{windowsHide:true,timeout:410000})
  const closed=new Promise((resolve,reject)=>{child.once('close',resolve);child.once('error',reject)})
  let err='',data,requests=0
  const trace={inferences:0,reads:[],forbidden:role==='work'?/Juniper School|Parent chat|pupils|route\.txt|inbox\.txt|bus time/i:/Orchard build|handbook\.txt|release\.txt|final check originally/i}
  if(c.privateDay&&mode==='investigate'){
    trace.prefix='/desk/'+role+'/'
    trace.desk=role
  }
  if(comparing)trace.tools=[]
  child.stderr.on('data',b=>err=(err+b).slice(-2400))
  child.stdin.on('error',()=>{})
  try {
    for await(const line of createInterface({input:child.stdout})){
      const msg=JSON.parse(line)
      if(msg.result) {data=msg.result;continue}
      if(msg.baseline===true&&(trace.prefix||comparing)){
        observe?.({desk:role,baseline:true})
        continue
      }
      assert.ok((mode==='investigate'||comparing) && ++requests<=32)
      const reply=await infer(msg,trace,observe)
      child.stdin.write(JSON.stringify(reply)+'\n')
    }
    if(await closed!==0 || !data) throw Error('No verified '+role+' run. '+err)
    if(mode==='experiment'){
      const row={mask,checks:data.checks,linesOfProof:data.linesOfProof,result:data.agent.result,policy:hash(policy)}
      const verdict=evaluateMask(row)
      assert.equal(data.event,verdict.written?calendarFor('work',c):null)
      if(verdict.written) row.sha256=hash(data.event)
      return row
    }
    validate(data,role,mode,c)
    delete trace.forbidden
    delete trace.prefix
    delete trace.desk
    if(mode==='investigate'||comparing){
      assert.ok(trace.inferences>0)
      assert.deepEqual([...trace.reads].sort(),Object.keys(c[role]).sort())
    }
    return {...data,trace,policy:hash(policy),engine:'NVIDIA OpenShell '+tag}
  }finally{
    child.stdin.end()
    if(child.exitCode===null) child.kill()
  }
}
// Separate, disposable policy experiment. The writer receives a synthetic
// approval for only this trial. No active plan, decision or file is shared.
export async function trial(mask) {
  assert.ok(Number.isInteger(mask)&&mask>=0&&mask<32)
  const c=scenario(20)
  const events={home:c.plan.busy,work:c.plan.after}
  return withKit(dir=>room(dir,'publish-work','experiment',c,events,'',mask))
}
export async function withKit(fn){
  const dir=mkdtempSync(join(tmpdir(),'snow-day-'))
  try {installSupervisor(dir);return await fn(dir)}
  finally {rmSync(dir,{recursive:true,force:true,maxRetries:4})}
}
