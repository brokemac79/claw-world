// Minimal install entry point, from a checked out / extracted private copy.
import {existsSync,readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
const cwd=process.cwd(),root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)
const {values}=parseArgs({options:{keys:{type:'boolean'},live:{type:'boolean'},check:{type:'boolean'},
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
  if([values.live,values.keys,values.release!==undefined].filter(Boolean).length>1)throw Error('Choose --live, --keys or --release <folder>.')
  if(values.light&&(values.live||values.keys||values.release))throw Error('Use --light by itself to build the smaller offline edition.')
  if(values.release===''||(!values.release&&values.base!==undefined))throw Error('Use --release <folder> with an optional --base <full commit ID>.')
  let counts
  if(values.release){
    const {changes}=await import('../snow-day/release.mjs')
    counts=changes(resolve(cwd,values.release),values.base)
    const {estimate}=await import('../snow-day/change-set.mjs')
    console.log('Committed paths only. Uncommitted files are ignored.\n'+estimate(counts).summary)
  }
  if(values.live||values.keys||counts) {
    const info=spawnSync('docker',['info','--format','{{.OSType}}'],{encoding:'utf8',windowsHide:true})
    if(info.status!==0 || info.stdout.trim()!=='linux')throw Error('Snow Day live needs Docker running Linux containers.')
  }
  if(values.live||counts){
    const res=await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(4000),redirect:'error'}).catch(()=>null)
    if(!res?.ok || !(await res.json()).models?.some(m=>m.name==='qwen3.5:9b'))throw Error('Need an existing local Ollama with qwen3.5:9b. No model download attempted.')
  }
  if(values.check){console.log('Local prerequisite check passed.');return}
  install(root)
  install(join(root,'hq'))
  command(process.execPath,['scripts/showroom.mjs'])
  if(values.live||values.keys||counts) {
    const {image}=await import('../snow-day/run-room.mjs')
    command('docker',['build','--platform','linux/amd64','--tag',image,'snow-day/runtime'])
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
