// A midnight ridge behind the cutaway. Pure scenery; never a health indicator.
export function night(canvas){
 const c=canvas.getContext('2d')
 let current
 window.addEventListener('lightshift',e=>{if(e.detail!==current){current=e.detail;draw()}})
 function draw(){
  const w=canvas.width=innerWidth*1.5,h=canvas.height=innerHeight*1.5
  let seed=713
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const sky=c.createLinearGradient(0,0,0,h)
  const scheme=current>.56?['#173450','#497a96','#9bc5c8']:current>0?['#282b49','#894c4f','#fbb465']:['#080f1c','#132638','#2b4657']
  for(const [y,t] of [[0,scheme[0]],[.35,scheme[1]],[.54,scheme[2]],[.94,'#0a1725']])sky.addColorStop(y,t)
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  for(let i=0;i<(current>.55?0:370);i++){
   const x=rand()*w,y=rand()*h*.53,r=.4+rand()*1.58
   c.fillStyle='rgba(168,210,255,'+rand()*.53+')'
   c.beginPath();c.arc(x,y,r*.75,0,7);c.fill()
  }
  for(let i=0;i<3;i++){
   const height=x=>h*(.49+i*.081+.044*Math.sin(7*x/w+i*4)+.045*Math.cos(14*x/w+i*3.8)+.009*Math.sin(58*x/w))
   c.beginPath();c.moveTo(0,h)
   for(let x=0;x<=w;x+=3)c.lineTo(x,height(x)+rand()*5)
   c.lineTo(w,h);c.fillStyle=['#1c3144','#142839','#0f1f30'][i];c.fill()
   if(i===1){
    for(let j=0;j<151;j++){
     const x=rand()*w
     c.fillStyle='rgba(255,191,109,'+(.19+rand()*.5)+')'
     c.fillRect(x,height(x)+rand()*h*.048,rand()*5,rand()*3)
    }
   }
   if(i!==1)for(let j=0;j<410;j++){
    const x=rand()*w,y=height(x)+13,k=(3+rand()*9)*(i+1)
    for(let a=0;a<3;a++){
     c.beginPath();c.moveTo(x-k*(.23-a*.04),y-a*k*.35);c.lineTo(x,y-k*(.81+a*.33));c.lineTo(x+k*(.23-a*.04),y-a*k*.35);c.fill()
    }
   }
  }
  const fade=c.createRadialGradient(w*.5,h*.43,h*.12,w*.5,h*.43,Math.max(h,w)*.61)
  fade.addColorStop(0,'#02081500');fade.addColorStop(1,'#020712b9');c.fillStyle=fade;c.fillRect(0,0,w,h)
  const ground=c.createLinearGradient(0,h*.55,0,h*.95)
  ground.addColorStop(0,'#07111d00');ground.addColorStop(1,'#060c14');c.fillStyle=ground;c.fillRect(0,h*.55,w,h*.45)
  c.save();c.translate(w/2,h*.72);c.scale(Math.min(w,h*1.67)*.51,h*.199)
  const sh=c.createRadialGradient(0,0,0,0,0,1)
  sh.addColorStop(.25,'#000000f2');sh.addColorStop(1,'#00000000');c.fillStyle=sh;c.fillRect(-1,-1,2,2);c.restore()
 }
 draw();window.addEventListener('resize',draw)
}

