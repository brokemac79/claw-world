import {buffer,halo,circle,pill,seed,clamp} from './atlas.js'
import {profile,season,lightAt,weather} from './sim.js'
import {atmosphere,fireworks} from './sky.js'
const tau=Math.PI*2
const trades=[
 ['Lantern Press','Binding stories','Print'],
 ['Code Campus','Building a release','Code'],
 ['Night Library','Sorting the shelves','Books'],
 ['Switch House','Routing postcards','Post'],
 ['Observatory','Studying the stars','Stars'],
 ['Glass Garden','Tending the greenhouse','Grow'],
 ['Beacon Studio','Cutting a film','Film'],
 ['Clock House','Winding the clocks','Time']
]
const palettes=[
 ['#b15c40','#6c3540','#ef9a61','#ffcd75'],
 ['#376b87','#233c5c','#79cacf','#9eece8'],
 ['#795d89','#453654','#d2818e','#ffac8c'],
 ['#356c70','#183f50','#51a598','#89ffd6'],
 ['#935163','#4b3155','#ff9372','#fff3a1']
]
export function poly(c,col,...pts){
 c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
 c.closePath();c.fillStyle=col;c.fill()
}
export function line(c,col,w,...pts){
 c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
 c.strokeStyle=col;c.lineWidth=w;c.stroke()
}
export function ellipse(c,x,y,a,b,col){
 c.beginPath();c.ellipse(x,y,a,b,0,0,tau);c.fillStyle=col;c.fill()
}
export function slab(c,x,y,w,h,a,b,d){
 const s=w*.49
 poly(c,a,x-w,y,x,y+s,x,y+s+h,x-w,y+h)
 poly(c,b,x+w,y,x,y+s,x,y+s+h,x+w,y+h)
 poly(c,d,x-w,y,x,y-s,x+w,y,x,y+s)
}
export function tree(c,x,y,h){
 ellipse(c,x+3,y,h*.4,h*.16,'#020b19b0')
 line(c,'#563630',2,x,y,x,y-h*.43)
 for(let j=0;j<3;j++){
  let z=y-h*(.21+j*.21),w=h*(.33-.049*j)
  poly(c,['#126466','#248774','#58a57b'][j],x-w,z,x,z-.47*h,x+w,z,x,z+w*.36)
  poly(c,'#00142d60',x,z-.47*h,x+w,z,x,z+w*.36)
 }
}
export function lamp(c,x,y){
 line(c,'#162738',1.65,x,y,x,y-16)
 circle(c,x,y-16,2.36,'#ffedb2')
 halo(c,x,y-16,14,'#ff9532',.84)
 ellipse(c,x,y,7,2,'#ffc05150')
}
// One actor is a street character, never a session or a task.
export function claw(c,x,y,t,s,col='#ff5c35',hat=-1){
 c.save();c.translate(x,y);c.scale(s,s)
 const k=Math.sin(t*5)
 ellipse(c,1,1,8,2.8,'#040f22ac')
 for(const d of [-1,1])ellipse(c,d*3.1,-Math.max(0,d*k*2),2.5,1.3,'#f88844')
 c.translate(0,-6.5-Math.abs(k)*1.4)
 for(const d of [-1,1]){
  const up=d*k*1.74
  line(c,col,2,4*d,1,7*d,-1+up,8*d,-4+up)
  poly(c,col,6*d,-3+up,5*d,-9+up,8*d,-6+up,10*d,-11+up,11*d,-6+up,10*d,-3+up,8*d,-2+up)
  line(c,col,.94,1.6*d,-3,2*d,-7,4*d,-9)
 }
 ellipse(c,0,0,6.6,5.9,col)
 ellipse(c,-1,-2.8,3.5,1.1,'#ffeda957')
 for(const d of [-1,1])ellipse(c,2.4*d,-.53,1.08,1.47,'#14172d')
 if(hat===0){ellipse(c,0,-5,5,2,'#223457');line(c,'#ffbf4f',1,-5,-5,5,-5)}
 if(hat===1){ellipse(c,0,-5,5,3,'#ffc54f');line(c,'#ffde7b',1.5,-6,-4,6,-4)}
 if(hat===2){for(const d of [-1,1])ellipse(c,d*6,-1,1.6,3,'#68e5ff')}
 c.restore()
}
export function wheel(c,x,y,r,t){
 for(const d of [-1,1])line(c,'#d79f82',3,x,y,x+d*r*.51,y+r*1.19)
 circle(c,x,y,r,'#ffbf78',1.8);circle(c,x,y,r*.91,'#ef8b70',1)
 for(let i=0;i<16;i++){
  const a=t*.13+i*tau/16,dx=x+r*Math.cos(a),dy=y+r*Math.sin(a)
  line(c,'#c2857277',1,x,y,dx,dy)
  circle(c,dx,dy,3,i%2?'#fc8250':'#ffdf84');halo(c,dx,dy,8,'#ff7845',.52)
 }
 circle(c,x,y,5,'#ffe7aa')
}
export function tile(p,random){
 const ctx=buffer(380,508),c=ctx
 c.scale(2,2);c.translate(95,200)
 const {kind,home,trade,levels,tint}=p,[a,b,edge,lit]=palettes[tint]
 slab(c,0,-4,91,9,'#364560','#172c46','#4e6272')
 slab(c,0,-6,87,2,'#78899a','#395467','#48596b')
 for(let j=-3;j<=3;j++){
  const k=j*10
  line(c,'#132a4247',.7,k-42,-6+(k+42)*.49,k+42,-6+(k-42)*.49)
  line(c,'#132a4247',.7,k-42,-6-(k+42)*.49,k+42,-6-(k-42)*.49)
 }
 if(kind==='park'){
  slab(c,0,-7,78,1,'#24595d','#132f37','#205958')
  for(const d of [-1,1])line(c,'#bc976e',5,35*d,-24,-35*d,11)
  for(let i=0;i<7;i++)tree(c,random()*93-47,random()*13-15,15+random()*24)
  if(!p.fair){
   ellipse(c,0,0,23,11,'#c39676');ellipse(c,0,-2,20,8,'#39babc')
   for(let j=-2;j<=2;j++)line(c,'#aefffa',1.8,0,-3,5*j,-22+2*Math.abs(j),6*j,-5)
  }
 }else{
  const w=home?65:48+Math.floor(random()*11),h=levels*17
  const base=-9,top=base-h
  ellipse(c,6,0,w+11,27,'#040e20a6')
  slab(c,0,top,w,h,a,b,'#172b43')
  for(let j=0;j<levels;j++){
   const y=base-17*j
   for(const d of [-1,1]){
    c.save();c.translate(0,y+w*.49);c.transform(d,-.49,0,1,0,0)
    c.fillStyle='#091a30';c.fillRect(1,-15,w-1,13)
    const n=home?7:6
    for(let i=0;i<n;i++){
     const l=3+i*(w-4)/n,f=(w-4)/n-2.1
     const office=p.dark?0:p.dim?(random()<.78?0:.72):random()
     c.fillStyle=office<.24?'#27506b':office>.65?lit:home?'#ff9461':'#ffb24e'
     c.fillRect(l,-13.6,f,9.8)
     c.fillStyle='#26152c99'
     c.fillRect(l,-6.6,f,1.13)
     if(office>.4)c.fillRect(l+1.6,-8,1.6,4)
     if(office>.6){c.fillStyle='#fff6cb';c.fillRect(l,-13.6,f,1.8)}
    }
    c.fillStyle=d===1?b:a;c.fillRect(0,-2.5,w,2.8)
    c.fillStyle=edge;c.fillRect(0,-2.5,w,1.1)
    c.restore()
   }
   if(home||j%3===0)slabRim(c,w,y,edge)
  }
  for(const x of [-w,0,w]){
   const y=top+(x?0:w*.49)
   line(c,b,5,x,y,x,y+h);line(c,edge,1.6,x-1,y,x-1,y+h)
  }
  slab(c,0,top-2,w+2,3,a,b,edge)
  slab(c,0,top-2.6,w-3,1,a,b,'#243851')
  slab(c,-14,top-10,15,8,'#495877','#34425f','#6192a2')
  for(let j=-1;j<=1;j++)line(c,'#153046',1,-18+j*4,top-13,-10+j*4,top-9)
  if(trade===4&&!home){
   ellipse(c,0,top-12,21,18,'#91bace');ellipse(c,0,top-7,23,10,'#223e5b')
   line(c,'#e5b357',7,1,top-18,21,top-34);circle(c,21,top-34,5,'#8afff9')
  }else if(home){
   const x=home?-17:0
   for(const d of [-1,1])line(c,'#ffbf7b',1,x+d*5,top-10,x,top-43)
   line(c,'#ff7759',2.5,x,top-10,x,top-47)
   circle(c,x,top-48,2.3,'#ffe197');halo(c,x,top-48,11,'#ff6339')
   ellipse(c,15,top-13,11,5,'#ffe2b2')
   line(c,'#e58951',2,15,top-13,21,top-24)
   circle(c,21,top-24,1.77,'#ffbe75')
  }else if(trade===7){
   slab(c,0,top-25,15,25,a,b,edge)
   circle(c,0,top-14,10,'#ffcf78')
   line(c,b,1.7,-4,top-15,0,top-14,0,top-20)
  }else if(trade===5||trade===2){
   for(let i=0;i<5;i++)tree(c,15+i*4-9,top-1+3*random(),12+random()*15)
  }else{
   for(let i=0;i<2;i++)slab(c,9+i*10,top-10+i*5,7,8,edge,b,'#8cb9bd')
   if(trade===1)for(let i=0;i<2;i++)line(c,edge,4,5+i*9,top-8,5+i*9,top-25)
  }
  const y=top+w*.45-13
  c.font='bold '+(home?12:9)+'px Space';c.textAlign='center'
  const label=p.sign|| (home?'CLAW HQ':trades[trade][2].toUpperCase())
  const width=c.measureText(label).width+12
  c.fillStyle='#0a1c2b';c.fillRect(-width/2,y-10,width,16)
  c.strokeStyle=home?'#ff7155':edge;c.lineWidth=1.1;c.strokeRect(-width/2,y-10,width,16)
  c.fillStyle=home?'#ffd887':lit;c.fillText(label,0,y+1.7)
  const entry=base+w*.49
  c.fillStyle='#112335';c.fillRect(-7,entry-14,14,14)
  c.fillStyle=lit;c.fillRect(-5,entry-11,4,10);c.fillRect(1,entry-11,4,10)
  c.fillStyle=edge;c.fillRect(-10,entry-16,20,3)
  halo(c,0,entry-4,22,lit,.46)
  tree(c,-w-4,-2,18+random()*16);tree(c,w-3,1,21+random()*13)
 }
 for(const d of [-1,1])lamp(c,d*36,15)
 return ctx.canvas
}
function slabRim(c,w,y,col){line(c,col,1.8,-w-1,y,0,y+w*.49,w+1,y)}
export function car(c,x,y,d,q,bus,color){
 c.save();c.translate(x,y);c.scale(d,q)
 ellipse(c,0,1,bus?16:9,4,'#081523aa')
 c.transform(1,.49,0,1,0,0)
 const w=bus?29:15,h=bus?12:6
 c.fillStyle=color;c.fillRect(-w/2,-h,w,h)
 c.fillStyle='#132741';c.fillRect(1-w/2,1-h,w-2,bus?7:3)
 if(bus)for(let i=-12;i<14;i+=5){c.fillStyle='#ffbf77';c.fillRect(i,-10,3,4)}
 poly(c,'#ffdfac',-w/2,-h,6-w/2,-h-6,6+w/2,-h-6,w/2,-h)
 poly(c,color,w/2,-h,6+w/2,-h-6,6+w/2,-6,w/2,0)
 for(const j of [-1,1])circle(c,j*w*.31,0,1.93,'#08192a')
 circle(c,w/2,-1.6,1.5,'#ffefb1');halo(c,w/2+2,-2,9,'#ffb945',.67)
 c.restore()
}
// Real lots on the same grid as HQ, with a pedestrian span over the canal.
export const stops=[
 ['Discord Plaza',-1,1,'#a5aaff','Chat','Neighbours compare notes in a fictional Discord thread.'],
 ['Issue Centre',0,1,'#ffd477','!','Reproduce the bug, read the issue or prepare a local report.'],
 ['PR Workshop',1,1,'#6affcf','</>','Clawtibutors build a patch and test it before review.'],
 ['Review Bridge',1.5,2,'#93ddff','✓','Maintainers check the patch before it crosses the canal.'],
 ['Release Tower',1,3,'#ff8c65','↑','Merged patches wait here for the next simulated release.'],
 ['ClawHub Market',2,3,'#ffcb72','Hub','Visit sample stalls and try a skill locally.'],
 ['Hall of Fame',1,0,'#ffce7a','★','Meet the Claws behind the demo fix.'],
 ['Museum',0,-1,'#ffa580','M','Explore the early history of OpenClaw.'],
 ['Foundation HQ',-1,0,'#ff8267','HQ','Find contribution guides, milestones and the community.']
].map(([name,i,j,col,mark,detail],id)=>({name,i,j,col,mark,detail,id,x:(i-j)*112,y:(i+j)*55,kind:'civic',height:[81,74,91,47,148,55,67,65,77][id]}))

