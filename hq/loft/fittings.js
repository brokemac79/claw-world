import {T,small,V,pi,ink,iron,black,brass,gilt,oak,cream,teal,red,rand,choose,group,mesh,paint,light,steel,gold,lantern,mint,box,oval,cyl,ring,bar,cord,texture,sign,glow,shade,bulb,bake} from './kit.js'
import {buildShell,plant,pendant} from './props.js'
export const cyan=light(0x8dedff),amber=light(0xffae40),violet=light(0xbf97ff)
export function studio(g,config){
 const i=config.i,col=config.accent
 buildShell(g,{wall:config.wall||[0x285051,0x693f32,0x344153,0,0x24263c,0x573622,0x374758,0x47625c][i%8]})
 for(const x of [-5.37,-1.43,1.45,5.37]){
  box(g,x,2.27,-3.17,.119,4.53,.128,iron,.014)
  for(const h of [.44,2.04,3.72])cyl(g,x,h,-3.087,.046,.048,gold,'z')
 }
 for(const y of [4.23,4.44]){
  cyl(g,0,y,-3.07,.068,11.62,gold,'x')
  for(let x=-5.44;x<6;x+=2.14)cyl(g,x,y,-3.07,.108,.112,ink,'x')
 }
 for(const x of [-4.1,3.92]){
  box(g,x,3.977,-2.98,2.39,.195,.341,ink,.046)
  box(g,x,3.912,-2.944,2.24,.078,.357,lantern,.043)
  glow(g,x,3.802,-2.71,2.339,0xff9540,.54)
 }
 for(const i of [-1,1]){
  const x=i*5.772
  for(let j=0;j<9;j++)box(g,x,1.522+j*.124,-2.25,.082,.052,1.23,iron)
  for(const z of [-1.532,-2.88])cyl(g,x,1.614,z,.049,3.221,gold)
 }
 if(![5,7].includes(i)){
  for(const z of [2.86,2.98])box(g,-.04,.003,z,9.57,.008,.032,brass)
  for(const x of [-4.81,4.73])for(let k=0;k<7;k++)box(g,x+k*.106-.31,.008,2.652,.059,.01,.188,brass).rotation.y=.59
  for(let j=0;j<9;j++)box(g,-.69,.006,2.317-j*.58,.064,.013,.298,cream)
 }
 if(i!==4)plant(g,-5.12,1.516,i===7?2.37:1.9)
 if(![4,6].includes(i))plant(g,-4.57,1.932,1.185)
 if(![1,5,7].includes(i))plant(g,5.263,-1.96,1.758)
 if(![1,2,5].includes(i))pendant(g,config.floor?-3.61:-1.97,3.72,-1.063)
 // A numbered enamel badge is part of the plinth, not a floating UI tag.
 box(g,0,-.327,3.907,2.021,.479,.09,ink,.035)
 sign(g,0,-.323,3.956,1.736,.334,config.number+'   /   '+config.name.toUpperCase(),'#ffdfa4','',true)
 bulb(g,2.495,2.836,1.638,col,3.6,4.9)
}
export function desk(g,x,z,w=3.6,finish=teal,h=1){
 const d=group(g,x,0,z)
 shade(d,0,0,w*1.38,2.15)
 for(const s of [-1,1]){
  const u=s*(w/2-.417)
  box(d,u,h/2,0,.563,h-.08,.891,finish,.041)
  for(let k=1;k<4;k++){
   box(d,u,k*h*.253,.46,.51,h*.215,.039,ink,.024)
   box(d,u,k*h*.253,.487,.239,.031,.057,gold)
  }
 }
 box(d,0,h-.057,0,w,.149,1.17,0xca8244,.05)
 box(d,0,h-.093,.59,w*.99,.037,.022,gold)
 return d
}
export function terminal(g,x,y,z,color=mint){
 const crt=group(g,x,y,z)
 box(crt,0,.091,0,.786,.164,.478,ink,.038)
 box(crt,0,.497,0,1.067,.788,.486,0xccb78c,.084)
 box(crt,0,.532,.204,.953,.647,.148,black,.047)
 for(let i=0;i<5;i++){
  const w=[.42,.679,.512,.291,.58][i]
  box(crt,w/2-.384,.731-i*.094,.282,w,.029,.016,i===0?lantern:color)
 }
 cyl(crt,.39,.161,.253,.025,.031,color,'z')
 box(crt,0,.046,.432,.863,.065,.279,ink,.022)
 if(!small)for(let j=0;j<3;j++)for(let k=0;k<11;k++)box(crt,-.327+k*.064,.087,.361+j*.063,.05,.014,.05,cream)
 glow(crt,0,.513,.367,1.54,0x52cce1,.216)
 return crt
}
export function mug(g,x,y,z,tone=red){
 cyl(g,x,y+.156,z,.136,.301,tone)
 cyl(g,x,y+.308,z,.116,.012,0x4a261f)
 ring(g,x+.161,y+.174,z,.086,.024,tone)
}
export function dais(g,x,z,r,h,m){
 const d=group(g,x,0,z)
 shade(d,0,0,r*3.11,r*2.74)
 cyl(d,0,h/2,0,r*.902,h,iron)
 for(let j=0;j<18;j++){
  const a=j*pi/9
  box(d,Math.sin(a)*r*.916,h/2,Math.cos(a)*r*.916,.167,h*.79,.076,ink).rotation.y=a
 }
 for(const j of [.096,h-.087])cyl(d,0,j,0,r,.142,ink)
 ring(d,0,h-.154,0,r*.982,.026,m,'y')
 cyl(d,0,h,0,r*.909,.047,steel)
 cyl(d,0,h+.03,0,r*.79,.039,black)
 return d
}
// Renderer-only overrides cannot be supplied by a JSON feed or message.
export const stageDisplay = Symbol('stage display')
export const stageMinute = Symbol('stage minute')

