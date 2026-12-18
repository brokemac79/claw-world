import {boundedText,fail,json,page,pageSize,reportOffset,serve} from './operations.mjs'
import {refresh} from './feed.mjs'
import {metrics,sample,githubMetric,installationMetrics} from '../client/highlights.js'
import {inbox,postage,postCard} from './postcards.mjs'
const maxHQs=8
const day=86400000,minute=60000
const encode=s=>new TextEncoder().encode(s)
const b64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
const random=n=>crypto.getRandomValues(new Uint8Array(n))
const key=()=>b64(random(32))
const hash=async str=>b64(await crypto.subtle.digest('SHA-256',encode(str)))
async function identity(secret,id){
 const h=await crypto.subtle.importKey('raw',encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
 return b64(await crypto.subtle.sign('HMAC',h,encode('github:'+id)))
}
async function body(req){
 if(req.headers.get('content-type')!=='application/json')fail(415,'Expected JSON')
 let raw=''
 if(req.body)for await(const bytes of req.body){
  if(bytes.length+raw.length>1024)fail(413,'Request too large')
  raw+=String.fromCharCode(...bytes)
 }
 try{
  const x=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(raw,c=>c.charCodeAt(0))))
  if(x&&Object.getPrototypeOf(x)===Object.prototype)return x
 }catch{}
 fail(400,'Invalid request')
}
function schema(data,fields=[]){
 if(Object.keys(data).length!==fields.length||fields.some(k=>!Object.hasOwn(data,k)))fail(400,'Unexpected fields')
}
const resetSharing="hours=24,schedule=24,sharing='[]',highlights=NULL"
const revoked='code=NULL,deadline=NULL,beacon=NULL,paused=0,simulated=0,lastBeat=NULL,signalConsent=NULL,'+resetSharing
const hidden=revoked+',listed=0,accepts=0,listingConsent=NULL,slot=NULL,plot=lower(hex(randomblob(12)))'
const stale='(listingConsent IS NULL OR coalesce(lastBeat,listingConsent)<=?)'
const active='listed=1 AND suspended=0 AND NOT '+stale
const ids=s=>String(s||'').split(/[, ]+/).filter(Boolean)
function presence(r,now){
 if(r.paused||!r.signalConsent||r.signalConsent>now||r.lastBeat>now||(!r.beacon&&!r.simulated))return 'private'
 if(!r.lastBeat)return 'waiting'
 const age=now-r.lastBeat
 // Use the schedule acknowledged at the last successful check, not an unsent edit.
 const due=r.schedule*60*minute+15*minute
 return age<30*minute?'online':age<due?'recent':age<7*day?'offline':'dormant'
}
export async function handle(req,env,ctx,request=fetch,now=Date.now()){
 const url=new URL(req.url),path=url.pathname,origin=url.origin,get=req.method==='GET',post=req.method==='POST'
 if(!path.startsWith('/api/')&&!path.startsWith('/auth/'))return env.ASSETS.fetch(req)
 const db=env.DB
 const probe=get&&path==='/api/ready'
 const stmt=(q,...v)=>v.length?db.prepare(q).bind(...v):db.prepare(q)
 const first=(...a)=>stmt(...a).first(),run=(...a)=>stmt(...a).run()
 const all=async(...a)=>(await stmt(...a).all()).results
 const originHeader=req.headers.get('origin')
 if(originHeader!==null&&originHeader!==origin)fail(403,'Wrong origin')
 if(!get&&!post)fail(405,'Method not allowed')
 const device=['/api/beat','/api/activity','/api/exchange','/api/revoke'].includes(path)
 if(post&&!device&&originHeader!==origin)fail(403,'Same origin required')
 if(device&&(req.headers.has('X-World-HQ')||originHeader!==null||req.headers.has('cookie')||!post))fail(403,'Connector only')
 const trial=(env.WORLD_MODE??'preview')==='preview'
 const cutoff=now-30*day
 const {WORLD_CLIENT_ID:clientId,WORLD_CLIENT_SECRET:secret,WORLD_IDENTITY_KEY:pepper,WORLD_CONTACT:contact=''}=env
 const admins=trial?[]:ids(env.WORLD_ADMIN_IDS),invites=trial?[]:ids(env.WORLD_ALLOW_IDS)
 if(!trial){
  if(env.WORLD_MODE!=='github'||env.WORLD_ORIGIN!==origin||url.protocol!=='https:'||!clientId||!secret||!contact||!/^[0-9a-f]{64}$/i.test(pepper)||
   !admins.length||![...admins,...invites].every(x=>/^[1-9]\d*$/.test(x))||
   (invites.length?env.WORLD_ACCESS==='open'||admins.some(a=>!invites.includes(a)):env.WORLD_ACCESS!=='open'))fail(503,'Registration not configured.')
  const fp=await identity(pepper,'world')
  let row=await first('SELECT fingerprint FROM identity WHERE id=1')
  if(!row&&!probe){
   await run('INSERT OR IGNORE INTO identity(id,fingerprint) SELECT 1,? WHERE NOT EXISTS (SELECT 1 FROM owners WHERE expires IS NULL)',fp)
   row=await first('SELECT fingerprint FROM identity WHERE id=1')
  }
  if(row?.fingerprint!==fp)fail(503,'Check the World identity key.')
 }
 const isAdmin=async id=>!trial&&(await Promise.all(admins.map(v=>identity(pepper,v)))).includes(id)
 if(probe){
  // No registration, fingerprint pinning, housekeeping or upstream calls on a probe.
  await first(`SELECT (SELECT coalesce(account,opened,accepts,highlights,sharing,hours,schedule) FROM owners WHERE listed=1 AND suspended=0 LIMIT 1),
   (SELECT id FROM postcards LIMIT 1),(SELECT posted FROM postage LIMIT 1),
   (SELECT sid FROM sessions LIMIT 1),(SELECT state FROM flows LIMIT 1),
   (SELECT filed FROM reports INDEXED BY reports_filed LIMIT 1),
   (SELECT n FROM limits LIMIT 1),(SELECT swept FROM wire LIMIT 1),
   (SELECT fingerprint FROM identity LIMIT 1)`)
  return json({ok:true})
 }
 // Leased housekeeping. All sensitive reads also check expiry inline.
 const init=async()=>{await run('INSERT OR IGNORE INTO wire (id) VALUES (1)')}
 let meta=await first('SELECT swept FROM wire WHERE id=1')
 if(!meta){await init();meta=await first('SELECT swept FROM wire WHERE id=1')}
 if(meta.swept<now-minute&&await first('UPDATE wire SET swept=? WHERE id=1 AND swept<? RETURNING id',now,now-minute)){
  await db.batch([
   ...['owners','flows','sessions','limits'].map(table=>stmt('DELETE FROM '+table+' WHERE expires<=?',now)),
   stmt('DELETE FROM reports WHERE filed<=?',cutoff),
   stmt('DELETE FROM postcards WHERE posted<=?',now-7*day),
   stmt('DELETE FROM postage WHERE posted<=?',now-day),
   stmt('UPDATE owners SET code=NULL,deadline=NULL WHERE deadline<=?',now),
   stmt('UPDATE owners SET highlights=NULL WHERE highlights IS NOT NULL AND lastBeat<=?',now-day),
   stmt('UPDATE owners SET '+hidden+' WHERE listed=1 AND '+stale,cutoff)
  ])
 }
 if(get&&path==='/api/wire'){
  const cache=async()=>first('SELECT retry,CASE WHEN length(CAST(data AS BLOB))<=65536 THEN data END AS data FROM wire WHERE id=1')
  meta=await cache()
  if(meta.retry<=now){
   const work=refresh(db,now,request)
   if(meta.data)ctx.waitUntil(work)
   else{await work;meta=await cache()}
  }
  let edition
  try{edition=JSON.parse(meta.data)}catch{/* keep the dated client fallback */}
  const valid=edition?.release?.tag&&Number.isFinite(edition.at)&&edition.at<=now&&Array.isArray(edition.items)&&Array.isArray(edition.merges)
  const res=json(valid?edition:{cached:false})
  res.headers.set('X-World-Wire',!valid?'fallback':now-edition.at>15*minute?'stale':'current')
  return res
 }
 const domain=trial?'expires>?':'expires IS NULL'
 const domainArgs=trial?[now]:[]
 const visible=r=>{
  const state=presence(r,now)
  const row={plot:r.plot,alias:r.alias,city:r.city,style:r.style,tint:r.tint,greeting:r.greeting,slot:r.slot,state,online:state==='private'?null:state==='online',simulated:!!r.simulated}
  if(r.accepts)row.accepts=true
  if(r.opened && r.opened<=now && now-r.opened<day)row.newHere=true
  if(r.highlights&&now-r.lastBeat<day&&['online','recent'].includes(state)){
   const counts=JSON.parse(r.highlights),allowed=JSON.parse(r.sharing)
   const entries=Object.entries(counts).filter(([k,n])=>Object.hasOwn(metrics,k)&&allowed.includes(k)&&Number.isInteger(n)&&n>=0&&n<=1000000)
   if(entries.length)row.activity=Object.fromEntries(entries)
  }
  return row
 }
 const mine=async r=>({...visible(r),admin:await isAdmin(r.account??r.owner),listed:!!r.listed,paused:!!r.paused,suspended:!!r.suspended,paired:!!r.beacon||!!r.simulated,listingConsent:r.listingConsent,signalConsent:r.signalConsent,hours:r.hours,sharing:JSON.parse(r.sharing),policy:'one-world-3',
  cards:r.listed&&r.accepts&&!r.suspended?await inbox(all,r.owner,now,active,domain,domainArgs):[]})
 if(get&&path==='/api/directory'){
  const after=url.searchParams.get('after')??''
  if(!/^[A-Za-z0-9_-]{0,32}$/.test(after))fail(400,'Invalid page')
  // One city-wide bit, not a public grouping key. Match signals() on fresh
  // public snapshots across ALL pages, including multiple HQs per account.
  const rows=await all(`WITH quorum AS (
   SELECT city FROM owners WHERE ${active} AND ${domain}
    AND highlights IS NOT NULL AND paused=0 AND (beacon IS NOT NULL OR simulated=1)
    AND signalConsent>0 AND signalConsent<=? AND lastBeat<=? AND lastBeat>?
    AND lastBeat+schedule*3600000+900000>?
    AND EXISTS (SELECT 1 FROM json_each(highlights) h JOIN json_each(sharing) s ON s.value=h.key
     WHERE h.key IN ('completed','merges','ocMerges') AND h.type='integer' AND h.value BETWEEN 1 AND 1000000)
   GROUP BY city HAVING count(DISTINCT coalesce(account,owner))>=3
  )
  SELECT plot,alias,city,style,tint,greeting,slot,opened,accepts,paused,signalConsent,lastBeat,
   schedule,sharing,highlights,simulated,beacon IS NOT NULL AS beacon,city IN (SELECT city FROM quorum) AS enough
   FROM owners WHERE ${active} AND ${domain} AND plot>? ORDER BY plot LIMIT ?`,
   cutoff,...domainArgs,now,now,now-day,now,cutoff,...domainArgs,after,pageSize+1)
  return page(rows,r=>({...visible(r),quorum:!!r.enough}))
 }
 let allowed
 const permitted=async id=>{
  if(!invites.length)return true
  allowed??=await Promise.all(invites.map(v=>identity(pepper,v)))
  return allowed.includes(id)
 }
 async function rate(scope,max){
  const id=await hash(scope+':'+Math.floor(now/minute))
  const limit=await first('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=n+1 RETURNING n',id,now+minute)
  if(limit.n>max)fail(429,'Try again in a minute.')
 }
 // Only opt in on a verified edge that overwrites the header. Never trust X-Forwarded-For.
 // The keyed per-minute bucket expires with the global one; no IP is stored.
 async function anonymous(scope,perClient,global){
  if(!trial&&env.WORLD_TRUST_CF_IP==='1'){
   const ip=req.headers.get('cf-connecting-ip')
   if(!ip||!/^[:a-f0-9.]{2,45}$/i.test(ip))fail(503,'Client attribution unavailable.')
   await rate(await identity(pepper,'limit:'+scope+':'+ip+':'+Math.floor(now/minute)),perClient)
  }
  await rate(scope,global)
 }
 const read=name=>req.headers.get('cookie')?.split(/; */).find(v=>v.startsWith(name+'='))?.slice(name.length+1)||''
 const bearer=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.headers.get('authorization')||'')?.[1]||''
 const sid=await hash(trial?bearer:read('__Host-cw_session'))
 const headers=new Headers({'Cache-Control':'no-store','Referrer-Policy':'no-referrer'})
 const cookie=(name,v,seconds)=>headers.append('Set-Cookie','__Host-cw_'+name+'='+v+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+seconds)
 const redirect=to=>{headers.set('Location',to);return new Response(null,{status:303,headers})}
 async function login(id){
  const token=key(),expires=now+(trial?2:8)*60*minute
  // Atomic capacity check. A refused trial must not drop another session.
  const create=trial
   ?stmt('INSERT INTO owners(owner,plot,expires) SELECT ?,?,? WHERE (SELECT count(*) FROM owners WHERE expires>?)<100',id,key().slice(0,18),expires,now)
   :stmt('INSERT INTO owners(owner,plot) VALUES(?,?) ON CONFLICT(owner) DO NOTHING',id,key().slice(0,18))
  const result=await db.batch([
   create,
   stmt('DELETE FROM sessions WHERE sid=? AND EXISTS(SELECT 1 FROM owners WHERE owner=?)',sid,id),
   stmt('INSERT INTO sessions SELECT ?,owner,? FROM owners WHERE owner=?',await hash(token),expires,id)
  ])
  if(trial&&!result[2].meta.changes)fail(429,'Preview full')
  if(!trial)cookie('session',token,28800)
  return token
 }
 const redirect_uri=origin+'/auth/callback'
 if(get&&!trial&&path==='/auth/github'){
  await anonymous('oauth',10,60)
  const state=key(),verifier=key(),browser=key()
  await run('INSERT INTO flows VALUES(?,?,?,?)',await hash(state),await hash(browser),verifier,now+10*minute)
  cookie('login',browser,600)
  return redirect('https://github.com/login/oauth/authorize?'+new URLSearchParams({client_id:clientId,redirect_uri,state,scope:'',code_challenge:await hash(verifier),code_challenge_method:'S256'}))
 }
 if(get&&!trial&&path==='/auth/callback'){
  const code=url.searchParams.get('code')
  const flow=await first('DELETE FROM flows WHERE state=? AND browser=? AND expires>? RETURNING verifier',await hash(url.searchParams.get('state')||''),await hash(read('__Host-cw_login')),now)
  if(!flow)return redirect('/#expired')
  cookie('login','',0)
  if(!code)return redirect('/#cancelled')
  try{
   async function call(url,opts){
    const res=await request(url,{...opts,signal:AbortSignal.timeout(10000),redirect:'manual'})
    return JSON.parse(await boundedText(res,65536))
   }
   const result=await call('https://github.com/login/oauth/access_token',{method:'POST',headers:{Accept:'application/json'},body:new URLSearchParams({client_id:clientId,client_secret:secret,code,redirect_uri,code_verifier:flow.verifier})})
   if(typeof result.access_token!=='string'||!result.access_token||result.scope!=='')throw Error()
   const {id}=await call('https://api.github.com/user',{headers:{'User-Agent':'Claw-World-One',Authorization:'Bearer '+result.access_token,Accept:'application/vnd.github+json'}})
   if(!Number.isSafeInteger(id)||id<1)throw Error()
   const user=await identity(pepper,String(id))
   if(invites.length&&!invites.includes(String(id)))return redirect('/#denied')
   await login(user)
   return redirect('/#mine')
  }catch{return redirect('/#failed')}
 }
 if(device){
  if(trial)fail(403,'No real connectors in preview.')
  if(path==='/api/exchange'){
   await anonymous('exchange',10,60)
   const data=await body(req);schema(data,['code'])
   if(typeof data.code!=='string'||!/^([A-F0-9]{4}-){2}[A-F0-9]{4}$/.test(data.code))fail(400,'Check the code.')
   const code=await hash(data.code),token=key()
   const u=await first('SELECT owner,account FROM owners WHERE expires IS NULL AND code=?',code)
   if(!u||!await permitted(u.account??u.owner)||!await first('UPDATE owners SET '+resetSharing+',code=NULL,deadline=NULL,beacon=?,lastBeat=NULL,paused=0,signalConsent=? WHERE owner=? AND code=? AND deadline>? AND '+active+' RETURNING owner',await hash(token),now,u.owner,code,now,cutoff))fail(410,'Code expired or already used.')
   return json({token,origin})
  }
  if(!bearer||path!=='/api/activity'&&req.body&&!(await req.body.getReader().read()).done)fail(400,'Empty device signal only')
  const token=await hash(bearer)
  const u=await first('SELECT owner,account,paused,sharing,lastBeat FROM owners WHERE beacon=? AND expires IS NULL AND signalConsent IS NOT NULL AND '+active,token,cutoff)
  if(!u||!await permitted(u.account??u.owner))fail(401,'Pairing inactive')
  if(path==='/api/revoke')await run('UPDATE owners SET '+revoked+' WHERE beacon=?',token)
  else{
   await rate('device:'+u.owner,6)
   if(u.paused)fail(409,'Paused')
   if(path==='/api/activity'){
    const data=await body(req);schema(data,['beat','counts'])
    const {beat,counts}=data,allowed=JSON.parse(u.sharing)
    if(!counts||Object.getPrototypeOf(counts)!==Object.prototype||!Object.keys(counts).length||
       Object.entries(counts).some(([k,v])=>!Object.hasOwn(metrics,k)||!allowed.includes(k)||!Number.isInteger(v)||v<0||v>1000000))fail(400,'Only selected counts are accepted')
    if(!beat||beat!==u.lastBeat||beat>now||now-beat>5*minute||
       !await first('UPDATE owners SET highlights=? WHERE beacon=? AND paused=0 AND lastBeat=? AND sharing=? AND highlights IS NULL AND '+active+' RETURNING owner',JSON.stringify(counts),token,beat,u.sharing,cutoff))fail(409,'Check-in changed')
   }else{
    const saved=await first('UPDATE owners SET lastBeat=?,schedule=hours,highlights=NULL WHERE beacon=? AND paused=0 AND signalConsent IS NOT NULL AND '+active+' RETURNING hours,sharing',now,token,cutoff)
    if(!saved)fail(401,'No longer paired')
    return json({ok:true,beat:now,hours:saved.hours,sharing:JSON.parse(saved.sharing)})
   }
  }
  return json({ok:true})
 }
 if(post&&trial&&path==='/api/trial'){
  await rate('trial',20);schema(await body(req))
  return json({token:await login(key())})
 }
 const data=post?await body(req):null
 // Selection is request-local, never a mutable session cursor. Old clients
 // without the header only ever operate on their original HQ.
 const selected=req.headers.get('X-World-HQ')??'primary'
 const primary=selected==='primary'
 if(!primary&&!/^hq_[A-Za-z0-9_-]{22}$/.test(selected))fail(400,'Invalid HQ selection.')
 const scope='coalesce(account,owner) IN (SELECT owner FROM sessions WHERE sid=? AND expires>?) AND '+domain
 const accountParams=[sid,now,...domainArgs]
 const guard=scope+(primary?' AND account IS NULL':' AND account IS NOT NULL AND owner=?')
 const params=primary?accountParams:[...accountParams,selected]
 let r=await first('SELECT * FROM owners WHERE '+guard,...params)
 const account=r?.account??r?.owner
 if(r&&!await permitted(account))r=null
 if(!r&&!primary)fail(404,'HQ unavailable. Refresh your account.')
 if(r?.listed&&(r.listingConsent===null||(r.lastBeat??r.listingConsent)<=cutoff)){
  await run('UPDATE owners SET '+hidden+' WHERE '+guard+' AND '+stale,...params,cutoff)
  r=await first('SELECT * FROM owners WHERE '+guard,...params)
 }
 // Cookies are shared between tabs. Never apply a form from a previous login to a new owner.
 const session=r&&!trial?await hash('form:'+sid+(primary?'':':'+selected)):null
 if(get&&path==='/api/me'){
  const list=r?await all(`SELECT owner,account,alias,city,plot,listed,sharing FROM owners WHERE ${scope}
   ORDER BY account IS NOT NULL,rowid LIMIT ?`,...accountParams,maxHQs):[]
  const hqs=list.map(h=>({id:h.account?h.owner:'primary',alias:h.alias,city:h.city,plot:h.plot,
   listed:!!h.listed,github:JSON.parse(h.sharing).some(githubMetric)}))
  return json({session,mode:trial?'trial':'github',restricted:false,contact,me:r?await mine(r):null,hqs,selected,maxHQs})
 }
 if(!r)fail(401,'Sign in first')
 if(session&&req.headers.get('X-World-Session')!==session)fail(409,'Session changed. Refresh before continuing.')
 if(get&&path==='/api/export'){
  const offset=reportOffset(url)
  const reports=await all('SELECT reason,filed FROM reports WHERE reporter=? AND filed>? ORDER BY filed DESC,subject LIMIT ? OFFSET ?',account,cutoff,pageSize+1,offset)
  const others=await all('SELECT * FROM owners WHERE '+scope+' AND owner<>? LIMIT ?',...accountParams,r.owner,maxHQs-1)
  const details={identity:account,...await mine(r),lastBeat:r.lastBeat}
  if(others.length)details.otherHQs=await Promise.all(others.map(async h=>({...await mine(h),lastBeat:h.lastBeat})))
  return page(reports,undefined,offset,items=>({...details,reports:items}))
 }
 if(get&&path==='/api/review'){
  if(!await isAdmin(r.account??r.owner))fail(403,'Moderators only')
  // A subject can withdraw and edit their draft while a report is pending.
  const offset=reportOffset(url)
  return page(await all(`SELECT o.plot,CASE WHEN ${active} THEN o.alias ELSE 'Hidden building' END AS alias,
   o.suspended,q.reason,count(q.subject) AS reports FROM owners o
   LEFT JOIN reports q ON o.owner=q.subject AND q.filed>?
   WHERE o.expires IS NULL AND (q.subject IS NOT NULL OR o.suspended=1)
   GROUP BY o.owner,q.reason ORDER BY o.plot,q.reason LIMIT ? OFFSET ?`,cutoff,cutoff,pageSize+1,offset),undefined,offset)
 }
 if(!post)fail(404,'Not found')
 await rate('user:'+account,40)
 if(path==='/api/add-hq'){
  schema(data)
  const id='hq_'+key().slice(0,22)
  if(!await first(`INSERT INTO owners(owner,account,plot,expires)
    SELECT ?,coalesce(account,owner),?,expires FROM owners WHERE ${guard}
    AND (SELECT count(*) FROM owners WHERE coalesce(account,owner)=?)<?
    AND NOT EXISTS (SELECT 1 FROM owners WHERE coalesce(account,owner)=? AND suspended=1)
    ${trial?'AND (SELECT count(*) FROM owners WHERE expires>?)<100':''} RETURNING owner`,
    id,key().slice(0,18),...params,account,maxHQs,account,...domainArgs))
   fail(409,'Cannot add an HQ. Check capacity or suspended listings.')
  return json({id})
 }
 if(path==='/api/remove-hq'){
  schema(data)
  // Do not let removal bypass a current moderation case or postage limit.
  if(primary||!await first(`DELETE FROM owners WHERE ${guard} AND suspended=0
   AND NOT EXISTS(SELECT 1 FROM reports WHERE subject=? AND filed>?)
   AND NOT EXISTS(SELECT 1 FROM postage WHERE sender=? AND posted>?) RETURNING owner`,
   ...params,r.owner,cutoff,r.owner,now-day))fail(409,'Cannot remove this HQ. Check moderation or recent outgoing postcards.')
  return json({ok:true})
 }
 const change=async (set,v=[],condition='1')=>{
  if(!await first('UPDATE owners SET '+set+' WHERE '+guard+' AND '+condition+' RETURNING owner',...v,...params))fail(409,'Refresh and check your settings.')
 }
 if(path==='/api/save'){
  schema(data,['alias','city','style','tint','greeting','listed'])
  const {alias,city,style,tint,greeting,listed}=data
  if(typeof alias!=='string'||!/^[\p{L}\p{N}][\p{L}\p{N} _-]{0,21}$/u.test(alias)||alias.trim()!==alias||typeof listed!=='boolean'||[city,style,tint,greeting].some((v,i)=>!Number.isInteger(v)||v<0||v>=[54,3,5,5][i]))fail(400,'Use 1–22 letters, numbers, spaces, hyphens or underscores.')
  const fields='alias=?,city=?,style=?,tint=?,greeting=?,'
  const vals=[alias,city,style,tint,greeting]
  if(listed){
   if(r.suspended)fail(403,'Listing suspended')
   // Allocation and listing are a single write, even under simultaneous claims.
   const slot='CASE WHEN city=? AND slot IS NOT NULL THEN slot ELSE (SELECT min(n) FROM (SELECT 0 n UNION ALL SELECT slot+1 FROM owners WHERE city=? AND slot IS NOT NULL) WHERE n NOT IN (SELECT slot FROM owners WHERE city=? AND slot IS NOT NULL)) END'
   await change(fields+'plot=CASE WHEN listed=0 THEN lower(hex(randomblob(12))) ELSE plot END,opened=CASE WHEN listed=0 AND opened IS NULL THEN ? ELSE opened END,listed=1,listingConsent=?,slot='+slot,[...vals,now,now,city,city,city],'suspended=0')
  }else await change(fields+hidden,vals)
 }else if(path==='/api/reception'){
  schema(data,['open'])
  if(typeof data.open!=='boolean')fail(400,'Choose whether to accept postcards.')
  await change('accepts=?',[+data.open],'listed=1 AND suspended=0')
 }else if(path==='/api/postage'){
  schema(data,['plot'])
  return json(await postage({first,guard,params,active,domain,domainArgs,owner:r.owner,account,now},data.plot))
 }else if(path==='/api/postcard'){
  schema(data,['plot','design'])
  await postCard({first,guard,params,active,domain,domainArgs,owner:r.owner,account,key,now},data)
 }else if(path==='/api/dismiss-card'){
  schema(data,['id'])
  if(typeof data.id!=='string'||!await first('UPDATE postcards SET dismissed=1 WHERE id=? AND dismissed=0 AND recipient IN (SELECT owner FROM owners WHERE '+guard+' AND accepts=1) RETURNING id',data.id,...params))fail(409,'Card unavailable.')
 }else if(path==='/api/sharing'){
  schema(data,['hours','sharing'])
  const {hours,sharing}=data
  if(!Number.isInteger(hours)||hours<1||hours>72||!Array.isArray(sharing)||new Set(sharing).size!==sharing.length||
     sharing.some(k=>typeof k!=='string'||!Object.hasOwn(metrics,k)))fail(400,'Choose 1–72 hours and known counts')
  // Reserve all GitHub fields together: organisation numbers are subsets.
  // Save and check atomically, even if two tabs enable sharing simultaneously.
  const github=sharing.some(githubMetric)
  const exclusive=github?` AND NOT EXISTS (SELECT 1 FROM owners o,json_each(o.sharing) f
   WHERE coalesce(o.account,o.owner)=? AND o.owner<>? AND f.value NOT IN (SELECT value FROM json_each(?)))`:''
  if(!await first(`UPDATE owners SET hours=?,sharing=?,highlights=NULL WHERE ${guard}
   AND listed=1 AND (beacon IS NOT NULL OR simulated=1) ${exclusive} RETURNING owner`,
   hours,JSON.stringify(sharing),...params,...(github?[account,r.owner,JSON.stringify(installationMetrics)]:[])))
   fail(409,'Check pairing. Only one HQ can share GitHub totals per account.')
 }else if(path==='/api/report'&&!trial){
  schema(data,['plot','reason'])
  if(typeof data.plot!=='string'||!['Impersonation','Offensive name','Spam'].includes(data.reason)||r.suspended)fail(400,'Invalid report')
  await rate('report:'+account,5)
  if(!await first('INSERT OR REPLACE INTO reports SELECT ?,owner,?,? FROM owners WHERE plot=? AND coalesce(account,owner)<>? AND expires IS NULL AND '+active+' RETURNING subject',account,data.reason,now,data.plot,account,cutoff))fail(400,'Not reportable')
 }else if(path==='/api/moderate'&&!trial){
  if(!await isAdmin(r.account??r.owner))fail(403,'Moderators only')
  schema(data,['plot','action'])
  if(typeof data.plot!=='string'||!['dismiss','suspend','restore'].includes(data.action))fail(400,'Invalid action')
  const u=await first('SELECT owner,account FROM owners WHERE plot=? AND expires IS NULL',data.plot)
  if(!u||(u.account??u.owner)===account)fail(400,'Unavailable')
  const ops=[stmt('DELETE FROM reports WHERE subject=?',u.owner)]
  if(data.action!=='dismiss')ops.push(stmt('UPDATE owners SET '+(data.action==='suspend'?hidden+',suspended=1':'suspended=0')+' WHERE owner=?',u.owner))
  await db.batch(ops)
 }else if(trial&&path==='/api/simulate'){
  schema(data,['code'])
  if(typeof data.code!=='string'||!await first('UPDATE owners SET '+resetSharing+',simulated=1,paused=0,code=NULL,deadline=NULL,signalConsent=?,lastBeat=? WHERE code=? AND deadline>? AND listed=1 AND '+guard+' RETURNING owner',now,now,await hash(data.code),now,...params))fail(410,'Invalid trial code')
 }else{
  const erase=path==='/api/delete'
  const explicit=erase&&data.allHQs===true
  schema(data,explicit?['allHQs']:[])
  if(erase||path==='/api/logout'){
   if(trial||erase){
    const only=erase&&!explicit?' AND NOT EXISTS(SELECT 1 FROM owners WHERE account=?)':''
    if(!await first('DELETE FROM owners WHERE '+scope+' AND account IS NULL'+only+' RETURNING owner',
     ...accountParams,...(only?[account]:[])))fail(409,'Confirm deletion of all HQs.')
   }else await db.batch([stmt('UPDATE owners SET code=NULL,deadline=NULL WHERE '+scope,...accountParams),stmt('DELETE FROM sessions WHERE sid=?',sid)])
   if(!trial)cookie('session','',0)
   headers.set('Content-Type','application/json')
   return new Response('{"ok":true}',{headers})
  }
  if(path==='/api/pair'){
   await rate('codes:'+account,6)
   const code=Array.from(random(6),x=>x.toString(16).padStart(2,'0')).join('').toUpperCase().match(/.{4}/g).join('-')
   await change('code=?,deadline=?',[await hash(code),now+600000],'listed=1 AND suspended=0')
   return json({code,origin,expiresIn:600})
  }else if(path==='/api/cancel')await change('code=NULL,deadline=NULL')
  else if(path==='/api/disconnect')await change(revoked)
  else if(trial&&path==='/api/light')await change('lastBeat=?,schedule=hours,highlights=CASE WHEN sharing=? THEN ? END',[now,r.sharing,JSON.stringify(sample(JSON.parse(r.sharing)))],'simulated=1 AND paused=0')
  else if(path==='/api/pause'||path==='/api/resume')await change('code=NULL,deadline=NULL,paused=?,lastBeat=NULL,highlights=NULL,listingConsent=?',[+(path==='/api/pause'),now],'(beacon IS NOT NULL OR simulated=1)')
  else fail(400,'Unknown action')
 }
 return json({ok:true})
}
export default {fetch:(req,env,ctx)=>serve(handle,req,env,ctx)}
