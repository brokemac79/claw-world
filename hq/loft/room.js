import {T,V,pi,group,bake,bulb,glow,sign,shade,box,ink,brass,gold,texture,rand} from './kit.js'
import {atmosphere,stations} from './life.js'
import {buildShell} from './props.js'
import {worker,rounds} from './crew.js'
import {conveyor} from './belt.js'
import {furnish} from './sets.js'
import {current,evidence,caption,floor} from './rooms.js'
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

export async function createRoom(canvas,onHit,config=current,shared=null){
 await document.fonts.load('bold 28px Space')
 return buildRoom(canvas,onHit,config,shared)
}
export function buildRoom(canvas,onHit,config,shared){
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const delivery=config.id==='mailroom'
 const renderer=shared||new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15
 const scene=new T.Scene(), camera=new T.OrthographicCamera(-8,8,5,-5,.1,100)
 // Scene-local variation also staggers repeated copies of the same design.
 const variation=scene.id%997
 const route=delivery?null:rounds(config,variation)
 let elapsed=0
 const rigid=group(scene)
 const sun=new T.DirectionalLight(0xffdda6,1.23)
 sun.position.set(-4,10,6);sun.castShadow=true;sun.shadow.mapSize.setScalar(shared?384:1536)
 Object.assign(sun.shadow.camera,{left:-8,right:8,top:7,bottom:-7,near:.2,far:29})
 sun.shadow.normalBias=.023;sun.shadow.bias=-.00021;sun.shadow.radius=3
 bulb(scene,-5.08,1.748,2.27,0xffb354,2.1,3.2)
 bulb(scene,3.886,1.197,2.358,0xff9935,2.87,3.67)
 const moon=new T.DirectionalLight(0x92baff,2.15);moon.position.set(6,6,-6)
 scene.add(sun,moon,new T.HemisphereLight(0xbedafa,0xbd805a,.69))
 bulb(scene,-4.36,3.35,-2.019,0xffa030,7.5,4.8)
 bulb(scene,4.51,3.42,-2.15,0xffac42,8.4,4.8)
 bulb(scene,-1.83,3.16,2.14,0xffbc79,6.7,5)
 if(delivery)buildShell(rigid)
 const set=delivery?null:furnish(scene,rigid,config)
 const belt=delivery?conveyor(scene,rigid):null
 config.decorate?.(rigid,config)
 let data=config.workshop?{}:evidence(config,null,true),event=null
 const ambience=atmosphere(scene,config)
 bake(rigid)
 // Reuse one lighting shader across all miniatures rather than compiling
 // permutations for each room during the first overview render.
 if(shared){
  let pointCount=0
  scene.traverse(o=>{if(o.isPointLight)pointCount++})
  for(let n=pointCount;n<10;n++)bulb(scene,0,-3,0,0,0,1)
 }
 let crew,runner,clerk,theme,mode='stale',started=-1e5,dirty=true,paused=false,typing=false,waveAt=-1e5
 let pose=[.248,.423,1,0,1.94,0],goal=pose.slice(),prev=-1000
 const views={
  room:[.248,.423,1,0,1.94,0],
  mail:[.175,.257,2.44,-2.06,1.376,1.21],
  desk:[.244,.304,2.37,-3.27,1.92,-1.18],
  gate:[-.506,.313,2.22,2.82,1.56,.87],
 }
 if(!delivery){
  const [x,y,z]=config.seat
  views.mail=[.172,.306,2.24,config.i===7?-3.27:-2.21,1.273,1.24]
  views.desk=[.192,.366,2.107,x,1.71,z+.131]
  views.gate=[-.279,.335,1.965,...config.hero]
 }
 if(shared){
  pose=[config.i%4<2?-.125:.125,.441,1.028,0,1.932,0]
  goal=pose.slice()
 }
 const cast=new Map()
 function crewChange(name){
  if(crew)scene.remove(crew)
  if(cast.has(name)){
   ;[crew,runner,clerk]=cast.get(name)
   theme=name;scene.add(crew);return
  }
  crew=group(scene);theme=name
  runner=worker(crew,name,0,config.i);clerk=worker(crew,name,1,config.i)
  runner.root.name='runner'
  clerk.root.position.set(...config.seat);clerk.root.rotation.y=config.i===7?.144:.424;clerk.root.scale.setScalar(.84)
  runner.root.scale.setScalar(shared?1.182:1.06)
  crew.operators=[]
  if(config.i===2)for(const x of [-1.12,1.986]){
   const extra=worker(crew,name,x<0?0:1,x<0?6:config.i)
   extra.root.position.set(x,.81,-1.66)
   extra.root.rotation.y=x>0?-.132:.216
   extra.root.scale.setScalar(.82)
   crew.operators.push(extra)
  }
  if(config.id==="agents")crew.desks=stations(crew,clerk)
  cast.set(name,[crew,runner,clerk])
 }
 function size(){
  const {clientWidth:w,clientHeight:h}=canvas
  if(!w||!h)return
  renderer.setPixelRatio(Math.min(1.8,devicePixelRatio,Math.sqrt(2350000/(w*h))))
  renderer.setSize(w,h,false);dirty=true
 }
 function lens(crop){
  const [a,e,z,x,y,d]=pose,aspect=crop?crop.w/crop.h:canvas.clientWidth/canvas.clientHeight
  const h=Math.max(5.06,7.49/aspect)/z
  Object.assign(camera,{left:-h*aspect,right:h*aspect,top:h,bottom:-h})
  camera.position.set(x+Math.sin(a)*23*Math.cos(e),y+Math.sin(e)*23,d+Math.cos(a)*23*Math.cos(e))
  camera.lookAt(x,y,d);camera.updateProjectionMatrix()
 }
 // Project the speaker's head through the actual camera so captions follow orbit and zoom.
 const bubble=shared?null:document.createElement('div')
 let speaker,clearSpeech,lastLine
 const anchor=V()
 function speak(who=runner){
  if(!bubble||!who)return
  speaker=who
  bubble.textContent=caption(config,data,event,who!==runner)
  bubble.hidden=false
  dirty=true
  clearTimeout(clearSpeech)
  clearSpeech=setTimeout(()=>{bubble.hidden=true;speaker=null},5400)
 }
 function positionSpeech(){
  if(!speaker)return
  anchor.set(0,theme==='Minimal'?1.2:1.94,0).applyMatrix4(speaker.root.matrixWorld).project(camera)
  const x=(anchor.x+1)*50,y=(1-anchor.y)*50
  bubble.hidden=x<0||x>100||y<0||y>100
  if(bubble.hidden)return
  bubble.style.setProperty('--x',x.toFixed(2)+'%')
  bubble.style.setProperty('--y',y.toFixed(2)+'%')
 }
 let held,drag,view="room"
 if(!shared){
 bubble.className='speech';bubble.hidden=true;canvas.parentElement.append(bubble)
 canvas.onpointerdown=e=>{held=[e.clientX,e.clientY,...goal];drag=false;canvas.setPointerCapture(e.pointerId)}
 canvas.onpointermove=e=>{
  if(!held)return
  const dx=e.clientX-held[0],dy=e.clientY-held[1]
  if(Math.abs(dx)+Math.abs(dy)>5)drag=true
  if(drag){
   goal[0]=clamp(held[2]-dx*.006,-1.18,1.18);goal[1]=clamp(held[3]+dy*.005,.11,1.17);dirty=true
  }
 }
 canvas.onpointercancel=()=>held=null
 canvas.onpointerup=e=>{
  if(!held)return
  held=null;if(drag)return
  const rect=canvas.getBoundingClientRect(),ray=new T.Raycaster()
  ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera)
  function visible(node){
   for(let obj=node;obj;obj=obj.parent)if(!obj.visible)return false
   return true
  }
  const target=ray.intersectObjects(scene.children,true).find(o=>visible(o.object)&&o.object.isMesh&&!o.object.material.transparent)
  if(!target)return
  if(target.object.userData.beacon){window.dispatchEvent(new Event('incident'));return}
  if(target.object.userData.book!=null){window.dispatchEvent(new CustomEvent('shelf',{detail:target.object.userData.book}));return}
  const person=[runner,clerk,...crew.operators].find(w=>w.root.getObjectById(target.object.id))
  if(person){
   if(person.name){window.dispatchEvent(new CustomEvent('staff',{detail:{...person.staff,role:person.name}}));return}
   if(person===runner||person===clerk){
    const key=person===runner?'mail':'desk'
    focus(key);onHit(key)
   }else speak(person)
   return
  }
  const {x,z}=target.point
  const key=x< -1.4&&z<.2?'desk':x<-.65?'mail':'gate'
  focus(key);onHit(key)
 }
 }
 function focus(name){
  if(name==='mail')waveAt=performance.now()
  view=name;goal=views[name].slice();dirty=true
  if(name==='mail'||name==='desk')speak(name==='mail'?runner:clerk)
  else if(name==='gate'&&bubble){speaker=null;bubble.hidden=true}
 }
 function zoom(delta){goal[2]=clamp(goal[2]+delta,.78,2.9);dirty=true}
 let wheelAt=-Infinity
 if(!shared)canvas.onwheel=e=>{
  if(e.ctrlKey||e.metaKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
  e.preventDefault()
  const now=performance.now(),separate=now-wheelAt>180
  wheelAt=now
  if(e.deltaY>0&&goal[2]<=1.001&&separate){
   location.href='/'+floor+(location.hash==='#showcase'?'#showcase':'')
  }else zoom(Math.max(1,goal[2]-Math.sign(e.deltaY)*.14)-goal[2])
 }
 function update(status,name,play=false,active=false,changeSelection=false,observed=data,run=null){
  data=observed;event=run
  typing=active
  name=config.skin||name
  const switched=name!==theme
  if(switched)crewChange(name)
  if(!shared){
   const line=caption(config,data,event,view==='desk')
   if(switched||play||changeSelection||line!==lastLine){
    if(view!=='gate')speak(view==='desk'?clerk:runner)
    lastLine=line
   }
  }
  if(play||changeSelection||status!==mode)started=play&&!reduce.matches?performance.now():-1e5
  mode=status;dirty=true
 }
 // A few warm dust motes catch the desk lamp. They do not represent work.
 const dustGeo=new T.BufferGeometry(),specks=[]
 for(let j=0;j<66;j++)specks.push(rand()*10-5,rand()*3.62+.4,rand()*4-2.2)
 dustGeo.setAttribute('position',new T.Float32BufferAttribute(specks,3))
 const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xffe3a1,size:1.65,transparent:true,opacity:.43,depthWrite:false}))
 scene.add(dust)
 function draw(ms,crop,refreshShadow=true,districtLens=null){
  if(!shared)requestAnimationFrame(draw)
  const fps=ms-started<5800||ms-waveAt<2000?30:18
  if(!shared&&(document.hidden||(!dirty&&(ms-prev<1000/fps||reduce.matches||paused))))return
  let moving=false
  const f=reduce.matches?1:1-Math.exp(-Math.min(ms-prev,84)*.009)
  pose=pose.map((n,i)=>{const d=goal[i]-n;if(Math.abs(d)<.00012)return goal[i];moving=true;return n+d*f})

  const t=reduce.matches?0:ms/1000,p=reduce.matches?10:(ms-started)/1000
  const carry=delivery&&['delivered','unknown','not-delivered'].includes(mode)
  const out=carry?smooth((p-.65)/1.67):0,back=carry?smooth((p-3.78)/1.46):0,u=out-back
  const release=smooth((p-2.34)/.55)
  if(view==='mail')goal[3]=delivery?-2.06+u:runner.root.position.x
  if(!districtLens)lens(crop)
  dust.position.set(Math.cos(.29*t)*.35,Math.sin(.48*t)*.124,Math.sin(.33*t)*.36)
  const playing=carry&&p<5.98
  const wave=playing||reduce.matches?0:Math.sin(pi*clamp((ms-waveAt)/1890))
  const still=reduce.matches||!!data.postcard
  const dt=still||prev<0?0:clamp((ms-prev)/1000,0,.275)
  // Use the existing frame loop. Don't jump across the room on tab resume or
  // on entering quiet view. The evidence clock and timed replay stay separate.
  const quiet=canvas.closest('.still,.quiet')
  elapsed+=Math.min(.14,dt)*(quiet ? .42 : 1)
  const local=still?0:elapsed+variation*.71
  const work=typing||p<(delivery?2.58:5.6)
  if(delivery){
   // Keep the release aligned with the belt. Approach, deposit, turn on
   // planted feet, then take the longer outside arc back to the counter.
   const pivot=carry?smooth((p-2.89)/.89):0
   const home=carry?smooth((p-5.24)/.74):0
   const walk=smooth(u*8)*smooth((1-u)*8)
   const turn=carry?smooth(p/.65):0
   const returning=back>0
   const arc=.17*u*(1-u)*4
   const launch=.5+1.83*turn
   const face=returning?-.81-1.08*back+2.39*home:launch-1.08*out-2.06*pivot
   const turning=Math.sin(pi*turn)+Math.sin(pi*pivot)+Math.sin(pi*home)
   const gesture=still||playing?0:smooth((p-5.98)/.6)*Math.max(0,Math.sin(local*1.16))
   runner.root.position.set(-2.827+1.06*u,config.wall?.025:.008,1.39-.327*u+(returning?arc:-arc))
   runner.root.rotation.y=face-.26*wave
   const stride=walk?1.17*(out+back):.71*turn+.8*pivot+.93*home
   const direction=walk?0:p<2.89||p>5.24?1:-1
   runner.pose(local,{wave,walk:walk+turning,carry:carry?smooth(p/.4)*(1-release):0,
    look:.23*gesture,distance:stride,turn:direction,action:'sort',amount:gesture})
   const progress=p<2.89?-1:smooth((p-2.89)/2.72)
   belt(mode,t,progress,progress>=0&&progress<1&&carry,runner.grip,release,smooth(p/.44))
  }else{
   route(runner,local,wave,still)
   set({data,t,p,dt,event})
  }
  // Separate eyelines and small rests, even for two desks in one window.
  if(crew.desks)crew.desks(data,local,dt)
  else{
   const glance=still?0:Math.max(0,Math.sin(local*.83+config.i))**3
   clerk.pose(local*.91,{work:work?1-.65*glance:0,look:.4*glance,action:'nod',amount:glance*.7})
  }
  ambience(data,t,quiet||document.body.classList.contains('focus'))
  sun.intensity=1.23+(data.sun||0)*.63
  moon.intensity=2.15-(data.sun||0)*.77
  // Only the overview reuses shadow maps. The actual scene moves every frame.
  if(shared){
   sun.shadow.autoUpdate=false
   sun.shadow.needsUpdate=refreshShadow||!sun.shadow.map
  }
  renderer.render(scene,districtLens||camera);prev=ms;dirty=moving
  if(!shared)positionSpeech()
 }
 if(shared){
  const startPose=pose.slice()
  return {draw,update,dispose(){
   sun.shadow.dispose()
   scene.traverse(o=>{
    o.geometry?.dispose()
    o.material?.map?.dispose()
    o.material?.dispose()
   })
  },inspect(a,e,z,px,py,ratio){
   const h=Math.max(5.06,7.49/ratio)
   const x=px*2*h*ratio,y=-py*2*h
   goal=[a,e,z,x*Math.cos(a)-y*Math.sin(a)*Math.sin(e),1.94+y*Math.cos(e),-x*Math.sin(a)-y*Math.cos(a)*Math.sin(e)]
  },reset(){goal=startPose.slice();pose=goal.slice();view='room'},travel(u){
   const slide=reduce.matches?.5:u*u*(3-2*u)
   const mark=delivery?views.mail:config.id==='agents'?views.desk:views.gate
   const z=.31+.5*slide
   goal=views.room.map((x,i)=>x+(mark[i]-x)*z)
   goal[0]+=.48*(slide-.5)
   if(delivery){view='mail';goal[2]=1.66}
  },tilt(x){goal[0]=x;dirty=true}}
 }
 new ResizeObserver(size).observe(canvas)
 size();crewChange('Claw');draw(performance.now())
 return {update,focus,zoom,pause(v){paused=v;dirty=true}}
}