// The Exchange. Model metres, Y up. Two streets meet at the glass lift.
// Keep the room simulations in their own lighting rigs. A change of basis for
// each camera lets every room share the district's projection AND depth buffer.
import {T,group,box,cyl,oval,light,bar,ring,sign,texture,glow,shade,mesh,bake,pi,V} from './kit.js'
import {alarmLamp} from './life.js'
export function district(options={}){
 const winter=options.winter===true
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,520)
 const block=group(scene),motion=[],placements=new Map()
 let seed=2718
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const pick=a=>a[Math.floor(rand()*a.length)]
 const steel=0x344257,slate=0x19263a,night=0x101925,stone=0xa38b76,copper=0xb86438,trim=0xdfa15a,verdigris=0x266068
 const amber=light(0xffb04e),ice=light(0x70f6ea),ivory=light(0xffeec3),red=light(0xff3623)
 const windows=[0xffaa54,0xffd686,0x92cbee,0xef7250,0x44869b,0x194258,0x183245,0x37536b].map(light)
 scene.background=new T.Color(0x203550)
 scene.fog=new T.Fog(0x203550,204,305)
 const sun=new T.DirectionalLight(0xffdfba,1.55)
 sun.position.set(-75,88,49)
 const moon=new T.DirectionalLight(0x94bfff,1.55)
 moon.position.set(60,37,-65)
 scene.add(sun,moon,new T.HemisphereLight(0xc8ddff,0x976866,.98))
 // Soft, additive pools are baked into the paving rather than dozens of lights.
 const poolMap=texture(64,64,c=>{
  const g=c.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'#fff');g.addColorStop(.5,'#ffffff58');g.addColorStop(1,'#ffffff00')
  c.fillStyle=g;c.fillRect(0,0,64,64)
 })
 const poolGeo=new T.PlaneGeometry()
 function pool(g,x,y,z,w,d,color=0xff851d,opacity=.55){
  const o=mesh(g,poolGeo,new T.MeshBasicMaterial({map:poolMap,transparent:true,blending:T.AdditiveBlending,depthWrite:false,color,opacity}),x,y,z)
  o.rotation.x=-pi/2;o.scale.set(w,d,1)
 }
 function beacon(g,x,y,z){
  cyl(g,x,y,z,.14,.35,red)
  const lamp=glow(g,x,y,z,3.6,0xff2810)
  motion.push(t=>lamp.material.opacity=.19+.78*Math.max(0,Math.sin(3*t))**6)
 }
 function mast(g,x,y,z,h){
  const m=group(g,x,y,z)
  cyl(m,0,h*.5,0,.16,h,steel,'y',.06)
  for(let i=0;i<4;i++){
   const a=i*pi/2,dx=Math.cos(a),dz=Math.sin(a)
   bar(m,[dx*1.45,0,dz*1.45],[0,h*.7,0],.055,stone)
   box(m,dx*.39,h*.73,dz*.39,.26,h*.23,.26,i%2?stone:copper)
  }
  for(let j=0;j<3;j++)cyl(m,0,.41+h*j*.31,0,.82-j*.23,.21,trim)
  beacon(m,0,h,0)
 }
 function tree(g,x,y,z,h){
  const a=group(g,x,y,z);a.scale.setScalar(h)
  cyl(a,0,.29,0,.046,.58,0x462f29)
  const green=pick([[0x135151,0x227868,0x52a378],[0x273c48,0x356256,0x67835a],[0x723629,0xb8512b,0xf39139]])
  for(let i=0;i<3;i++){
   cyl(a,0,.54+.16*i,0,.32-i*.052,.43,green[i],'y',.058,7)
   if(winter)cyl(a,0,.623+.16*i,0,.265-i*.038,.335,0xe1f3ff,'y',.033,7)
  }
 }
 function plantBox(g,x,y,z,n){
  box(g,x,y+.52,z,n*2.6,1.05,2,slate)
  box(g,x,y+1.04,z,n*2.6+.15,.18,2.15,stone)
  for(let i=0;i<n;i++)tree(g,x+(i-(n-1)*.5)*2.54,y+1.1,z,2.3+rand()*2)
 }
 // Floors step back to make two inhabited terraces. Model the slabs, not
 // individual boxes round the rooms: the open walls run to the central lift.
 const rise=7.8,bay=13,offset=6
 // Solid caps and lamps share the building's existing static batches.
 // Leave red for alarms and leave the street's seeded choices undisturbed.
 function winterTrim(wall,y,w,dir){
  const row=y+rise
  box(wall,dir*w/2,row+.105,.86,w+.43,.23,.59,0xc3ddf5)
  const colors=[ivory,ice,amber,ivory,light(0x69ecb8)]
  for(let i=0;i<w-6;i+=2){
   const a=dir*(6+i),b=dir*Math.min(w,8+i)
   const drop=x=>row-.16-.54*Math.sin((x-6)*pi/bay)**2
   bar(wall,[a,drop(6+i),1.08],[b,drop(Math.abs(b)),1.08],.041,night)
   oval(wall,b,drop(Math.abs(b))-.12,1.1,.15,.21,.15,colors[(i/2)%colors.length])
  }
 }
 const plans=[
  {n:4,id:'basement',faces:[['infrastructure',null,'power',null],[null,'storage',null,'maintenance']]},
  {n:4,id:'overview',faces:[['gateway','scheduler','agents','mailroom'],['servers','library','engineering','home']]},
  {n:3,id:'upper',faces:[['research',null,'studio'],[null,'comms',null]]},
  {n:2,id:'roof',faces:[['satellite',null],[null,'weather']]}
 ]
 function glazing(g,x,y,service){
  box(g,x,y+3.86,-1.1,13,7.44,2.05,service?steel:0x934b34)
  for(let i=-2;i<=2;i++){
   const X=x+i*2.36
   box(g,X,y+3.86,.03,2.1,5.76,.25,night)
   if(service&&Math.abs(i)<2){
    for(let k=0;k<12;k++)box(g,X,y+1.39+.43*k,.22,1.98,.16,.3,steel)
    for(const j of [-1,1])box(g,X+j*.84,y+3.9,.29,.1,5.5,.23,copper)
   }else{
    for(let j=0;j<3;j++){
     const col=pick(windows)
     box(g,X,y+2.17+j*1.63,.19,1.65,1.39,.04,col)
     box(g,X,y+2.17+j*1.63,.25,.1,1.4,.12,slate)
    }
    box(g,X,y+.97,.25,2.2,.26,.65,stone)
   }
  }
  if(service){
   for(const j of [-1,1])cyl(g,x,y+3.7+j*.33,.58,.17,12.9,copper,'x')
   for(let i=-4;i<=4;i+=4)box(g,x+i,y+6.62,.47,1.64,.19,.2,amber)
  }
 }
 // Atelier provides visible instance keys; Classic keeps its native plan.
 if(options.faces)plans.forEach((plan,i)=>{plan.faces=options.faces[i]})
 for(const [level,{n,id,faces}] of plans.entries()){
  const w=offset+n*bay,y=level*rise
  box(block,-w/2,y+.45,-w/2,w+.8,.91,w+.8,slate)
  box(block,-w/2-2.3,y+4,-w/2-2.3,w-4.8,7.6,w-4.8,night)
  box(block,-w/2,y+rise-.15,-w/2,w+.9,.32,w+.9,steel)
  if(winter)box(block,-w/2,y+rise+.055,-w/2,w+1.02,.16,w+1.02,0xccdfea)
  for(const [side,slots] of faces.entries()){
   const wall=group(block)
   wall.rotation.y=side*pi/2
   const dir=side?1:-1
   for(const [j,key] of slots.entries()){
    const x=dir*(offset+(side?j:n-1-j)*bay+bay/2)
    if(key){
     const model=new T.Matrix4().makeRotationY(wall.rotation.y)
      .multiply(new T.Matrix4().makeTranslation(x,y+1.32,-1.72))
      .scale(V(1,1.31,.46))
     const lens=new T.OrthographicCamera()
     lens.matrixAutoUpdate=false;lens.matrixWorldAutoUpdate=false
     placements.set(key,{model,lens,id})
    }else glazing(wall,x,y,!level)
   }
   for(let j=0;j<=n;j++){
    const x=dir*(offset+j*bay)
    box(wall,x,y+3.84,-2,.68,7.72,5.14,steel)
    box(wall,x,y+3.84,.62,.43,7.1,.2,level?copper:stone)
    for(const v of [1.14,6.96])box(wall,x,y+v,.48,.95,.55,.84,trim)
    box(wall,x,y+4,.74,.12,4.19,.16,level?amber:ice)
   }
   const cx=dir*w/2
   for(const [v,h,d,m] of [[.26,.58,1.34,night],[.6,.16,1.48,trim],[1.18,.2,1.05,steel],[7.57,.24,1.37,copper],[7.77,.1,1.56,amber]])
    box(wall,cx,y+v,0,w+.5,h,d,m)
   if(winter)winterTrim(wall,y,w,dir)
   if(level===1||level===2){
    const t=y+rise
    box(wall,dir*(w-6.5),t,-w/2,13,winter ? .36 : .24,w,winter?0xc3d7ec:0x536061)
    for(let k=0;k<w;k+=2)box(wall,dir*(w-6.5),t+.125,-k,12.5,.03,.068,steel)
    for(const depth of [3,19,35])plantBox(wall,dir*(w-6.5),t,-depth,3)
    for(let k=1;k<w;k+=2.5)cyl(wall,dir*(w-.36),t+.77,-k,.075,1.54,steel)
    box(wall,dir*(w-.36),t+1.54,-w/2,.21,.17,w,trim)
   }
  }
 }
 // Brass-framed corner shaft with a moving glazed cage and a canopied lobby.
 const core=group(block,-2.64,0,-2.64);core.rotation.y=pi/4
 box(core,0,16,-2.3,8.8,32,4.72,night)
 for(const s of [-1,1]){
  box(core,s*4.17,16,.39,.78,32.5,1.83,copper)
  box(core,s*4.17,16,1.36,.21,31.6,.09,amber)
  box(core,s*2.9,16,.46,.22,32,1.02,trim)
  for(let i=0;i<4;i++){
   box(core,s*3.41,i*rise+4,.46,.68,6.2,.28,verdigris)
   box(core,s*3.41,i*rise+4,.64,.22,5.8,.12,ice)
  }
 }
 for(let i=0;i<=4;i++){
  box(core,0,i*rise+.38,1.23,9.48,.66,1.05,steel)
  box(core,0,i*rise+.65,1.79,9.48,.13,.1,trim)
 }
 for(let i=1;i<4;i++){
  box(core,0,i*rise+4,.11,5.4,7,.1,0x134251)
  for(let j=-2;j<=2;j++)box(core,j,i*rise+4,.36,.097,7,.14,steel)
  const code=(options.letters||['','G','1','R'])[i]
  if(code){
   // A solid floor plate keeps the lit lift from washing out the lettering.
   box(core,0,i*rise+4,1.63,3.55,3.32,.15,trim)
   box(core,0,i*rise+4,1.74,3.32,3.09,.12,night)
   sign(core,0,i*rise+4,1.85,3.24,3,code,'#9bf8ed','',true)
  }
 }
 const lift=group(scene,-2.64,0,-2.64);lift.rotation.y=pi/4
 for(const s of [-1,1]){
  box(lift,s*1.28,0,.89,2.46,4,.49,verdigris)
  box(lift,s*1.28,.12,1.16,1.99,3.08,.11,ice)
  box(lift,0,s*2.12,.94,5.42,.3,.68,amber)
 }
 glow(lift,0,.1,1.3,8,0x56ffff,.54)
 motion.push(t=>lift.position.y=4+11.7*(1-Math.cos(t*.36)))
 for(let j=-2;j<=2;j++)box(core,j*1.38,3.2,2,1.23,5.8,.33,j?amber:slate)
 for(let j=0;j<5;j++)box(core,0,j*.2,4-j*.41,9,.32,4.42,stone)
 box(core,0,6.3,3.64,11,.65,6.13,slate)
 box(core,0,6.26,6.74,10.86,.34,.12,amber)
 for(const s of [-1,1])cyl(core,s*4.4,3,5.84,.14,6,trim)
 pool(core,0,.24,7,14,9)
 // An illuminated roof marquee, based on the house claw mark.
 const marquee=group(core,0,35.2,-1.76)
 if(winter)box(marquee,0,3.13,0,23.42,.35,1.75,0xc5e3ec)
 for(const x of [-8,-4,0,4,8])box(marquee,x,-2.2,-.9,.37,6.3,.44,steel)
 for(const [w,h,d,m] of [[23,6.1,1.15,slate],[22.63,5.75,1.27,trim],[22.26,5.38,1.39,night]])box(marquee,0,0,0,w,h,d,m)
 sign(marquee,2.5,0,.73,16.6,4.7,options.name||'CLAW HQ','#ffdb91','',true)
 const mark=texture(192,192,c=>{
  c.scale(4,4);c.fillStyle='#ff4d31'
  c.fill(new Path2D('M9 25C2 24-2 13 5 7l2 8 6-6c4 5 3 10-1 13l4 4-2 6zM39 25c7-1 11-12 4-18l-2 8-6-6c-4 5-3 10 1 13l-4 4 2 6zM13 23Q13 14 22 14H26Q35 14 35 23V27Q35 36 26 36L29 34L34 40L28 42L24 38L20 42L14 40L19 34Q13 34 13 27Z'))
  c.strokeStyle='#ff4d31';c.lineWidth=2.6;c.stroke(new Path2D('M21 16q1-8-5-10m11 10q-1-8 5-10'))
  c.fillStyle='#091320';for(const x of [18,26])c.fillRect(x,21,4,6)
 })
 mesh(marquee,new T.PlaneGeometry(5.17,5.17),new T.MeshBasicMaterial({map:mark,transparent:true}),-8.08,0,.75)
 glow(marquee,-8.08,.1,1,10,0xff3211,.34)
 for(const x of [-10.68,10.68])for(let y=-2;y<=2;y++)box(marquee,x,y,.74,.14,.15,.11,amber)
 // Roof observatory: moving parabolic reflector, aviation lights and plant.
 const roof=group(block,0,31.2,0)
 box(roof,-16,0,-16,32.8,.46,32.8,winter?0xd5e9f6:steel)
 for(let i=0;i<2;i++){
  const edge=group(roof);edge.rotation.y=i*pi/2
  box(edge,i?16:-16,.5,0,32.7,.76,.36,copper)
  box(edge,i?16:-16,.93,0,32.7,.13,.48,trim)
 }
 mast(roof,-21,0,-20,12.9);mast(roof,-14,0,-23,7.2)
 for(let j=0;j<3;j++){
  const x=-6-j*3.51
  box(roof,x,1.32,-27,3.25,2.42,5.6,0x647683)
  for(const z of [-25.8,-28.27]){
   cyl(roof,x,2.59,z,1.02,.14,night)
   ring(roof,x,2.7,z,1.04,.1,trim,'y')
   for(let s=-2;s<=2;s++)box(roof,x+s*.33,2.71,z,.085,.09,1.63,steel)
  }
 }
 for(let k=0;k<2;k++){
  const a=group(roof,-7.4,1,-14.2-k*4.29);a.rotation.x=.31
  box(a,0,0,0,10,.2,4,stone)
  for(let j=-3;j<=3;j++)for(const s of [-1,1])box(a,j*1.4,.125,.94*s,1.32,.08,1.81,0x163253)
 }
 cyl(roof,-23,1,-8,2.84,2,slate,'y',1.8)
 ring(roof,-23,1.7,-8,2.14,.13,ice,'y')
 const pivot=group(scene,-23,33,-8),dish=group(pivot,0,1,0)
 dish.rotation.x=.91
 const profile=Array.from({length:11},(_,i)=>new T.Vector2(.47*i,.018*i*i))
 const bowl=mesh(dish,new T.LatheGeometry(profile,28),0xbccbd7,0,0,0)
 bowl.material=bowl.material.clone();bowl.material.side=T.DoubleSide
 ring(dish,0,1.81,0,4.7,.11,trim,'y')
 for(let j=0;j<4;j++)bar(dish,[4.62*Math.sin(pi*j/2),1.8,4.62*Math.cos(pi*j/2)],[0,4,0],.075,steel)
 cyl(dish,0,4.04,0,.4,.82,copper);cyl(dish,0,4.48,0,.32,.12,ice)
 motion.push(t=>pivot.rotation.y=.15+Math.sin(t*.3)*.87)
 // Street and neighbourhood are scenery, not telemetry.
 // Keep towers in the last band of fog in their own batch. None can
 // intersect the painted horizon as the user orbits the nearer streets.
 const distant=options.skyline?group(scene):block
 streets(block,scene,{tree,beacon,pool,motion,rand,pick,distant,winter})
 bake(block)
 if(distant!==block)bake(distant)
 // In camera space all flakes keep their apparent size as the building turns.
 // Use the existing renderer clock. Paused and reduced-motion views stay still.
 let flurry
 const still=winter&&matchMedia('(prefers-reduced-motion: reduce)')
 if(winter){
  const particles=new T.BufferGeometry()
  const flakes=new Float32Array(360*3)
  for(let i=0;i<flakes.length;i++)flakes[i]=rand()
  particles.setAttribute('position',new T.BufferAttribute(flakes,3))
  const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,depthTest:false,
   uniforms:{seconds:{value:0},size:{value:1}},
   vertexShader:`
    uniform float seconds;
    uniform float size;
    void main(){
     float d=position.z;
     float t=seconds*(0.6+d*0.75);
     float drift=sin(t*0.73+position.y*47.0)*0.015;
     vec2 p=fract(position.xy+vec2(drift+t*0.011,-t*(0.035+d*0.022)));
     gl_Position=vec4(p*2.08-1.04,0.0,1.0);
     gl_PointSize=max(1.0,(1.0+d*d*3.5)*size);
    }`,
   fragmentShader:`
    void main(){
     float a=1.0-smoothstep(0.12,0.5,length(gl_PointCoord-0.5));
     gl_FragColor=vec4(0.85,0.94,1.0,a*0.58);
    }`
  })
  flurry=new T.Points(particles,material)
  flurry.name='winter-snow'
  flurry.frustumCulled=false
  flurry.renderOrder=10
  scene.add(flurry)
 }
 let yaw=.74,pitch=.315,horizon
 function frame(width,height,entries){
  const aspect=width/height
  const span=Math.max(93,aspect*(59+59*(pitch-.315)))
  const h=span/aspect
  Object.assign(camera,{left:-span/2,right:span/2,bottom:-h/2,top:h/2})
  const centre=V(-28,11.9,-28)
  camera.position.setFromSphericalCoords(200,pi/2-pitch,yaw).add(centre)
  camera.lookAt(centre);camera.updateProjectionMatrix();camera.updateMatrixWorld()
  if(options.skyline && aspect<.80){
   distant.visible=false
   horizon??=londonHorizon(scene)
   horizon.visible=true
   horizon.quaternion.copy(camera.quaternion)
   horizon.scale.set(span*1.25,span*.625,1)
   horizon.position.copy(camera.position)
   horizon.translateZ(-310)
   horizon.translateY(h*.5-span*.3125)
   horizon.translateX((yaw-.74)*span*.24)
   // At a steep pitch the ground can meet the backcloth partway up
   // the river. Blend through the last few metres into the street fog.
   const {position,color}=horizon.geometry.attributes
   for(let i=0;i<position.count;i++){
    const y=horizon.position.y+position.getY(i)*horizon.scale.y*Math.cos(pitch)
    color.setW(i,T.MathUtils.smoothstep(y,0,11))
   }
   color.needsUpdate=true
  }else if(horizon){horizon.visible=false;distant.visible=true}
  for(const {c,tile} of entries.values()){
   const {model,lens}=placements.get(c.id)
   lens.matrixWorldInverse.multiplyMatrices(camera.matrixWorldInverse,model)
   lens.matrixWorld.copy(lens.matrixWorldInverse).invert()
   lens.projectionMatrix.copy(camera.projectionMatrix)
   lens.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
   const point=(x,y)=>V(x,y,3.86).applyMatrix4(model).project(camera)
   const a=point(-6.5,4.92),b=point(6.5,4.92),d=point(-6.5,-1.03)
   const w=(b.x-a.x)*width/2,slope=(a.y-b.y)*height/2/w
   Object.assign(tile.style,{
    left:(a.x+1)*width/2+'px',top:(1-a.y)*height/2+'px',width:w+'px',height:(a.y-d.y)*height/2+'px',
    transform:'skewY('+Math.atan(slope)+'rad)'
   })
  }
 }
 // A physical alarm on the entrance canopy. Keep it out of the baked
 // geometry, attached to the same corner through every camera angle.
 let canopy,pulse
 function render(renderer,bank,ms,refresh,tick,alarm=false){
  if(alarm&&!canopy){
   canopy=group(core)
   canopy.name='entrance-alarm'
   const lamp=group(canopy,0,6.63,5.6)
   lamp.scale.setScalar(4.2)
   pulse=alarmLamp(lamp)
   box(canopy,0,6.26,6.83,10.86,.4,.1,light(0xff3018))
   glow(canopy,0,6.3,7.2,18,0xff1a0b,.62)
   pool(canopy,0,.26,8,18,11,0xff230c,.69)
  }
  if(canopy)canopy.visible=alarm
  if(alarm)pulse(ms/1000,renderer.domElement.closest('.still,.quiet,body.focus'))
  if(flurry){
   const uniforms=flurry.material.uniforms
   uniforms.seconds.value=still.matches?0:ms/1000
   uniforms.size.value=Math.min(2,renderer.domElement.height/820)
  }
  for(const move of motion)move(ms/1000)
  const old=renderer.autoClear
  renderer.autoClear=false
  try{
   renderer.render(scene,camera)
   let i=0
   for(const [id,{lens}] of placements)bank.get(id)?.draw(ms,null,refresh||(tick+i++)%6===0,lens)
  }finally{renderer.autoClear=old}
 }
 function dispose(){
  scene.traverse(o=>{
   o.geometry?.dispose()
   o.material?.map?.dispose()
   o.material?.dispose()
  })
 }
 return {frame,render,dispose,get angles(){return {yaw,pitch}},orbit(a,e){
  yaw=Math.min(1.09,Math.max(.48,a));pitch=Math.min(.47,Math.max(.21,e))
 }}
}

