import {createServer} from 'node:http'
import {fillDay} from './day-view.mjs'
import {session,key} from './private-day.mjs'
import {dayTemplate} from '../scripts/day-template.mjs'

export async function dayPage(draft=null){
  return fillDay(await dayTemplate(!!draft),draft)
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
