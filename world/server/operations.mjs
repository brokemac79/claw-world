// Only errors explicitly raised by World may cross the response boundary.
export class WorldError extends Error {
 constructor(status,message){super(message);this.status=status}
}
export function fail(status,message){throw new WorldError(status,message)}
export function json(body,status=200){
 const headers={'cache-control':'private, no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'}
 if(status===429)headers['retry-after']='60'
 return Response.json(body,{status,headers})
}

// Keep the original array format. The client follows the response header.
// The public directory seeks by plot; private report pages use numeric offsets
// so neither a subject ID nor a reporter ID ever leaves the Worker.
export const pageSize=100
export function page(rows,map=x=>x,offset=null,envelope=x=>x){
 const items=rows.slice(0,pageSize).map(map)
 const res=json(envelope(items))
 if(rows.length>pageSize)res.headers.set('X-World-Next',offset===null?items.at(-1).plot:String(offset+pageSize))
 return res
}
export function reportOffset(url){
 const raw=url.searchParams.get('after')??'0'
 if(!/^\d{1,7}$/.test(raw))fail(400,'Invalid page')
 return Number(raw)
}

// Never log raw URLs, paths, headers, errors, identities, SQL, request or response bodies.
const groups=new Map(Object.entries({
 '/api/me':'session','/api/directory':'directory','/api/ready':'ready','/api/wire':'wire',
 '/auth/github':'login','/auth/callback':'callback','/api/beat':'signal',
 '/api/exchange':'exchange','/api/revoke':'revoke','/api/review':'moderation',
 '/api/moderate':'moderation','/api/report':'moderation'
}))
const outcomes=new Set(['/#mine','/#failed','/#expired','/#cancelled','/#denied'])
export async function serve(handle,req,env,ctx){
 const start=Date.now(),path=new URL(req.url).pathname
 let res
 try{res=await handle(req,env,ctx)}
 catch(e){
  res=e instanceof WorldError?json({error:e.message},e.status):json({error:'Service unavailable'},503)
 }
 if(env.WORLD_DIAGNOSTICS==='1'&&(path.startsWith('/api/')||path.startsWith('/auth/'))){
  const route=groups.get(path)||'other'
  const target=res.headers.get('location')
  const outcome=route==='wire'?res.headers.get('X-World-Wire'):route==='callback'&&outcomes.has(target)?target.slice(2):undefined
  console.log(JSON.stringify({event:'world',route,status:res.status,ms:Date.now()-start,outcome}))
 }
 return res
}

// Check the stream, not just Content-Length: providers may send compressed or chunked data.
export async function boundedText(res,maxBytes){
 if(!res.ok||!res.body)throw Error('Upstream unavailable')
 const decoder=new TextDecoder('utf-8',{fatal:true})
 let text='',size=0
 for await(const part of res.body){
  size+=part.byteLength
  if(size>maxBytes)throw Error('Upstream response too large')
  text+=decoder.decode(part,{stream:true})
 }
 return text+decoder.decode()
}
