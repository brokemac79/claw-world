import {seed,halo,circle,clamp} from './atlas.js'
import {signals,district,featured} from './street-life.js'
import {neighbourhood,slab,line,poly,ellipse,claw,tree} from './city.js'
export const greetings=['Welcome to my corner of the world.','Come in. The kettle’s on.','Building things, one claw at a time.','Good to see another night owl.','Greetings from the roof garden!']
const labels={online:'Checked in · under 30 min',recent:'Within check-in window',offline:'Check-in overdue',dormant:'Dormant · over 7 days',private:'Presence private',waiting:'Awaiting signal'}
export const stateText=r=>(r.simulated?'Test · ':'')+(labels[r.state]||labels.private)
const colour={online:'#7cffd3',recent:'#ffca78',offline:'#9db3d2',dormant:'#b5a0cf',waiting:'#c8dcff',private:'#adbccf'}
export function samples(city){
 return ['Luna Lab','Red Kite','Echo Works','Moss House','Beacon Hill','Old Mill'].map((alias,slot)=>{
  const state=['online','recent','online','offline','dormant','private'][slot]
  return {alias,city,slot,plot:'sample-'+slot,state,online:state==='online',example:true,style:[1,2,0,0,2,1][slot],tint:[0,3,1,2,4,1][slot],greeting:slot%5,...featured[slot]}
 })
}
export function streetScene(canvas,visit,enter,party,venue){
 const c=canvas.getContext('2d',{alpha:false}),reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let current,stamp,full=false,hits=[],pan=null,x=0,y=0,zoom=1,tick=0,frame=0,w=0,h=0
 let festival=false,started=null,previousMilestones=''
 const size=()=>{
  const ratio=Math.min(1.6,devicePixelRatio)
  w=canvas.clientWidth;h=canvas.clientHeight
  canvas.width=w*ratio;canvas.height=h*ratio;c.setTransform(ratio,0,0,ratio,0,0)
  frame=0
 }
 new ResizeObserver(size).observe(canvas)
 const visible=new IntersectionObserver(es=>{active=es[0].isIntersecting})
 let active=true;visible.observe(canvas)
 function draw(ms){
  requestAnimationFrame(draw)
  if(!current||!active||document.hidden||document.querySelector('dialog[open]')||!w||!h)return
  if(!pan&&frame&&ms-frame<(reduce.matches?1000:full?42:80))return
  frame=ms;tick=reduce.matches?0:ms/1000
  const s=clamp(w/580,.68,1),z=full?clamp(w/730,.58,1.38)*zoom:clamp(h/310,.55,.83)
  const camera={x:full?x:-w*.19/z,y:full?y-42:-42,k:z/s}
  started??=ms
  const life={festival,still:reduce.matches,elapsed:(ms-started)/1000}
  const raw=current.draw(c,w,h,tick,camera,null,null,true,{quiet:reduce.matches||!party(),celebrate:party(),clean:true,life})
  hits=[]
  if(!full)return
  for(const v of raw){
   const r=v.p.resident||{alias:v.p.name,state:"recent"}
   const cx=v.x,cy=v.y-v.h*.48-14-(r.life?.crane?65*z:0)
   const text=r.alias.length>15?r.alias.slice(0,14)+'…':r.alias
   c.font='700 '+(w<550?11:13)+'px DM'
   const width=c.measureText(text).width+30
   const offset=r.life?.fireworks&&!r.life.crane?Math.max(52,56*z):0
   const left=clamp(cx-width/2+offset,3,w-width-3)
   hits.push(v)
   if(cx<0||cx>w||cy<48||cy>h-45||hits.some(b=>b.tag&&Math.abs(b.x-left-width/2)<(b.w+width)/2&&Math.abs(cy-b.y)<30))continue
   line(c,'#ffffff8c',1,left+width/2,cy+12,cx,v.y-v.h*.48+11)
   c.beginPath();c.roundRect(left,cy-13,width,26,8);c.fillStyle='#051425f5';c.fill()
   c.strokeStyle=colour[r.state];c.lineWidth=1;c.stroke()
   circle(c,left+11,cy,3,colour[r.state]);c.fillStyle='#fff8ed';c.textAlign='left';c.textBaseline='middle';c.fillText(text,left+20,cy)
   hits.unshift({tag:true,p:v.p,x:left+width/2,y:cy,w:width,h:30})
  }
 }
 requestAnimationFrame(draw)
 const find=e=>hits.find(a=>Math.abs(a.x-e.offsetX)<a.w/2&&Math.abs(a.y-e.offsetY)<a.h/2)
 canvas.onpointerdown=e=>{
  if(!full||pan||e.button!==0)return
  pan={x,y,z:clamp(w/730,.58,1.38)*zoom,clientX:e.clientX,clientY:e.clientY,id:e.pointerId,moved:false}
  canvas.setPointerCapture(e.pointerId)
 }
 canvas.onpointermove=e=>{
  if(!pan){canvas.style.cursor=(!full||find(e))?'pointer':'grab';return}
  if(pan.id!==e.pointerId)return
  const dx=e.clientX-pan.clientX,dy=e.clientY-pan.clientY
  if(Math.hypot(dx,dy)>5)pan.moved=true
  x=clamp(pan.x-dx/pan.z,-410,410);y=clamp(pan.y-dy/pan.z,-220,250)
 }
 canvas.onpointerup=e=>{
  if(!full){enter();return}
  if(pan?.id!==e.pointerId)return
  const v=!pan.moved&&find(e);pan=null
  if(v)v.p.resident?visit(v.p.resident):venue(v.p.id)
 }
 canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(pan?.id===e.pointerId)pan=null}
 function centre(){x=y=0;zoom=1;frame=0}
 return {
  show(town,rows,expanded,all=rows){
   if(full!==expanded){full=expanded;centre();started=null}
   festival=district(all).festival
   const milestones=JSON.stringify([town.key,rows.map(r=>[r.plot,signals(r).delivered])])
   if(previousMilestones!==milestones){previousMilestones=milestones;started=null;centre()}
   const mark=JSON.stringify([town.key,rows])
   if(stamp!==mark){
    stamp=mark
    current=neighbourhood(town,rows.map(r=>({...r,life:signals(r)})))
   }
   size()
  },
  zoom(n){zoom=clamp(zoom*n,.6,2.4);frame=0},centre
 }
}