// The wider camera looks straight into the original block. On a tall screen
// the upper part of the frame extends into the district's solid blue fog.
// Paint the distant London horizon once, beyond the last visible buildings.
// Its own seed keeps every window, street light and vehicle in place.
export function paintHorizon(c,w,h,moonY=151) {
  let seed=12017
  const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
  function dot(x,y,r,color){
   c.fillStyle=color
   c.beginPath();c.arc(x,y,r,0,2*pi);c.fill()
  }
  function line(x,y,u,v,color,width=1){
   c.strokeStyle=color;c.lineWidth=width
   c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
  }
  function haze(x,y,r,color){
   const glow=c.createRadialGradient(x,y,0,x,y,r)
   glow.addColorStop(0,color);glow.addColorStop(1,color.slice(0,7)+'00')
   c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r)
  }
  const sky=c.createLinearGradient(0,0,0,h)
  for(const [stop,ink] of [[0,'#080f23'],[.23,'#10284a'],[.47,'#26517a'],[.62,'#926078'],[.72,'#ef9464'],[.95,'#203550']])
   sky.addColorStop(stop,ink)
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  haze(435,447,310,'#ffba707a')
  for(let i=0;i<260;i++){
   const x=random()*w,y=random()*330,r=.45+1.55*random()**3
   c.globalAlpha=(.4+random()*.6)*(1-y/370)
   dot(x,y,r,i%7?'#d5eaff':'#ffc997')
   if(r>1.8)haze(x,y,7,'#a7d8ff94')
  }
  c.globalAlpha=1
  // Warm pearl moon with subtle maria and a soft band of high cirrus.
  const x=1000,y=moonY,r=41
  haze(x,y,201,'#ffc47d55');haze(x,y,84,'#fff3c28c')
  c.save()
  const orb=c.createLinearGradient(x-r,y-r,x+r,y+r)
  orb.addColorStop(0,'#fffef2');orb.addColorStop(1,'#ffd48c')
  dot(x,y,r,orb);c.clip()
  for(let i=0;i<49;i++)dot(x+(random()-.4)*2*r,y+(random()-.4)*2*r,2+random()*10,'#d7823515')
  c.restore()
  for(let i=0;i<26;i++){
   const x=random()*w,y=184+random()*186
   c.save();c.translate(x,y);c.scale(1,.025+random()*.047)
   haze(0,0,55+random()*260,'#ffd4b712');c.restore()
  }
  // Terrace roofs, the clock tower and the wheel, in layers of river mist.
  function roofs(level,color){
   for(let x=-9;x<w;){
    const width=13+random()*42,y=level-random()*50
    c.fillStyle=color;c.fillRect(x,y,width,h-y)
    if(random()<.45)c.fillRect(x+6,y-8,width*.5,9)
    for(let p=x+4;p<x+width-4;p+=8)
     for(let q=y+5;q<level+32;q+=11)if(random()<.27){
      c.fillStyle=random()<.8?'#ffd29484':'#86cbff63';c.fillRect(p,q,3,4)
     }
    x+=width+random()*4
   }
  }
  roofs(432,'#645671')
  c.save();c.translate(359,321)
  c.fillStyle='#23304a';c.fillRect(-19,-22,38,141)
  c.fillRect(-23,-22,46,47);c.fillRect(-15,-49,30,28)
  c.beginPath();c.moveTo(-17,-47);c.lineTo(0,-93);c.lineTo(17,-47);c.fill()
  line(0,-94,0,-111,'#223350',3)
  dot(0,-111,2,'#ffd393')
  for(const i of [-1,1]){
   line(19*i,-22,19*i,-43,'#26334c',3)
   line(13*i,28,13*i,114,'#b27c51',2)
  }
  for(let j=-8;j<=8;j+=8)line(j,-43,j,-29,'#ffcb7b',4)
  for(const j of [-22,22,26])line(-23,j,23,j,'#fbb362',3)
  haze(0,0,42,'#ffb34a97');dot(0,0,16,'#f6b364');dot(0,0,13,'#ffeed4')
  line(0,0,-6,4,'#3b2733',3);line(0,0,10,-3,'#3b2733',3)
  c.restore()
  c.save();c.translate(611,307);c.scale(.91,1)
  for(const radius of [80,86]){
   c.strokeStyle='#3d465e';c.lineWidth=3
   c.beginPath();c.arc(0,0,radius,0,2*pi);c.stroke()
  }
  for(let i=0;i<32;i++){
   const a=2*pi*i/32,x=Math.cos(a),y=Math.sin(a)
   line(0,0,x*80,y*80,'#445675ab',1.6)
   line(x*80,y*80,x*86,y*86,'#dca394',2)
   dot(x*88,y*88,4.5,'#38435e');dot(x*88,y*88,2.9,'#ffe1a1')
  }
  for(const dx of [-37,42])line(0,0,dx,99,'#3d465b',7)
  dot(0,0,7,'#ffc483')
  c.restore()
  // The Shard catches the same warm light as the moon.
  c.beginPath();c.moveTo(842,437);c.lineTo(886,256);c.lineTo(897,437)
  c.fillStyle='#344b6a';c.fill()
  c.beginPath();c.moveTo(888,276);c.lineTo(918,437);c.lineTo(896,437)
  c.fillStyle='#84617a';c.fill()
  line(889,278,913,412,'#f4c19e',2.5)
  for(let i=0;i<20;i++){
   const y=298+6*i
   line(887-(y-264)*.21,y,886+(y-264)*.047,y,i%6===0?'#ffddafad':'#8ab5cf55',2)
  }
  roofs(451,'#304364')
  // Light along the Thames. A thin line of lamps stays visible in the mist.
  const water=c.createLinearGradient(0,454,0,557)
  water.addColorStop(0,'#785574');water.addColorStop(.65,'#304f74');water.addColorStop(1,'#213d5f')
  c.fillStyle=water;c.fillRect(0,454,w,120)
  for(let i=0;i<680;i++){
   const x=random()*w,y=456+random()*98
   line(x,y,x+8+random()*38,y,random()<.48?'#1324453d':'#e1eff72b',1.6)
  }
  for(let x=-92;x<w+100;x+=139){
   c.fillStyle='#1a3048'
   c.beginPath();c.moveTo(x,465);c.lineTo(x,430);c.lineTo(x+141,430)
   c.lineTo(x+141,465);c.lineTo(x+130,465)
   c.bezierCurveTo(x+115,430,x+25,430,x+10,465);c.fill()
   line(x,429,x+140,429,'#df986e',2.4)
   for(const post of [x,x+69]){
    line(post,431,post,415,'#16283e',4)
    haze(post,415,18,'#ffb044b8');dot(post,415,3.7,'#fff0bb')
   }
   for(let j=0;j<50;j++){
    const dx=x+134+random()*25, y=458+random()*68
    line(dx,y,dx+2+random()*14,y,'#e9a07463',2.2)
   }
  }
  for(let i=0;i<91;i++){
   const x=960+random()*58,y=456+random()*96
   line(x,y,x+4+random()*31,y,'#ffe7a879',2)
  }
  roofs(566,'#1c304c')
  const fog=c.createLinearGradient(0,365,0,621)
  fog.addColorStop(0,'#20355000');fog.addColorStop(.55,'#20355056');fog.addColorStop(1,'#203550')
  c.fillStyle=fog;c.fillRect(0,365,w,h)
}
function londonHorizon(scene) {
 const map = texture(1280, 640, paintHorizon)
 map.anisotropy=1
 const plane=new T.PlaneGeometry(1,1,1,24)
 plane.setAttribute('color',new T.BufferAttribute(new Float32Array(plane.attributes.position.count*4).fill(1),4))
 const material=new T.MeshBasicMaterial({map,fog:false,toneMapped:false,vertexColors:true,
  transparent:true,depthWrite:false})
 const sky=mesh(scene,plane,material,0,0,0)
 sky.renderOrder=-1
 return sky
}

