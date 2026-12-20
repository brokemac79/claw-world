// Optional, local rehearsal only. One owner, one active fictional plan, no
// arbitrary inputs, commands, hosted providers, remote listeners or file paths.
import {createServer} from 'node:http'
import {createReadStream,statSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {parseArgs} from 'node:util'
import {snowPage} from '../scripts/snow.mjs'
import {trial} from './run-room.mjs'
import {compare} from './compare.mjs'
import {rescue} from './shift.mjs'
import {walks} from './plan.mjs'
import {verifyShift,verifyTrial,verifyFourth} from './evidence.mjs'

const code=()=>randomBytes(24).toString('hex')
const films=new Map([
  ['/Claw-World-Snow-Day.mp4',new URL('snow.mp4',import.meta.url)],
  ['/Claw-World-OpenShell.mp4',new URL('lab.mp4',import.meta.url)]
])
function streamFilm(req,res,path){
  const size=statSync(path).size
  const range=req.headers.range
  const part=range?.match(/^bytes=(\d+)-(\d*)$/)
  const start=part?Number(part[1]):0
  const end=part?.[2]?Math.min(Number(part[2]),size-1):size-1
  if(range!==undefined&&(!part||start>end||!Number.isSafeInteger(start))){
    res.writeHead(416,{'Content-Range':'bytes */'+size})
    return res.end()
  }
  const headers={'Content-Type':'video/mp4','Content-Length':end-start+1,'Accept-Ranges':'bytes'}
  if(part)headers['Content-Range']='bytes '+start+'-'+end+'/'+size
  res.writeHead(part?206:200,headers)
  if(req.method==='HEAD')return res.end()
  const file=createReadStream(path,{start,end})
  res.on('close',()=>file.destroy())
  file.on('error',()=>res.destroy())
  file.pipe(res)
}
const verifiedRescue=async options=>verifyShift(await rescue(options))
const verifiedTrial=async mask=>verifyTrial(await trial(mask))
const verifiedComparison=async (scope,observe)=>verifyFourth(scope,await compare(scope,observe))

// Only a fixed control flag and four ordered dispositions can be streamed.
// Keep the previous result separate until the complete fresh receipt verifies.
async function watchReads(res,scope,demonstrate){
  let last='',control=false
  const send=event=>{
    if(!res.destroyed)res.write(JSON.stringify(event)+'\n')
  }
  res.writeHead(200,{'Content-Type':'application/x-ndjson','X-Accel-Buffering':'no'})
  send({stage:'starting'})
  const observe=event=>{
    if(event?.baseline===true&&!control){
      control=true
      send({stage:'control'})
    }
    const replies=event?.replies
    if(control&&typeof replies==='string'&&/^[RD]{1,4}$/.test(replies)&&
       replies.length>last.length&&replies.startsWith(last)){
      last=replies
      send({stage:'observed',replies})
    }
  }
  try{
    const row=verifyFourth(scope,await demonstrate(scope,observe))
    const replies=row.trace.tools.map(t=>t.denied?'D':'R').join('')
    if(!control||last!==replies)send({stage:'rejected'})
    else send({stage:'verified',row})
  }catch(error){
    send({stage:error?.code==='ERR_ASSERTION'?'rejected':'stopped'})
  }finally{res.end()}
}
export function control(run=verifiedRescue, seconds=300) {
  let active=null
  function decide(job,value) {
    if(!job.confirm)return
    const {resolve,timeout}=job.confirm
    job.confirm=null
    clearTimeout(timeout)
    resolve(value)
  }
  function begin(walk,conflict) {
    if(!walks.includes(walk)||typeof conflict!=='boolean') throw Error('Invalid sample')
    if(active && !active.done) throw Error('One rehearsal is already in progress')
    const job=active={id:code(),walk,done:false,phase:'starting',steps:[],start:Date.now()}
    const progress=info=>{
      job.steps.push({phase:info.phase,sec:Math.round((Date.now()-job.start)/1000)})
      job.phase=info.phase
      if(info.phase==='review') job.preview=info
    }
    const approve=async({id})=>new Promise(resolve=>{
      const timeout=setTimeout(()=>decide(job,null),1000*seconds)
      timeout.unref()
      job.confirm={id,timeout,resolve}
    })
    job.result=Promise.resolve().then(()=>run({walk,conflict,progress,approve})).then(record=>{
      job.receipt=record
      job.phase=record.outcome
    },e=>{
      job.phase='stopped'
      console.error('Snow Day stopped. Check Docker, OpenShell and the local model.',e.message?.slice(0,190))
    }).finally(()=>{job.done=true;decide(job,null)})
    return {id:job.id}
  }
  function action(args){
    const {op,id,plan,walk,conflict}=args
    if(op==='start')return begin(walk,conflict)
    if(!active||id!==active.id) throw Error('Unknown rehearsal')
    const job=active
    if(op==='approve'||op==='decline') {
      if(!job.confirm || job.phase!=='review' || plan!==job.confirm.id)throw Error('Decision unavailable')
      job.phase='checking'
      decide(job,op==='approve'?plan:null)
      return {decision:op}
    }
    if(op!=='status') throw Error('Unknown operation')
    return {phase:job.phase,walk:job.walk,steps:job.steps,preview:job.confirm?job.preview:undefined,
      done:job.done,receipt:job.done?job.receipt:undefined}
  }
  return {action,active:()=>!!active&&!active.done,close(){if(active)decide(active,null)}}
}
export async function serve({page,run,preview=false,keysOnly=false,experiment=verifiedTrial,demonstrate=verifiedComparison}={}){
  const html=page??await snowPage({live:!keysOnly,keysOnly,preview})
  const token=code()
  const desk=control(run)
  let url,trialBusy=false
  const server=createServer(async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Referrer-Policy','no-referrer')
    const stop=n=>{res.writeHead(n);res.end()}
    if(!url||req.headers.host!==new URL(url).host)return stop(403)
    if(!page&&!preview&&films.has(req.url)&&['GET','HEAD'].includes(req.method)){
      try{return streamFilm(req,res,films.get(req.url))}
      catch{return stop(404)}
    }
    if(req.method==='GET'&&req.url==='/'){
      res.writeHead(200,{'content-type':'text/html;charset=utf-8'})
      return res.end(html)
    }
    if(req.url!=='/drill'||req.method!=='POST')return stop(404)
    if(req.headers.origin!==url||req.headers['x-snow-key']!==token||req.headers['content-type']!=='application/json')return stop(403)
    if(!Number.isInteger(Number(req.headers['content-length'])) || Number(req.headers['content-length'])>512) return stop(413)
    try {
      let source=''
      for await (const buf of req) source+=buf
      const a=JSON.parse(source)
      if(!a || typeof a!=='object' || Array.isArray(a)) return stop(400)
      const allowed={keys:['op','mask'],compare:['op','scope'],watch:['op','scope'],start:['op','walk','conflict'],status:['op','id'],approve:['op','id','plan'],decline:['op','id','plan']}
      if(typeof a.op!=='string'||!Object.hasOwn(allowed,a.op)||!Object.keys(a).every(k=>allowed[a.op].includes(k)))return stop(400)
      if(a.op==='keys'||a.op==='compare'||a.op==='watch'){
        if(a.op!=='keys'){
          if(keysOnly)return stop(403)
          if(!['folder','files','minimal'].includes(a.scope))return stop(400)
        }else if(!Number.isInteger(a.mask)||a.mask<0||a.mask>31)return stop(400)
        if(trialBusy||desk.active())return stop(409)
        trialBusy=true
        try {
          if(a.op==='watch')return await watchReads(res,a.scope,demonstrate)
          const row=a.op==='keys'?await experiment(a.mask):await demonstrate(a.scope)
          res.writeHead(200,{'content-type':'application/json'})
          return res.end(JSON.stringify(row))
        }catch(error){
          // Keep guest output, paths and raw diagnostics off the HTTP response.
          // A rejected result must never look like an occupied desk.
          if(a.op==='compare')return stop(error?.code==='ERR_ASSERTION'?422:503)
          return stop(409)
        }finally{trialBusy=false}
      }
      if(keysOnly)return stop(403)
      if(trialBusy)return stop(409)
      const reply=desk.action(a)
      res.writeHead(200,{'content-type':'application/json'})
      res.end(JSON.stringify(reply))
    }catch{return stop(409)}
  })
  server.on('close',()=>desk.close())
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  url='http://127.0.0.1:'+server.address().port
  return {server,url,token}
}
if(import.meta.main){
  parseArgs({options:{}})
  const {server,url,token}=await serve()
  console.log('Open this temporary link on this computer only. Keep it private.\n'+url+'/#'+token)
  console.log('Sample data only. Ctrl+C stops the server. This link expires in one hour.')
  setTimeout(()=>server.close(),3600000).unref()
}