// A purpose-built stage: no room renderer, local feed, iframe or HQ access.
export function lobby(r){
 const el=document.createElement('canvas');el.width=800;el.height=448;el.className='lobby';el.setAttribute('aria-label','Decorative reception, separate from the actual HQ')
 const c=el.getContext('2d'),warm=['#ffac6e','#78d8fa','#ed9bff','#61e3bb','#ff849b'][r.tint]
 c.scale(2,2)
 const random=seed(421+r.city)
 const sky=c.createLinearGradient(0,0,0,185)
 sky.addColorStop(0,'#051127');sky.addColorStop(1,'#295476');c.fillStyle=sky;c.fillRect(0,0,400,224)
 for(let i=0;i<100;i++)circle(c,random()*400,random()*130,random(), '#ffefdcaa')
 circle(c,328,32,13,'#ffe8a7');halo(c,328,32,42,'#ffbc72',.45)
 for(let i=0;i<24;i++){
  const h=10+random()*65
  c.fillStyle='#11263f';c.fillRect(i*19,138-h,17,h)
  for(let j=0;j<5;j++)for(let k=0;k<2;k++)if(random()<.4)c.fillStyle='#ffbc77',c.fillRect(i*19+4+k*6,142-h+j*7,2,4)
 }
 slab(c,200,130,170,12,'#204561','#132d4b','#486581')
 for(const side of [1,-1]){
  c.save();c.translate(200,48);c.transform(side,.49,0,1,0,0)
  c.fillStyle=side>0?'#15334d':'#214864';c.fillRect(0,-40,170,122)
  c.fillStyle=warm;c.fillRect(0,-40,170,3);c.fillRect(0,79,170,2)
  for(let i=0;i<3;i++){
   const x=16+i*46
   c.fillStyle='#0c1b33';c.fillRect(x,-19,37,82)
   c.fillStyle=warm;c.globalAlpha=.2;c.fillRect(x+2,-17,33,78);c.globalAlpha=1
   for(let j=0;j<5;j++){c.fillStyle='#163455';c.fillRect(x+j*7,-18,1,80)}
   line(c,warm,2,x,-17,x+36,-17)
  }
  c.restore()
 }
 for(const x of [78,322]){slab(c,x,126,17,13,'#8a5039','#592f36','#e4895a');tree(c,x,123,48)}
 poly(c,'#172e49',112,158,200,116,288,158,200,200)
 line(c,warm,1.5,115,158,200,117,285,158,200,199,115,158)
 c.fillStyle='#071b33';c.fillRect(127,35,146,35);c.strokeStyle=warm;c.strokeRect(127,35,146,35)
 c.font='700 13px Space';c.fillStyle=warm;c.textAlign='center';c.fillText(r.alias.toUpperCase(),200,57,136)
 halo(c,200,87,42,warm,.32)
 claw(c,200,120,1.4,2.7,'#ff6444',r.style)
 slab(c,200,131,48,23,'#985234','#4c2e30',warm)
 c.fillStyle='#132438';c.fillRect(169,136,62,15);c.font='700 9px DM';c.fillStyle='#fff3c9';c.fillText('RECEPTION',200,147)
 return el
}
