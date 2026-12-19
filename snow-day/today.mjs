import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {session,key} from './private-day.mjs'
import {workTemplate} from '../scripts/work-review.mjs'

export async function dayPage(draft=null){
  const bundle=async (name,define={})=>(await build({entryPoints:['snow-day/'+name+'.js'],define,
    format:'iife',target:'es2021',minify:true,write:false,bundle:true})).outputFiles[0].text
  const worker=await bundle('import-worker')
  const script=await bundle(draft?'draft-api':'today-api',{DAY_WORKER:JSON.stringify(worker),WORK_REVIEW:JSON.stringify(await workTemplate()),
    ...(draft?{DRAFT_INPUT:JSON.stringify({counts:draft.counts,settings:draft.settings})}:{})})
  let html=(await readFile('snow-day/today.html','utf8')).replaceAll('\r\n','\n')
    .replace('<!--DAY_API-->',()=>'<script>'+script+'</script>')
  for(const f of new Set(Array.from(html.matchAll(/"art\/([a-z-]+\.(?:webp|woff2))"/g),m=>m[1]))){
    const data=await readFile('snow-day/art/'+f)
    const uri='"data:'+(f.endsWith('.woff2')?'font/woff2':'image/webp')+';base64,'+data.toString('base64')+'"'
    html=html.replaceAll('"art/'+f+'"',()=>uri)
  }
  const hashes=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g),m=>"'sha256-"+createHash('sha256').update(m[1]).digest('base64')+"'")
  assert.equal(hashes.length,2)
  const policy="default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; img-src data:; font-src data:; worker-src blob:; connect-src 'self'; style-src 'unsafe-inline'; script-src "+hashes.join(' ')
  if(draft){
    const offline=policy.replace("frame-ancestors 'none'; ","").replace("connect-src 'self'","connect-src 'none'")
    html=html.replace('<head>',()=>'<head><meta http-equiv="Content-Security-Policy" content="'+offline+'">')
    return {html,policy:offline}
  }
  return {html,policy}
}
function valid(a){
  if(!a||typeof a!=='object'||Array.isArray(a))return false
  const keys=Object.keys(a).sort().join(' ')
  if(a.op==='open')return keys==='op'
  if(a.op==='notice')return keys==='lines op walk'
  const handle=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v)
  if(a.op==='adopt')return keys==='id op'&&handle(a.id)
  if(a.op==='plan')return Object.hasOwn(a,'input')&&Object.keys(a).every(k=>
    k==='input'||k==='op'||((k==='revision'||k==='source')&&handle(a[k])))
  return a.op==='decide'&&keys==='approve id op'&&typeof a.approve==='boolean'&&handle(a.id)
}
export async function serveDay(options){
  const {html,policy}=await dayPage()
  const token=key(),desk=session(options)
  let url
  const server=createServer({requestTimeout:15000,headersTimeout:10000},async(req,res)=>{
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',policy)
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    const reject=n=>{res.writeHead(n);res.end()}
    if(!url||req.headers.host!==new URL(url).host)return reject(403)
    if(req.method==='GET'&&req.url==='/'){
      res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'})
      return res.end(html)
    }
    if(req.method!=='POST'||req.url!=='/today')return reject(404)
    if(req.headers.origin!==url||req.headers['x-day-key']!==token||req.headers['content-type']!=='application/json')return reject(403)
    const size=Number(req.headers['content-length'])
    if(!Number.isInteger(size)||size<1||size>32768)return reject(413)
    try{
      const chunks=[]
      for await(const chunk of req)chunks.push(chunk)
      const a=JSON.parse(new TextDecoder('utf8',{fatal:true}).decode(Buffer.concat(chunks)))
      if(!valid(a))return reject(400)
      res.writeHead(200,{'Content-Type':'application/x-ndjson;charset=utf-8'})
      const line=row=>JSON.stringify(row)+'\n'
      const result=await desk.action(a,phase=>res.write(line({phase})),()=>res.destroyed)
      res.end(line({result}))
    }catch{
      if(!res.headersSent)return reject(400)
      res.end()
    }
  })
  function close(){
    desk.close()
    server.close()
    server.closeAllConnections()
  }
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  url='http://127.0.0.1:'+server.address().port
  const stop=setTimeout(close,3600000).unref()
  server.on('close',()=>{clearTimeout(stop);desk.close()})
  return {url,token,close}
}
