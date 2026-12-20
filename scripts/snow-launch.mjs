// Minimal install entry point, from a checked out / extracted private copy.
import {existsSync,readFileSync,realpathSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve,dirname,join,relative,isAbsolute,sep} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
import {packed} from './day-template.mjs'
const cwd=process.cwd(),root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)
const {values}=parseArgs({options:{keys:{type:'boolean'},live:{type:'boolean'},audit:{type:'boolean'},replay:{type:'boolean'},check:{type:'boolean'},
  pr:{type:'string'},today:{type:'string'},draft:{type:'string'},date:{type:'string'},pickup:{type:'string'},walk:{type:'string'},
  earliest:{type:'string'},deadline:{type:'string'},
  release:{type:'string'},base:{type:'string'},light:{type:'boolean'},tour:{type:'boolean'},living:{type:'boolean'}}})
function command(cmd,args,opts={}) {
  const installing=(values.tour||values.living) && opts.cwd
  const r=spawnSync(cmd,args,{stdio:installing?['ignore','ignore','inherit']:'inherit',windowsHide:true,...opts})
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
  if(values.replay&&(packed||!values.audit||!values.live))
    throw Error('Use --audit --live --replay together from the full repository. A saved report only needs scripts/replay-audit.mjs.')
  if(values.tour){
    if(packed)throw Error('The full offline tour needs the main repository.')
    if(Object.keys(values).length!==1)throw Error('Use --tour by itself. No personal settings are needed.')
    install(root)
    install(join(root,'hq'))
    command(process.execPath,['scripts/tour.mjs','--film','--fresh'])
    return
  }
  if(values.living){
    if(packed||Object.keys(values).length!==1)throw Error('Use --living by itself in the full repository.')
    install(root)
    command(process.execPath,['scripts/living.mjs'])
    return
  }
  if(values.pr!==undefined){
    const options=['pr','check','date','pickup','walk','earliest','deadline']
    if(!values.pr||Object.keys(values).some(k=>!options.includes(k)))
      throw Error('Use --pr with one GitHub pull request URL and optional scheduling flags or --check.')
  }
  if(packed&&!values.audit&&!values.today&&!values.draft&&!values.pr)
    throw Error('This private kit supports --draft <folder>, --today <folder>, --pr <URL> and --audit with optional --live. For the full city use the main repository.')
  if(values.audit&&Object.keys(values).some(k=>!['audit','live','check','replay'].includes(k)))throw Error('Use --audit alone for the writer or add --live for three OpenClaw runs. No personal inputs are accepted.')
  if([values.live,values.keys,values.release!==undefined,values.today!==undefined,values.draft!==undefined].filter(Boolean).length>1)throw Error('Choose --live, --keys, --today <folder>, --draft <folder> or --release <folder>.')
  if(values.light&&(values.live||values.keys||values.release||values.today||values.draft))throw Error('Use --light by itself to build the smaller offline edition.')
  if(values.release===''||values.today===''||values.draft===''||(!values.release&&!values.today&&!values.draft&&values.base!==undefined))throw Error('Use --release <folder>, --draft <folder> or --today <folder> with an optional --base <full commit ID>.')
  let counts,owner
  if(values.pr){
    const {dayDefaults}=await import('../snow-day/git-day.mjs')
    const {pullReader}=await import('../snow-day/github-pr.mjs')
    const settings=dayDefaults(values)
    const read=pullReader(values.pr)
    console.log('Using existing gh access for this pull request. Reading revisions and changed paths only.')
    const initial=await read()
    owner={read,initial,settings,pull:true}
    counts=initial.counts
    console.log((initial.draft?'Draft':'Open')+' PR · '+initial.total+' changed files. GitHub will be checked again during planning and approval. No checkout or GitHub changes.')
  }else if(values.today||values.draft){
    const {readDay}=await import('../snow-day/git-day.mjs')
    owner=readDay(values,cwd)
    if(packed){
      // Keep the private output and the kit out of the project being reviewed.
      const rel=relative(realpathSync(owner.dir),realpathSync(root))
      if(!isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+sep))
        throw Error('Extract the private kit outside the Git project you want to review.')
    }
    counts=owner.initial.counts
    console.log('Planning from committed changes only. Review all times on the private page before continuing.')
  }else if(['date','pickup','walk','earliest','deadline'].some(k=>values[k]!==undefined))throw Error('Day and time options require --today <folder> or --draft <folder>.')
  if(values.draft){
    // An explicit offline request. Never fall through to this mode on a
    // failed live check, and never include a revision ID or raw path.
    if(values.check){console.log('Local prerequisite check passed. Offline draft only.');return}
    if(!packed)install(root)
    const {mkdir,writeFile}=await import('node:fs/promises')
    const {dayPage}=await import('../snow-day/today.mjs')
    const {html}=await dayPage({counts,settings:owner.settings})
    await mkdir('screens',{recursive:true})
    const target=resolve('screens/Claw-World-Draft-'+Date.now()+'.html')
    await writeFile(target,html,{flag:'wx',mode:0o600})
    console.log('Private offline draft. Contains the supplied times and a snapshot of Git category counts. No agent, OpenShell or calendar connection.\nKeep this file here, outside the target project. Return this exact link privately.\n'+pathToFileURL(target))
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
  // Resolve the replay viewer before starting any trials. Keep --audit
  // without the replay flag usable in the small kit without npm.
  let buildPair
  if(values.replay){
    install(root)
    install(join(root,'hq'))
    buildPair=(await import('./replay-audit.mjs')).buildPair
  }
  // The single report uses only Node builtins. No UI package install or local server.
  if(!packed&&!values.audit)install(root)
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
      if(values.replay){
        let replay
        try{replay=await buildPair(file)}
        catch{
          console.error('Trials finished. Keep this report for separate verification or recovery.\n'+pathToFileURL(file))
          throw Error('Could not verify a matching replay. Check disk space and the viewer dependencies. Use scripts/replay-audit.mjs with the saved report to try again without new trials.')
        }
        console.log('PASS  Both files match these 35 trials and this build. Origin is not authenticated.')
        console.log(JSON.stringify({
          replay:pathToFileURL(replay).href,report:pathToFileURL(file).href,
          first:'Open the replay and choose Replay these runs in HQ. Try the folder, three files, then two.',
          inputs:'fictional',writerPolicies:32,openClawRuns:3,source:'fresh',pairChecked:true
        }))
        return
      }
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
