// Claw World V7 connector · Node 22+ · outbound only · no npm or plugin permissions
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {chmodSync,copyFileSync,existsSync,mkdirSync,readFileSync,renameSync,statSync,unlinkSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {homedir} from 'node:os'
import {join} from 'node:path'
import {createInterface} from 'node:readline/promises'
import {Writable} from 'node:stream'
const self=fileURLToPath(import.meta.url)
const cfg=process.env.XDG_CONFIG_HOME||join(homedir(),'.config'),dir=join(cfg,'claw-world-beacon')
const file=join(dir,'pair.json'),bin=join(dir,'beacon.mjs')
const service='claw-world-beacon.service',unit=join(cfg,'systemd/user',service)
const signature='# Claw World V7 · opt-in presence'
const execute=promisify(execFile)
const ctl=(...args)=>execute('systemctl',['--user',...args],{timeout:15000})
export const interval=15*60*1000
function check(origin,token){
 const url=new URL(origin)
 if(url.origin!==origin||!['https:','http:'].includes(url.protocol)||(url.protocol==='http:'&&!['127.0.0.1','localhost'].includes(url.hostname)))throw Error('Use HTTPS or a loopback origin')
 if(token!==undefined&&!/^[A-Za-z0-9_-]{43}$/.test(token))throw Error('Invalid credential')
}
export async function exchange(origin,code,request=fetch){
 check(origin)
 const response=await request(origin+'/api/exchange',{method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
  headers:{'Content-Type':'application/json'},body:JSON.stringify({code})})
 if(!response.ok)throw Error('Pairing failed. Generate a new code in My HQ.')
 const data=await response.json()
 if(data.origin!==origin||typeof data.token!=='string')throw Error('Pairing origin mismatch')
 check(origin,data.token)
 return {origin,token:data.token}
}
async function device({origin,token},path,request=fetch){
 if(!token)throw Error('Missing credential')
 check(origin,token)
 return request(origin+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),headers:{Authorization:'Bearer '+token}})
}
export async function signal(pair,probe,request=fetch){
 if(!await probe())return 'silent'
 const res=await device(pair,'/api/beat',request)
 if(res.status===401)return 'disconnected'
 if(res.status===409)return 'paused'
 return res.ok?'online':'unavailable'
}
async function running(){
 try{
  // A cold CLI startup can take longer than the six-second RPC budget.
  await execute('openclaw',['gateway','status','--require-rpc','--json','--timeout','6000'],{timeout:25000,maxBuffer:1024*1024,windowsHide:true})
  return true
 }catch{return false}
}
function load(path=file){
 if(statSync(path).mode&0o077)throw Error('Private permissions required')
 return JSON.parse(readFileSync(path,'utf8'))
}
async function ask(){
 let text=''
 if(process.stdin.isTTY){
  process.stdout.write('One-time pairing code (hidden): ')
  const io=createInterface({input:process.stdin,terminal:true,output:new Writable({write(_chunk,_enc,cb){cb()}})})
  try{text=await io.question('')}finally{io.close();process.stdout.write('\n')}
 }else{
  for await(const part of process.stdin){text+=part;if(text.length>64)throw Error('Code too long')}
 }
 return text.trim().toUpperCase()
}
function managed(){
 if(!existsSync(unit))return false
 if(!readFileSync(unit,'utf8').startsWith(signature+'\n'))throw Error('Unexpected unit; refusing changes')
 return true
}
async function main(){
 process.umask(0o077)
 const [cmd,arg]=process.argv.slice(2)
 if(cmd==='pair'){
  check(arg)
  if(existsSync(file))throw Error('Already paired. Uninstall first.')
  mkdirSync(dir,{recursive:true,mode:0o700});chmodSync(dir,0o700)
  const pair=await exchange(arg,await ask())
  writeFileSync(file,JSON.stringify(pair),{flag:'wx',mode:0o600})
  console.log('Paired. Use run (foreground) or install (Linux user service).')
 }else if(cmd==='install'){
  load()
  if(process.platform!=='linux'||managed())throw Error('Linux user service required, or already installed.')
  if(!/^\/[\w/.-]+$/.test(process.execPath))throw Error('Use foreground mode')
  await ctl('show','-p','Version')
  mkdirSync(join(cfg,'systemd/user'),{recursive:true,mode:0o700})
  if(self!==bin){copyFileSync(self,bin+'.new');renameSync(bin+'.new',bin)}
  writeFileSync(unit,[signature,'[Unit]','Description=Claw World opt-in presence','[Service]','Type=simple',
   'Environment=PATH=%h/.local/bin:/usr/local/bin:/usr/bin:/bin','ExecStart='+process.execPath+' %E/claw-world-beacon/beacon.mjs run',
   'UMask=0077','NoNewPrivileges=true','Restart=on-failure','RestartSec=60','[Install]','WantedBy=default.target',''].join('\n'),{flag:'wx'})
  await ctl('daemon-reload');await ctl('enable','--now',service)
  console.log('Started. My HQ → Pause hides presence immediately.')
 }else if(cmd==='pause'||cmd==='resume'||cmd==='status'){
  if(!managed())throw Error('No managed service')
  if(cmd==='status')console.log((await ctl('show','-p','ActiveState','--value',service)).stdout.trim())
  else{
   await ctl(...(cmd==='pause'?['disable','--now']:['enable','--now']),service)
   console.log(cmd==='pause'?'Stopped. Use Pause in My HQ to hide the last signal immediately.':'Started.')
  }
 }else if(cmd==='uninstall'){
  if(managed()){await ctl('disable','--now',service);unlinkSync(unit);await ctl('daemon-reload')}
  if(existsSync(file)){
   try{const r=await device(load(),'/api/revoke');if(!r.ok&&r.status!==401)throw Error()}
   catch{console.warn('Offline. Disconnect in My HQ to complete revocation.')}
   unlinkSync(file)
  }
  if(existsSync(bin))unlinkSync(bin)
  console.log('Local connector removed. Stop any foreground copy.')
 }else if(cmd==='run'||cmd==='once'||arg==='--once'){
  const pair=load(arg==='--once'?cmd:file)
  let failures=0,previous
  async function run(){
   let state
   try{state=await signal(pair,running)}catch{state='unavailable'}
   if(cmd!=='run')console.log(state)
   else if(state==='disconnected')console.log('Pairing revoked. Exiting.')
   else if(state==='unavailable'&&previous!==state)console.warn('World unreachable; retrying.')
   previous=state
   if(state==='disconnected'||cmd!=='run')return
   const retry=state==='unavailable'
   failures=retry?Math.min(5,failures+1):0
   setTimeout(run,retry?Math.min(60000*2**(failures-1),interval):interval)
  }
  await run()
 }else console.log('node beacon.mjs pair ORIGIN | once | run | install | status | pause | resume | uninstall')
}
if(process.argv[1]===self)main().catch(()=>{console.error('Unable to complete. Check pairing, file permissions and local service availability.');process.exitCode=1})
