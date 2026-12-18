import {stories} from './stories.js'
import {places,clamp,atlas,num,total,mix,halo,circle,pill} from './atlas.js'
import {neighbourhood,claw,slab} from './city.js'
import {profile,stats,sun,lightAt,weather,season,save,layers,events,jobs,colours,hats,towers,shortcuts} from './sim.js'
import {flight,atmosphere,fireworks,ease} from './sky.js'
import {ticketAt,mapEvent} from './island.js'
import {community} from './community.js'
import {dispatch,taskTitle,week,recap} from './routes.js'
const $=id=>document.getElementById(id)
const names=['Atlas','Orbital drop','World pulse','Rising London','Dispatch','Community district','Week in review','My Claw','Showcase','London → Community district','Claw World','Release night']
const menu=['Atlas','Flight','Pulse','Skyline','Dispatch','District','Rewind','My Claw']
const duration=[0,27,30,19,26,0,14,0,0,40,130,14]
const content=$('content'),modal=$('modal')
function button(parent,label,fn,cls=''){
 const b=document.createElement('button');b.textContent=label;b.onclick=fn;b.className=cls;parent.append(b);return b
}
function show(title,eyebrow){
 content.replaceChildren();$('heading').textContent=title;$('topic').textContent=eyebrow
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
const html=s=>content.insertAdjacentHTML('beforeend',s)
function para(s){const el=document.createElement('p');el.textContent=s;content.append(el);return el}
const btn=(label,fn,cls)=>button(content,label,fn,cls)
function choose(parent,name,items,selected,change){
 const select=document.createElement('select');select.setAttribute('aria-label',name)
 items.forEach((s,i)=>select.add(new Option(s,String(i))))
 select.value=String(selected)
 select.onchange=()=>change(+select.value)
 if(parent===content){
  const label=document.createElement('label');label.textContent=name;label.append(select);parent.append(label)
 }else parent.append(select)
 return select
}
export function setup(nav){
 const layer=$('deck'),canvas=$('vista'),c=canvas.getContext('2d',{alpha:false}),rail=$('scrub'),info=$('deckInfo')
 const globe=atlas(c),weekly=week(),reduced=matchMedia('(prefers-reduced-motion:reduce)')
 let mode=0,prev=0,progress=0,playing=false,direction=1,w=0,h=0,London,street,live=false,dirty=false,lastInfo='',since=0,dayEnd=0,layerId=0,guest=0,wait=false,booked=0,roll=null,record=null,download=null,joined=0,oldU=0,stamp=0,spin=0,pressed=null
 const ui={btn,show,para,html}
 const active=community(ui,id=>{modal.close();nav.stopAt(id)},()=>{modal.close();nav.ship()},()=>{modal.close();nav.watch(0)})
 const extra=$('extra'),add=(label,fn,cls)=>button(extra,label,fn,cls)
 const set=(phase,caption)=>{
  if($('phase').textContent!==phase)$('phase').textContent=phase
  if($('caption').textContent!==caption)$('caption').textContent=caption
 }
 const persist=()=>{dirty=true;save()}
 const expedition=()=>{
  show('Explore','City Lights   /   Simulated')
  names.slice(1,8).forEach((name,i)=>btn('0'+(i+1)+'   '+name+'   →',()=>enter(i+1),'long'))
  btn('Visitors’ quarter →',()=>visit(2),'long')
  btn('Watch a fix',()=>enter(9,true),'primary')
  btn('✦ Release fireworks',()=>enter(11,true))
  btn('Play 2:10 tour',()=>enter(10,true))
  btn('Discord → GitHub',()=>enter(5))
  btn('Events & weather',()=>{if(![1,2,3,5].includes(mode))enter(3);settings()})
  para('Fictional world. Selected GitHub milestones are public snapshots. No sign-in, installations or private feeds.')
 }
 for(const i of [1,2,3,4,5,6,7])button($('menu'),menu[i],()=>enter(i))
 $('more').onclick=$('switcher').onclick=expedition
 function playback(value){
  playing=!!value
  $('pause').textContent=playing?'Pause':(direction>0?progress>=1:progress<=0)?'Replay':'Play'
 }
 function toggle(){
  if(!playing&&(direction>0?progress>=1:progress<=0))progress=direction>0?0:1
  playback(!playing)
 }
 function close(){
  if(record){cancelRecord();return}
  if(modal.open)modal.close()
  if(!mode)return
  clearRoom()
  live=false;mode=0;layer.hidden=true;document.querySelector('main').inert=false
  $('brand').focus({preventScroll:true})
  if(dirty){London=null;nav.refresh();dirty=false}
 }
 $('dismiss').onclick=close;$('pause').onclick=toggle
 function seek(value){if(record)return;progress=clamp(value);playback(false)}
 rail.oninput=()=>seek(+rail.value/1000)
 function resize(){
  w=canvas.clientWidth;h=canvas.clientHeight
  const r=Math.min(devicePixelRatio,1.55,Math.sqrt(2200000/(w*h)))
  canvas.width=Math.round(w*r);canvas.height=Math.round(h*r)
  c.setTransform(r,0,0,r,0,0)
 }
 function visit(trade){guest=trade===6?1:trade===1?2:0;enter(8)}
 function settings(){
  show('Set the scene','Local simulation  /  No weather feed')
  choose(content,'Weather',['Seasonal','Rain','Snow','Dry'],profile.sky,x=>{profile.sky=x;persist()})
  choose(content,'Celebration',events,profile.event,x=>{profile.event=x;persist();since=performance.now()})
  para('A release sets off fireworks. A milestone raises a monument on the skyline. New Year follows midnight around the globe in World pulse.')
  btn('View skyline',()=>enter(3),'primary');btn('World pulse',()=>enter(2))
  btn('Done',()=>modal.close())
 }
 function custom(){
  show('Meet your Claw','Browser-only   /   Simulated')
  const l=document.createElement('label'),n=document.createElement('input');n.value=profile.name;n.maxLength=16;l.textContent='Name';l.append(n);content.append(l)
  n.oninput=()=>{profile.name=n.value.replace(/[^\p{L}\d _-]/gu,'').trim()||'Pip';persist()}
  const paints=colours.map((colour,i)=>{
   const b=btn('',()=>{profile.color=colour;paints.forEach(el=>el.classList.toggle('selected',el===b));persist()},'paint'+(profile.color===colour?' selected':''))
   b.style.background=colour;b.setAttribute('aria-label',['Coral','Mint','Gold','Orchid','Sky'][i]);return b
  })
  for(const [label,values,key] of [['Headwear',hats,'hat'],['HQ design',towers,'tower'],['Activity',['Coffee break','At work','Rush hour'],'state'],['Assignment',jobs,'job']])
   choose(content,label,values,profile[key],x=>{profile[key]=x;persist();if(key==='tower')London=null})
  choose(content,'Showcase',['Private','Open in demo'],+profile.open,x=>{profile.open=!!x;persist()})
  para('Saved on this device only. Changing the sample sign publishes nothing.')
  btn('See my desk',()=>modal.close(),'primary');btn('See my building',()=>{enter(3);seek(1)})
  if(profile.skills.length){para('My demo skills');profile.skills.forEach(s=>btn(s,()=>active.skill(shortcuts.indexOf(s))))}
 }
 function routes(){
  if(profile.open)btn('London sample',()=>{modal.close();close();nav.home()})
  btn('Visit another →',()=>visit([2,6,1][(guest+1)%3]))
 }
 function startVisit(){
  show(['Night Library','Beacon Studio','Code Campus'][guest],'Opt-in showcase   /   Fictional hosts')
  para(['Juniper turns overnight field notes into a morning brief.','Mica makes colour palettes for new worlds.','Copper turns merged changes into release notes.'][guest])
  btn('Try '+shortcuts[guest],()=>active.skill(guest),'primary')
  routes()
 }
 function enter(next,explicit=false,start=0){
  if(!record){clearRoom();layer.classList.remove('filming');canvas.style.cursor='';pressed=null}
  if(record)return
  if(modal.open)modal.close()
  if([5,9,11].includes(next)){
   close()
   if(next===5)nav.stopAt(0)
   else if(next===9)nav.watch(0)
   else nav.release()
   return
  }
  if(!mode)nav.reset()

  mode=next;roll=null;layer.dataset.mode=String(mode);layer.hidden=false;document.querySelector('main').inert=true
  $('deckTitle').textContent=names[next]
  $('dismiss').focus({preventScroll:true})
  resize();progress=next===7?1:start/(duration[next]||1);direction=1;prev=0;lastInfo='';dayEnd=Date.now();since=performance.now();stamp=0
  rail.hidden=$('pause').hidden=!duration[mode];info.hidden=true;extra.replaceChildren()
  playback(duration[next]&&(explicit||!reduced.matches))
  $('dismiss').textContent=next===10?'× End tour':'‹ Back'
  if(next===10)document.body.classList.add('tour')
  if(window.captureClock&&next===10)layer.classList.add('filming')
  if([3,6,10].includes(mode)&&!London)London=neighbourhood(places[0].towns[0])
  if(noGL&&[1,7,8].includes(mode)){
   show('3D unavailable','WebGL 2 required');btn('Illustrated city',()=>enter(3))
  }
  if([1,7,8,10].includes(mode)&&!street&&!wait&&!noGL){
   wait=true
   import('./approach.js').then(m=>{street=m.approach();prev=0;wait=false}).catch(err=>{wait=false;noGL=true;if(![1,7,8].includes(mode))return;show('3D unavailable','WebGL 2 required');para('Try hardware acceleration or switch to the illustrated city.');btn('Illustrated city',()=>enter(3));console.error(err)})
  }
  if(mode===1){
   const reverse=add('Reverse',()=>{direction*=-1;if(progress===0)direction=1;if(progress===1)direction=-1;reverse.textContent=direction<0?'Forward':'Reverse';playback(true)})
   add('My Claw',()=>enter(7))
   add('17 rooms →',()=>{close();nav.home()},'primary')
  }
  if(mode===2){
   choose(extra,'Map layer',layers,layerId,i=>{layerId=i;lastInfo=''})
   add('Events',settings)
  }
  if(mode===3){
   add('+ New Claw',()=>{seek(1);joined=Math.min(joined+1,12);since=performance.now()})
   add('Events',settings);add('✦ Fireworks',()=>enter(11,true));add('Watch a fix',()=>enter(9,true));add('Visit',()=>visit(2))
  }
  if(mode===4){
   choose(extra,'Send assignment',jobs,profile.job,i=>{profile.job=i;persist();progress=0;playback(true)})
   add('Go to desk →',()=>enter(7))
  }
  if(mode===10){
   add('Shift',()=>{progress=32/130;playback(true)})
   add('Wire',()=>{progress=75/130;playback(true)})
   add('Jump to fix',()=>{progress=90/130;playback(true)})
   add('✦ Fireworks',()=>{progress=116/130;playback(true)})
  }
  if(mode===6){
   add('Save film',recordFilm,'primary')
   add('Weekly log',()=>{show('The week in numbers','Simulated  /  '+weekly.start);jobs.forEach((s,i)=>para(s+' · '+weekly.sums[i]));para(weekly.all+' sample tasks. This film contains only simulated activity and your local Claw name.')})
  }
  if(mode===7){
   add('Customise',custom,'primary');add('My skyline',()=>{enter(3);seek(1)})
   add('Visit others',()=>visit(2))
  }
  if(mode===8){
   add('Try skill',startVisit,'primary');add('Next host',()=>visit([2,6,1][(guest+1)%3]));add('ClawHub',()=>{close();nav.stopAt(5)})
  }
  if(!live){live=true;cancelAnimationFrame(booked);booked=requestAnimationFrame(render)}
 }
 function recordFilm(){
  if(!canvas.captureStream||typeof MediaRecorder==='undefined'){show('Video export unavailable','Week in review');para('Use a current desktop Chromium browser to save the film.');return}
  const types=['video/webm;codecs=vp8','video/webm','video/mp4'].filter(m=>MediaRecorder.isTypeSupported(m))
  if(!types.length)return
  const stream=canvas.captureStream(25),bits=[]
  try{
   record=new MediaRecorder(stream,{mimeType:types[0],videoBitsPerSecond:5500000})
   const rec=record
   rec.ondataavailable=e=>{if(e.data.size)bits.push(e.data)}
   rec.onstop=()=>{
    stream.getTracks().forEach(t=>t.stop())
    if(rec!==record)return
    record=null;enter(6);seek(1)
    if(download)URL.revokeObjectURL(download)
    download=URL.createObjectURL(new Blob(bits,{type:rec.mimeType}))
    show('Your week is ready','Sample activity only')
    const a=document.createElement('a');a.download='Claw-World-'+weekly.start+(types[0].includes('mp4')?'.mp4':'.webm');a.href=download;a.textContent='Download film ↓';content.append(a)
    para('Includes your local Claw name. Nothing has been uploaded.')
   }
   rec.start();progress=0;prev=0;direction=1;playback(true);extra.replaceChildren();add('Cancel',cancelRecord);rail.hidden=$('pause').hidden=true
  }catch{stream.getTracks().forEach(t=>t.stop());record=null;show('Export unavailable','Week in review');para('Your browser did not start a local recording.')}
 }
 function cancelRecord(){if(!record)return;const r=record;record=null;if(r.state==='recording')r.stop();enter(6)}
 function pulse(t,u){
  const now=dayEnd-(1-u)*86400000,data=places.map(p=>stats(p,now,layerId)),s=sun(now)
  const tint=['#ffb25a','#91ffe2','#77cfff','#ff97c4','#fff487','#b5a6ff','#ff845f'][layerId]
  const midnight=season()===6,lon=s[0]+(midnight?180:0)+spin
  globe.draw(w,h,t,lon,19,0,0,null,w<=740,true,{sun:s,data,tint,layer:layerId})
  const top=data.map((o,i)=>({...o,i})).sort((a,b)=>b.count-a.count)
  const stamp=new Date(now).toISOString().slice(11,16)
  const title=midnight?'New Year · midnight wave':layers[layerId]
  set('24 hours in 30 seconds   /   '+stamp+' UTC',title+' · '+num(data.reduce((a,b)=>a+b.count,0)))
  if(midnight||season()===2)fireworks(c,w,h,t,.88)
  const key=stamp+layerId
  if(lastInfo!==key){
   info.hidden=false;lastInfo=key
   info.innerHTML='<small>Top regions</small>'+top.slice(0,4).map(o=>'<span>'+places[o.i].name+' <b>'+num(o.count)+'</b></span><em style="width:'+o.count/top[0].count*100+'%;background:'+tint+'"></em>').join('')+'<p>'+places[top[0].i].name+' · '+top[0].tag+' leads</p>'
  }
 }
 function skyline(t,u,ms){
  const time=dayEnd-31536000000*(1-u),a=London.arrivals
  const count=a.length-12,limit=clamp((count*u+(u===1?joined:0))/a.length)
  const target=joined&&u===1?a[count+joined-1]:London.home
  const zoom=joined&&u===1?ease((ms-since)/1100):0
  const k=.87+u*.28+zoom*.46
  London.draw(c,w,h,t,{x:zoom*target.x,y:-19+zoom*target.y,k},null,null,w<700,{growth:limit,time,clean:true})
  const scale=(w<700?clamp(w/580,.68,1):clamp(w/1180,.79,1.46))*k
  const X=w*(w<700?.5:.575),Y=h*(w<700?.51:.55)+19*scale
  if(zoom>.72&&season()!==3)pill(c,X+(1-zoom)*target.x*scale,clamp(Y+((1-zoom)*target.y-target.levels*17-22)*scale,110,h-145),'New · '+target.name,'home')
  if(season()===3){
   const b=ease((ms-since)/2000)
   for(let j=0;j<5;j++)slab(c,X,Y-j*14*b,47-j*7,14,'#cd7942','#82583b','#ffed92')
   claw(c,X,Y-56*b,t,3.2,'#ffcf58',0);pill(c,X,Y-146,'20,000 · Founders’ plaza','home')
  }else if(season()===5){
   for(let i=0;i<9;i++){
    const x=(t*54+i*102)%w,y=h*.38+58*Math.sin(i+t),a=10*Math.sin(i+t*9)
    c.strokeStyle='#120e22';c.lineWidth=4;c.beginPath();c.moveTo(x-13,y+a);c.lineTo(x,y);c.lineTo(x+13,y+a);c.stroke()
   }
  }
  const buildings=London.tiles.filter(p=>p.kind==='tower'&&(!p.born||p.born<=limit+.000001)).length
  set('London   /   '+new Date(time).toLocaleString('en-GB',{month:'short',year:'numeric'})+'   /   '+events[season()],buildings+' buildings'+(joined&&u===1?' · '+joined+(joined===1?' new Claw':' new Claws'):' · one year of growth'))
  extra.firstChild.disabled=joined>=12
 }
 const room=$('tourRoom')
 let roomPath='',roomStart=0,noGL=false
 function clearRoom(){
  nav.showcase(null)
  room.replaceChildren();room.hidden=true;roomPath=''
  document.body.classList.remove('tour')
 }
 function roomReady(){
  return room.firstChild?.contentDocument?.body?.dataset.ready==='yes'
 }
 function roomPending(){return roomPath&&!roomReady()&&performance.now()-roomStart<45000}
 function interior(path){
  if(path!==roomPath){
   roomPath=path;roomStart=performance.now()
   room.replaceChildren();room.hidden=true
   if(path){
    const f=document.createElement('iframe')
    f.title='Demo HQ';f.inert=true;f.src=path;room.append(f)
   }
  }
  room.hidden=!path
  room.style.opacity=roomReady()?'1':'0'
 }
 function skylineView(t,k=1,growth=1){
  London.draw(c,w,h,t,{x:0,y:0,k},null,null,w<740,{growth,clean:true,quiet:true})
 }
 function finale(s,t){
  const link=[places[2].towns[0],places[0].towns[0]]
  const fireworksOn=s>=26
  const map=(yaw,lat,z,linkOn)=>{
   globe.draw(w,h,t,yaw,lat,0,z,null,w<740,true)
   globe.overlay(geo=>mapEvent(c,w,h,s-8,geo,{link:linkOn?link:null,release:fireworksOn,film:true}))
  }
  if(s>=8&&s<12){
   map(74-12*ease((s-8)/4),43,0,true)
   set('Illustrated collaboration   /   Tokyo → London','A Claw in London picks up the report.')
  }else if(s<29){
   const job=ticketAt(s,0),v=job.view
   if(s<2){
    const q=ease(s/2);v.y*=q;v.k=mix(1.04,v.k,q)
   }
   London.draw(c,w,h,t,v,null,null,w<740,{clean:true,ticket:fireworksOn?null:job,celebrate:fireworksOn})
   if(fireworksOn)set('Simulated release   /   London','Release Tower lights up the city.')
   else set(job.phase,job.caption)
  }else if(s<33){
   if(street)flight(c,w,h,t,.62-.11*ease((s-29)/4),globe,street,profile,0)
   else skylineView(t,1.06)
   fireworks(c,w,h,t)
   set('Simulated release   /   South Bank','Fireworks over London')
  }else{
   const u=ease((s-35.3)/2.6)
   map(mix(-3,-23,u),mix(54.55,34,u),1-u,false)
   set('Simulated release   /   '+(s<36.5?'United Kingdom':'Earth'),s<36.5?'Manchester and Edinburgh join in.':'One fix. A world of Claws.')
  }
 }
 function tour(playhead,t){
  const stage=playhead>=32&&playhead<57?playhead-32:playhead>=75&&playhead<90?playhead-75+25:-1
  const s=playhead>=90?playhead-40:playhead>=57?playhead-25:playhead
  const shots=[
   ['shift','Claw HQ   /   Morning handover','One slow job. One failed build.'],
   ['night','Overnight   /   22:00 – 08:00 UTC','Replay the night without running a job.'],
   ['usage','Usage   /   Seven days','Compare costs and spot a limit before you hit it.'],
   ['tailor','Customise   /   This browser','Choose a floor, name a room, pick a crew.'],
   ['wrapped','Claw Wrapped   /   Sample week','Seven days of work in a 30-second film.'],
   ['wire','Community Wire   /   Public snapshot','Releases, merges and ClawHub listings.'],
   ['follow','Follow a fix   /   Public snapshot','Merged after the release. Not shipped yet.'],
   ['pulse','Group Pulse   /   Six sample codes','Compare activity ranges without linking accounts.']
  ]
  const shot=shots[Math.floor(stage/5)]
  nav.showcase(shot?.[0],stage%5)

  const path=street&&s>=22&&s<32?(s<27?'/overview.html':'/mailroom.html'):''
  interior(path)
  const actor={...profile,state:1,label:jobs[profile.job]}
  if(shot){
   skylineView(t,1+.12*ease((stage%5)/5))
   set(shot[1],shot[2])
  }else if(s<6){
   const now=dayEnd-(1-s/6)*86400000
   globe.draw(w,h,t,mix(98,-44,ease(s/6)),19,0,0,null,w<740,true,
    {sun:sun(now),data:places.map(p=>stats(p,now,0)),layer:0,tint:'#ffb750'})
   set('World pulse   /   24 hours in six seconds',num(total)+' Claws. A new day begins.')
  }else if(s<22&&street){
   const v=clamp((s-6)/14)
   flight(c,w,h,t,v,globe,street,actor,0)
   if(v>.36&&v<.92)atmosphere(c,w,h,t,weather(),ease((v-.36)*8)*ease((.92-v)*11))
   set('Orbital drop   /   London',s<12?'Follow one Claw home.':s<18?'Across the Thames, through the window…':actor.name+' is on the night shift.')
  }else if(s<32&&!noGL&&street){
   if(!roomReady()&&!roomPending())skylineView(t,1.7)
   set('Claw HQ   /   '+(s<27?'Cutaway':'Mailroom'),s<27?'Four floors. Seventeen rooms.':'A courier collects the assignment.')
  }else if(s<32){
   skylineView(t,.88+.9*ease((s-6)/26))
   set('London   /   The night shift','Find your Claw in the city.')
  }else if(s<42){
   dispatch(c,w,h,t,(s-32)/10,globe)
   set(jobs[profile.job]+'   /   Dispatch',s<36?'Two helpers head out.':s<39?'A hand-off in New York.':'The results arrive back at HQ.')
  }else if(s<46){
   recap(c,w,h,t,.12+(s-42)*.092,London,weekly)
   set('Rewind   /   Your weekly film','Seven days with '+profile.name)
  }else if(s<50){
   const u=(s-46)/4
   skylineView(t,.84+.20*u,ease(u))
   set('Rising London   /   One year','Each new Claw adds to the skyline.')
  }else finale(s-50,t)
  const secs=Math.floor(playhead)
  $('deckTitle').textContent='Claw World   ·   '+Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')+' / 2:10'
 }
 // Deterministic recording uses the exact same live canvas and embedded HQ.
 if(window.captureClock)window.seekFlight=s=>{
  if(mode!==10)enter(10,true)
  progress=clamp(s/130);playback(false)
  tour(s,s);rail.value=Math.round(progress*1000)
  return {ready:!!street&&!roomPending(),room:roomPath,visible:roomReady()}
 }

 function render(ms){
  if(!live)return
  booked=requestAnimationFrame(render)
  if(document.hidden||ms-prev<30||window.captureClock)return
  const dt=prev?Math.min(.25,(ms-prev)/1000):0;prev=ms
  const frozen=modal.open||(wait&&[1,7,8,10].includes(mode))||roomPending()
  if(playing&&!frozen){
   progress=clamp(progress+dt*direction/duration[mode])
   if(direction>0?progress>=1:progress<=0)playback(false)
  }
  const u=progress,t=reduced.matches&&!playing&&!record&&mode!==5?0:ms/1000
  if(mode===10&&!playing&&!roomPath&&!wait){
   const key=[mode,u,w,h,!!street].join()
   if(roll===key)return
   roll=key
  }else if([1,7,8].includes(mode)&&street){
   const frameKey=[mode,u,w,h,guest,JSON.stringify(profile)].join()
   if((modal.open||reduced.matches&&!playing)&&roll===frameKey)return
   roll=frameKey
  }else roll=null
  rail.value=Math.round(u*1000)
  if(mode===10){
   const s=progress*duration[mode]
   tour(s,s)
  }else if([1,7,8].includes(mode)){
   const v=mode===1?u:1,host=mode===8
   const who=host?{name:['Juniper','Mica','Copper'][guest],label:shortcuts[guest],color:colours[guest+1],hat:(guest+1)%3,tower:guest,state:1}:{...profile,label:jobs[profile.job]}
   flight(c,w,h,t,street?v:0,globe,street,who,lightAt([-.12,51.51]))
   if(v>.36&&v<.92)atmosphere(c,w,h,t,weather(),ease((v-.36)*8)*ease((.92-v)*11))
   if(mode===1)set('London   /   '+Math.round(v*100)+'%   /   Scroll to fly',v<.12?'Earth':v<.28?'United Kingdom':v<.44?'Through the clouds':v<.72?'South Bank':v<.90?'Claw HQ':who.name+' · '+who.label)
   else set(host?'Open showcase  /  '+['Night Library','Beacon Studio','Code Campus'][guest]:profile.open?'My Claw  /  Demo showcase open':'My Claw  /  Local only',who.name+' · '+(!who.state?'Coffee break':who.label))
  }else if(mode===2)pulse(t,u)
  else if(mode===3)skyline(t,u,ms)
  else if(mode===4){
   dispatch(c,w,h,t,u,globe)
   set(jobs[profile.job]+'  /  2 helpers',taskTitle(u))
  }else if(mode===6){
   recap(c,w,h,t,u,London,weekly)
   set('Local film   /   14 seconds',record?'Recording… '+Math.floor(100*u)+'%':'Your week in Claw World')
   if(record&&u===1&&record.state==='recording')record.stop()
  }
 }
 function step(sign){
  if(duration[mode])seek(progress+sign*.045)
 }
 canvas.onwheel=e=>{
  if(!mode||e.ctrlKey||e.metaKey||record)return
  e.preventDefault()
  if(duration[mode])seek(progress-clamp(e.deltaY,-140,140)*.00039)
 }
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pressed=[e.clientX,e.clientY,progress,spin]}
 canvas.onpointermove=e=>{
  if(!pressed)return
  const [x,y,u,a]=pressed
  if(mode===2)spin=a+(x-e.clientX)*.31
  else if(duration[mode])seek(u+(y-e.clientY)/h+(e.clientX-x)/w)
 }
 canvas.onpointerup=()=>pressed=null
 canvas.onpointercancel=()=>pressed=null
 window.addEventListener('resize',()=>{roll=null;if(live)resize()})
 window.addEventListener('keydown',e=>{
  if(!mode||modal.open||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.key==='Escape'){close();return}
  if(e.target.matches('input,select'))return
  if(['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key)){step(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1);e.preventDefault()}
  if(e.code==='Space'&&duration[mode]&&!record){toggle();e.preventDefault()}
 })
 document.addEventListener('visibilitychange',()=>{prev=0})
 function followLink(){
  const next=['','flight','world-pulse','skyline','dispatch','island','rewind','studio','guest','fix','tour','release'].indexOf(location.hash.slice(1))
  if(location.hash==='#district'){enter(5);return}
  if(next>0)enter(next)
  else if(next===0)close()
 }
 window.addEventListener('hashchange',followLink)
 if(location.hash)requestAnimationFrame(followLink)
 return {enter,visit,venue:active.venue,issue:active.issue}
}
