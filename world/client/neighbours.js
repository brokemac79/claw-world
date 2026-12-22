import {connectWire} from './wire.js'
import {metrics,sample,githubMetric} from './highlights.js'
import {district,streetNote,festivalRule} from './street-life.js'
import {arrive,desk,printCard,savePrint} from './visits.js'
import {mapEvent} from './island.js'
import {stories} from './stories.js'
import {stops} from './city.js'
let partyUntil=0
const party=()=>Date.now()<partyUntil
import {greetings,stateText,samples,streetScene,lobby} from './lanterns.js'
import {places,atlas,halo,circle,seed,clamp} from './atlas.js'
import {tile,claw} from './city.js'
const $=id=>document.getElementById(id)
const towns=places.flatMap(c=>c.towns)
const flags='🇬🇧 🇺🇸 🇯🇵 🇧🇷 🇩🇪 🇮🇳 🇦🇺 🇨🇦 🇫🇷 🇿🇦 🇰🇪 🇪🇸 🇰🇷 🇲🇽 🇮🇩 🇳🇿 🇪🇬 🇸🇪'.split(' ')
const styles=['Observatory','Signal tower','Roof garden'],tints=['Copper','Glacier','Orchid','Lagoon','Rose']
const dlg=$('popup'),content=$('content')
let session=null,me=null,trial=false,restricted=false,contact='',rows=[],view=towns[0],only=false,ready=false,last='',generation=0
let walking=false,block=0,activeCode=null
let hqs=[],maxHQs=1,currentHQ=sessionStorage.getItem('cw-hq')||'primary'
const ownPlot=r=>hqs.find(h=>h.listed&&h.plot===r.plot)
const hqName=h=>'HQ '+(hqs.indexOf(h)+1)+' · '+(h.alias||'Untitled')
const currentName=()=>hqName(hqs.find(h=>h.id===currentHQ))
let ticket=sessionStorage.getItem('cw-trial')||''
const msg=(p,tag,t,cls='')=>{const el=document.createElement(tag);el.textContent=t;el.className=cls;p.append(el);return el}
const p=t=>msg(content,'p',t)
function btn(parent,t,fn,cls=''){
 const b=msg(parent,'button',t,cls)
 b.onclick=async()=>{b.disabled=true;try{await fn()}catch(err){error(err)}finally{b.disabled=false}}
 return b
}
const actions=()=>msg(content,'div','','actions')
function link(parent,title,url,cls=''){
 const a=msg(parent,'a',title,cls);a.href=url;a.rel='noopener noreferrer';return a
}
function modal(eye,title){
 delete content.dataset.tray
 $('eyebrow').textContent=eye;$('heading').textContent=title;content.replaceChildren()
 if(!dlg.open)dlg.showModal()
 dlg.scrollTop=0
}
let toastTimer
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4500)}
function error(e){
 if(dlg.open){content.querySelector('.error')?.remove();msg(content,'p',e.message,'error').scrollIntoView({block:'nearest'})}
 else toast(e.message)
}
$('close').onclick=()=>dlg.close()
dlg.onclose=()=>{if(!dlg.open){content.replaceChildren();if(location.hash.startsWith('#plot-')||location.hash==='#setup')history.replaceState(null,'','/#city-'+view.key)}}
async function api(name,data,target=currentHQ){
 const bound=session&&(data||['export','review'].includes(name))?session:null
 const headers={...(bound?{'X-World-Session':bound}:{}),...(ticket?{Authorization:'Bearer '+ticket}:{}),...(data?{'Content-Type':'application/json'}:{})}
 if(target!=='primary'&&!['directory','trial'].includes(name))headers['X-World-HQ']=target
 const options={headers,method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(12000)}
 let result,after=''
 for(let i=0;i<20;i++){
  const response=await fetch('/api/'+name+after,options)
  const res=await response.json()
  if((bound&&bound!==session)||(name!=='me'&&name!=='directory'&&target!==currentHQ))throw Error('Session changed. Refresh before continuing.')
  if(!response.ok)throw Object.assign(Error(res.error||'Could not connect.'),{status:response.status})
  if(name==='directory'&&!Array.isArray(res))throw Error('Directory unavailable.')
  if(!i)result=res
  else if(name==='export')result.reports.push(...res.reports)
  else result.push(...res)
  const next=response.headers.get('X-World-Next')
  if(!next)return result
  after='?after='+encodeURIComponent(next)
 }
 throw Error('Too many results for this preview. Contact the operator.')
}
function download(obj,name){
 const a=document.createElement('a');a.download=name;a.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}));a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
