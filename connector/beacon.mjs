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
// Distributed on its own. Keep the original pairing for the default CLI.
export function slot(env){
 const profile=env.HQ_OPENCLAW_PROFILE||env.OPENCLAW_PROFILE||''
 if(profile&&!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(profile)||
    env.OPENCLAW_PROFILE&&env.OPENCLAW_PROFILE!==profile||
    profile&&['OPENCLAW_CONFIG_PATH','OPENCLAW_STATE_DIR','OPENCLAW_GATEWAY_URL','OPENCLAW_GATEWAY_PORT','OPENCLAW_HOME'].some(k=>env[k]))
   throw Error('Use a clean terminal for a named connector profile')
 const folder='claw-world-beacon'+(profile?'-'+profile:'')
 return {profile,folder,service:folder+'.service',prefix:profile?['--profile',profile]:[]}
}
const {profile,folder,service,prefix}=slot(process.env)
const cfg=process.env.XDG_CONFIG_HOME||join(homedir(),'.config'),dir=join(cfg,folder)
const file=join(dir,'pair.json'),bin=join(dir,'beacon.mjs')
const unit=join(cfg,'systemd/user',service)
const signature='# Claw World V7 · opt-in presence'
const execute=promisify(execFile)
const ctl=(...args)=>execute('systemctl',['--user',...args],{timeout:15000})
const hour=3600000
export const interval=24*hour
const queries={
 issues:'is:issue created:',closed:'is:issue is:closed closed:',prs:'is:pr created:',merges:'is:pr merged:',
 ocIssues:'org:openclaw is:issue created:',ocClosed:'org:openclaw is:issue is:closed closed:',
 ocPrs:'org:openclaw is:pr created:',ocMerges:'org:openclaw is:pr merged:'
}
const validAccount=s=>typeof s==='string'&&/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(s)
export function permission(list,account){
 const allow=list==='off'?[]:list.split(',')
 if(new Set(allow).size!==allow.length||allow.some(k=>!['jobs','runs','completed'].includes(k)&&!Object.hasOwn(queries,k)))throw Error('Unknown count')
 const github=allow.some(k=>Object.hasOwn(queries,k))
 if(github?!validAccount(account):account!==undefined)throw Error('Check GitHub account')
 return github?{allow,account}:{allow}
}
async function history(offset){
 const {stdout}=await execute('openclaw',[...prefix,'cron','runs','--all','--limit','200','--offset',String(offset),'--sort','desc','--json'],
  {timeout:25000,maxBuffer:8e6,windowsHide:true})
 return JSON.parse(stdout)
}
async function automations(read,at){
 const since=at-interval,jobs=new Set()
 let runs=0,completed=0,known=true,offset=0,total,previous=Infinity
 for(let i=0;i<4;i++){
  const data=await read(offset)
  if(!Array.isArray(data.entries)||!Number.isSafeInteger(data.total)||(i&&data.total!==total))return
  total=data.total
  for(const row of data.entries){
   if(!Number.isSafeInteger(row.ts)||row.ts>previous||typeof row.jobId!=='string'||!row.jobId)return
   previous=row.ts
   const started=row.runAtMs??row.ts
   if(!Number.isSafeInteger(started)||started>row.ts)return
   if(started>since&&started<=at){runs++;jobs.add(row.jobId)}
   if(row.ts>since&&row.ts<=at){
    if(row.status==='ok')completed++
    else if(!['error','skipped'].includes(row.status))known=false
   }
  }
  offset+=data.entries.length
  if(previous<=since||(data.hasMore===false&&offset===total))return {jobs:jobs.size,runs,...(known?{completed}:{})}
  if(!data.hasMore||!data.entries.length||data.nextOffset!==offset)return
 }
}
// No user data goes to World except locally authorised totals. Missing means unknown.
// This connector is distributed and installed as one file. Keep deferrals local
// to the public search client. The heartbeat itself must still go through.
const retrySearch=new WeakMap()
function deferSearch(res,search,at){
 const header=k=>res.headers?.get?.(k), left=header('x-ratelimit-remaining')
 const retry=header('retry-after'), reset=Number(header('x-ratelimit-reset'))*1000
 if(res.status!==403&&res.status!==429&&!retry&&(left==null||Number(left)>2))return
 const until=/^\d+$/.test(retry)?at+Number(retry)*1000:Date.parse(retry)
 retrySearch.set(search,Math.max(at+60000,Number.isSafeInteger(reset)?reset+1000:0,Number.isSafeInteger(until)?until:0))
}
export async function collect(pair,selected,{read=history,search=fetch,at=Date.now()}={}){
 const keys=(pair.allow||[]).filter(k=>selected.includes(k)),counts={}
 if(keys.some(k=>['jobs','runs','completed'].includes(k))){
  try{
   const found=await automations(read,at)
   if(found)for(const k of Object.keys(found))if(keys.includes(k))counts[k]=found[k]
  }catch{}
 }
 if(validAccount(pair.account))for(const k of keys){
  if((retrySearch.get(search)||0)>at)break
  if(!Object.hasOwn(queries,k))continue
  const span=new Date(at-interval+1000).toISOString().slice(0,19)+'Z..'+new Date(at).toISOString().slice(0,19)+'Z'
  const q='is:public author:'+pair.account+' '+queries[k]+span
  try{
   const res=await search('https://api.github.com/search/issues?'+new URLSearchParams({q,per_page:'1'}),
    {redirect:'error',signal:AbortSignal.timeout(8000),headers:{'User-Agent':'Claw-World-counts','Accept':'application/vnd.github+json'}})
   deferSearch(res,search,at)
   if(!res.ok)break
   const data=await res.json(),n=data.total_count
   if(data.incomplete_results===false&&Number.isSafeInteger(n)&&n>=0&&n<=1000000)counts[k]=n
  }catch{break}
 }
 return counts
}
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
async function device({origin,token},path,request=fetch,payload){
 if(!token)throw Error('Missing credential')
 check(origin,token)
 const headers={Authorization:'Bearer '+token}
 if(payload)headers['Content-Type']='application/json'
 return request(origin+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(8000),headers,body:payload?JSON.stringify(payload):undefined})
}
export async function signal(pair,probe,request=fetch,options={}){
 if(!await probe())return 'silent'
 const res=await device(pair,'/api/beat',request)
 if(res.status===401)return 'disconnected'
 if(res.status===409)return 'paused'
 if(!res.ok)return 'unavailable'
 const plan=await res.json()
 if(Number.isInteger(plan.hours)&&plan.hours>=1&&plan.hours<=72)options.schedule?.(plan.hours*hour)
 if(pair.allow?.length&&Array.isArray(plan.sharing)&&Number.isSafeInteger(plan.beat)){
  try{
   const counts=await collect(pair,plan.sharing,options)
   if(Object.keys(counts).length){
    const sent=await device(pair,'/api/activity',request,{beat:plan.beat,counts})
    if(!sent.ok)options.warn?.()
   }
  }catch{options.warn?.()}
 }
 return 'online'
}
async function running(){
 try{
  // A cold CLI startup can take longer than the six-second RPC budget.
  await execute('openclaw',[...prefix,'gateway','status','--require-rpc','--json','--timeout','6000'],{timeout:25000,maxBuffer:1024*1024,windowsHide:true})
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
 }else if(cmd==='counts'){
  if(process.argv.length>5)throw Error('Expected counts and optional GitHub name')
  const {origin,token}=load(),config=permission(arg,process.argv[4])
  check(origin,token)
  writeFileSync(file+'.new',JSON.stringify({origin,token,...config}),{flag:'wx',mode:0o600})
  renameSync(file+'.new',file)
  console.log('Local permissions saved. My HQ must also allow each count. Removing it there hides it immediately.')
 }else if(cmd==='install'){
  load()
  if(process.platform!=='linux'||managed())throw Error('Linux user service required, or already installed.')
  if(!/^\/[\w/.-]+$/.test(process.execPath))throw Error('Use foreground mode')
  await ctl('show','-p','Version')
  mkdirSync(join(cfg,'systemd/user'),{recursive:true,mode:0o700})
  if(self!==bin){copyFileSync(self,bin+'.new');renameSync(bin+'.new',bin)}
  writeFileSync(unit,[signature,'[Unit]','Description=Claw World opt-in presence','[Service]','Type=simple',
   'Environment=PATH=%h/.local/bin:/usr/local/bin:/usr/bin:/bin',
   ...(profile?['Environment=HQ_OPENCLAW_PROFILE='+profile]:[]),
   'ExecStart='+process.execPath+' %E/'+folder+'/beacon.mjs run',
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
  if(profile && arg==='--once')throw Error('Use once with the selected profile')
  const path=arg==='--once'?cmd:file
  const initial=load(path)
  let failures=0,previous,delay=interval
  async function run(){
   let state
   const pair=load(path),start=Date.now()
   if(pair.origin!==initial.origin||pair.token!==initial.token)return
   try{state=await signal(pair,running,fetch,{schedule:ms=>delay=ms,warn:()=>console.warn('Optional totals unavailable.')})}catch{state='unavailable'}
   if(cmd!=='run')console.log(state)
   else if(state==='disconnected')console.log('Pairing revoked. Exiting.')
   else if(state==='unavailable'&&previous!==state)console.warn('World unreachable; retrying.')
   previous=state
   if(state==='disconnected'||cmd!=='run')return
   const retry=state==='unavailable'
   failures=retry?Math.min(5,failures+1):0
   setTimeout(run,retry?Math.min(60000*2**(failures-1),delay):Math.max(60000,delay-(Date.now()-start)))
  }
  await run()
 }else console.log('node beacon.mjs pair ORIGIN | once | run | counts off | counts FIELD,FIELD [GITHUB_LOGIN] | install | status | pause | resume | uninstall')
}
if(process.argv[1]===self)main().catch(()=>{console.error('Unable to complete. Check pairing, file permissions and local service availability.');process.exitCode=1})
