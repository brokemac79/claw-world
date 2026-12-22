// The real public feed is separate from atlas populations and story actors.
import {releaseNotice} from './release.js'
const isNewRelease=releaseNotice()
const $=id=>document.getElementById(id)
const repo='https://github.com/openclaw/openclaw'
const date=t=>new Date(t).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const add=(p,tag,str,cls='')=>{const e=document.createElement(tag);e.textContent=str;e.className=cls;p.append(e);return e}
const btn=(p,str,fn,cls)=>{const e=add(p,'button',str,cls);e.onclick=fn;return e}
function link(p,s,url){
 const e=add(p,'a',s);e.target='_blank';e.href=url;e.rel='noopener noreferrer';return e
}
const read=(key,alt)=>{try{return JSON.parse(localStorage.getItem('wire.'+key))??alt}catch{return alt}}
const save=(key,v)=>{try{localStorage.setItem('wire.'+key,JSON.stringify(v));return true}catch{return false}}
const valid=n=>Number.isInteger(n)&&n>0&&n<1e8
import {edition} from './edition.js'
import {snapshot} from './snapshot.js'
let currentEdition=edition
async function get(path){
 if(!path)return snapshot.b
 const id=Number(path.slice(1))
 const item=[...currentEdition.merges,...currentEdition.items].find(x=>x.id===id)
 if(item)return {item,kind:item.kind,links:[],at:currentEdition.at,feed:true}
 const result=snapshot.cases[id]
 if(!result)throw Error('Not in the latest feed or archive. Try #221750, #221767, #221766 or #221768.')
 return result
}
export function connectWire({release,stopAt,watch,festival}){
 const modal=add(document.body,'dialog','');modal.id='wire'
 modal.setAttribute('aria-label','OpenClaw community wire')
 const head=add(modal,'div','','wTop')
 const heading=add(head,'small','Community Wire')
 btn(head,'×',()=>modal.close()).setAttribute('aria-label','Close wire')
 const nav=add(modal,'div','','wNav'),page=add(modal,'div','','wPage')
 const pill=$('bulletin')
 const raw=read('watch',[])
 let watches=Array.isArray(raw)?raw.filter(valid).slice(0,5):[]
 let data,tab,rev=0,failed=false,current=0
 const tabs=['Wire','GitHub','ClawHub','Follow','Pulse']
 tabs.forEach((s,i)=>btn(nav,s,()=>open(i)))
 const words=s=>add(page,'p',s)
 const sub=s=>add(page,'small',s)
 function show(n){
  if(!modal.open){if(modal.inert)modal.show();else modal.showModal()}
  tab=n;rev++;modal.scrollTop=0;page.replaceChildren()
  ;[...nav.children].forEach((b,j)=>b.setAttribute('aria-pressed',j===n))
 }
 function headline(){
  const r=data?.release
  pill.hidden=false
  pill.textContent=r.tag+'  ↗'
  pill.title='Release notes · checked '+date(data.at)
  heading.textContent='Community Wire   /   '+date(data.at)
  $('news').textContent=watches.length?'Wire · '+watches.length:'Wire'
 }
 function open(n=0){
  show(n)
  if(n===4)return pulsePage()
  if(n===3)return following()
  const {release:r,community:c,items,merges,skills}=data
  sub(n===2?'ClawHub archive   /   13 Dec 2026':(Date.now()-data.at>1200000?'Cached GitHub edition':'GitHub')+'   /   Checked '+date(data.at))
  if(n===0){
   add(page,'h2',r?r.tag:'Community wire')
   if(r){
    words('Stable release · '+date(r.at))
    for(const note of r.notes||[])words('• '+note)
    link(page,'Read the release notes ↗',repo+'/releases/tag/'+r.tag)
    btn(page,'Celebrate on Earth  ✦',()=>{modal.close();release()},'primary')
   }else words('Release tag unavailable.')
   if(c){
    const milestone=Math.floor(c.stars/10000)*10000
    sub('Community milestones')
    add(page,'strong',c.stars.toLocaleString('en-GB')+' stars   ·   '+c.forks.toLocaleString('en-GB')+' forks')
    const meter=add(page,'progress','');meter.max=10000;meter.value=c.stars-milestone
    words(milestone.toLocaleString('en-GB')+' reached · next '+(milestone+10000).toLocaleString('en-GB')+' stars')
    link(page,'OpenClaw on GitHub ↗',repo)
   }
   if(merges?.length){sub('Recent merge');entry(merges[0],'PR')}
   if(skills?.length){sub('ClawHub sample');skill(skills[0])}
   btn(page,'Follow a fix →',()=>open(3))
   btn(page,'Group pulse',()=>open(4))
   btn(page,'Explore the simulated district',()=>{modal.close();stopAt(1)})
   words('Public GitHub records. Tour activity is fictional; listing totals count only opt-in buildings.')
  }else if(n===1){
   sub('Selected merges')
   if(!merges?.length)words('No merge data available.')
   merges?.forEach(m=>entry(m,'PR'))
   sub('Related issues')
   if(!items?.length)words('No recent items available.')
   items?.slice(0,20).forEach(m=>entry(m,m.kind))
  }else{
   add(page,'h2','Sample listings')
   words('Archived listings, not recommendations. Opening a listing does not install it.')
   link(page,'Browse ClawHub ↗','https://clawhub.ai/')
   if(!skills?.length)words('ClawHub is unavailable right now.')
   skills?.forEach(skill)
  }
 }
 function skill(x){
  const line=add(page,'div','','wRow')
  link(line,x.title+' ↗','https://clawhub.ai/'+x.owner+'/'+x.slug)
  add(line,'span',x.owner+'  ·  '+date(x.at))
 }
 function entry(x,type){
  const line=add(page,'div','','wRow')
  add(line,'span',type+' #'+x.id+' · '+(x.merged?'merged '+date(x.merged):x.state+' · '+date(x.opened)))
  link(line,x.title+' ↗',repo+(type==='PR'?'/pull/':'/issues/')+x.id)
  btn(line,'Track #'+x.id,()=>lookup(x.id))
 }
 function pulsePage(){
  sub('Local only   /   opt-in')
  add(page,'h2','Group pulse')
  words('Combine 5–100 weekly codes from HQ → Wrapped. One voluntary entry per person for the same week. No sign-in, uploads or persistent storage.')
  const input=add(page,'textarea','')
  input.rows=5;input.autocomplete='off';input.spellcheck=false;input.maxLength=2400;input.setAttribute('aria-label','Weekly pulse codes')
  input.placeholder='Paste the codes here, one per line.'
  const actions=add(page,'div',''),results=add(page,'div','')
  results.setAttribute('aria-live','polite')
  btn(actions,'Combine locally',()=>{
   results.replaceChildren()
   try{
    const out=pool(input.value)
    input.value=''
    add(results,'strong',out.count+' contributions · seven UTC dates ending '+out.date)
    out.bins.forEach((n,i)=>{
     add(results,'p',['1–9','10–49','50–199','200+'][i]+' successful scheduled runs · '+n+' entries')
     const progress=add(results,'progress','');progress.max=out.count;progress.value=n
    })
    add(results,'p',out.partial+' partial reports. Codes are self-reported and can repeat; not verified installation or user counts.')
   }catch(e){add(results,'p',e.message)}
  },'primary')
  btn(actions,'Use 6 examples',()=>{
   input.value=['A','B','C','C','BP','D'].map(v=>'CW1:2026-12-13:'+v).join('\n')
   results.replaceChildren();add(results,'p','Fictional sample · 6 entries ready.')
  })
  btn(actions,'Clear',()=>{input.value='';results.replaceChildren()})
  words('Closing this panel clears the entries. Sharing codes elsewhere may identify who sent them.')
 }
 modal.addEventListener('close',()=>{if(tab===4&&!modal.open)page.replaceChildren();if(['#wire','#pulse','#follow'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search)})
 function following(){
  add(page,'h2','Follow a fix')
  words('Look up an item from the current GitHub feed or a featured story. Watchlists stay in this browser. No background notifications.')
  const field=add(page,'div','','wField'),input=add(field,'input','')
  input.inputMode='numeric';input.placeholder='e.g. 221750';input.setAttribute('aria-label','Issue or PR number')
  const error=add(page,'p','')
  const go=()=>{const n=input.value.trim().replace(/^#/,'');if(!/^[1-9]\d{0,7}$/.test(n)){error.textContent='Use a positive number, up to eight digits.';return}lookup(+n)}
  btn(field,'Check',go,'primary')
  input.onkeydown=e=>{if(e.key==='Enter')go()}
  if(watches.length)sub('Your watchlist · saved snapshots')
  for(const id of watches){
   const line=add(page,'div','','wField')
   btn(line,'#'+id+'  ·  '+(read('state'+id,'Saved')+'  →'),()=>lookup(id))
   btn(line,'Remove',()=>toggle(id))
  }
  for(const id of [221750,221767,221766,221768])btn(page,'Try '+(snapshot.cases[id].kind==='PR'?'PR':'issue')+' #'+id,()=>lookup(id))
 }
 function toggle(id){
  const removing=watches.includes(id)
  if(!removing&&watches.length>=5){words('Remove a saved item first.');return}
  const next=removing?watches.filter(n=>n!==id):[id,...watches]
  if(!save('watch',next)){words('This browser did not allow local storage.');return}
  watches=next;save('state'+id,removing?null:current);headline();open(3)
 }
 async function lookup(id){
  show(3);const run=rev;words('Reading #'+id+'…')
  try{
   const result=await get('/'+id)
   if(run!==rev)return
   page.replaceChildren()
   const {item:x,kind,release:r,links}=result
   sub('Snapshot · '+kind+' #'+id+'  /  '+x.state+'  ·  checked '+date(result.at))
   link(page,x.title+' ↗',repo+'/issues/'+id)
   words('Opened '+date(x.opened)+(x.closed?' · Closed '+date(x.closed):''))
   const checked=links.find(p=>p.included===true)
   current=checked?'PR #'+checked.id+' in '+r.tag:links.some(p=>p.merged)?links.some(p=>p.included===false)?'Merged after release':'Release unverified':x.state
   const prev=read('state'+id,null)
   if(watches.includes(id)){
    if(prev&&prev!==current)words('Changed since you last looked: '+prev+' → '+current)
    save('state'+id,current)
   }
   btn(page,watches.includes(id)?'Unfollow':'Follow #'+id,()=>toggle(id),'primary')
   btn(page,'Back to watchlist',()=>open(3))
   if(result.feed){
    words(x.merged?'Merged '+date(x.merged)+'. This does not prove it shipped.':'This is a public feed entry. Check GitHub for the full history.')
    return
   }
   btn(page,'Watch in the city →',()=>{modal.close();watch([221750,221766].includes(id)?0:1)})
   if(!links.length)words('No verified PR found in this sample.')
   for(const pr of links){
    sub((kind==='PR'?'Pull request':'Referenced PR')+'  /  '+(pr.merged?'Merged '+date(pr.merged):pr.state))
    link(page,'#'+pr.id+' · '+pr.title+' ↗',repo+'/pull/'+pr.id)
    words(pr.included===true?'Merge commit in '+r.tag:pr.included===false?'Merge commit not in '+r.tag:'Release inclusion not verified.')
    if(pr.included)btn(page,'Celebrate '+r.tag,()=>{modal.close();release()})
   }
   if(r)link(page,'Stable at capture · '+r.tag+' ↗',repo+'/releases/tag/'+r.tag)
   if(result.limited)words('Partial timeline: at most 100 events and two linked PRs checked.')
   words('A reference is not proof the issue was fixed. Inclusion checks commit ancestry, not backports or later reverts. This snapshot does not refresh.')
  }catch(e){if(run===rev){words(e.message);btn(page,'Back',()=>open(3))}}
 }
 function update(next){
  currentEdition=next
  data={...next,skills:snapshot.b.skills}
  headline()
  if(modal.open&&tab<2)open(tab)
 }
 update(edition)
 async function refresh(){
  try{
   const response=await fetch('/api/wire',{signal:AbortSignal.timeout(12000)})
   if(!response.ok)return
   const next=await response.json()
   if(!next?.release?.tag||next.at<currentEdition.at)return
   update(next)
   const now=Date.now()
   if(festival&&!document.hidden&&now>=next.at&&now-next.at<1200000&&isNewRelease(next.release,now))festival(next.release.tag)
  }catch{/* Keep the dated, bundled edition. */}
 }
 refresh()
 setInterval(()=>{if(!document.hidden)refresh()},300000)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
 $('news').onclick=pill.onclick=()=>open()
 function hash(){if(location.hash==='#wire')open();else if(location.hash==='#follow')open(3);else if(location.hash==='#pulse')open(4)}
 window.addEventListener('hashchange',hash)
 hash();return {open,lookup}
}

// Manually pooled observations, no contributor records, network calls or storage.
export function pool(value){
 const codes=value.trim().split(/\s+/).filter(Boolean)
 if(codes.length<5||codes.length>100)throw Error('Use 5–100 codes from the same period.')
 const bins=[0,0,0,0]
 let date='',partial=0
 for(const code of codes){
  const m=/^CW1:(20\d\d-\d\d-\d\d):([ABCD])(P?)$/.exec(code)
  if(!m||!Number.isFinite(Date.parse(m[1]))||new Date(m[1]).toISOString().slice(0,10)!==m[1])throw Error('Invalid pulse code. Paste codes only.')
  if(date&&m[1]!==date)throw Error('Use codes for the same end date.')
  date=m[1]
  bins['ABCD'.indexOf(m[2])]++
  if(m[3])partial++
 }
 return {bins,date,partial,count:codes.length}
}