// Repaint only on a changed value. No raw jobs, prompts or user strings in textures.
export function readout(g,x,y,z,w,h,tint='#88ffe2'){
 const cols=small?154:512,H=Math.round(cols*h/w)
 const map=texture(cols,H,()=>{})
 const ctx=map.image.getContext('2d')
 box(g,x,y,z,w+.168,h+.17,.124,black,.039)
 mesh(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,toneMapped:false}),x,y,z+.07)
 let last
 return (...lines)=>{
  const value=lines.join('|')
  if(last===value)return
  last=value
  ctx.fillStyle='#07191e';ctx.fillRect(0,0,cols,H)
  const step=H/lines.length
  ctx.textBaseline='middle';ctx.textAlign='center'
  for(let j=0;j<lines.length;j++){
   ctx.font='bold '+Math.floor(step*.72)+'px monospace'
   ctx.fillStyle=j&&lines.length>1?'#fff0c9':tint
   ctx.fillText(lines[j],cols*.5,step*(j+.526),cols*.935)
  }
  map.needsUpdate=true
 }
}
export function cabinet(g,x,z,w=1.32,h=3.62,tint=cyan){
 const a=group(g,x,0,z)
 shade(a,0,0,w*1.74,1.99)
 box(a,0,h/2,0,w,h,1.017,iron,.061)
 box(a,0,h/2,.528,w-.14,h-.231,.098,black,.026)
 for(let j=0;j<9;j++){
  const y=h*(.113+j*.096)
  box(a,0,y,.596,w-.278,h*.077,.09,j%2?ink:0x202734,.017)
  for(let k=0;k<(small?2:5);k++)box(a,-w*.265+.073*k,y,.649,.037,.094,.018,steel)
  for(let k=0;k<3;k++)box(a,w*.261-k*.089,y,.647,.055,.041,.021,(k+j)%7?tint:amber)
 }
 box(a,0,h-.184,.58,w-.289,.042,.047,tint)
 return a
}
export function cog(g,x,y,z,r,teeth=16){
 const a=group(g,x,y,z)
 ring(a,0,0,0,r*.81,.079,gold)
 cyl(a,0,0,0,r*.24,.194,iron,'z')
 cyl(a,0,0,.138,r*.118,.091,gold,'z',r*.12,6)
 for(let j=0;j<teeth;j++){
  const axle=group(a);axle.rotation.z=j*pi*2/teeth
  box(axle,0,r*.89,0,r*.155,r*.201,.143,gold)
  if(j%4===0)box(axle,0,r*.52,0,.081,r*.512,.118,gold)
 }
 return a
}
