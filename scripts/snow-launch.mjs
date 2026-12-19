// Minimal install entry point, from a checked out / extracted private copy.
import {existsSync,readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
const cwd=process.cwd(),root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)
const {values}=parseArgs({options:{keys:{type:'boolean'},live:{type:'boolean'},audit:{type:'boolean'},check:{type:'boolean'},
  today:{type:'string'},draft:{type:'string'},date:{type:'string'},pickup:{type:'string'},walk:{type:'string'},
  earliest:{type:'string'},deadline:{type:'string'},
  release:{type:'string'},base:{type:'string'},light:{type:'boolean'}}})
function command(cmd,args,opts={}) {
  const r=spawnSync(cmd,args,{stdio:'inherit',windowsHide:true,...opts})
  if(r.status!==0)throw Error('Could not complete '+args[0]+'. See the message above.')
}
function install(dir){
  const read=f=>JSON.parse(readFileSync(join(dir,f),'utf8'))
  const deps=Object.keys(read('package.json').dependencies)
  const locked=read('package-lock.json').packages
  const current=()=>deps.every(dep=>{
    const key='node_modules/'+dep
    try{return read(key+'/package.json').version===locked[key].version}catch{return false}
  })
  if(current())return
  // A populated workspace belongs to the owner. Never replace it to build a demo.
  if(existsSync(join(dir,'node_modules')))throw Error('Installed dependencies differ from the lockfile. Build from a fresh copy to preserve the existing install.')
  const args=['ci','--omit=dev','--include=optional','--ignore-scripts','--no-fund','--no-audit']
  const bundled=join(dirname(process.execPath),'node_modules/npm/bin/npm-cli.js')
  if(existsSync(bundled))command(process.execPath,[bundled,...args],{cwd:dir})
  else if(process.platform==='win32')command('cmd.exe',['/d','/s','/c','npm.cmd ci --omit=dev --include=optional --ignore-scripts --no-fund --no-audit'],{cwd:dir})
  else command('npm',args,{cwd:dir})
  if(!current())throw Error('Installed dependencies do not match the lockfile.')
}
async function launch(){
  if(Number(process.versions.node.split('.')[0])<24)throw Error('Use Node 24 or newer.')
  if(values.audit&&Object.keys(values).some(k=>!['audit','live','check'].includes(k)))throw Error('Use --audit alone for the writer or add --live for two OpenClaw runs. No personal inputs are accepted.')
  if([values.live,values.keys,values.release!==undefined,values.today!==undefined,values.draft!==undefined].filter(Boolean).length>1)throw Error('Choose --live, --keys, --today <folder>, --draft <folder> or --release <folder>.')
  if(values.light&&(values.live||values.keys||values.release||values.today||values.draft))throw Error('Use --light by itself to build the smaller offline edition.')
  if(values.release===''||values.today===''||values.draft===''||(!values.release&&!values.today&&!values.draft&&values.base!==undefined))throw Error('Use --release <folder>, --draft <folder> or --today <folder> with an optional --base <full commit ID>.')
  let counts,owner
  if(values.today||values.draft){
    const {revision}=await import('../snow-day/release.mjs')
    const {preferences}=await import('../snow-day/day-plan.mjs')
    const dir=resolve(cwd,values.today??values.draft),base=values.base
    const t=new Date()
    const local=new Date(t.getTime()-60000*t.getTimezoneOffset()).toISOString().slice(0,10)
    const settings=preferences({date:values.date??local,pickup:values.pickup??'14:30',walk:Number(values.walk??20),
      earliest:values.earliest??'09:00',deadline:values.deadline??'15:00'})
    owner={dir,base,initial:revision(dir,base),settings}
    counts=owner.initial.counts
    console.log('Planning from committed changes only. Review all times on the private page before continuing.')
  }else if(['date','pickup','walk','earliest','deadline'].some(k=>values[k]!==undefined))throw Error('Day and time options require --today <folder> or --draft <folder>.')
  if(values.draft){
    // An explicit offline request. Never fall through to this mode on a
    // failed live check, and never include a revision ID or raw path.
    if(values.check){console.log('Local prerequisite check passed. Offline draft only.');return}
    install(root)
    const {mkdir,writeFile}=await import('node:fs/promises')
    const {dayPage}=await import('../snow-day/today.mjs')
    const {html}=await dayPage({counts,settings:owner.settings})
    await mkdir('screens',{recursive:true})
    const target=resolve('screens/Claw-World-Draft-'+Date.now()+'.html')
    await writeFile(target,html,{flag:'wx',mode:0o600})
    console.log('Private offline draft. Contains the supplied times and a snapshot of Git category counts. No agent, OpenShell or calendar connection.\n'+pathToFileURL(target))
    return
  }
  if(values.release){
    const {changes}=await import('../snow-day/release.mjs')
    counts=changes(resolve(cwd,values.release),values.base)
    const {estimate}=await import('../snow-day/change-set.mjs')
    console.log('Committed paths only. Uncommitted files are ignored.\n'+estimate(counts).summary)
  }
  const sandbox=values.live||values.keys||values.audit||!!counts
  if(sandbox) {
    const tools=process.env.SAFE_DELIVERY_CACHE?['tar']:['curl','tar']
    for(const tool of tools){
      const found=spawnSync(tool,['--version'],{stdio:'ignore',windowsHide:true})
      if(found.status!==0)throw Error('Need '+tool+' to prepare the verified NVIDIA OpenShell runtime.')
    }
    const info=spawnSync('docker',['info','--format','{{.OSType}}'],{encoding:'utf8',windowsHide:true})
    if(info.status!==0 || info.stdout.trim()!=='linux')throw Error('Snow Day live needs Docker running Linux containers.')
  }
  if(values.live||counts){
    const res=await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(4000),redirect:'error'}).catch(()=>null)
    if(!res?.ok || !(await res.json()).models?.some(m=>m.name==='qwen3.5:9b'))throw Error('Need an existing local Ollama with qwen3.5:9b. No model download attempted.')
  }
  if(values.check){console.log('Local prerequisite check passed.');return}
  // The single report uses only Node builtins. No UI package install or local server.
  if(!values.audit)install(root)
  if(!owner&&!values.audit){
    install(join(root,'hq'))
    command(process.execPath,['scripts/showroom.mjs'])
  }
  if(sandbox) {
    const {buildRuntime,trial}=await import('../snow-day/run-room.mjs')
    try{buildRuntime()}catch{throw Error('Could not build and identify the local OpenClaw image. Check the Docker output above.')}
    // Test enforcement before offering any page or sending data to a model.
    // Mask zero cannot read a decision or write an output under OpenShell.
    console.log('Verifying NVIDIA OpenShell with an isolated permission test…')
    let first
    try{
      const {verifyTrial}=await import('../snow-day/evidence.mjs')
      first=verifyTrial(await trial(0))
    }catch(e){
      if(e.code==='ENOENT'||/checksum|Command failed: (curl|tar)\b/.test(e.message))
        throw Error('Cannot load the pinned OpenShell runtime. Check the download or the two files in SAFE_DELIVERY_CACHE.')
      throw Error('The OpenShell permission test failed. Check Docker file sharing and Linux Landlock support. No model run started.')
    }
    console.log('OpenShell ready. All nine access probes denied as expected with no desk permissions.')
    if(values.audit){
      const {runAudit}=await import('../snow-day/audit.mjs')
      let file
      try{file=await runAudit(first,!!values.live)}
      catch{throw Error('Audit incomplete. Review the last step above, Docker and available disk space. No verified report issued.')}
      console.log('Offline report · fictional inputs only\n'+pathToFileURL(file))
      return
    }
    if(owner){
      const {serveDay}=await import('../snow-day/today.mjs')
      const {url,token}=await serveDay(owner)
      console.log('Open on this computer only. Keep the complete temporary link private.\n'+url+'/#'+token)
      console.log('No calendar connection or deployment. Ctrl+C stops the planner. The link expires in one hour.')
      return
    }
    if(counts){
      const {review}=await import('../snow-day/release.mjs')
      const {snowPage}=await import('./snow.mjs')
      const {writeFile}=await import('node:fs/promises')
      console.log('OpenClaw is classifying the counts in NVIDIA OpenShell. Your checkout stays outside the container.')
      const release=await review(counts)
      const target=resolve('screens/Claw-World-Release-'+Date.now()+'.html')
      await writeFile(target,await snowPage({release,preview:true}),{flag:'wx',mode:0o600})
      console.log('Proposed '+release.check+' check · '+release.minutes+' minutes. No checks run or events created.\nOpen privately on this computer.\n'+pathToFileURL(target))
      return
    }
    const {serve}=await import('../snow-day/live.mjs')
    const {url,token,server}=await serve({keysOnly:!!values.keys})
    console.log('Open on this computer only. Keep the temporary link private.\n'+url+'/#'+token)
    console.log('Ctrl+C stops the rehearsal. The link expires in one hour.')
    setTimeout(()=>server.close(),3600000).unref()
  } else {
    const {snowPage}=await import('./snow.mjs')
    const {writeFile}=await import('node:fs/promises')
    const target=resolve(values.light?'screens/Claw-World-Play.html':'screens/Claw-World-Snow-Day.html')
    await writeFile(target,await snowPage({preview:!!values.light}))
    console.log('Open Snow Day offline in your browser'+(values.light?' (no video)':'')+'.\n'+pathToFileURL(target))
  }
}
launch().catch(e=>{console.error(e.message);process.exitCode=1})
