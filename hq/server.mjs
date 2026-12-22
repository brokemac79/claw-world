import {discover,feeds} from './designer.mjs'
import {assets} from './atelier/assets.mjs'
import {sharedGithub, githubReader} from './github-cache.mjs'
import {channelCount, inventory, personalMode} from './inventory.mjs'
import {githubFeeds} from './personal.js'
const personal=personalMode()
const githubSource=personal==='github'?sharedGithub():null
const readRelease=githubSource?githubReader(null,githubSource.release,3600000):null
let discovered, readGithub, channels=null
let designing=false
import {reader,archive} from './ledger.mjs'
import {signals} from './signals.mjs'
import {createServer} from 'node:http'
import {execFile} from 'node:child_process'
import {isAbsolute} from 'node:path'
import {promisify} from 'node:util'
import {existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import os from 'node:os'
import {instance} from './instance.mjs'
const target=instance()
const port=Number(process.env.PORT||target.port)
const entry=process.env.HQ_OPENCLAW_ENTRY
if(entry&&(!isAbsolute(entry)||!entry.endsWith('.mjs')))throw Error('HQ_OPENCLAW_ENTRY must be an absolute path to openclaw.mjs')
const cli=async (...args)=>{
 const options={timeout:25000,maxBuffer:8e6,windowsHide:true}
 const result=await promisify(execFile)(entry?process.execPath:'openclaw',[...(entry?[entry]:[]),...target.prefix,...args,'--json'],options)
 return JSON.parse(result.stdout)
}
const hash=id=>createHash('sha256').update(String(id)).digest('hex').slice(0,12)
let state={...(target.key?{instanceKey:target.key}:{}),theme:process.env.CLAW_THEME||'Claw',jobs:[],runs:[]}
// Only ask for direct active work. Keep session keys, titles and content off the wire.
const sessionQuery='{"activeOnly":true,"excludeCron":true,"excludeSystem":true,"rowMode":"compact","limit":100,"includeDerivedTitles":false,"includeLastMessage":false,"includeActivitySummary":true}'
const activityInterval=10000, activityFresh=25000
let activity=null,reading=false,lastRead=-Infinity
// Only completed observations, never the staff objects or copies of cached data.
// Ten seconds between retained finishes bounds a rolling day to 8,640 entries.
const pulse=[]
function trimPulse(now){
 if(pulse.at(-1)?.at>now)pulse.length=0 // clock moved backwards
 let expired=0
 while(pulse[expired]?.at<=now-86400000)expired++
 if(expired)pulse.splice(0,expired)
}
function recordPulse(at){
 trimPulse(at)
 if(at-pulse.at(-1)?.at<activityInterval)pulse.pop()
 if(!activity)return pulse.push({at,unknown:true})
 const {sessions,helpers,staff,queued}=activity
 pulse.push({at,sessions,helpers,waiting:staff.filter(p=>p.waiting).length,queued})
}
// Check provenance even when an older gateway ignores the query filters.
// systemSent is also set on ordinary chats; never infer provenance from text.
function automated(row){
 const internal=/^(cron|system|heartbeat)$/i
 return /(^|:)(cron|system|heartbeat|boot|internal-session-effects)(:|$)/i.test(row.key??row.sessionId)||
  [row.kind,row.classification,row.type,row.channel,row.createdVia].some(v=>internal.test(v))||
  row.isCron===true||row.isSystem===true||row.createdActor?.type==='system'||
  (['run','internal'].includes(row.createdVia)&&row.createdActor?.type!=='human'&&
   ![row.label,row.displayName,row.subject].some(v=>typeof v==='string'&&v.trim()))
}
const statuses=new Set(['queued','running','done','failed','interrupted','killed','timeout','idle'])
function currentStamp(stamp,now){
 return stamp===undefined||(Number.isSafeInteger(stamp)&&stamp<=now+5000&&now-stamp<activityFresh)
}
async function readActivity(){
 const start=Date.now()
 if(reading||(start>=lastRead&&start-lastRead<activityInterval))return
 reading=true;lastRead=start
 try{
  const result=await cli('gateway','call','sessions.list','--params',sessionQuery)
  const rows=result.sessions,now=Date.now()
  if(!Array.isArray(rows)||rows.length>100||partialPage(result,rows.length)||
     [result.count,result.totalCount].some(n=>n!==undefined&&n!==rows.length)||
     (rows.length===100&&result.hasMore!==false&&result.totalCount===undefined&&result.total===undefined)||
     [result.partial,result.truncated,result.stale,result.incomplete].some(v=>v!==undefined&&v!==false)||
     [result.complete,result.ok].some(v=>v!==undefined&&v!==true)||result.error||
     ![start,result.ts,result.snapshotAt].every(t=>currentStamp(t,now)))throw Error('Incomplete activity')
  const seen=new Set()
  const staff=[];let sessions=0,helpers=0,queued=0
  for(const row of rows){
   if(automated(row))continue
   const key=row.key??row.sessionId
   if(typeof key!=='string'||!key.trim()||seen.has(key)||!currentStamp(row.snapshotAt,now)||
      (row.status===undefined?row.hasActiveRun===undefined:!statuses.has(row.status))||
      (row.hasActiveRun!==undefined&&typeof row.hasActiveRun!=='boolean')||
      (row.permissionModePending!==undefined&&typeof row.permissionModePending!=='boolean')||
      (row.spawnDepth!==undefined&&(!Number.isSafeInteger(row.spawnDepth)||row.spawnDepth<0)))
    throw Error('Invalid activity')
   seen.add(key)
   if(row.status==='queued'){queued++;continue}
   if(!row.hasActiveRun&&row.status!=='running')continue
   const helper=row.spawnDepth>0||row.classification==='subagent'||/(^|:)subagent:/i.test(key)
   const role=row.agentId==='codex'?'Codex':helper?'Helper':row.agentId==='main'?('Main'):'Operator'
   staff.push({agent:row.agentId,id:hash(row.key||row.sessionId),helper,role,waiting:row.permissionModePending===true,updated:Number.isFinite(row.activitySummary?.updatedAt)?row.activitySummary.updatedAt:row.lastActivityAt,model:/^[a-z0-9_.:/-]{1,72}$/i.test(row.model)?row.model:null,since:Number.isFinite(row.startedAt)?row.startedAt:null})
   if(helper)helpers++
   else sessions++
  }
  activity={sessions,helpers,queued,staff,time:now}
 }catch{activity=null}
 finally{reading=false;recordPulse(activity?.time??Date.now())}
}
async function health(){
 try{
  const result=await cli('health')
  delete state.gatewayDownAt
  return result
 }
 catch(error){
  // A CLI error or permissions problem alone is not proof of an outage.
  const check=await cli('gateway','status').catch(()=>null)
  if(check?.rpc?.ok===false&&check.port?.status==='free'){
   state.gatewayDownAt=Date.now()
   state.ok=false
  }
  else delete state.gatewayDownAt
  throw error
 }
}
let viewed=0
function normalise(x, jobs=state.jobs){
 const job=hash(x.jobId)
 return {id:hash(x.runId||x.jobId+':'+x.ts),job,agent:x.agentId,name:x.jobName||jobs.find(y=>y.id===job)?.name||'Archived job',at:x.runAtMs||x.ts,end:x.ts,duration:x.durationMs,result:x.status,delivery:x.deliveryStatus||'unknown',model:x.model}
}
const report=reader(cli,normalise)
const weeklyArchive=archive(report)
if(process.env.HQ_ARCHIVE_DIR){
 setTimeout(weeklyArchive,18000).unref()
 setInterval(weeklyArchive,6*3600000).unref()
}
// Missing pagination fields are normal on older CLIs. A full first page
// satisfies the bounded runs request, not the unbounded schedule inventory.
const runLimit=100
function partialPage(page,count,bound){
 const {offset,total,hasMore,nextOffset}=page
 if(page.partial===true||page.truncated===true||page.complete===false||
    (offset!==undefined&&offset!==0)||
    (total!==undefined&&(!Number.isSafeInteger(total)||total<count))||
    (hasMore!==undefined&&typeof hasMore!=='boolean')||
    (nextOffset!=null&&(nextOffset!==count||!count)))return true
 const more=hasMore===true||total>count||nextOffset!=null
 if(!more)return false
 return count!==bound||hasMore===false||total===count
}
async function sample(){
try{
const [h,j,r]=await Promise.all([health(),cli('cron','list'),cli('cron','runs','--all','--limit',String(runLimit))])
if(typeof h?.ok!=='boolean'||!j.jobs.every(x=>typeof x.id==='string'&&x.id.trim())||
 !r.entries.every(x=>typeof x.jobId==='string'&&x.jobId.trim()))throw Error('Invalid reading')
const jobs=j.jobs.map(({id,name,state:s={},agentId,effectiveAgentId})=>({id:hash(id),name,agent:effectiveAgentId||agentId,next:s.nextRunAtMs,active:s.runningAtMs}))
const runs=r.entries.map(x=>normalise(x,jobs))
const jobsPartial=partialPage(j,jobs.length),runsPartial=partialPage(r,runs.length,runLimit)
if(personal)channels=channelCount(h)
state={...state,jobsPartial,runsPartial,jobs,runs:runs.sort((a,b)=>b.end-a.end),ok:h.ok,gatewayDownAt:undefined,time:Date.now(),offline:false,host:{cores:os.cpus().length,load:os.loadavg()[0].toFixed(2),ram:Math.round(100*(1-os.freemem()/os.totalmem())),uptime:Math.floor(os.uptime()/3600)}}}catch{state.offline=true;console.warn('Snapshot unavailable')}
if(Date.now()-viewed<20000)setTimeout(sample,14000);else polling=false
}
const files={...assets,'/':'text/html','/state':'application/json','/pulse':'application/json'}
if(personal){
 files['/personal.js']=files['/personal-entry.js']='text/javascript'
}
async function sources(){
 const local=await feeds(process.env.HQ_FEEDS)
 if(!discovered)return local
 const info={...discovered,channels,github:readGithub?.()??null,...(readRelease?{release:readRelease()}:{})}
 const github=githubFeeds(info.github)
 if(github.length){
  const list=local.feeds||[]
  // Never displace a configured producer or invalidate its entire adapter list.
  if(list.length+github.length>64||list.some(f=>github.some(g=>f.source===g.source)))info.github=null
  else local.feeds=[...list,...github]
 }
 return {...local,personal:info}
}
// The private handover clock has no dependency on the World service or simulated streets.
for(const name of ['owner','planner','hours','globe','time'])files['/voyage/'+name+'.js']='text/javascript'
const street=existsSync(new URL('../world/client/city.js',import.meta.url))
const cityModules=['atlas','geo']
if(street){
 cityModules.push('city','sim','sky')
 files['/atelier/living.html']='text/html'
 files['/atelier/living.css']='text/css'
 for(const name of ['living','living-map','living-data'])files['/atelier/'+name+'.js']='text/javascript'
}
const cityPaths=cityModules.map(name=>'/world/client/'+name+'.js')
for(const path of cityPaths)files[path]='text/javascript'
files['/voyage/voyage.css']='text/css'
files['/voyage/hours.css']='text/css'
for(const f of ['three.module.min.js','three.core.min.js'])files['/'+f]='text/javascript'
const fonts={'/dm.woff2':'dm-sans','/space.woff2':'space-grotesk'}
for(const name of Object.keys(fonts))files[name]='font/woff2'
const routes=Object.fromEntries('upper basement roof research studio comms infrastructure power storage maintenance satellite weather overview gateway scheduler agents mailroom servers library engineering home'.split(' ').map(id=>['/'+id,'text/html']))
Object.assign(files,routes)
// Prepare a blank planner once, before listening. No HTTP request can
// supply data to this build. HQ also works from the smaller HQ-only kit.
const week = personal ? await import('../scripts/weekly.mjs').then(m=>m.privateWeek()).catch(()=>null) : null
if(week)files['/week']='text/html; charset=utf-8'
const town=personal ? await import('./town/build.mjs').then(m=>m.townPage({live:true,profile:target.key})).catch(()=>null) : null
const desk=town ? await import('./town/threads.mjs').then(m=>m.createDesk({target})) : null
if(town)files['/town']='text/html; charset=utf-8'
for(const kind of ['history','usage','quota'])files['/ledger/'+kind]='application/json'
files['/loft/shift.css']='text/css'
files['/loft/floor.mp4']='video/mp4'
files['/loft/mark.svg']='image/svg+xml'
files['/loft/loft.css']='text/css'
for(const f of ['shift','metrics','wrap','life','wings','tower','show','props','belt','kit','main','room','crew','night','fittings','sets','operations','systems','retreat','rooms','campus'])files['/loft/'+f+'.js']='text/javascript'
function asset(p){
 if(Object.hasOwn(fonts,p))return './node_modules/@fontsource-variable/'+fonts[p]+'/files/'+fonts[p]+'-latin-wght-normal.woff2'
 if(Object.hasOwn(routes,p))return './index.html'
 if(p==='/'||p==='/atelier')return './atelier/index.html'
 if(cityPaths.includes(p))return '..'+p
 return (p.startsWith('/three.')?'./node_modules/three/build':'.')+p
}
function listen(host){
const threads=desk?.route('http://'+host+':'+port)
createServer(async(req,res)=>{
const p=req.url
if(req.headers.host!==host+':'+port)return res.writeHead(403).end()
 if(p==='/threads'&&threads)return threads(req,res)
 if(p==='/discover'||p==='/design'){
  if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['x-hq-consent']!=='once'||(req.headers['sec-fetch-site']||'same-origin')!=='same-origin')return res.writeHead(403).end()
  if(designing)return res.writeHead(429).end()
  designing=true
  try{
   const result=await discover(cli,p==='/design',process.env.HQ_LOCAL_MODEL,process.env.HQ_FEEDS)
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'})
   return res.end(JSON.stringify(result))
  }catch{return res.writeHead(503).end()}finally{designing=false}
 }
 // A click in a chat opens the static shell. Its subsequent private
 // reads still have to originate in HQ. Never extend this to frames.
 const site=req.headers['sec-fetch-site']||'none'
 const handover=(p==='/atelier'||p==='/town')&&['cross-site','same-site'].includes(site)&&
   req.headers['sec-fetch-mode']==='navigate'&&req.headers['sec-fetch-dest']==='document'
 if((!['none','same-origin'].includes(site)&&!handover&&!Object.hasOwn(routes,p)&&p!=='/')||
   (req.headers.origin&&req.headers.origin!=='http://'+req.headers.host)||
   !Object.hasOwn(files,p)||req.method!=='GET')return res.writeHead(403).end()
if(p==='/town'){
 res.writeHead(200,{'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
 'Cross-Origin-Opener-Policy':'same-origin','Content-Type':files[p],'Cache-Control':'no-store',
 'x-town-pair':desk.boot,'x-town-profile':target.key||'default',
 'Content-Security-Policy':"frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'none'"})
 return res.end(town)
}
if(p==='/week'){
  res.writeHead(200,{'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'Cross-Origin-Opener-Policy':'same-origin','Content-Type':files[p],'Cache-Control':'no-store',
    'Content-Security-Policy':"frame-ancestors 'none'; base-uri 'none'; connect-src 'none'; form-action 'none'; object-src 'none'"})
  return res.end(week)
}
if(p==='/loft/floor.mp4'){
  const clip=readFileSync(new URL(asset(p),import.meta.url))
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
  const start=range?Number(range[1]):0,end=range?.[2]?Math.min(clip.length-1,Number(range[2])):clip.length-1
  if(start>end)return res.writeHead(416).end()
  if(range)res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+clip.length)
  res.writeHead(range?206:200,{'Accept-Ranges':'bytes','Content-Type':'video/mp4','Content-Length':end-start+1,'Cache-Control':'private,max-age=3600'})
  return res.end(clip.subarray(start,end+1))
 }
let payload
try{
 if(p.startsWith('/ledger/')){
  const data=p==='/ledger/history'&&process.env.HQ_ARCHIVE_DIR?await weeklyArchive():await report(p.slice(8))
  if(!data)return res.writeHead(503,{'Cache-Control':'no-store'}).end()
  payload=JSON.stringify(data)
 }else if(p==='/pulse'){
  void readActivity()
  const now=Date.now()
  trimPulse(now)
  payload=JSON.stringify({now,samples:pulse})
 }else if(p==='/state'){
  const poll=req.headers['x-town-reading']
  if(typeof poll==='string'&&/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(poll))res.setHeader('x-town-reading',poll)
  // Sample only while HQ is in use; a slow activity lookup never blocks the feed.
  viewed=Date.now();void readActivity();if(!polling){polling=true;void sample()}
  const now=Date.now()
  payload=JSON.stringify({...state,...await sources(),worldPort:/^[1-9]\d{3,4}$/.test(process.env.HQ_WORLD_PORT)?Number(process.env.HQ_WORLD_PORT):null,signals:signals(),serverTime:now,activity:activity&&now-activity.time<activityFresh?activity:null})
 }else{
  payload=readFileSync(new URL(asset(p),import.meta.url))
  if(p==='/atelier/living.html'&&target.key)payload=payload.toString().replace('<html ','<html data-hq="'+target.key+'" ')
  if(p==='/'||p==='/atelier'){
   const styles='<link rel="stylesheet" href="/voyage/voyage.css"><link rel="stylesheet" href="/voyage/hours.css">'
   let html=payload.toString().replace('</head>',styles+'</head>')
   if(town)html=html.replace('<html ','<html data-town ')
   if(street)html=html.replace('<html ','<html data-street ')
   if(week)html=html.replace('<html ','<html data-week ')
   if(target.key)html=html.replace('<html ','<html data-hq="'+target.key+'" data-label="'+target.label+'" ')
   payload=personal?html.replace('src="/atelier/app.js"','src="/personal-entry.js"')
     :html.replace('</head>','<script type="module" src="/voyage/owner.js"></script></head>')
  }
 }
}catch{
 return res.writeHead(503,{'Content-Type':'text/plain'}).end('Asset unavailable')
}
res.writeHead(200,{'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Type':files[p],'Cache-Control':(p.startsWith('/three.')||Object.hasOwn(fonts,p)||p==='/floor.png')?'private,max-age=3600':'no-store','Content-Security-Policy':"default-src 'self'; frame-ancestors 'none'; base-uri 'none'"})
res.end(payload)
}).listen(port,host,()=>{
 console.log('Local HQ: http://127.0.0.1:'+port+'/atelier · Ctrl+C to stop')
 if(personal)void inventory(cli,personal,githubSource).then(info=>{
  discovered=info
  if(githubSource)readGithub=githubReader(info.github,githubSource.counts,300000,info.github?.observed??Date.now())
 })
 void sample()
})
}
let polling=true
listen('127.0.0.1')