function civic(c,p,t,party){
 const {id,col,mark}=p
 c.save();c.translate(p.x,p.y)
 if(id===3){
  // The deck follows constant i across the two canal banks.
  for(const side of [-1,1]){
   const d=side*11
   line(c,'#0c2541',7,-65+d,32+d*.49,65+d,-32+d*.49)
   line(c,col,2,-65+d,30+d*.49,65+d,-34+d*.49)
   for(const x of [-44,44]){
    const y=-x*.49+d*.49
    line(c,'#5491b7',5,x+d,y,x+d,y-34)
    circle(c,x+d,y-35,2.6,'#fff2c6')
    halo(c,x+d,y-35,15,col)
    line(c,col,1.2,x+d,y-34,x*1.42+d,y-2-x*.2,x+d,y-34,d,d*.49-5)
   }
  }
  for(let j=-6;j<=6;j++)line(c,'#9c734c',8,j*10-9,-j*4.9-5,j*10+9,-j*4.9+4)
  claw(c,18*Math.sin(t),-9*Math.sin(t),t,1.16,col,1)
  c.restore();return
 }
 slab(c,0,-4,91,9,'#384864','#19344f','#496072')
 slab(c,0,-6,86,2,'#617980','#426175',id===0?'#475391':'#345468')
 for(const d of [-1,1]){tree(c,d*62,-5,26);lamp(c,d*43,14)}
 const block=(x,y,w,h,a,b)=>{
  slab(c,x,y-h,w,h,a,b,col)
  for(let j=0;j<h-9;j+=12)for(const d of [-1,1])for(let i=7;i<w-3;i+=8){
   const v=y-j+(w-i)*.49
   line(c,(i+j)%5===0?'#23334b':i%3?col:'#ffedc4',4,x+d*i,v-9,x+d*i,v-3)
  }
  slab(c,x,y-h-3,w+2,4,a,b,col)
  slab(c,x,y-h-4,w-2,2,b,b,'#183049')
 }
 if(id===5){
  for(const [x,y,hue] of [[0,-17,'#85eebc'],[-32,1,'#fc8851'],[32,1,'#ffb75a']]){
   slab(c,x,y-17,22,15,'#834151','#412b56','#fff1be')
   for(let k=-2;k<=2;k++)slab(c,x+k*7,y-26,9,7,'#923853','#733752',k%2?hue:'#fff3d9')
   for(let i=0;i<3;i++)circle(c,x-8+i*7,y-9,2.6,['#ffc956','#76ffcb','#ff8173'][i])
  }
 }else if(id===4){
  block(0,-6,49,32,'#923c36','#622538')
  block(0,-40,28,52,'#86413d','#65233b')
  for(let j=0;j<3;j++)slab(c,0,-94-j*6,34-j*4,3,'#e86042','#fc952c','#ffdf94')
  for(const d of [-1,1])line(c,col,2.2,d*15,-108,0,-147)
  halo(c,0,-147,party?78:31,col,.8+.2*Math.sin(6*t));circle(c,0,-147,4.1,'#fff9b2')
  c.save();c.translate(0,-147);c.scale(Math.sin(t*1.7),1)
  poly(c,'#ffdd783b',0,0,113,-38,113,2);c.restore()
  for(let j=0;j<3;j++)slab(c,-20+j*14,8,9,7,'#a75227','#854038','#ffe09c')
 }else{
  const base=id===2?'#128777':id===0?'#5d60bc':id===1?'#995622':'#465d73'
  const top=-(p.height-31)
  block(0,-7,48,-top-7,base,id===0?'#3d3e8d':'#1a314c')
  if(id===0){
   halo(c,0,top-18,52,'#8788ff')
   c.fillStyle='#9095ff';c.beginPath();c.roundRect(-25,top-35,50,32,10);c.fill()
   poly(c,'#9095ff',-14,top-7,-18,top+4,-3,top-7)
   for(let i=-1;i<=1;i++)circle(c,i*12,top-19+2*Math.sin(t*5+i),3,'#ffffff')
  }else{
   if(id===2){
    for(const d of [-1,1])line(c,'#7cc1ca',5,30*d,top-4,30*d,top-28)
    for(let i=0;i<7;i++)circle(c,31+(i%2?-2:2)*((t*8+i)%5),top-28-(7*t+i*2)%17,1,'#ffe98a')
   }
   if(id===1)for(let k=0;k<3;k++)slab(c,-27+k*16,11-k*6,9,10,'#bd5b38','#743850','#ffd572')
   c.fillStyle=col;c.beginPath();c.roundRect(-21,top-36,42,27,7);c.fill()
   c.textAlign='center';c.font='bold 17px Space';c.fillStyle='#08253a';c.fillText(mark,0,top-16)
  }
 }
 if(id===0&&!party){
  const cx=25*Math.sin(t*.84)
  c.fillStyle='#2a2e65';c.beginPath();c.roundRect(cx-11,-16,22,11,5);c.fill()
  for(let j=-1;j<2;j++)circle(c,cx+5*j,-10+Math.sin(t*6+j),1.45,'#fdf2ff')
 }
 const count=party?6:id===0?4:2
 for(let i=0;i<count;i++){
  const x=-31+62*i/(count-1)+4*Math.sin(t+i)
  const y=34-Math.abs(x)*.46-(party?Math.abs(Math.sin(t*6+i))*9:0)
  claw(c,x,y,t*(party?2.3:1)+i,1.07,i%2?'#ff7443':'#ffc957',i%3)
 }
 c.restore()
}

