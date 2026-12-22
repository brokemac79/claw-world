import {cooldown} from '../github-budget.mjs'
import {boundedText} from './operations.mjs'
// Public endpoints only. Never forward user credentials, IPs, query strings or cookies.
const base='https://api.github.com/repos/openclaw/openclaw'
const short=(x,n=160)=>String(x||'').replace(/[\x00-\x1f]/g,' ').trim().slice(0,n)
const at=s=>Date.parse(s)||0
export async function readFeed(request=fetch,now=Date.now(),limit={until:0}){
 async function get(path){
  if(limit.until>now)throw Error('GitHub cooling down')
  const res=await request(base+path,{headers:{'user-agent':'Claw-World-Wire','accept':'application/vnd.github+json'},redirect:'manual',signal:AbortSignal.timeout(7000)})
  limit.until=Math.max(limit.until,cooldown(res.headers,res.status,now))
  if(!res.ok)throw Error('Feed unavailable')
  return JSON.parse(await boundedText(res,2*1024*1024))
 }
 const r=await get('/releases/latest')
 if(!/^v?[\w.+-]{1,36}$/.test(r.tag_name)||!at(r.published_at)||r.draft!==false||r.prerelease!==false)throw Error('Invalid release')
 const issues=await get('/issues?state=all&sort=updated&per_page=18').catch(()=>[])
 const merged=await get('/pulls?state=closed&sort=updated&direction=desc&per_page=15').catch(()=>[])
 const community=await get('').catch(()=>null)
 const release={tag:r.tag_name,at:at(r.published_at),notes:(r.body||'').split('\n').filter(s=>/^[-*] /.test(s)).slice(0,3).map(s=>short(s.slice(2).replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*`]/g,''),240))}
 const version=r.tag_name.replace(/^v/,'')
 if(limit.until<=now&&/^\d{4}\.\d+\.\d+(?:-\d+)?$/.test(version)){
  try{
   const raw=await request('https://raw.githubusercontent.com/openclaw/openclaw/main/CHANGELOG/'+version+'.md',{headers:{'user-agent':'Claw-World-Wire'},redirect:'manual',signal:AbortSignal.timeout(5000)})
   if(raw.ok){
    const lines=(await boundedText(raw,512*1024)).split('\n')
    const summary=lines.find(x=>x.startsWith('OpenClaw '+version+' '))
    const changes=lines.filter(x=>x.startsWith('- ')).slice(0,summary?2:3).map(x=>short(x.slice(2).replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/[*`]/g,''),270))
    if(changes.length)release.notes=[...(summary?[short(summary,340)]:[]),...changes]
   }
  }catch{/* GitHub's own release text remains available */}
 }
 const summarise=x=>({id:x.number,title:short(x.title),opened:at(x.created_at),closed:at(x.closed_at),merged:at(x.merged_at||x.pull_request?.merged_at),state:x.state==='open'?'open':'closed',kind:x.pull_request||x.merged_at?'PR':'Issue'})
 const list=xs=>Array.isArray(xs)?xs.slice(0,20).filter(x=>Number.isSafeInteger(x?.number)&&x.number>0&&x.title).map(summarise):[]
 return {at:now,release,items:list(issues),merges:list(merged).filter(x=>x.merged),community:Number.isSafeInteger(community?.stargazers_count)&&Number.isSafeInteger(community?.forks_count)?{stars:community.stargazers_count,forks:community.forks_count}:null}
}
export async function refresh(db,now=Date.now(),request=fetch){
 // A single global refresh lease for all visitors; retain the last known good edition.
 const lease=await db.prepare('UPDATE wire SET retry=? WHERE id=1 AND retry<=? RETURNING id').bind(now+300000,now).first()
 if(!lease)return
 const limit={until:0}
 try{
  const data=JSON.stringify(await readFeed(request,now,limit))
  if(new TextEncoder().encode(data).length>65536)return
  await db.prepare('UPDATE wire SET data=?, retry=? WHERE id=1').bind(data,Math.max(now+600000,limit.until)).run()
 }catch{
  if(limit.until>now+300000)await db.prepare('UPDATE wire SET retry=? WHERE id=1 AND retry<?').bind(limit.until,limit.until).run()
 }
}
