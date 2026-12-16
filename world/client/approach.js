// Continuous camera in model metres. Travel axis is +z to -z. Window plane: z=0.
import {T,V,group,light,glow,box,oval,cyl,ring,bar,mesh,sign,texture,shade,bulb,bake,ink,brass,gilt,oak,teal,mint,lantern} from './loft/kit.js'
import {worker} from './loft/crew.js'
import {seed,clamp,mix} from './atlas.js'
const pi=Math.PI
const path=[
 [0,-8,420,115,0,0,18],
 [.15,-32,143,113,0,0,24],
 [.31,-8,45,94,0,6,26],
 [.44,6,20,66,0,7,12],
 [.56,3,7,42,0,7,1],
 [.67,-3,2.7,20,0,6,0],
 [.77,-1,5.5,8,0,5.9,-2],
 [.86,.55,5.84,1,0,5.47,-4.8],
 [.93,.94,5.91,-1.05,-.11,5.28,-4.6],
 [1,1.21,6.16,-1.57,-.47,5.47,-4.61]
]
// Cubic Hermite with local tangents, also used for reverse playback.
function at(u){
 const i=Math.max(0,path.findLastIndex(k=>k[0]<u)),a=path[i],b=path[i+1],l=path[i-1]||a,r=path[i+2]||b
 const d=b[0]-a[0],s=clamp((u-a[0])/d)
 return a.map((x,j)=>mix(x,b[j],s*s*(3-2*s))+d*s*(1-s)*((1-s)*(b[j]-l[j])/(b[0]-l[0])-s*(r[j]-a[j])/(r[0]-a[0])))
}
export function approach(){
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(53,1,.05,950)
 scene.fog=new T.FogExp2(0x254564,.009)
 const hemi=new T.HemisphereLight(0xc5e3ff,0xfda275,1.46);scene.add(hemi)
 const sun=new T.DirectionalLight(0xffe0bb,2.1);sun.position.set(-50,65,26);scene.add(sun)
 const world=group(scene),city=group(world),stone=0x31435c,night=0x101c31,salmon=light(0xff6134),rand=seed(1611)
 const water=light(0x134564),ice=light(0x6bebff),tiles=[]
 box(city,0,-1,0,700,1.9,700,0x122239)
 box(city,0,-.04,51,698,.10,24,water)
 for(let j=0;j<850;j++){
  const x=(rand()-.5)*240
  box(city,x,.026,39+rand()*23,.45+rand()*2.2,.016,.08,rand()>.93?lantern:light(rand()>.46?0x226282:0x357a90))
 }
 // Night windows painted once; windows and structure merged into a few draw calls.
 const windowMaterials=Array.from({length:6},(_,k)=>{
  const map=texture(128,256,(c,w,h)=>{
   c.fillStyle=['#10283c','#152239','#213855','#402e39','#2b4050','#20304e'][k];c.fillRect(0,0,w,h)
   for(let j=0;j<16;j++)for(let i=0;i<8;i++){
    c.fillStyle=rand()<.43?['#ffd185','#ff9361','#81dfef','#ffecc1'][Math.floor(rand()*4)]:'#091e36'
    c.fillRect(3+16*i,3+16*j,10,9)
    c.fillStyle='#18273c80';c.fillRect(3+16*i,9+16*j,10,3)
   }
  })
  return new T.MeshBasicMaterial({map})
 })
 const blocks=windowMaterials.map(()=>[])
 for(let i=-13;i<=13;i++)for(let j=-13;j<=13;j++){
  const x=i*18,z=j*18
  if(j===3||(!i&&j>=0&&j<=7)||Math.abs(i)<=2&&j===2||j===1&&Math.abs(i)<=1)continue
  const h=4+Math.pow(rand(),2)*(Math.abs(i)<3&&j>=0?16:54)
  const w=9+rand()*4
  blocks[Math.floor(rand()*6)].push(new T.Matrix4().makeScale(w,h,w).setPosition(x,h/2,z))
  box(city,x,h,z,w+.2,.5,w+.2,stone);box(city,x+1,h+.7,z-1,w*.45,1.8,w*.41,night)
  if(h>35){box(city,x,h+3,z,.18,6,.18,brass);box(city,x,h+6,z,.42,.42,.42,salmon)}
  box(city,x,.07,z,15,.3,15,stone)
 }
 blocks.forEach((list,i)=>{
  const m=new T.InstancedMesh(new T.BoxGeometry(),windowMaterials[i],list.length)
  list.forEach((matrix,k)=>m.setMatrixAt(k,matrix));world.add(m)
 })
 // Thames crossing, light rails, clock tower and turning wheel.
 for(const x of [0,-54,54]){
  box(city,x,.43,51,10,.86,25,stone)
  for(const s of [-1,1])box(city,x+s*4.8,1,51,.16,.14,25,lantern)
 }
 for(let j=-12;j<14;j++){
  box(city,0,j>=8&&j<=12?.89:.04,j*5,.14,.01,2.7,gilt)
  for(const s of [-1,1]){
   const x=5*s,z=j*5
   if(j%2===0){
    cyl(city,x,2,z,.082,4,ink)
    oval(city,x,4,z,.43,.77,.43,lantern)
    glow(world,x,4,z,4,0xffac42,.79)
   }
   if(j<8&&j>0){
    cyl(city,x*1.6,1.05,z,.17,2,oak)
    for(let l=0;l<3;l++)cyl(city,x*1.6,1.9+l*.74,z,1.45-l*.29,2.45,[0x134449,0x146058,0x208372][l],'y',.05,8)
   }
  }
 }
 const wheel=group(world,-19,13.5,36)
 for(let j=0;j<26;j++){
  const a=j*pi/13,x=12*Math.sin(a),y=12*Math.cos(a)
  bar(wheel,[0,0,0],[x,y,0],.045,light(0xf79255))
  oval(wheel,x,y,0,1.2,.76,.72,j%2?lantern:salmon)
 }
 ring(wheel,0,0,0,12,.17,lantern);ring(wheel,0,0,0,11,.08,salmon)
 for(const s of [-1,1])bar(city,[-19,13.5,0+36],[-19+6*s,0,37],.38,brass)
 const clock=group(city,17,0,34)
 box(clock,0,10,0,5,20,5,0x96624a)
 for(let j=0;j<5;j++)box(clock,0,4+j*4,0,5.45,.35,5.45,gilt)
 for(let i=-2;i<=2;i++)box(clock,i,8,2.51,.36,13,.12,lantern)
 cyl(clock,0,24,0,4,8,teal,'y',.1,4).rotation.y=pi/4
 cyl(clock,0,17.9,2.6,1.78,.15,lantern,'z')
 for(const a of [1,-1])bar(clock,[0,17.9,2.75],[a,18.8,2.75],.12,ink)
 box(clock,0,28,0,.15,4,.15,gilt)
 const cars=[]
 for(let j=0;j<22;j++){
  const bus=j%5===0,g=group(world)
  box(g,0,.76,0,1.62,bus?1.5:.82,bus?4.7:3,j%2?0xc44127:teal)
  box(g,0,bus?1.5:1,0,1.4,.6,bus?4.5:2,night)
  if(bus)for(let i=-2;i<=2;i++)box(g,0,1.47,i*.84,1.45,.36,.58,lantern)
  for(const d of [-1,1]){
   for(const k of [-1,1])cyl(g,d*.8,.34,k,.31,.17,ink,'x')
   box(g,d*.55,.66,bus?2.4:1.51,.33,.19,.08,lantern)
   box(g,d*.55,.66,bus?-2.4:-1.51,.33,.18,.08,salmon)
  }
  g.rotation.y=j%2?pi:0;bake(g);cars.push(g)
 }
 // Open central bay, brass frames. A single room from outside and inside.
 const house=group(city)
 box(house,0,2,-4,15,4,8,0x593339);box(house,0,10,-4,15,4,8,ink)
 for(const side of [-1,1])box(house,side*5.65,6,-4,3.7,4,8,0x5f3b31)
 for(let j=0;j<3;j++){
  for(let i=-6;i<=6;i++){
   if(j===1&&Math.abs(i)<4)continue
   box(house,i*1.1,2+j*4,.014,.96,3.4,.05,night)
   for(let k=0;k<2;k++)box(house,i*1.1,1.18+j*4+k*1.6,.05,.8,1.3,.06,rand()>.3?lantern:0x29657b)
  }
  box(house,0,4+j*4,-4,15.5,.41,8.6,brass);box(house,0,4.1+j*4,.32,15.45,.08,.06,lantern)
 }
 for(const x of [-7.3,-3.7,3.7,7.3])box(house,x,6,.18,.24,12,.42,teal)
 box(house,0,10,.32,10.4,2.36,.35,ink);box(house,0,10,.51,9.97,2.06,.05,0x361c21)
 sign(world,0,10,.55,8.64,1.85,'CLAW  HQ','#ffdc8e','',true)
 for(let i=-8;i<=8;i++)for(const y of [8.94,11.06])oval(house,i*.6,y,.57,.1,.1,.1,lantern)
 const accent=light(0xff7046)
 box(world,0,7.74,.22,7.4,.14,.15,accent)
 for(const d of [-1,1])box(world,d*3.63,5.93,.32,.09,3.66,.12,accent)
 box(house,0,1.68,.13,3.38,3.41,.22,ink)
 for(const x of [-.72,.72])box(house,x,1.68,.29,1.26,3.18,.12,teal)
 const roof=group(world,0,12.3,-3)
 for(let y=0;y<3;y++)box(roof,0,y*.54,0,9-y*2,.51,4-y*.8,stone)
 cyl(roof,0,3,0,.14,6,brass);oval(roof,0,6,0,.5,.5,.5,salmon);glow(roof,0,6,0,6,0xff5427)
 const office=group(scene,0,4.23,0)
 const props=group(office)
 box(props,0,1.9,-7,8,4,.2,0x143646)
 for(let j=-9;j<=9;j++)box(props,j*.407,.008,-3.4,.4,.06,7.2,j%2?oak:0x835333)
 for(const s of [-1,1]){
  box(props,s*3.77,1.9,-3.4,.1,4,7,0x40251e)
  box(props,s*2.8,1.63,-6.58,1.56,3.26,.68,ink)
  for(let j=0;j<4;j++){
   box(props,s*2.8,.11+j*.8,-6.48,1.56,.09,.81,oak)
   for(let k=0;k<8;k++)box(props,s*2.8+(k-3.5)*.18,.46+j*.8,-6.4,.15,.4+rand()*.24,.52,[brass,teal,0xb94632,0x555c8d,oak][Math.floor(rand()*5)])
  }
  for(let j=0;j<5;j++)box(props,s*(1.71+j*.14),1.65,-6.75,.068,3.6,.1,brass)
  bar(props,[s*1.9,3.6,-4.4],[s*1.9,2.94,-4.4],.024,ink)
  cyl(props,s*1.9,2.88,-4.4,.32,.32,teal,'y',.12)
  oval(props,s*1.9,2.7,-4.4,.44,.12,.44,lantern);glow(office,s*1.9,2.7,-4.4,2.5,0xffb153,.66)
 }
 box(props,0,.74,-4.48,4.2,.16,1.55,oak);box(props,0,.67,-3.712,4.2,.04,.03,gilt)
 for(const x of [-1.9,1.9])box(props,x,.38,-4.5,.16,.76,1.39,ink)
 box(props,0,1,-4.92,.14,.4,.15,ink)
 box(props,0,1.53,-4.82,2.24,1.17,.15,ink)
 const screen=texture(768,384,()=>{}),ctx=screen.image.getContext('2d')
 mesh(office,new T.PlaneGeometry(2.12,1.05),new T.MeshBasicMaterial({map:screen}),0,1.53,-4.735)
 box(props,-.05,.85,-4.12,1.3,.09,.42,ink)
 for(let i=0;i<12;i++)for(let j=0;j<4;j++)box(props,i*.103-.61,.907,-4.26+j*.09,.085,.038,.071,j===3?teal:0xe3b274)
 cyl(props,1.28,.97,-4,.135,.31,0xb9412b);cyl(props,1.28,1.127,-4,.115,.01,0x3e2018)
 ring(props,1.42,.98,-4,.078,.027,gilt)
 for(let k=0;k<10;k++)oval(props,1.72+rand()*.32,1.06+rand()*.46,-4.6+rand()*.35,.15,.48,.15,0x188561).rotation.z=rand()*1.8-.9
 cyl(props,1.87,.95,-4.45,.165,.31,brass,'y',.24)
 sign(office,0,2.68,-6.81,2.82,.64,'NIGHT SHIFT','#ffdf92','',true)
 bulb(office,1.4,2.45,-3.3,0xffa34b,9,6);bulb(office,0,1.74,-4.4,0x57dfff,3.8,4)
 shade(office,0,-3.6,6,3,.055)
 bake(props);bake(city)
 const customs=Array.from({length:3},(_,i)=>worker(office,'Claw',i===2?1:0,[3,6,0][i]))
 const bands=customs.map(({root})=>{const uniform=light(0xff6432);cyl(root,0,.80,0,.43,.095,uniform);return uniform})
 const coffee=group(office);cyl(coffee,0,0,0,.13,.3,0xf64d23);ring(coffee,.13,0,0,.08,.026,gilt);cyl(coffee,0,.15,0,.11,.012,0x2c1b10)
 const walk=worker(world,'Claw',1,5);walk.root.scale.setScalar(.78)
 let lastText='',ratio=''
 function draw(c,w,h,u,t,p,day=0){
  const r=Math.min(1.5,devicePixelRatio,Math.sqrt(1900000/(w*h)))
  if(ratio!==w+':'+h){ratio=w+':'+h;renderer.setSize(w*r,h*r,false)}
  const [,x,y,z,tx,ty,tz]=at(clamp(u))
  cam.position.set(x,y,z);cam.aspect=w/h;cam.fov=mix(53,43,clamp((u-.72)*4))+clamp(1.24-w/h)*41
  cam.near=u<.61?.38:.025;cam.updateProjectionMatrix();cam.lookAt(tx,ty,tz)
  const sky=c.createLinearGradient(0,0,0,h*.65)
  sky.addColorStop(0,day>.5?'#448cbb':'#060d23');sky.addColorStop(.73,day>.5?'#fed7a2':'#664463');sky.addColorStop(1,'#fb9872')
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  scene.fog.density=mix(.0019,.012,clamp(u*2.7))
  scene.fog.color.set(day>.5?0x9cc8d9:0x304365)
  hemi.intensity=1.39+day*.93;sun.intensity=1.74+day*1.1
  world.visible=u<.91;office.visible=u>.43
  roof.scale.y=[1,1.8,.45][p.tower]
  accent.color.set(p.color)
  cars.forEach((car,j)=>{
   const a=(j*9+t*6)%98,z=j%2?109-a:a+11
   car.position.set(j%2?-2:2,clamp(Math.min((z-35)/4,(67-z)/4))*.91,z)
  })
  wheel.rotation.z=t*.12
  walk.root.position.set(Math.sin(t*.44)*6,.11,2.7);walk.root.rotation.y=Math.cos(t*.44)>0?1.55:-1.55;walk.pose(t,.85)
  customs.forEach((bot,i)=>bot.root.visible=i===p.hat)
  bands[p.hat].color.set(p.color)
  const actor=customs[p.hat],rest=p.state===0,idle=rest?1:0
  actor.root.position.set(-.72+idle*.19,.05,-3.41+idle*.38)
  actor.root.rotation.y=rest?1.17:2.72+.21*Math.sin(t*.95)
  actor.pose(t,0,idle,p.state===2?1:.58,rest?-.51:.26,0)
  coffee.visible=rest;coffee.position.set(.22,1.03+.16*Math.sin(t*3.2),-2.84)
  const percent=Math.floor(t*(p.state===2?27:8)%101),label=p.label||'Nightly research'
  const next=[label,percent,p.name,p.state,p.color].join()
  if(next!==lastText){
   lastText=next;ctx.fillStyle='#05152b';ctx.fillRect(0,0,768,384)
   ctx.fillStyle=p.color;ctx.font='bold 29px DM';ctx.fillText('●   '+p.name.toUpperCase()+'    /    HQ   01',40,62,675)
   ctx.font='bold 54px Space';ctx.fillStyle='#fff0cc';ctx.fillText(rest?'Coffee break':label,100,151,607)
   ctx.font='33px DM';ctx.fillStyle='#74edcb';ctx.fillText(rest?'Queue clear':(p.state===2?'Parallel run':'Reading sources')+'    '+percent+'%',40,225)
   ctx.fillStyle='#16364b';ctx.fillRect(40,271,674,12);ctx.fillStyle=p.color;ctx.fillRect(40,271,6.74*(rest?100:percent),12)
   ctx.fillStyle='#a6b8cb';ctx.font='24px DM';ctx.fillText('LONDON   /   SIMULATED WORKSPACE',40,349);screen.needsUpdate=true
  }
  renderer.render(scene,cam);c.drawImage(renderer.domElement,0,0,w,h)
 }
 return {draw}
}