let byCity=new Map()
const group=t=>byCity.get(t.key)||[]
function indexRows(){byCity=new Map();for(const r of rows){if(!byCity.has(r.city))byCity.set(r.city,[]);byCity.get(r.city).push(r)}}
const count=(n,w)=>n+' '+w+(n===1?'':'s')
function list(){
 if(walking)return residents()
 const q=$('query').value.trim().toLowerCase()
 $('cities').replaceChildren()
 const sorted=[...towns].sort((a,b)=>group(b).length-group(a).length||a.key-b.key)
 for(const t of sorted){
  const people=group(t),nation=places[t.country].name
  if(only&&!people.length||![t.name,nation,...people.map(r=>r.alias)].some(v=>v.toLowerCase().includes(q)))continue
  const b=btn($('cities'),'',()=>choose(t,true),'row'+(t===view?' selected':''))
  b.dataset.city=t.key;b.setAttribute('aria-current',String(t===view))
  msg(b,'span',flags[t.country],'flag')
  const text=msg(b,'span','');msg(text,'strong',t.name);msg(text,'em',nation)
  const n=msg(b,'b','');if(people.some(a=>a.online))msg(n,'i','');msg(n,'span',people.length?count(people.length,'HQ'):'→')
 }
 if(!$('cities').childElementCount)msg($('cities'),'p',q?'No match. Try a different city or name.':'No listings yet. Start a street by listing your HQ.')
}
$('query').oninput=list
for(const id of ['all','inhabited'])$(id).onclick=()=>{
 only=id==='inhabited';$('all').setAttribute('aria-pressed',!only);$('inhabited').setAttribute('aria-pressed',only);list()
}
function art(r){
 const c=document.createElement('canvas');c.width=392;c.height=r.style===1?484:410;c.className='preview';c.setAttribute('aria-hidden','true')
 const ctx=c.getContext('2d')
 const pic=tile({levels:[4,7,3][r.style],tint:r.tint,home:r.style===1,trade:[4,0,5][r.style],sign:r.example?'SAMPLE':r.alias?.toUpperCase()||'HQ',dim:r.state==='recent',dark:!r.online&&r.state!=='recent'},seed(1337+r.city))
 ctx.drawImage(pic,6, c.height-510)
 if(r.online){ctx.scale(2,2);claw(ctx,115,c.height/2-19,1,1.48);halo(ctx,114,c.height/2-27,23,'#73ffd3',.35)}
 return c
}
const scene=streetScene($('buildings'),visit,()=>walk(true),party,venue)
const blockOf=r=>Math.floor(r.slot/9)
const entries=()=>group(view).length?[...group(view)].sort((a,b)=>a.slot-b.slot):samples(view.key)
const blocks=()=>[...new Set(entries().map(blockOf))]
function current(){
 const all=entries()
 if(!all.some(r=>blockOf(r)===block))block=blockOf(all[0])
 return all.filter(r=>blockOf(r)===block)
}
function residents(){
 const here=current(),pages=blocks()
 $('cities').replaceChildren()
 $('streetTitle').textContent=view.name
 const event=district(entries())
 $('streetHint').textContent=(here[0].example?'Fictional street. ':'')+(event.festival?
   'Festival · '+event.houses+' HQs · '+event.completed+' successful runs':
   'Choose a building to visit its public lobby.')
 $('block').textContent='Block '+(block+1)
 $('prev').disabled=pages.indexOf(block)===0
 $('next').disabled=pages.indexOf(block)===pages.length-1
 for(const r of here){
  const b=btn($('cities'),'',()=>visit(r),'row resident')
  b.dataset.state=r.state
  const no=msg(b,'span',String(r.slot+1).padStart(2,'0'),'number')
  const t=msg(b,'span','');msg(t,'strong',r.alias+(r.plot===me?.plot?' · You':ownPlot(r)?' · Yours':''))
  msg(t,'em',stateText(r)+(r.accepts?' · Postcards open':''))
  msg(b,'b','↗')
 }
}
function walk(on){
 walking=on;document.body.classList.toggle('walking',on)
 $('atlasControls').hidden=on;$('walkControls').hidden=!on
 $('walk').textContent=on?'← Globe':'Enter city →'
 list();street()
 if(matchMedia('(max-width:760px)').matches)window.scrollTo(0,0)
}
$('walk').onclick=()=>walk(!walking)
$('minus').onclick=()=>scene.zoom(.8);$('plus').onclick=()=>scene.zoom(1.25);$('centre').onclick=()=>scene.centre()
for(const [id,d] of [['prev',-1],['next',1]])$(id).onclick=()=>{
 const pages=blocks();block=pages[pages.indexOf(block)+d]??block;list();street()
}
function street(){
 const people=group(view),nation=places[view.country].name
 const country=rows.filter(r=>towns[r.city].country===view.country)
 $('country').textContent=ready?nation+'  /  '+count(country.length,'HQ'):nation
 $('town').textContent=view.name
 const online=people.filter(r=>r.online).length
 $('occupancy').textContent=!ready?'Directory unavailable':restricted&&!me?'Members only':people.length?count(people.length,'building')+' · '+online+(trial?' signalling':' seen in 30m'):'No listed buildings'
 $('claim').textContent=me?.alias?me.city===view.key?'Manage HQ':'Move here':'Claim a plot'
 $('claim').disabled=!ready
 const all=entries()
 $('sceneLabel').textContent=(!people.length?'Sample street':trial?'Trial street · '+(block+1):'Block '+(block+1))+(district(all).festival?' · Festival':'')
 scene.show(view,current(),walking,all)
}
function choose(t,scroll=false){
 view=t;block=me?.listed&&me.city===t.key?blockOf(me):0;history.replaceState(null,'','/#city-'+t.key)
 target=[...t.loc];list();street()
 if(scroll&&matchMedia('(max-width:760px)').matches)$('street').scrollIntoView({block:'center'})
}
const canvas=$('earth'),ctx=canvas.getContext('2d',{alpha:false}),globe=atlas(ctx,true)
let lon=-17,lat=24,w=0,h=0,target=null,drag=null,points=[],lastFrame=-1
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
function resize(){
 const ratio=Math.min(1.6,devicePixelRatio)
 w=canvas.clientWidth;h=canvas.clientHeight;canvas.width=w*ratio;canvas.height=h*ratio
 ctx.setTransform(ratio,0,0,ratio,0,0)
}
new ResizeObserver(resize).observe(canvas);resize()
function draw(ms){
 requestAnimationFrame(draw)
 if((!drag&&ms-lastFrame<46)||document.hidden||document.querySelector("dialog[open]")||!w||!h)return
 lastFrame=ms
 if(target){
  const delta=((target[0]-lon+540)%360)-180,dy=target[1]-lat
  if(reduced.matches||Math.abs(delta)+Math.abs(dy)<.4){[lon,lat]=target;target=null}
  else{lon+=delta*.21;lat+=dy*.21}
 }
 points=[];$('marker').hidden=true
 globe.draw(w,h,reduced.matches?0:ms*.001,lon,lat,0,0,null,false,true,null,({visible,proj})=>{
  if(party())mapEvent(ctx,w,h,ms/1000,{proj,visible,places,focus:0,amount:0},{release:true})
  for(const t of [...towns.filter(t=>t!==view),view]){
   if(!visible(t.loc,1.55))continue
   const [x,y]=proj(t.loc),on=t===view,people=group(t),active=people.some(r=>r.online)
   const color=on?'#ff835e':active?'#73ffce':people.length?'#ffe098':'#a6e9ff'
   const radius=on?6:people.length?4:2.1
   halo(ctx,x,y,radius*5,color,.75);circle(ctx,x,y,radius+1,'#07121a');circle(ctx,x,y,radius,color)
   if(on||active)circle(ctx,x,y,radius+5+(reduced.matches?0:Math.sin(ms/360)*2),color,1)
   if(on){const m=$('marker');m.textContent=view.name;m.hidden=false;m.style.left=clamp(x,66,w-66)+'px';m.style.top=(y-17)+'px'}
   points.push({x,y,t})
  }
 })
}
requestAnimationFrame(draw)
const wrapLongitude=degrees=>((degrees+180)%360+360)%360-180
canvas.onpointerdown=e=>{
 if(drag||e.button!==0)return
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,lon,lat,moved:false}
 target=null;canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.hypot(dx,dy)>=6)drag.moved=true
 lon=wrapLongitude(drag.lon-dx*150/h)
 lat=clamp(drag.lat+dy*150/h,-82,82)
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===drag?.id)drag=null}
canvas.onpointerup=e=>{
 if(e.pointerId!==drag?.id)return
 if(!drag.moved&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<6){
  const d=p=>Math.hypot(p.x-e.offsetX,p.y-e.offsetY)
  const hit=points.sort((a,b)=>d(a)-d(b))[0];if(hit&&d(hit)<21)choose(hit.t)
 }
 drag=null
}
$('rotate').onclick=()=>{target=[...view.loc]}
let visiting=null
const samplesLeft=new Map()
function hostVisit(r,door){
 const sender=r.example?{city:0,style:0,alias:'Claw HQ'}:me?.listed?me:null
 const key=r.city+'/'+r.plot
 const left=r.example?samplesLeft.get(key):undefined
 const still=()=>reduced.matches
 if(sender&&r.accepts)arrive(door,sender.style,still,left!=null)
 const pane=msg(content,'div','','cw-desk')
 desk(pane,{sender,recipient:r,left,
  postage:r.example?null:()=>api('postage',{plot:r.plot}),
  deliver:async design=>{
   if(r.example){samplesLeft.set(key,design);return}
   if(!me?.listed||sender.plot!==me.plot)throw Error('Your listing changed. Reopen the lobby.')
   await api('postcard',{plot:r.plot,design})
  },
  onArrival:()=>{
   arrive(door,sender.style,still,true)
  }
 })
}
function visit(r,preview=false){
 const own=ownPlot(r)
 if(!preview&&own)return own.id===currentHQ?manage():switchHQ(own.id).catch(error)
 visiting=r.example||preview?null:r.plot
 if(visiting)history.replaceState(null,'','/#plot-'+r.plot)
 modal((r.example?'Sample lobby':'Public lobby')+' · '+towns[r.city].name,r.alias)
 const door=lobby(r)
 content.append(door)
 msg(content,'blockquote',greetings[r.greeting])
 const note=streetNote(r)
 if(note)msg(content,'div',note,'cw-sign')
 if(!preview)hostVisit(r,door)
 else p(r.accepts?'Your reception accepts postcards.':'Postcards are off.')
 p(stateText(r)+' · Plot '+(r.slot+1)+' · '+styles[r.style])
 if(r.activity){
  msg(content,'h3',r.simulated||r.example?'Sample activity':'Shared by this HQ')
  p('24 hours before its last check-in. These figures are self-reported.')
  summary(msg(content,'div',''),r.activity)
  if(Object.keys(r.activity).some(githubMetric))p('GitHub figures cover the chosen public account, not this installation. OpenClaw is an organisation subset. Automation totals are for this HQ only.')
 }
 p('Reception only. Private rooms are not connected to this world.')
 const a=actions()
 btn(a,preview?'Back to My HQ':'Back to street',()=>{if(preview)manage();else{dlg.close();walk(true)}},'primary')
 if(!trial&&me&&!preview&&!r.example)btn(a,'Report listing',()=>{
  visiting=null
  modal('Moderator review',r.alias)
  p('Choose the reason for this report. Reports are retained for up to 30 days.')
  const reason=input(content,'Reason',0,['Impersonation','Offensive name','Spam'])
  btn(content,'Submit report',async()=>{await api('report',{plot:r.plot,reason:reason.selectedOptions[0].textContent});dlg.close();toast('Report submitted.')},'primary')
 })
}
function status(r){return r.paused?'Paused · hidden':stateText(r)}
function share(){
 if(navigator.clipboard)navigator.clipboard.writeText(location.origin+'/#plot-'+me.plot).then(()=>p('Link copied.')).catch(showLink)
 else showLink()
}
function showLink(){const a=msg(content,'code',location.origin+'/#plot-'+me.plot);a.scrollIntoView({block:'nearest'})}
function privacy(){
 modal('Privacy · One World','Your building, your call')
 p(trial?'Private rehearsal. Use a made-up name. Each trial identity expires after two hours. Expired rows are cleared on the next housekeeping pass when the site is used. Signing out deletes it. This tab holds a temporary key. No GitHub or Gateway connection.':'GitHub verifies account ownership. We use a keyed identifier and do not save your GitHub profile or token. Your necessary session cookie lasts up to eight hours. Operator: '+contact+'.')
 p('Your alias, virtual city and building choices stay private until you list them. Listing shares them, a lobby greeting and a random plot ID with '+(restricted?'approved members.':trial?'anyone with access to this trial.':'any visitor.')+' A city is not a location check.')
 p('One sign-in can manage multiple independent buildings. Their account link is private. Festivals require three different contributing accounts. Only one building per account may share GitHub totals.')
 p('Optional check-ins show device connectivity. Choose 1–72 hours. The last signal time and interval are private. Visitors see a status and any selected activity totals. Counts disappear after 24 hours or a missed check-in, whichever comes first. People can record or infer activity from updates.')
 p('Plots return to the city after 30 days without a signal (or a listing save for unpaired plots). Your design stays private. Hiding rotates your link and revokes the connection. My HQ lets you export or delete your account and change permissions.')
 p('A new listing shows a crane for the first day. Successful runs bring a van. A new stable OpenClaw release lights up the skyline.')
 p('Postcards are off by default. A listed visitor can leave a printed design with their public building name and virtual city. Only the recipient sees their tray. Records last up to seven days. Closing reception erases incoming cards. Hiding an HQ removes its sent and received cards.')
 p('The Wire refreshes from public sources. Watchlists and tour preferences stay in this browser. This is an independent project, not an official OpenClaw service.')
 if(!trial)p('We use necessary account data to provide the service and consent for optional publication. We retain saved settings until account deletion. Moderators review listing reports for up to 30 days. The network and host process connection information. Contact the operator for access, corrections or concerns. You may complain to your data protection authority.')
 p('The City Lights tour uses fictional activity, dated community snapshots and local browser settings. It never opens a real HQ.')
 link(content,'Original City Lights · London sample tour',tour('tour'))
}
$('privacy').onclick=privacy
function account(t){
 if(me)return (t?me.alias&&me.city===t.key:me.alias||hqs.length>1)?manage():edit(t)
 modal(trial?'01 / Private trial':'01 / Ownership','Claim a building')
 p(trial?'Start a temporary identity for this tab. Use a fictional alias. Other visitors to this trial can see your building only if you list it.':'GitHub confirms ownership. Your profile, email and repositories are not displayed. No private permissions requested.')
 p(trial?'No GitHub or Gateway connection. Expires after two hours or when you sign out.':'Your HQ starts private. Your GitHub login never unlocks your local OpenClaw.')
 if(trial)btn(content,'Start trial',async()=>{
  ticket=(await api('trial',{})).token;sessionStorage.setItem('cw-trial',ticket)
  await sync();edit(t||view)
 },'primary')
 else{
  sessionStorage.setItem('cw-city',String((t||view).key))
  link(content,'Continue with GitHub →','/auth/github','primary')
 }
 btn(content,'Privacy details',privacy)
}
$('account').onclick=()=>account()
$('claim').onclick=()=>account(view)
function input(parent,label,value,options){
 const l=msg(parent,'label',label),el=msg(l,options?'select':'input','')
 if(options)options.forEach((s,i)=>el.add(new Option(s,i)))
 el.value=value;return el
}
function consent(text){
 const l=msg(content,'label','','check'),el=msg(l,'input','')
 el.type='checkbox';msg(l,'span',text);return el
}
function edit(t){
 modal(hqs.length>1?currentName():'02 / Exterior & lobby',me.alias?'Edit your HQ':'Design your HQ')
 const frame=msg(content,'div','')
 const name=input(content,'Building name',me.alias||'');name.maxLength=22;name.placeholder='e.g. Lantern House';name.autocomplete='off'
 const city=input(content,'Virtual city',t?.key??me.city,towns.map(t=>t.name+' · '+places[t.country].name))
 p('Pick a city for your building. It can be anywhere on the map. We never look up your location.')
 const line=msg(content,'div','','split')
 const style=input(line,'Architecture',me.style,styles),tint=input(line,'Finish',me.tint,tints)
 const greeting=input(content,'Reception greeting',me.greeting??0,greetings)
 const listed=consent('List my name, exterior, greeting and virtual city for '+(restricted?'members':trial?'trial visitors':'everyone')+'.')
 p('New HQs show a crane for one day. Postcards stay off until you open reception.')
 listed.checked=me.listed
 const data=()=>({alias:name.value.trim(),city:+city.value,style:+style.value,tint:+tint.value,greeting:+greeting.value,listed:listed.checked})
 const paint=()=>{frame.replaceChildren(art({...data(),online:me.online}));save.textContent=listed.checked?'Save and list HQ':'Save privately'}
 if(me.listed)p('Untick to hide, retire your link and disconnect presence.')
 const save=btn(content,'Save privately',async()=>{
  if(!data().alias){name.focus();throw Error('Give your building a fictional name.')}
  await api('save',data());await sync();choose(towns[me.city]);if(me.listed)walk(true);manage()
 },'primary')
 for(const el of [name,city,style,tint,listed])el.oninput=paint
 paint()
 btn(content,'Account settings',manage)
}
function summary(parent,data){
 parent.replaceChildren()
 if(!Object.keys(data).length)msg(parent,'p','Presence only · no activity counts')
 for(const [k,n] of Object.entries(data)){
  if(!Object.hasOwn(metrics,k))continue
  const line=msg(parent,'div','','total-line')
  msg(line,'span',metrics[k][0]);msg(line,'strong',String(n))
 }
}
function settings(){
 modal(currentName(),'Heartbeat & sharing')
 p(trial?'Trial only. Nothing runs in the background. Send a test signal to refresh your lobby.':'Your connector picks up changes at the next successful check-in. To update sooner, restart it. Any old totals disappear on save.')
 const hours=input(content,'Hours between check-ins (1–72)',me.hours)
 hours.type='number';hours.min=1;hours.max=72;hours.required=true
 p('Visitors see your status. Pick any extra totals to display for the 24 hours before each check-in. Leave all unticked for presence only.')
 p('Successful runs bring a delivery van. Fireworks welcome a new stable OpenClaw release. '+festivalRule)
 const boxes=[]
 for(const github of [false,true]){
  msg(content,'strong',github?'GitHub account · one HQ only':'This OpenClaw · automation')
  if(github){
   const source=hqs.find(h=>h.github&&h.id!==currentHQ)
   if(source){
    p('Shared via '+hqName(source)+'. Untick its GitHub counts and save there before moving them here.')
    continue
   }
   p('Public work by the account chosen on the device. Others may close or merge it. OpenClaw is an organisation subset. Other HQs cannot share GitHub counts while selected here.')
  }
  for(const [k,[name]] of Object.entries(metrics)){
   if(githubMetric(k)!==github)continue
   const check=consent(name);check.checked=me.sharing.includes(k)
   boxes.push([k,check])
  }
 }
 const selected=()=>boxes.filter(([,el])=>el.checked).map(([k])=>k)
 const pick=actions()
 btn(pick,'Presence only',()=>{for(const [,el] of boxes)el.checked=false;paint()})
 msg(content,'strong','Example visitor view')
 const preview=msg(content,'div','')
 const info=msg(content,'p',''),command=msg(content,'code','')
 function paint(){
  const keys=selected()
  summary(preview,sample(keys))
  preview.setAttribute('aria-label','Illustrative totals')
  info.textContent=!keys.length?'':trial?'These are sample totals.':'Also allow the same counts on the paired device. Replace GITHUB_LOGIN with your public account name if shown. Counts can reveal routines, even without names.'
  command.hidden=trial||!keys.length
  command.textContent=command.hidden?'':'node connector/beacon.mjs counts '+keys.join(',')+(keys.some(githubMetric)?' GITHUB_LOGIN':'')
 }
 for(const [,el] of boxes)el.onchange=paint
 paint()
 const a=actions()
 btn(a,'Save sharing',async()=>{
  if(!hours.reportValidity())return
  await api('sharing',{hours:+hours.value,sharing:selected()})
  await sync();manage()
  toast(trial?'Saved. Send a test signal to try it.':'Saved. Changes apply at the next check-in.')
 },'primary')
 btn(a,'Cancel',manage)
}
function reception(){
 if(!me?.listed)return manage()
 modal(currentName()+' / Private tray','Postcards')
 content.dataset.tray='yes'
 const cards=me.cards||[]
 p(me.accepts?'Reception is open to listed neighbours. Only you see this tray.':'Reception is closed. If you open it, listed neighbours can leave a printed card here with their public HQ name and virtual city.')
 p('Cards expire after 7 days. Closing reception clears all received cards. Nobody can send free text, links or files.')
 const a=actions()
 btn(a,me.accepts?'Close and clear reception':'Accept postcards',async()=>{
  await api('reception',{open:!me.accepts})
  await sync();reception()
 },me.accepts?'':'primary')
 btn(a,'Back to My HQ',manage)
 if(me.accepts&&!cards.length)p('No postcards yet. Your street listing now says “Postcards open”.')
 for(const card of cards){
  const tile=msg(content,'section','','cw-arrival')
  const picture=printCard(card,me,card.design)
  tile.append(picture)
  const controls=msg(tile,'div','','cw-buttons')
  btn(controls,'Visit '+card.alias,async()=>{
   await sync()
   if(!rows.some(r=>r.plot===card.plot))throw Error('This building is no longer listed.')
   showPlot(card.plot)
  })
  btn(controls,'Save picture',()=>savePrint(picture))
  btn(controls,'Dismiss',async()=>{
   await api('dismiss-card',{id:card.id})
   await sync();reception()
  })
 }
}
async function switchHQ(id,create=false){
 if(!await sync(id)||currentHQ!==id||!me)throw Error('Selection changed. Reopen My HQ.')
 choose(towns[me.city])
 if(create)edit()
 else manage()
}
function switcher(){
 modal(trial?'Trial account':'GitHub sign-in','Switch HQ')
 p('Choose an OpenClaw for this tab. Other tabs and connections stay as they are.')
 for(const h of hqs){
  const here=h.id===currentHQ
  const b=btn(content,'',()=>here?manage():switchHQ(h.id),'row'+(here?' selected':''))
  const line=msg(b,'span','')
  msg(line,'strong',hqName(h))
  msg(line,'em',(h.listed?towns[h.city].name:'Private')+(h.github?' · GitHub counts':''))
  msg(b,'b',here?'Current':'→')
 }
}
function manage(){
 modal(me.listed?'Listed · '+towns[me.city].name:'Private · Only you',me.alias||'Your account')
 const nav=actions()
 if(hqs.length>1)btn(nav,'Switch HQ',switcher)
 if(hqs.length<maxHQs)btn(nav,'Add HQ',async()=>{
  const {id}=await api('add-hq',{})
  await switchHQ(id,true)
 })
 if(hqs.length===1)p('Another OpenClaw? Add a private HQ under this sign-in. Each pairs separately.')
 else p(currentName()+' · Listing, reception and connection apply only here.')
 if(me.suspended)p('Listing suspended. Please contact '+contact+'.')
 if(me.alias)content.append(art(me))
 if(me.listed)p('Plot '+(me.slot+1)+' · Block '+(1+blockOf(me))+' · '+styles[me.style])
 const line=actions()
 btn(line,me.alias?'Edit building':'Design HQ',()=>edit(me.alias?null:view),'primary')
 if(me.listed){
  btn(line,'View lobby',()=>visit(me,true))
  btn(line,'Postcards'+(me.cards?.length?' · '+me.cards.length:''),reception)
  btn(line,'Share link',share)
  btn(line,'Hide HQ',async()=>{await api('save',{alias:me.alias,city:me.city,style:me.style,tint:me.tint,greeting:me.greeting,listed:false});await sync();manage()})
 }
 msg(content,'h3','Presence')
 p(!me.listed?'List your building first. Presence is optional.':status(me))
 if(me.listed){
  if(me.paired)p('Every '+me.hours+'h · '+(me.sharing.length?count(me.sharing.length,'count')+' selected':'Presence only'))
  const a=actions()
  const act=async name=>{await api(name,{});await sync();manage()}
  if(!me.paired)btn(a,trial?'Try pairing':'Connect OpenClaw',pair,'primary')
  else{
   btn(a,'Heartbeat & sharing',settings)
   if(trial&&!me.paused)btn(a,'Send test signal',async()=>{
    await act('light')
    toast('Test signal received. Check your lobby.')
   })
   btn(a,me.paused?'Resume':'Pause',()=>act(me.paused?'resume':'pause'))
   if(!trial)btn(a,'Replace',pair)
   btn(a,'Disconnect',()=>act('disconnect'))
  }
  const more=actions()
  btn(more,'Go to my street →',()=>{dlg.close();choose(towns[me.city]);walk(true)})
 }
 if(me.admin)btn(actions(),'Moderation queue',review)
 msg(content,'h3','Private interior')
 p('This link opens only the local app or tunnel on this device (port 18774). Switching World HQs does not change the link or grant access.')
 link(content,'Open local HQ ↗','http://127.0.0.1:18774/overview#shift').target='_blank'
 if(currentHQ!=='primary')btn(actions(),'Remove this HQ',()=>{
  modal('Only '+currentName(),'Remove this HQ?')
  p('Erases this World building, its postcards and connection. Your other HQs and local OpenClaws stay untouched.')
  btn(actions(),'Remove permanently',async()=>{
   await api('remove-hq',{})
   await switchHQ('primary')
  },'danger')
  btn(content,'Cancel',manage)
 },'danger')
 msg(content,'h3',trial?'Trial account':'GitHub sign-in')
 if(hqs.length>1)p('Account controls cover all '+hqs.length+' HQs.'+(trial?' Ending this trial erases them all.':''))
 const a=actions()
 btn(a,'Export data',async()=>download(await api('export'),'claw-world.json'))
 btn(a,trial?'End trial':'Sign out',()=>leave('logout'))
 btn(a,'Delete account',()=>{
  const multi=hqs.length>1
  modal('Entire World account',multi?'Delete all HQs?':'Delete your HQ?')
  p('All your World listings, private drafts, pairings and this World account will be erased. Your GitHub account and local OpenClaws are untouched.')
  btn(actions(),'Delete permanently',()=>leave('delete',multi?{allHQs:true}:{}),'danger')
  btn(content,'Cancel',manage)
 },'danger')
}
async function leave(action,data={}){
 await api(action,data)
 currentHQ='primary';hqs=[];sessionStorage.removeItem('cw-hq')
 activeCode=session=me=null;ticket='';sessionStorage.removeItem('cw-trial')
 dlg.close();await refresh();toast(action==='delete'?'Account deleted.':'Signed out.')
}
async function review(){
 const reports=await api('review')
 modal('Operator','Moderation queue')
 if(!reports.length)p('Nothing awaiting review.')
 for(const row of reports){
  msg(content,'h3',row.alias)
  p(row.suspended?'Suspended':row.reason+' · '+count(row.reports,'report'))
  const line=actions()
  for(const action of row.suspended?['restore']:['dismiss','suspend']){
   btn(line,action,async()=>{
    if(action==='suspend'&&!confirm('Hide listing and revoke its connector?'))return
    await api('moderate',{plot:row.plot,action});await sync();await review()
   })
  }
 }
 btn(content,'Back to My HQ',manage)
}
function pair(){
 modal(currentName(),trial?'Trial pairing':'Connect OpenClaw')
 p(trial?'This is a rehearsal. A simulated connector will spend a real single-use trial code. No installation or Gateway access.':'The connector sends an empty signal after a successful local check. The default is every 24 hours. After pairing, choose 1–72 hours in Heartbeat & sharing.')
 p('Recent check-ins light your building for 30 minutes. After the expected interval plus 15 minutes the check-in is overdue. After a week the HQ goes dormant. After 30 days the city reclaims its plot.')
 p('Visitors see status only by default. Additional totals need separate permission. Replacing a connection resets those choices.')
 const agree=consent('Show recent connectivity to '+(restricted?'members':trial?'trial visitors':'visitors')+'. I can pause or disconnect.')
 const go=btn(content,'Generate pairing code',async()=>{
  if(!agree.checked)return
  const result=await api('pair',{})
  if(!dlg.open||!go.isConnected){await api('cancel',{});return}
  modal(currentName(),'Pair your Claw')
  p('Single use. Enter this code only on the OpenClaw for '+currentName()+'.')
  activeCode=result.code
  msg(content,'code',result.code,'pairCode')
  const left=p('Expires in 10 minutes. Keep this code private.')
  const expires=Date.now()+result.expiresIn*1000
  const timer=setInterval(()=>{
   const secs=Math.ceil((expires-Date.now())/1000)
   if(!left.isConnected||activeCode!==result.code){clearInterval(timer);return}
   if(secs<=0){clearInterval(timer);activeCode=null;manage();p('Pairing code expired.');return}
   left.textContent='Expires in '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')+' · Keep private'
  },1000)
  if(trial){
   p('Trial only. This code cannot connect real hardware. The simulator will send one test signal.')
   btn(content,'Simulate connection',async()=>{await api('simulate',{code:result.code});activeCode=null;await sync();manage()},'primary')
  }else{
   const prompt='Review the standalone connector at '+result.origin+'/beacon.mjs. Verify its origin with me, then help me run node beacon.mjs pair '+result.origin+' and enter the code in the terminal, not chat. Test with node beacon.mjs once. Ask before installing a background service. Do not change my Gateway.'
   p('Ask your agent to help. Enter the code only in the private terminal prompt.')
   const box=msg(content,'code',prompt)
   btn(actions(),'Copy agent instructions',async()=>{
    try{await navigator.clipboard.writeText(prompt);p('Copied without the code.')}
    catch{const range=document.createRange();range.selectNodeContents(box);window.getSelection().removeAllRanges();window.getSelection().addRange(range);p('Selected. Copy the text manually.')}
   })
   link(content,'Download beacon.mjs','/beacon.mjs').download='beacon.mjs'
   p('Node 22+ · run for foreground mode, install for a Linux user service. Uninstall with node beacon.mjs uninstall.')
  }
  btn(content,'Cancel code',async()=>{await api('cancel',{});activeCode=null;manage()})
 },'primary')
 go.disabled=true;agree.onchange=()=>go.disabled=!agree.checked
}
async function sync(target=currentHQ){
 const n=++generation
 const info=await api('me',undefined,target)
 // A directory outage must not prevent sign-out, withdrawal, export or erasure.
 const entries=info.restricted&&!info.me?[]:await api('directory').catch(()=>null)
 if(n!==generation)return
 const changed=JSON.stringify([info,entries])!==last
 if(!changed&&ready)return true
 const switching=target!==currentHQ
 const lost=me&&(!info.me||!switching&&session!==info.session),prior=me
 const previousLobby=visiting&&rows.find(r=>r.plot===visiting)
 if(lost||switching)activeCode=null
 currentHQ=info.selected;hqs=info.hqs;maxHQs=info.maxHQs
 if(currentHQ==='primary')sessionStorage.removeItem('cw-hq')
 else sessionStorage.setItem('cw-hq',currentHQ)
 session=info.session
 if(info.mode!=='trial'&&ticket){ticket='';sessionStorage.removeItem('cw-trial')}
 last=JSON.stringify([info,entries]);ready=entries!==null
 me=info.me;trial=info.mode==='trial';rows=entries??[];indexRows();restricted=info.restricted;contact=info.contact
 if(lost&&dlg.open){dlg.close();toast('Session ended.')}
 $('account').disabled=false;$('account').textContent=me?'My HQ':trial?'Try it':'Sign in'
 if(me?.cards?.length){
  $('account').dataset.mail=me.cards.length
  $('account').setAttribute('aria-label','My HQ, '+count(me.cards.length,'postcard'))
  $('account').title=count(me.cards.length,'postcard')+' at reception'
 }else{
  delete $('account').dataset.mail
  $('account').removeAttribute('aria-label')
  $('account').removeAttribute('title')
 }
 $('mode').textContent=trial?'Preview':restricted?'Members':'Community'
 $('online').textContent=!ready?'Directory unavailable':restricted&&!me?'Sign in to view members':count(rows.filter(r=>r.online).length,trial?'test signal':'HQ')+(trial?'':' seen in 30m')
 $('intro').textContent=trial?'Explore 54 cities or try a building for two hours. Sample streets are fictional.':'Choose a virtual city. Interiors stay on your device.'
 $('total').textContent=!ready?'Directory unavailable':'54 cities · '+count(rows.length,'listing')
 list();street()
 if(switching)return true
 if(visiting&&dlg.open){
  const next=rows.find(r=>r.plot===visiting)
  // A refresh elsewhere in the city must not discard an unfinished postcard.
  const identity=r=>r?.listed?[r.plot,r.alias,r.city,r.style]:null
  if(!next)dlg.close()
  else if(JSON.stringify([previousLobby,identity(prior)])!==JSON.stringify([next,identity(me)]))visit(next)
 }
 if(activeCode&&me?.paired&&(!prior?.paired||prior.signalConsent!==me.signalConsent)){activeCode=null;manage()}
 if(!lost&&prior&&me&&dlg.open&&!visiting){
  if(content.dataset.tray&&(JSON.stringify(prior.cards)!==JSON.stringify(me.cards)||prior.accepts!==me.accepts||!me.listed))reception()
  else if(content.querySelector('h3')&&(prior.online!==me.online||prior.listed!==me.listed||prior.cards?.length!==me.cards?.length))manage()
 }
 return true
}
dlg.addEventListener('close',()=>{
 visiting=null
 if(activeCode){activeCode=null;api('cancel',{}).catch(()=>toast('Code could not be cancelled. It expires in 10 minutes.'))}
})
async function refresh(){
 try{await sync()}catch(e){
  activeCode=session=me=null;hqs=[]
  if(e.status===404&&currentHQ!=='primary'){
   currentHQ='primary';sessionStorage.removeItem('cw-hq')
   if(dlg.open)dlg.close()
   toast('Selected HQ unavailable. Reopen My HQ.')
   return refresh()
  }
  ready=false;rows=[];indexRows();list();street();$('online').textContent='Offline · reconnecting';$('account').disabled=true
  $('total').textContent='Directory unavailable';$('account').textContent='Offline'
  delete $('account').dataset.mail;$('account').removeAttribute('aria-label');$('account').removeAttribute('title')
  if(dlg.open)dlg.close()
 }
}
function showGuide(){
 modal('Setup   /   01–03','Make yourself at home')
 msg(content,'h3','1  ·  Pick a city')
 p('Choose any city, then Claim a plot. Browsing never requires a World account.')
 msg(content,'h3','2  ·  Design your HQ')
 p(trial?'This preview uses temporary buildings. Choose Start trial and use a made-up name. No GitHub account or real device needed.':'Continue with GitHub. Name your HQ and choose a finish. A private save is visible only to you. Tick the listing box to invite visitors into reception.')
 msg(content,'h3','3  ·  Light your windows')
 p(trial?'Tick the trial listing box and save. In My HQ select Try pairing, allow status, generate a code and choose Simulate connection. End trial to erase it.':'Optional: My HQ → Connect OpenClaw. Generate a one-use code. Review the connector and follow the terminal instructions on your OpenClaw machine. Never put a pairing code in a chat.')
 p('Your private dashboard is a separate local app. It needs no World account. The setup guide in the repository explains how to run it.')
 const a=actions()
 btn(a,me?'My HQ':'Claim a plot',()=>account(view),'primary')
 btn(a,'Privacy',privacy)
}
$('guide').onclick=showGuide
function release(auto=false){
 if(auto&&reduced.matches)return
 if(!auto&&walking)walk(false)
 partyUntil=Date.now()+(auto?8500:90000)
 $('celebrate').textContent='End fireworks ×'
 $('celebrate').setAttribute('aria-pressed','true')
}
function endParty(){
 partyUntil=0
 $('celebrate').textContent='✦ Fireworks'
 $('celebrate').setAttribute('aria-pressed','false')
}
setInterval(()=>{if(partyUntil&&!party())endParty()},500)
$('celebrate').onclick=()=>party()?endParty():release()
const tour=hash=>'/tour?city='+view.key+'#'+hash
function journey(){
 modal('Discord Plaza   /   Issue Centre','Discord → GitHub')
 p('Follow a bug from a fictional Discord conversation through a real issue, patch and review. The fireworks at the end are a re-enactment.')
 for(const [i,s] of stories.entries()){
  const a=link(content,'',tour('story-'+i),'story')
  msg(a,'small',s.repo+'   /   #'+s.issue+' → PR #'+s.pr)
  msg(a,'strong',s.summary+'  →')
 }
 link(content,'Join OpenClaw on Discord ↗','https://openclaw.ai/discord').target='_blank'
}
$('journey').onclick=journey
$('lights').onclick=()=>{
 modal('City Lights   /   London sample','Explore the demo HQ')
 p('17 rooms at 08:12 UTC. Follow a failed release through Night Shift. This fictional London building is separate from your street listing and your private, local HQ.')
 const main=actions()
 link(main,'Explore demo HQ →','/demo?city='+view.key,'primary')
 link(main,'Watch film · 1:36',tour('film'),'btn')
 msg(content,'h3','Original City Lights')
 p('The earlier London sample has its own fictional jobs and readings.')
 const a=actions()
 for(const [name,key] of [['Take the tour','tour'],['Original HQ','hq'],['Sample shift','shift'],['Claw Wrapped','wrapped'],['Time lapse','rewind'],['Studio','studio']])link(a,name,tour(key),'btn')
 btn(content,'Community venues →',venues)
}
function venue(id){
 if(dlg.open)dlg.close()
 if(id===0)return journey()
 if(id===1)return wire.open(1)
 if(id===4)return wire.open()
 if(id===5)return wire.open(2)
 location.assign(tour('venue-'+id))
}
function venues(){
 modal(view.name+'   /   City guide','Community venues')
 const all=entries(),event=district(all)
 msg(content,'h3',event.festival?'Neighbourhood festival':'Around the neighbourhood')
 p((all[0]?.example?'Fictional examples. ':'')+event.houses+' contributing HQs · '+event.completed+' successful runs · '+event.merges+' merged PRs.')
 p(festivalRule)
 p('Cranes mark new HQs. Vans illustrate successful runs. Fireworks mark a new OpenClaw release. A listing marked “Postcards open” welcomes visits.')
 for(const s of stops)btn(content,s.name+' →',()=>venue(s.id),'venue')
 btn(content,'✦ Light up the world',()=>{dlg.close();release()},'primary')
}
$('venues').onclick=venues
const wire=connectWire({release:()=>release(),stopAt:i=>location.assign(tour('venue-'+i)),watch:i=>location.assign(tour('story-'+i)),festival:tag=>{toast('New OpenClaw release · '+tag);release(true)}})
await refresh()
function route(){
 const fragment=location.hash.slice(1)
 if(fragment==='setup')showGuide()
 else if(fragment==='mine'&&me){
  const intended=sessionStorage.getItem('cw-plot')
  sessionStorage.removeItem('cw-plot')
  if(intended&&rows.some(r=>r.plot===intended)){showPlot(intended);return}
  const t=towns[me.alias?me.city:Number(sessionStorage.getItem('cw-city'))]||view
  choose(t);account(me.alias?undefined:t)
 }else if(fragment.startsWith('plot-'))showPlot(fragment.slice(5))
 else if(/^street-\d{1,2}$/.test(fragment)&&towns[+fragment.slice(7)]){
  choose(towns[+fragment.slice(7)]);walk(true);history.replaceState(null,'','/#'+fragment)
 }
 else if(fragment.startsWith('city-')&&towns[+fragment.slice(5)])choose(towns[+fragment.slice(5)])
 else if(['denied','expired','cancelled','failed'].includes(fragment))toast('GitHub sign-in: '+fragment+'.')
 else if(me?.alias)choose(towns[me.city])
}
function showPlot(plot){
 const item=rows.find(r=>r.plot===plot)
 if(item){choose(towns[item.city]);block=blockOf(item);walk(true);visit(item)}
 else if(restricted&&!me){sessionStorage.setItem('cw-plot',plot);account()}
 else toast(ready?'This building is not listed.':'Directory unavailable.')
}
route()
window.addEventListener('hashchange',async()=>{await refresh();route()})
setInterval(()=>{if(!document.hidden)refresh()},30000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
