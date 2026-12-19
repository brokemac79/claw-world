// Minimal install entry point, from a checked out / extracted private copy.
import {existsSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {parseArgs} from 'node:util'
const root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)
const {values}=parseArgs({options:{keys:{type:'boolean'},live:{type:'boolean'},check:{type:'boolean'}}})
function command(cmd,args,opts={}) {
  const r=spawnSync(cmd,args,{stdio:'inherit',windowsHide:true,...opts})
  if(r.status!==0)throw Error('Could not complete '+args[0]+'. See the message above.')
}
function install(dir,deps){
  if(deps.every(dep=>existsSync(join(dir,'node_modules',dep,'package.json'))))return
  // A populated workspace belongs to the owner. Never replace it to build a demo.
  if(existsSync(join(dir,'node_modules')))throw Error('Incomplete dependencies. Use a fresh copy to preserve this install.')
  const args=['ci','--ignore-scripts','--no-fund','--no-audit']
  const bundled=join(dirname(process.execPath),'node_modules/npm/bin/npm-cli.js')
  if(existsSync(bundled))command(process.execPath,[bundled,...args],{cwd:dir})
  else if(process.platform==='win32')command('cmd.exe',['/d','/s','/c','npm.cmd ci --ignore-scripts --no-fund --no-audit'],{cwd:dir})
  else command('npm',args,{cwd:dir})
}
async function launch(){
  if(Number(process.versions.node.split('.')[0])<24)throw Error('Use Node 24 or newer.')
  if(values.live && values.keys)throw Error('Choose --live or --keys.')
  if(values.live||values.keys) {
    const info=spawnSync('docker',['info','--format','{{.OSType}}'],{encoding:'utf8',windowsHide:true})
    if(info.status!==0 || info.stdout.trim()!=='linux')throw Error('Snow Day live needs Docker running Linux containers.')
  }
  if(values.live){
    const res=await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(4000),redirect:'error'}).catch(()=>null)
    if(!res?.ok || !(await res.json()).models?.some(m=>m.name==='qwen3.5:9b'))throw Error('Need an existing local Ollama with qwen3.5:9b. No model download attempted.')
  }
  if(values.check){console.log('Local prerequisite check passed.');return}
  install(root,['esbuild','ical.js'])
  install(join(root,'hq'),['three','@fontsource-variable/dm-sans','@fontsource-variable/space-grotesk'])
  command(process.execPath,['scripts/showroom.mjs'])
  if(values.live||values.keys) {
    const {image}=await import('../snow-day/run-room.mjs')
    command('docker',['build','--platform','linux/amd64','--tag',image,'snow-day/runtime'])
    const {serve}=await import('../snow-day/live.mjs')
    const {url,token,server}=await serve({keysOnly:!!values.keys})
    console.log('Open on this computer only. Keep the temporary link private.\n'+url+'/#'+token)
    console.log('Ctrl+C stops the rehearsal. The link expires in one hour.')
    setTimeout(()=>server.close(),3600000).unref()
  } else {
    const {snowPage}=await import('./snow.mjs')
    const {writeFile}=await import('node:fs/promises')
    const target=resolve('screens/Claw-World-Snow-Day.html')
    await writeFile(target,await snowPage())
    console.log('Open Snow Day offline in your browser.\n'+pathToFileURL(target))
  }
}
launch().catch(e=>{console.error(e.message);process.exitCode=1})