// Persistent plot numbers map to the same lots on each nine-plot block.
const lots=[[0,0],[-1,1],[1,-1],[-1,-1],[1,1],[-2,0],[0,-2],[2,0],[-2,1]]
export function neighbourhood(town,residents=null){
 const cache=new Map()
 const lotAt=(i,j)=>lots.findIndex(([a,b])=>a===i&&b===j)
 const random=seed(town.key*631+34),tiles=[],n=town.key
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++){
  if(j===2)continue
  const home=!residents&&n===0&&i===0&&j===0
  const fair=residents?i===-3&&j===0:i===-2&&j===1
  const kind=fair||i===0&&j===1||(!home&&random()<.16)?'park':'tower'
  const trade=Math.floor(random()*8)
  const levels=home?[4,7,3][profile.tower]:trade===1&&kind==='tower'?6:i+j<0?2+Math.floor(random()*6):1+Math.floor(random()*3)
  const tint=home?[0,1,4][profile.tower]:Math.floor((random()*4+(n%5)))%5
  const p={i,j,home,fair,kind,trade,levels,tint,x:(i-j)*112,y:(i+j)*55,
   name:home?'Claw HQ':fair?'The wheel':kind==='park'?'Pocket park':trades[trade][0],
   detail:home?'Your demo building':kind==='park'?'A public space':trades[trade][1],phase:random()*20}
  p.open=kind==='tower'&&(home?profile.open:[1,2,6].includes(trade))
  if(residents){
   const slot=lotAt(i,j)
   const r=slot<0?null:residents.find(a=>a.slot%lots.length===slot)
   p.open=false
   if(r){
    Object.assign(p,{kind:'tower',resident:r,home:r.style===1,tint:r.tint,levels:[4,7,3][r.style],trade:[4,0,5][r.style],name:r.alias,
     sign:r.alias.slice(0,9).toUpperCase(),dim:r.state==='recent',dark:!['online','recent'].includes(r.state)})
   }else if(slot>=0||Math.abs(i)+Math.abs(j)<2){
    Object.assign(p,{kind:'park',levels:0,vacant:slot>=0})
   }else{
    p.levels=Math.min(3,p.levels)
    p.dark=true
   }
   const k=r?'hq'+slot:p.kind==='park'?'park'+Number(fair):'street'+((i*11+j*31+500)%14)
   if(!cache.has(k))cache.set(k,tile(p,seed(3743+i*27+j*9)))
   p.art=cache.get(k)
  }else p.art=tile(p,random)
  tiles.push(p)
 }
 const district=stops.filter(s=>!residents||(lotAt(s.i,s.j)<0&&Math.abs(s.i)+Math.abs(s.j)>1)).map(s=>({...s,phase:0}))
 for(const site of district){
  const k=tiles.findIndex(p=>p.i===site.i&&p.j===site.j)
  if(k>=0)tiles.splice(k,1)
  tiles.push(site)
 }
 tiles.sort((a,b)=>a.y-b.y)
 const home=tiles.find(p=>p.home)
 const featured=[home,...district,...[0,1,2,3,4,5,6,7].map(k=>tiles.find(p=>!p.home&&p.kind==='tower'&&p.trade===k&&Math.abs(p.x)<270&&Math.abs(p.y)<150))].filter(Boolean)
 const wheelTile=tiles.find(p=>p.fair)
 const center=tiles.find(p=>p.i===0&&p.j===0)
 const arrivals=tiles.filter(p=>p.kind==='tower'&&!p.home&&!featured.includes(p)).sort((a,b)=>b.phase-a.phase)
 arrivals.forEach((p,i)=>p.born=(i+1)/arrivals.length)
 function draw(c,w,h,t,view,hover,selected,small,opt={}){
  const growth=opt.growth??1,party=opt.celebrate?2:season(),day=lightAt(town.loc,opt.time??Date.now())
  const {x:cx,y:cy,k}=view
  const z=(small?clamp(w/580,.68,1):clamp(w/1180,.79,1.46))*k
  const X=w*(small?.5:.575)-cx*z,Y=h*(small?.51:.55)-cy*z
  const hits=[]
  c.fillStyle='#10243a';c.fillRect(0,0,w,h)
  c.save();c.translate(X,Y);c.scale(z,z)
  const iso=(a,b)=>[(a-b)*112,(a+b)*55]
  const quad=(col,i,j,a,b)=>poly(c,col,...iso(i,j),...iso(a,j),...iso(a,b),...iso(i,b))
  for(let i=-7;i<=7;i++){
   c.setLineDash([5,5])
   for(const dir of [1,-1])line(c,'#9db0b363',1,...iso(-8,i+.5).map((v,k)=>k?v:v*dir),...iso(8,i+.5).map((v,k)=>k?v:v*dir))
   c.setLineDash([])
  }
  quad('#15536b',-10,1.5,10,2.5)
  for(let r=0;r<170;r++){
   const u=((r*1.894+t*.08)%12)-6,v=1.55+(r*.63)% .9
   const [x,y]=iso(u,v)
   line(c,r%3?'#62fbe656':'#ffc96881',1.25,x,y,x+7+(r%7),y+1)
  }
  for(let k=0;k<5;k++){
   const [x,y]=iso(((t*.32+k*2.68)%13)-6.5,1.8+k%2*.4)
   poly(c,'#8bfff674',x-6,y,x-37,y-10,x-15,y-11)
   ellipse(c,x,y,16,6,'#172d45');ellipse(c,x,y-2,15,5,'#f39c53')
   slab(c,x,y-10,9,5,'#ffdc71','#de8757','#fff3bd')
   halo(c,x,y-8,14,'#ff9e38',.72)
  }
  for(let i=-5;i<=5;i++){
   const u=i+.5
   if(i%2===0){
    quad('#354861',u-.134,1.46,u+.134,2.54)
    for(const s of [-1,1]){
     const j=u+.13*s
     line(c,'#f39165',2,...iso(j,1.5),...iso(j,2.5))
     for(let l=0;l<=4;l++)lamp(c,...iso(j,1.5+l*.25))
    }
   }
   for(const d of [-1,1]){
    const a=((t*.63+(i+10)*3.46+(d+1)*1.5)%9)-4.5
    let [x,y]=iso(a,u+.034)
    if(u!==1.5&&u!==2.5)car(c,x,y,1,1,i%3===0,d>0?'#ed6b41':'#157e96')
    if(i%2===0||a<1.46||a>2.54){
     ;[x,y]=iso(u-.03,a)
     car(c,x,y,-1,1,i%3===1,d>0?'#e0be60':'#e05c39')
    }
   }
  }
  for(const p of tiles){
   const {x,y,kind,tint,phase}=p
   const sx=X+x*z,sy=Y+y*z
   if(sx<-110*z||sx>w+110*z||sy<-60*z||sy>h+205*z)continue
   if(kind==='civic'){
    civic(c,p,t,party===2)
    hits.unshift({p,x:sx,y:sy-(p.height-28)*z*.5,w:122*z,h:(p.height+44)*z})
    continue
   }
   if(p.born&&growth<p.born-.036){
    slab(c,x,y-2,83,2,'#143642','#1d4951','#205655')
    for(let k=-1;k<2;k++)tree(c,x+26*k,y+2,18+3*k)
    continue
   }
   c.save();c.translate(x,y)
   const rise=p.born?clamp((growth-p.born+.036)/.036,.04,1):1
   c.scale(1,rise)
   c.drawImage(p.art,-95,-200,190,254)
   if(p.open)circle(c,24,-p.levels*17-25,3,'#75ffdd')
   if(p.home&&!residents)line(c,profile.color,3,-63,-p.levels*17-10,0,-p.levels*17+20,63,-p.levels*17-10)
   if(!residents&&kind==='tower'&&(party===4||party===5)){
    for(let k=-5;k<=5;k++)circle(c,k*9,-p.levels*17+10-Math.abs(k)*4.4+2*Math.sin(k+t*3),1.65,party===5?'#ff9c2e':k%2?'#ff6e49':'#c0ffab')
   }
   c.restore()
   if(p.fair)wheel(c,x,y-60,48,t)
   if(kind==='tower'&&p.trade===1&&!p.home){
    for(let i=0;i<4;i++){
     const u=(t*.5+i*.25+phase)%1
     circle(c,x+7+u*13,y-p.levels*17-34-u*19,1+u*4,'#a4eaff48')
    }
   }
   const u=Math.sin(t*.62+phase)
   const d=(t*.7+phase)%tau
   if(residents){
    if(p.resident?.online){
     claw(c,x+36*u,y+42-18*Math.abs(u),t+phase,1.38,'#ff6948',p.resident.style)
     halo(c,x,y-15-p.levels*17,30,'#ffe690',.3)
    }
    if(p.resident?.state==='dormant'){
     for(const side of [-1,1])tree(c,x+side*39,y+21,30)
    }
   }else if(!p.home)claw(c,x+32*u,y+39-15*Math.abs(u),t+phase,1,tint%2?'#ff5b35':'#ff8d41')
   else{
    const a=profile.state?Math.sin(t*(profile.state===2?2.4:.75)):0
    claw(c,x+38*a,y+42-18*Math.abs(a),profile.state?t:0,1.28,profile.color,profile.hat)
    if(!profile.state){c.fillStyle='#fff1cc';c.fillRect(x+7,y+34,5,6);line(c,'#ffefbf',.85,x+9,y+32,x+9+Math.cos(t*3)*3,y+28)}
   }
   if(!residents&&p.kind==='park')claw(c,x-35*Math.sin(d),y+9+Math.cos(d)*8,t+phase+2,.89,'#ff7953')
   const mag=kind==='tower'?p.levels*17:p.fair?87:18
   if(p===hover||p===selected)line(c,'#ffdd91',2,x-85,y-3,x,y+38,x+85,y-3)
   hits.unshift({p,x:sx,y:sy-mag*z*.5,w:129*z,h:(mag+45)*z})
  }
  c.restore()
  const mist=c.createLinearGradient(0,0,0,h)
  mist.addColorStop(0,'#0e304fe3');mist.addColorStop(.23,'#1237573b');mist.addColorStop(.56,'#18355200');mist.addColorStop(1,'#0513238c')
  c.fillStyle=mist;c.fillRect(0,0,w,h)
  if(day){c.fillStyle='rgba(255,207,129,'+day*.14+')';c.fillRect(0,0,w,h)}
  if(!residents)atmosphere(c,w,h,t,weather(),.75)
  if(!opt.quiet&&[2,3,6].includes(party))fireworks(c,w,h,t)
  if(opt.ticket)ticket(c,w,h,t,district,opt.ticket,X,Y,z)
  if(residents)return hits.filter(h=>h.p.resident||h.p.kind==='civic')
  if(!opt.clean){
   const labels=[]
   for(const p of new Set([hover,selected,home,...district,wheelTile])){
    if(!p||!tiles.includes(p))continue
    const x=X+p.x*z,y=Y+(p.y-(p.height?p.height+23:p.fair?110:p.kind==='park'?29:p.levels*17+34))*z
    if(x<12||x>w-12||y<28||y>h-32)continue
    if(p!==selected&&p!==hover&&k>1.4)continue
    if(opt.ticket&&p!==hover)continue
    const text=p.home?'⌂  My HQ':p.name
    const sz=small?11:13
    c.font='bold '+sz+'px DM'
    const width=c.measureText(text).width+24
    const xx=clamp(x,width/2+4,w-width/2-4)
    if(labels.some(q=>Math.abs(q.x-xx)<(width+q.w)/2+6&&Math.abs(q.y-y)<33))continue
    line(c,'#f7ebce99',1,xx,y,x,y+17)
    pill(c,xx,y-7,text,p.home?'home':p===selected||p===hover?'hot':'dark',sz)
    labels.push({x:xx,y,w:width});hits.unshift({p,x:xx,y:y-7,w:width,h:33})
   }
  }
  return hits
 }
 return {draw,home,district,featured,center,wheelTile,tiles,arrivals}
}