function streets(g,scene,{tree,beacon,pool,motion,rand,pick,distant,winter}){
 const asphalt=0x111a2a,pave=winter?0x607590:0x414d61,curb=winter?0xd6e5f8:0x828690,iron=0x1c2c40
 const gold=light(0xffbd68),white=light(0xfff6cb),tail=light(0xff351c),line=0xbdb99f
 box(g,-26,-1,-26,540,1.22,540,asphalt)
 box(g,-29,-.29,-29,72,.49,72,pave)
 shade(g,-29,-29,96,96,-.02,.96)
 for(let i=0;i<4;i++){
  const road=group(g,-29,0,-29);road.rotation.y=i*pi/2
  box(road,0,-.18,36,72,.46,.64,curb)
  for(let x=-35;x<36;x+=2){
   box(road,x,-.038,32.5,.05,.02,6.46,iron)
   if(x%6===-1||x%6===5)box(road,x,-.35,43,2.96,.04,.14,line)
  }
  for(const z of [36.94,49.1])box(road,0,-.35,z,71.6,.03,.12,0xe3aa54)
  for(const side of [-1,1]){
   for(let j=0;j<11;j++)box(road,33*side,-.35,37.45+j*1.11,3.56,.04,.57,line)
   box(road,30*side,-.35,43+side*3,.29,.04,5.8,line)
   box(road,66*side,-.35,43,32,.04,.16,line)
  }
  for(const x of i===0?[-34,-14,4,22]:i===1?[-19,6,25]:[-34,-17,0,17,34]){
   const post=group(road,x,0,34.88)
   cyl(post,0,2.4,0,.113,4.8,iron)
   cyl(post,0,.39,0,.249,.78,iron)
   cyl(post,0,4.74,0,.41,.24,iron)
   cyl(post,0,5.28,0,.27,.87,white,'y',.35)
   cyl(post,0,5.87,0,.56,.34,iron,'y',.1)
   glow(post,0,5.2,0,6.4,0xff992f,.93)
   pool(post,0,.064,-.3,9,10,0xff9324,.57)
   pool(post,0,-.3,4.75,9.5,9,0xff8821,.34)
  }
  for(const x of i===0?[-29,-7,-3,20,25]:i===1?[-9,-5,17,30]:[-30,-23,-8,8,24,30]){
   box(road,x,.08,32.69,2.9,.28,2.92,curb)
   box(road,x,.25,32.69,2.53,.18,2.53,iron)
   tree(road,x,.34,32.69,3.65+rand()*1.4)
   shade(road,x-1.3,32.35,7.5,4.6,.01,.79)
  }
  for(const x of [-12,14]){
   box(road,x,.53,33.67,2.94,.3,.78,0x985330)
   for(const dx of [-1,1])box(road,x+dx,.3,33.67,.16,.6,.75,iron)
  }
  const signal=group(road,34.87,0,30.33)
  cyl(signal,0,2.1,0,.092,4.2,iron)
  box(signal,0,4,0,.7,1.8,.62,iron)
  for(const s of [-1,1])cyl(signal,.34*s,i%2?3.5:4.5,0,.19,.06,i%2?light(0x5affc0):tail,'x')
 }
 // Receding streets and window patterns use a tiny atlas, not per-window lights.
 const panels=Array.from({length:6},(_,j)=>{
  const map=texture(128,256,c=>{
   c.fillStyle=['#101b2e','#192b40','#121c32'][j%3];c.fillRect(0,0,128,256)
   for(let y=4;y<254;y+=16){
    for(let x=2;x<128;x+=12){
     c.fillStyle=rand()<.33?pick(['#dc945b','#fbb768','#658ea7','#7fe4ed','#558ba3']):pick(['#0b1726','#27415a'])
     c.fillRect(x,y,j%2?9:6,8)
    }
   }
  })
  return new T.MeshBasicMaterial({map})
 })
 const facade=new T.PlaneGeometry()
 for(let i=-7;i<=5;i++)for(let j=-7;j<=5;j++){
  const x=i*21+10,z=j*21+10
  if(Math.min(x,z)>-82)continue
  const w=12+6*rand(),h=6+rand()*Math.min(51,.5*(-Math.min(x,z)-53))
  const a=group(Math.hypot(x+28,z+28)>83?distant:g,x,0,z)
  box(a,0,0,0,20,.63,20,0x25364c)
  box(a,0,h/2,0,w,h,w,0x142439)
  box(a,0,h+.24,0,w+.35,.54,w+.35,winter?0x4c6686:0x273955)
  box(a,0,h+1.49,0,w*.5,2.72,w*.52,iron)
  if(rand()<.31)beacon(a,0,h+3,0)
  for(let k=0;k<2;k++){
   const side=group(a);side.rotation.y=k*pi/2
   mesh(side,facade,pick(panels),0,h*.5,w*.5+.03).scale.set(w-.91,h-.44,1)
  }
 }
 // The opposite pavement and a pocket park extend the crossroads below
 // the fold on portrait displays. Keep the approach to the front door clear.
 for(let i=0;i<2;i++){
  const verge=group(g,21,0,21);verge.rotation.y=i*pi/2
  const dir=i?-1:1
  box(verge,-dir*58,-.16,5,86,.44,9.8,pave)
  box(verge,-dir*58,-.16,.1,86,.49,.32,curb)
  box(verge,-dir*58,-.26,29,86,.44,38,winter?0x839baf:0x112f33)
  box(verge,dir*47,-.16,2.5,94,.44,5,pave)
  box(verge,dir*47,-.16,.1,94,.53,.32,curb)
  for(let x=-91;x<90;x+=7){
   if(x!==0&&x!==-7&&x!==-14)tree(verge,dir*x,.08,2.3,3+rand()*3.3)
   if(x%14===0&&x!==-14){
    box(verge,dir*x,.69,1,.39,1.19,.39,iron)
    box(verge,dir*x,1.36,1,.35,.29,.35,gold)
    pool(verge,dir*x,.13,1,6,6)
   }
   if(x<-14)for(let k=0;k<5;k++)tree(verge,dir*(-Math.abs(x)+rand()*3),.06,12+rand()*33,4+rand()*5)
  }
  for(let x=0;x<98;x+=5)box(verge,dir*x,-.34,-7,2.5,.02,.13,line)
 }
 box(g,69,-.17,69,86,.49,86,winter?0x839baf:0x122f31)
 for(let k=0;k<122;k++){
  const x=27+rand()*83,z=27+rand()*83
  if(Math.abs(x-z)>9)tree(g,x,.08,z,3+rand()*6)
 }
 const avenue=group(g,24,0,24);avenue.rotation.y=pi/4
 box(avenue,0,.11,58,7,.07,117,pave)
 for(let k=0;k<9;k++)for(const side of [-1,1]){
  const z=6+k*12
  tree(avenue,side*7,.12,z,4.4+rand()*2)
  cyl(avenue,side*3,.9,z,.15,1.68,iron)
  cyl(avenue,side*3,1.83,z,.21,.48,white)
  glow(avenue,side*3,1.9,z,3.72,0xff972c,.77)
  pool(avenue,side*3,.19,z,7,8)
 }
 // Side streets continue beyond the frame. Offset junction crossings by
 // half a cycle; the traffic and lift are decorative, never activity counts.
 for(let i=0;i<2;i++)for(let j=0;j<6;j++){
  const dir=j%2?-1:1
  const track=group(scene,-29,0,-29);track.rotation.y=i*pi/2
  const car=group(track,0,-.37,43+dir*2.91);car.rotation.y=dir<0?pi:0
  const bus=j===4,w=bus?8.9:4.45,color=bus?0xcd3324:pick([0xe8932a,0x475b78,0x287879,0xc35437,0xc9c9bf])
  box(car,0,.79,0,w,.86,2.03,color)
  box(car,-.2,bus?1.96:1.42,0,bus?w-.52:w*.57,bus?1.74:.65,1.82,0x0a2133)
  box(car,-.2,bus?2.86:1.79,0,bus?w-.32:w*.54,.17,1.96,color)
  for(const s of [-1,1]){
   for(const d of [-1,1])cyl(car,d*w*.32,.42,s*.95,.42,.23,0x0d1522,'z')
   box(car,w*.502,.84,.67*s,.14,.31,.44,white)
   box(car,-w*.502,.84,.67*s,.14,.27,.45,tail)
   if(bus)for(let k=-3;k<=3;k++)box(car,k*1.09,2.13,s*.93,.87,.91,.05,gold)
  }
  bake(car)
  shade(car,0,0,w*1.6,3.7,.06)
  glow(car,w*.5+.18,.81,0,3.4,0xffca7a,.74)
  pool(car,w*.5+2.25,.09,0,7.12,3.74,0xffd488,.6)
  motion.push(t=>car.position.x=(i?-43:43)+dir*((t*8.6+Math.floor(j/2)*76+i*38+26)%228-114))
 }
}