// The same street coordinates drive both the interactive camera and recorded tour.
const waypoints=[[-224,34],[-112,89],[0,144],[56,192.5],[-224,254]]
export function routePoint(k,f){
 const a=k?waypoints[k-1]:[0,36],b=waypoints[k]
 const path=!k?[a,[-112,-17],b]:k===3?[a,[112,165],b]:k===4?[a,[-56,247.5],[-112,275],b]:[a,b]
 const q=clamp(f*1.85),v=q*q*(3-2*q)*(path.length-1),j=Math.min(path.length-2,Math.floor(v))
 return path[j].map((x,i)=>x+(path[j+1][i]-x)*(v-j))
}
function ticket(c,w,h,t,sites,job,X,Y,z){
 const {k,f,tag}=job,[x,y]=routePoint(k,f),p=sites[k]
 c.save();c.translate(X,Y);c.scale(z,z)
 const points=[[0,36],[-112,-17],waypoints[0],waypoints[1],waypoints[2],[112,165],waypoints[3],[-56,247.5],[-112,275],waypoints[4]].flat()
 line(c,'#092444ca',5,...points)
 c.setLineDash([5,5]);c.lineDashOffset=-t*27;line(c,'#74ffe2',2.2,...points);c.setLineDash([])
 halo(c,x,y-10,48,p.col)
 claw(c,x,y,t*1.7,1.65,profile.color,profile.hat)
 slab(c,x+14,y-16,8,9,'#f57c37','#bd3838','#ffdb83')
 line(c,'#fff4b5',2,x+7,y-16,x+14,y-12,x+14,y-5)
 c.restore()
 const sx=X+x*z,sy=Y+y*z
 const size=clamp(w/72,11,18)
 c.font='bold '+size+'px DM'
 const a=clamp(sx,Math.min(w*.5,18+c.measureText(tag).width/2),w-Math.min(w*.5,18+c.measureText(tag).width/2))
 const b=clamp(sy-(p.height+62)*z,55,h*.43)
 line(c,p.col,1.8,a,b+8,sx,sy-z*28)
 pill(c,a,b,tag,'hot',size)
 pill(c,clamp(X+p.x*z,73,w-73),clamp(Y+(p.y+59)*z,b+40,h*.74),p.name,'dark',clamp(size,12,16))
}
